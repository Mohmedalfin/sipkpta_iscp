import { getTodayJakartaString } from './bimbinganFormat.js';

const DAY_MS = 86_400_000;
const dayNumber = (isoDate) => Math.floor(Date.parse(isoDate + 'T00:00:00Z') / DAY_MS);
const sentenceCase = (value) => value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : '';

export const periodTitle = (period) => period.tahun_ajaran + ' ' + sentenceCase(period.semester);

/** Kemajuan periode berjalan: persen berlalu (0–100) dan sisa hari termasuk hari ini; tanggal dibaca dalam WIB. */
export function runningPeriodProgress(period, now = new Date()) {
  const start = dayNumber(period.tanggal_mulai);
  const end = dayNumber(period.tanggal_selesai);
  const today = dayNumber(getTodayJakartaString(now));
  const span = Math.max(end - start, 1);
  return {
    percent: Math.round(Math.min(Math.max((today - start) / span, 0), 1) * 100),
    daysLeft: Math.max(end - today, 0),
  };
}
