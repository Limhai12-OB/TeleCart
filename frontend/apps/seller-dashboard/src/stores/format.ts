import type { StatusTone } from '@telecart/ui';

export const STORE_TONE: Record<string, StatusTone> = {
  DRAFT: 'neutral',
  PUBLISHED: 'success',
  PAUSED: 'warning',
  SUSPENDED: 'danger',
  CLOSING: 'warning',
  CLOSED: 'neutral',
};

/** Proposed link name from a store name (the seller can change it). */
export function proposeSlug(name: string) {
  const ascii = name
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 32)
    .replace(/-+$/, '');
  return ascii.length >= 3 ? ascii : '';
}
