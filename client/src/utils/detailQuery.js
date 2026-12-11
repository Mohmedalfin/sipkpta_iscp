/** Detail reads kept fresh by realtime events may stay cached longer than other reads. */
export const LIVE_DETAIL_STALE_TIME_MS = 120_000;
/** Short window that lets a hover prefetch serve the modal opened right after it. */
export const DETAIL_STALE_TIME_MS = 10_000;

/** A response that does not describe the record the modal asked for. */
export class DetailUnavailableError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DetailUnavailableError';
  }
}

/** Return `data` only when `getId(data)` matches `id`; otherwise fail with `message`. */
export function requireDetail(data, id, message, getId = (value) => value?.id) {
  const actual = getId(data);
  if (actual == null || String(actual) !== String(id)) throw new DetailUnavailableError(message);
  return data;
}

export function detailStaleTime(live) {
  return live ? LIVE_DETAIL_STALE_TIME_MS : DETAIL_STALE_TIME_MS;
}

/** Message for a failed detail read: the missing-record message, or the domain's own. */
export function detailErrorMessage(error, errorMessage) {
  if (!error) return '';
  return error instanceof DetailUnavailableError ? error.message : errorMessage(error);
}

/** Event props that start `prefetch` when the user points at or focuses the control that opens a record. */
export function prefetchOnIntent(prefetch) {
  return { onPointerEnter: prefetch, onFocus: prefetch };
}
