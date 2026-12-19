import { reviewScheduleView } from './reviewerDashboard.js';
import { periodTitle } from './academicPeriod.js';

export const KAPRODI_DASHBOARD_STAGES = Object.freeze(['KP', 'ISCP', 'TA']);
export const KAPRODI_STAGE_NAMES = Object.freeze({ KP: 'Kerja Praktik', ISCP: 'Capstone Project', TA: 'Tugas Akhir' });

const isCount = Number.isInteger;
const sumOf = (values) => values.every(isCount) ? values.reduce((total, value) => total + value, 0) : undefined;
/** Status penetapan pembimbing yang berarti pengajuan sudah lolos review dan tinggal menunggu penetapan. */
const SUPERVISOR_READY = ['SIAP_DITETAPKAN', 'SIAP_DIWARISKAN', 'PERLU_PENETAPAN_MANUAL'];

/** Jadwal semester berikutnya didahulukan jika prosesnya sudah dibuka. */
export function runningPeriodSchedule(periods, runningId, now) {
  if (!Array.isArray(periods) || runningId == null) return undefined;
  const index = periods.findIndex((period) => period.id === runningId);
  const current = periods[index]?.jadwal;
  if (index <= 0) return reviewScheduleView(current ?? null, now);

  // Endpoint mengurutkan periode dari tanggal mulai terbaru.
  const next = periods.slice(0, index).reverse()
    .find((period) => period.status_periode === 'AKTIF' && period.jadwal);
  if (next && (!current || next.jadwal.status_jadwal === 'DIBUKA')) {
    return { ...reviewScheduleView(next.jadwal, now), periodLabel: periodTitle(next) };
  }
  return reviewScheduleView(current ?? null, now);
}

/** Satu bentuk data per tahap; field bernilai undefined selama datanya belum tersedia. */
export function toKaprodiStage(code, { reviewer, supervisor, extension, reviewSchedule, dispositionSchedule }) {
  const review = reviewer?.summary;
  const reviewTotal = reviewer?.pagination?.total;
  const ditugaskan = review ? sumOf([review.DALAM_REVIEW, review.REVIEW_SELESAI]) : undefined;
  const sup = supervisor?.summary;
  const supervisorReady = sup ? sumOf([sup.SUDAH_DITETAPKAN, ...SUPERVISOR_READY.map((key) => sup[key] ?? 0)]) : undefined;
  return {
    code, name: KAPRODI_STAGE_NAMES[code], total: reviewTotal,
    belumReviewer: review?.BELUM_DITUGASKAN, reviewerDitugaskan: ditugaskan, reviewSelesai: review?.REVIEW_SELESAI,
    pembimbingDitetapkan: sup?.SUDAH_DITETAPKAN, lolosReview: supervisorReady,
    extension: extension?.summary ? { total: extension.summary.total, periksa: extension.summary.PERLU_DIPERIKSA,
      menunggu: extension.summary.MENUNGGU_REVIEWER, siap: extension.summary.SIAP_ACC } : undefined,
    reviewSchedule, dispositionSchedule,
    path: { reviewer: '/kaprodi/penugasan-reviewer?tahap=' + code, supervisor: '/kaprodi/manajemen-pembimbing?tahap=' + code,
      extension: '/kaprodi/perpanjangan?tahap=' + code },
  };
}

/** Jumlah seluruh tahap; null bila ada tahap yang datanya belum tersedia. */
export function sumKaprodiStages(stages, pick) {
  const total = sumOf(stages.map(pick));
  return total === undefined ? null : total;
}

export const extensionTotal = ({ extension }) => extension && sumOf([extension.periksa, extension.menunggu, extension.siap]);

/** Beban reviewer: jumlah penugasan aktif tanpa batas kuota, urut dari yang terbesar, beserta rata-rata semua dosen. */
export function toReviewerLoad(items, limit) {
  if (!Array.isArray(items)) return undefined;
  const rows = items.map((item) => ({ id: item.id, nama: item.nama_lengkap, jumlah: item.jumlah_penugasan_aktif ?? 0 }))
    .sort((a, b) => b.jumlah - a.jumlah || a.nama.localeCompare(b.nama, 'id'));
  const total = rows.reduce((sum, row) => sum + row.jumlah, 0);
  return { rows: rows.slice(0, limit), max: rows[0]?.jumlah ?? 0, count: rows.length,
    average: rows.length ? Math.round((total / rows.length) * 10) / 10 : 0 };
}

/** Kuota pembimbing: hanya dosen dengan batas kuota yang sudah diatur; yang paling penuh tampil lebih dulu. */
export function toSupervisorQuota(items, limit) {
  if (!Array.isArray(items)) return undefined;
  const rows = items.filter((item) => item.batas_manual > 0).map((item) => ({
    id: item.id, nama: item.nama_lengkap, terpakai: item.terpakai ?? 0, batas: item.batas_manual,
  })).sort((a, b) => b.terpakai / b.batas - a.terpakai / a.batas || b.terpakai - a.terpakai || a.nama.localeCompare(b.nama, 'id'));
  const capacity = rows.reduce((sum, row) => sum + row.batas, 0);
  const used = rows.reduce((sum, row) => sum + Math.min(row.terpakai, row.batas), 0);
  return { rows: rows.slice(0, limit), capacity, used, free: capacity - used,
    full: rows.filter((row) => row.terpakai >= row.batas).length,
    percent: capacity ? Math.round((used / capacity) * 100) : 0, unconfigured: items.length - rows.length };
}
