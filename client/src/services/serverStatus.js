/** Status sambungan ke server, dipakai bersama oleh interceptor API dan kerangka aplikasi. */
let down = false;
const listeners = new Set();

/** Tanpa respons (mati, putus, waktu habis) atau galat 5xx; permintaan yang dibatalkan tidak dihitung. */
export const isServerDownError = (error) => Boolean(error?.isAxiosError) && error.code !== 'ERR_CANCELED' &&
  (!error.response || error.response.status >= 500);

export const isServerDown = () => down;

export function setServerDown(next) {
  if (down === next) return;
  down = next;
  listeners.forEach((listener) => listener());
}

export function subscribeServerStatus(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const onServerRecovered = (callback) => subscribeServerStatus(() => { if (!down) callback(); });
