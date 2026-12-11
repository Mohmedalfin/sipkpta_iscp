/** Hover or focus must rest this long before a detail is prefetched, so sweeping the pointer over a list loads nothing. */
export const PREFETCH_INTENT_DELAY_MS = 120;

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

/** Message for a failed detail read: the missing-record message, or the domain's own. */
export function detailErrorMessage(error, errorMessage) {
  if (!error) return '';
  return error instanceof DetailUnavailableError ? error.message : errorMessage(error);
}

const intentTimers = new WeakMap();

/**
 * Event props that call `prefetch` once the user rests on, or focuses, the control that opens a record.
 * Leaving the control before `delayMs` passes cancels it. Spread them next to the control's own `onClick`.
 */
export function prefetchOnIntent(prefetch, delayMs = PREFETCH_INTENT_DELAY_MS) {
  const cancel = ({ currentTarget }) => {
    clearTimeout(intentTimers.get(currentTarget));
    intentTimers.delete(currentTarget);
  };
  const start = (event) => {
    cancel(event);
    intentTimers.set(event.currentTarget, setTimeout(prefetch, delayMs));
  };
  return { onPointerEnter: start, onFocus: start, onPointerLeave: cancel, onBlur: cancel };
}
