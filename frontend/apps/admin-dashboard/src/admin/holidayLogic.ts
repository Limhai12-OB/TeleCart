import type { components } from '@telecart/api-client';

/**
 * PROMPT-017.1 public holiday calendar (RD-V06, OI-101): input checks for the administrator form. The
 * server re-checks everything (dates, duplicates, the 2020–2100 range) and is authoritative.
 */
type S = components['schemas'];
export type PublicHolidayCalendar = S['PublicHolidayCalendar'];
export type PublicHolidayCreate = S['PublicHolidayCreate'];

export const YEAR_MIN = 2020;
export const YEAR_MAX = 2100;
export const NAME_MAX = 120;
export const SOURCE_MAX = 300;
export const REMOVAL_NOTE_MAX = 500;

/** The current calendar year in Cambodia. */
export function cambodiaYear(now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Phnom_Penh', year: 'numeric' }).format(now),
  );
}

/** A few years around the current one, inside the supported range. */
export function yearOptions(current: number): number[] {
  const out: number[] = [];
  for (let y = current - 1; y <= current + 2; y += 1) if (y >= YEAR_MIN && y <= YEAR_MAX) out.push(y);
  return out;
}

/** True for a real calendar date written yyyy-mm-dd. */
export function isCalendarDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [y, m, d] = text.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export interface HolidayInput {
  date: string;
  nameEn: string;
  nameKm: string;
  sourceReference: string;
}

export interface HolidayCheck {
  errors: {
    date?: 'REQUIRED' | 'INVALID' | 'OTHER_YEAR';
    nameEn?: 'REQUIRED' | 'TOO_LONG';
    nameKm?: 'TOO_LONG';
    sourceReference?: 'REQUIRED' | 'TOO_LONG';
  };
  body: PublicHolidayCreate | null;
}

/** Date in the selected year, English name and official source required, Khmer name optional. */
export function checkHoliday(input: HolidayInput, year: number): HolidayCheck {
  const errors: HolidayCheck['errors'] = {};
  const date = input.date.trim();
  const nameEn = input.nameEn.trim();
  const nameKm = input.nameKm.trim();
  const source = input.sourceReference.trim();
  if (date === '') errors.date = 'REQUIRED';
  else if (!isCalendarDate(date)) errors.date = 'INVALID';
  else if (Number(date.slice(0, 4)) !== year) errors.date = 'OTHER_YEAR';
  if (nameEn === '') errors.nameEn = 'REQUIRED';
  else if (nameEn.length > NAME_MAX) errors.nameEn = 'TOO_LONG';
  if (nameKm.length > NAME_MAX) errors.nameKm = 'TOO_LONG';
  if (source === '') errors.sourceReference = 'REQUIRED';
  else if (source.length > SOURCE_MAX) errors.sourceReference = 'TOO_LONG';
  const ok = Object.keys(errors).length === 0;
  return {
    errors,
    body: ok ? { date, nameEn, ...(nameKm ? { nameKm } : {}), sourceReference: source } : null,
  };
}

/** YEAR_NOT_CONFIGURED: refund targets in this year count weekends only until the year is confirmed. */
export function yearNotConfigured(calendar: Pick<PublicHolidayCalendar, 'configured' | 'warning'>): boolean {
  return calendar.warning === 'YEAR_NOT_CONFIGURED' || !calendar.configured;
}
