const locale = 'id-ID';
const dateOptions = { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric' };
const shortDate = new Intl.DateTimeFormat(locale, dateOptions);
const fullDate = new Intl.DateTimeFormat(locale, { ...dateOptions, weekday: 'long', month: 'long' });
const jakartaDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
});
const dateTime = new Intl.DateTimeFormat(locale, { ...dateOptions, hour: '2-digit', minute: '2-digit' });

function formatDate(value, formatter, suffix = '') {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : formatter.format(date) + suffix;
}

export const formatShortDate = (value) => formatDate(value, shortDate);
/** Rentang tanggal ringkas, mis. "3–24 Des 2026"; bagian yang sama (bulan, tahun) tidak diulang. */
export function formatDateRange(from, to) {
  const start = new Date(from);
  const end = new Date(to);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '-';
  return shortDate.formatRange(start, end);
}
export const formatFullDate = (value) => formatDate(value, fullDate);
export const formatDateTime = (value) => formatDate(value, dateTime, ' WIB');

export function getTodayJakartaString(now = new Date()) {
  const parts = Object.fromEntries(jakartaDate.formatToParts(now).map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join('-');
}

export function formatFileSize(bytes) {
  if (!bytes || bytes === 0 || bytes === '0') return '0 B';
  const num = Number(bytes);
  if (Number.isNaN(num)) return '-';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(num) / Math.log(k));
  return `${parseFloat((num / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function formatGuidancePeriod(period) {
  return period ? period.tahun_ajaran + ' ' + period.semester : 'Periode tidak tersedia';
}
