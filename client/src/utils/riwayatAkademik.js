import { periodTitle } from './academicPeriod.js';
import { STUDENT_STAGES } from './studentDashboard.js';

export const HISTORY_STATUS = Object.freeze({
  BERJALAN: { label: 'Berjalan', dot: 'bg-brand', block: 'bg-brand-soft', text: 'text-brand-pressed' },
  SELESAI: { label: 'Selesai', dot: 'bg-emerald-500', block: 'bg-emerald-50', text: 'text-emerald-800' },
  DILANJUTKAN: { label: 'Dilanjutkan', dot: 'bg-slate-400', block: 'bg-subtle', text: 'text-secondary' },
  DITUTUP: { label: 'Ditutup', dot: 'bg-slate-400', block: 'bg-subtle', text: 'text-secondary' },
  DIPROSES: { label: 'Diproses', dot: 'bg-amber-500', block: 'bg-amber-50', text: 'text-amber-800' },
  DITOLAK: { label: 'Tidak disetujui', dot: 'bg-rose-500', block: 'bg-rose-50', text: 'text-rose-700' },
});

export const HISTORY_TYPE_LABELS = Object.freeze({ REGULER: 'Reguler', PERPANJANGAN: 'Perpanjangan' });

const dateFormat = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
});
export const formatHistoryDate = (value) => dateFormat.format(new Date(value));

export function historyPeriodLabel(periods, id) {
  const period = periods.find((item) => item.id === id);
  return period ? periodTitle(period) : 'Periode tidak tersedia';
}

/** Keterangan singkat pada blok lintasan. */
export function attemptSummary({ status, bimbingan }) {
  if (status === 'DIPROSES') return 'Menunggu keputusan';
  if (status === 'DITOLAK') return 'Pengajuan ditutup';
  if (!bimbingan) return '';
  const { tervalidasi, minimal } = bimbingan;
  return status === 'BERJALAN' && minimal ? `${tervalidasi} dari ${minimal} bimbingan` : `${tervalidasi} bimbingan`;
}

export function guidanceFact(bimbingan) {
  if (!bimbingan) return 'Belum dimulai';
  return bimbingan.minimal ? `${bimbingan.tervalidasi}, minimal ${bimbingan.minimal}` : String(bimbingan.tervalidasi);
}

/** Daftar nama reviewer; satu nama per baris karena gelar akademik sudah memakai koma. */
export function reviewerFact({ reviewer, tanpa_review: skipped }) {
  if (reviewer.length) return reviewer.join('\n');
  return skipped ? 'Tanpa review (perpanjangan)' : 'Belum ada';
}

/** Alasan baris tahap kosong; urutan KP → ISCP → TA. */
export function emptyStageNote(stage, attempts) {
  const previous = STUDENT_STAGES[STUDENT_STAGES.indexOf(stage) - 1];
  const unlocked = !previous || attempts.some((item) => item.tahap === previous && item.status === 'SELESAI');
  return unlocked ? 'Belum ada pengajuan.' : `Terbuka setelah penyelesaian ${previous} disetujui pembimbing.`;
}

/** Pengajuan yang rinciannya dibuka pertama kali: yang sedang berjalan, atau yang terbaru. */
export function defaultAttempt(attempts) {
  return attempts.find((item) => item.status === 'BERJALAN') ?? attempts[0] ?? null;
}

const SUBJECT = { REGULER: 'Pengajuan', PERPANJANGAN: 'Perpanjangan' };
const EVENT_TEXT = {
  DIKIRIM: (event) => `${SUBJECT[event.jenis_pengajuan]} dikirim`,
  DISETUJUI: (event) => `${SUBJECT[event.jenis_pengajuan]} disetujui`,
  TIDAK_DISETUJUI: (event) => `${SUBJECT[event.jenis_pengajuan]} tidak disetujui`,
  BERKAS_PERLU_PERBAIKAN: () => 'Berkas diminta diperbaiki',
  NILAI_PERLU_PERBAIKAN: () => 'Data nilai diminta diperbaiki',
  BERKAS_PERBAIKAN_DIKIRIM: () => 'Perbaikan berkas dikirim',
  NILAI_PERBAIKAN_DIKIRIM: () => 'Perbaikan data nilai dikirim',
  PEMBIMBING_DITETAPKAN: (event) => `Pembimbing ditetapkan: ${event.keterangan}`,
  PEMBIMBING_DIGANTI: (event) => `Pembimbing diganti: ${event.keterangan}`,
  PEMBIMBING_DITERUSKAN: (event) => `Pembimbing diteruskan: ${event.keterangan}`,
  PENYELESAIAN_DISETUJUI: () => 'Penyelesaian tahap disetujui',
  BIMBINGAN_DIVALIDASI: (event) => `Bimbingan ke-${event.urutan} divalidasi`,
};
export const historyEventText = (event) => EVENT_TEXT[event.kode]?.(event) ?? event.kode;

const ROLE_LABELS = {
  MAHASISWA: 'Anda', ADMIN_PRODI: 'Admin Prodi', KAPRODI: 'Kaprodi',
  PEMBIMBING: 'Dosen Pembimbing', SISTEM: 'Otomatis',
};
export const historyActor = (actor) => actor?.nama ?? ROLE_LABELS[actor?.peran] ?? '—';

export function filterHistoryEvents(events, { stage, withGuidance }) {
  return events.filter((event) => (!stage || event.tahap === stage) &&
    (withGuidance || event.kode !== 'BIMBINGAN_DIVALIDASI'));
}
