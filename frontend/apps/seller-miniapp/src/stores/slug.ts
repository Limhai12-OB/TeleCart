/** Proposed link name from a store name (FR-STORE-001), as the server proposes it. */
export function proposeSlug(name: string): string {
  const ascii = name
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/(^-+|-+$)/g, '')
    .toLowerCase()
    .slice(0, 32)
    .replace(/-+$/, '');
  return ascii.length >= 3 ? ascii : '';
}
