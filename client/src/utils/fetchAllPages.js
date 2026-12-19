const MAX_PAGES = 10;

/** Mengumpulkan `items` dari endpoint berhalaman; halaman setelah yang pertama diminta bersamaan, dibatasi `MAX_PAGES`. */
export async function fetchAllPages(fetchPage, signal) {
  const first = await fetchPage(1, signal);
  const totalPages = Math.min(first?.pagination?.total_pages ?? 1, MAX_PAGES);
  const rest = await Promise.all(Array.from({ length: totalPages - 1 }, (_, index) => fetchPage(index + 2, signal)));
  return [first, ...rest].flatMap((page) => page?.items ?? []);
}
