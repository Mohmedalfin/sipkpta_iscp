import { getTodayJakartaString } from './bimbinganFormat.js';

export const REVIEWER_DASHBOARD_STAGES = Object.freeze(['KP', 'ISCP', 'TA']);
export const REVIEWER_STAGE_NAMES = Object.freeze({ KP: 'Kerja Praktik', ISCP: 'Capstone Project', TA: 'Tugas Akhir' });
/** Batas hari terakhir sebelum jadwal review ditandai mendesak. */
export const URGENT_DAYS = 7;

const DAY_MS = 86_400_000;
const dayOf = (value) => Math.floor(Date.parse(getTodayJakartaString(new Date(value)) + 'T00:00:00Z') / DAY_MS);

export const reviewerStagePath = (stage) => '/reviewer/review-' + stage.toLowerCase();

/**
 * Bentuk tampilan satu jadwal review (`jadwal_review` dari API): status, sisa hari, dan kemajuan waktu.
 * Hari dihitung dalam WIB; hari penutupan masih termasuk jadwal berjalan.
 */
export function reviewScheduleView(jadwal, now = new Date()) {
  if (!jadwal) return { state: 'NONE', label: 'Belum dijadwalkan', percent: 0, urgent: false };
  const open = dayOf(jadwal.tanggal_buka);
  const close = dayOf(jadwal.tanggal_tutup);
  const today = dayOf(now);
  const range = { tanggalBuka: jadwal.tanggal_buka, tanggalTutup: jadwal.tanggal_tutup };
  if (jadwal.status_jadwal === 'DIBUKA') {
    const daysLeft = Math.max(close - today, 0);
    return { ...range, state: 'OPEN', daysLeft, urgent: daysLeft <= URGENT_DAYS,
      percent: Math.round(Math.min(Math.max((today - open) / Math.max(close - open, 1), 0), 1) * 100),
      label: daysLeft > 0 ? `Sisa ${daysLeft} hari` : 'Hari terakhir' };
  }
  if (jadwal.status_jadwal === 'BELUM_DIBUKA') {
    const daysUntil = Math.max(open - today, 0);
    return { ...range, state: 'UPCOMING', daysLeft: daysUntil, urgent: false, percent: 0,
      label: daysUntil > 0 ? `Dibuka ${daysUntil} hari lagi` : 'Dibuka hari ini' };
  }
  if (jadwal.status_jadwal === 'DITUTUP') return { ...range, state: 'CLOSED', urgent: false, percent: 100, label: 'Sudah ditutup' };
  return { ...range, state: 'INACTIVE', urgent: false, percent: 0, label: 'Tidak aktif' };
}

export function reviewerInitials(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  return (words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[words.length - 1][0]).toUpperCase();
}

/** Satu bentuk data per tahap; field bernilai undefined selama datanya belum tersedia. */
export function toReviewerStage(code, data, now = new Date()) {
  const summary = data?.summary;
  const belum = summary?.BELUM_DIREVIEW;
  const layak = summary?.LAYAK;
  const tidakLayak = summary?.TIDAK_LAYAK;
  const total = [belum, layak, tidakLayak].every(Number.isInteger) ? belum + layak + tidakLayak : undefined;
  return {
    code, name: REVIEWER_STAGE_NAMES[code], ready: Boolean(data), belum, layak, tidakLayak, total,
    dinilai: total === undefined ? undefined : layak + tidakLayak,
    schedule: data ? reviewScheduleView(data.jadwal_review, now) : null,
    path: reviewerStagePath(code),
    tasks: (data?.items ?? []).filter((item) => item.review_saya === 'BELUM_DIREVIEW').map((item) => ({
      key: code + ':' + item.pengajuan_id, stage: code, nama: item.mahasiswa.nama_lengkap, nim: item.mahasiswa.nim,
      judul: item.judul, versi: item.versi_proposal?.nomor_versi, tanggal: item.proposal_updated_at ?? item.diajukan_at,
      to: reviewerStagePath(code),
    })),
  };
}

/** Jumlah seluruh tahap; null bila ada tahap yang datanya belum tersedia. */
export function sumReviewerStages(stages, field) {
  if (!stages.every((stage) => Number.isInteger(stage[field]))) return null;
  return stages.reduce((total, stage) => total + stage[field], 0);
}

/** Antrean lintas tahap; proposal terbaru dikirim lebih dulu. */
export function pendingReviewTasks(stages, stageCode = '') {
  return stages.filter((stage) => !stageCode || stage.code === stageCode).flatMap((stage) => stage.tasks)
    .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
}

/** Tahap dengan jadwal terbuka yang paling dekat ditutup dan masih punya proposal belum direview. */
export function nearestDeadlineStage(stages) {
  return stages.filter(({ schedule, belum }) => schedule?.state === 'OPEN' && belum > 0)
    .reduce((best, stage) => (!best || stage.schedule.daysLeft < best.schedule.daysLeft ? stage : best), null);
}
