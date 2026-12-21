import { checklistLink, nextItem } from './checklist';

const item = (code: string, satisfied = false, blockedBy?: string) => ({
  code,
  satisfied,
  ...(blockedBy ? { blockedBy } : {}),
});

describe('publication checklist helpers', () => {
  it('links an open item to the page where the seller completes it', () => {
    expect(checklistLink(item('SELLER_VERIFIED'), 's1')).toBe('/verification');
    expect(checklistLink(item('RECOVERY_EMAIL'), 's1')).toBe('/settings/security');
    expect(checklistLink(item('SLUG'), 's1')).toBe('/stores/s1');
    expect(checklistLink(item('PAYMENT_METHOD'), 's1')).toBe('/stores/s1/payments');
  });

  it('gives no link for finished, TeleCart-owned or unknown items', () => {
    expect(checklistLink(item('POLICY', true), 's1')).toBeUndefined();
    expect(checklistLink(item('LEGAL_APPROVAL', false, 'X'), 's1')).toBeUndefined();
    expect(checklistLink(item('SOMETHING_NEW'), 's1')).toBeUndefined();
  });

  it('finds the first item that waits for the seller', () => {
    const items = [item('SLUG', true), item('LEGAL_APPROVAL', false, 'X'), item('POLICY')];
    expect(nextItem(items)?.code).toBe('POLICY');
    expect(nextItem(items.slice(0, 2))).toBeUndefined();
  });
});
