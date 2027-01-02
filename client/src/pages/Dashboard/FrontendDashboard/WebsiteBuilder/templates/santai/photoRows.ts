/** Deals photos into two rows, repeating them until each row is long enough to slide without a gap. */
export const photoRows = (photos: (string | undefined)[], least = 5): [string[], string[]] => {
  const unique = [...new Set(photos.filter(Boolean))] as string[];
  // With a single photo both rows have to share it.
  const rows = [0, 1].map((row) => (unique.length > 1 ? unique.filter((_, index) => index % 2 === row) : unique));
  return rows.map((row) => (row.length ? Array.from({ length: Math.max(1, Math.ceil(least / row.length)) }, () => row).flat() : [])) as [string[], string[]];
};
