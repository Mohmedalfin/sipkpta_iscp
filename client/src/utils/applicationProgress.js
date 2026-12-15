import { formatDateTime } from './bimbinganFormat.js';

/** Label dan warna status pengajuan; tampil sama untuk KP, ISCP, dan TA. */
export const APPLICATION_STATUS_CONFIG = Object.freeze({
  DRAFT: { label: 'Draf Pengajuan', badgeClass: 'bg-slate-100 text-secondary border-line' },
  DIAJUKAN: { label: 'Menunggu Verifikasi Admin', badgeClass: 'bg-blue-50 text-brand border-blue-100' },
  ACC: { label: 'ACC Administrasi', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-100' },
  TIDAK_ACC: { label: 'Ditolak oleh Admin Prodi', badgeClass: 'bg-rose-50 text-danger border-rose-100' },
});

const ADMIN_REVISION_CONFIG = Object.freeze({
  label: 'Perlu Perbaikan Administrasi',
  badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
  desc: '',
});

/** Perpanjangan tidak melalui Admin Prodi: Kaprodi memeriksa berkas dan memutuskan. */
const EXTENSION_STATUS_CONFIG = Object.freeze({
  ...APPLICATION_STATUS_CONFIG,
  DIAJUKAN: { label: 'Menunggu Keputusan Kaprodi', badgeClass: 'bg-blue-50 text-brand border-blue-100' },
  ACC: { label: 'Disetujui', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-100' },
  TIDAK_ACC: { label: 'Tidak Disetujui', badgeClass: 'bg-rose-50 text-danger border-rose-100' },
});

const EXTENSION_REVISION_CONFIG = Object.freeze({
  label: 'Perlu Perbaikan Berkas',
  badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
  desc: 'Periksa catatan Kaprodi dan perbaiki berkas yang diminta.',
});

export const isExtensionApplication = (application) => application?.jenis_pengajuan === 'PERPANJANGAN';

/** Perpanjangan LANJUT memakai proposal sebelumnya tanpa review; server menandainya `reviewRequired: false`. */
export const isReviewRequired = (application) => application?.reviewRequired !== false;

export const STEP_STATUS = Object.freeze({
  COMPLETED: 'COMPLETED', IN_PROGRESS: 'IN_PROGRESS', WARNING: 'WARNING',
  REJECTED: 'REJECTED', PENDING: 'PENDING', SKIPPED: 'SKIPPED', STOPPED: 'STOPPED',
});

/** Empat tahap proses yang sama untuk seluruh tahap akademik. */
export const PROGRESS_STEP_COPY = Object.freeze([
  { title: '1. Pengajuan Terkirim', desc: 'Mahasiswa mengirimkan formulir dan berkas {stage}' },
  { title: '2. Verifikasi Berkas', desc: 'Admin Prodi memeriksa keabsahan & data diri' },
  { title: '3. Review Proposal', desc: 'Dosen Reviewer menilai proposal & metodologi' },
  { title: '4. Keputusan & ACC', desc: 'ACC administrasi dan penetapan pembimbing oleh Kaprodi' },
]);

const EXTENSION_STEP_COPY = Object.freeze([
  PROGRESS_STEP_COPY[0],
  { title: PROGRESS_STEP_COPY[1].title, desc: 'Kaprodi memeriksa kelengkapan berkas perpanjangan' },
  PROGRESS_STEP_COPY[2],
  { title: '4. Keputusan Kaprodi', desc: 'Kaprodi memutuskan perpanjangan dan melanjutkan pembimbing' },
]);

export const needsAdminRevision = (application) =>
  application.status_pemeriksaan_berkas === 'BELUM_OK' || application.status_pemeriksaan_akademik === 'BELUM_OK';

const PROPOSAL_REVISION_CONFIG = { label: 'Perlu Revisi Proposal', badgeClass: ADMIN_REVISION_CONFIG.badgeClass };
const REVIEW_STATUS_LABEL = {
  [STEP_STATUS.PENDING]: 'Menunggu Review Proposal',
  [STEP_STATUS.IN_PROGRESS]: 'Sedang Direview',
};

export function resolveStatusConfig(status, adminRevision, extension = false, steps = []) {
  if (status === 'TIDAK_ACC' && !extension) return APPLICATION_STATUS_CONFIG.TIDAK_ACC;
  if (adminRevision) return extension ? EXTENSION_REVISION_CONFIG : ADMIN_REVISION_CONFIG;
  const config = (extension ? EXTENSION_STATUS_CONFIG : APPLICATION_STATUS_CONFIG)[status];
  if (!extension && ['DIAJUKAN', 'ACC'].includes(status)) {
    const [, verification, review, decision] = steps;
    const { COMPLETED, IN_PROGRESS, WARNING } = STEP_STATUS;
    if (decision === COMPLETED) return { ...config, label: 'Pembimbing Sudah Ditetapkan' };
    if (review === WARNING) return PROPOSAL_REVISION_CONFIG;
    if (status === 'ACC' && verification === IN_PROGRESS) {
      return { ...APPLICATION_STATUS_CONFIG.DIAJUKAN, label: 'Menunggu Pemeriksaan Ulang' };
    }
    if (verification === COMPLETED) {
      const label = review === COMPLETED
        ? status === 'ACC' ? 'Menunggu Penetapan Pembimbing' : 'Menunggu ACC Administrasi'
        : REVIEW_STATUS_LABEL[review];
      if (label) return { ...APPLICATION_STATUS_CONFIG.DIAJUKAN, label };
    }
  }
  return config ?? { label: status, badgeClass: 'bg-subtle text-secondary', desc: 'Status pengajuan sedang diproses.' };
}

/** Berkas lengkap menurut pemeriksa; perpanjangan tidak mempunyai pemeriksaan akademik terpisah. */
export const checksComplete = (application) => application.status_pemeriksaan_berkas === 'OK_LENGKAP' &&
  (isExtensionApplication(application) || application.status_pemeriksaan_akademik === 'OK_LENGKAP');

/** Ringkasan review proposal terkini dari respons `/review` (bentuk sama untuk semua tahap). */
export function summarizeReviews(reviews, topicVersionId) {
  const currentProposalId = reviews?.dokumen_pengajuan_id || null;
  const activeReviews = (reviews?.items || []).filter((item) => item.status_penugasan === 'AKTIF');
  return {
    activeReviews, currentProposalId, notes: reviews?.riwayat_revisi || [],
    needsProposalRevision: activeReviews.some((item) => item.hasil_versi_terkini === 'TIDAK_LAYAK'),
    reviewComplete: activeReviews.length > 0 && activeReviews.every((item) => item.hasil_versi_terkini === 'LAYAK'),
    currentReview: (item) => item.riwayat?.find((event) =>
      event.dokumen_pengajuan_id === currentProposalId && event.versi_topik_id === topicVersionId),
  };
}

/**
 * Status tiap tahap proses. `reviewRequired` false (perpanjangan jalur LANJUT) menandai tahap review
 * sebagai tidak diperlukan; seluruh tahap lain mengikuti aturan reguler.
 */
export function resolveStepStatuses({ status, adminRevision, checksComplete, review, supervisorAssigned, reviewRequired = true, extension = false }) {
  const { COMPLETED, IN_PROGRESS, WARNING, REJECTED, PENDING, SKIPPED, STOPPED } = STEP_STATUS;
  if (status === 'TIDAK_ACC' && !extension) return [COMPLETED, REJECTED, STOPPED, STOPPED];
  const isDraft = status === 'DRAFT';
  const submitted = isDraft ? PENDING : COMPLETED;
  const verification = adminRevision ? WARNING : status === 'TIDAK_ACC' ? REJECTED
    : checksComplete ? COMPLETED : isDraft ? PENDING : IN_PROGRESS;
  const proposal = !reviewRequired ? SKIPPED : review.needsProposalRevision ? WARNING
    : review.reviewComplete ? COMPLETED : review.activeReviews.length ? IN_PROGRESS : PENDING;
  const decision = status === 'TIDAK_ACC' ? REJECTED : supervisorAssigned ? COMPLETED
    : status === 'ACC' ? IN_PROGRESS : PENDING;
  return [submitted, verification, proposal, decision];
}

export const buildProgressSteps = (statuses, stageLabel, extension = false) =>
  (extension ? EXTENSION_STEP_COPY : PROGRESS_STEP_COPY).map((step, index) => {
    const status = statuses[index];
    if (!extension && index === 1 && status === STEP_STATUS.REJECTED) {
      return { title: '2. Pemeriksaan Administrasi', desc: 'Admin Prodi menolak pengajuan.', status };
    }
    return { title: step.title, desc: step.desc.replace('{stage}', stageLabel), status };
  });

const DAY_MS = 1000 * 60 * 60 * 24;

/** Jadwal ringkas untuk ticker: batas, sisa hari, dan status pendaftaran. */
export function summarizeSchedule(jadwal) {
  const end = jadwal?.tgl_selesai || jadwal?.tanggal_selesai;
  const diff = end ? new Date(end).getTime() - Date.now() : null;
  return {
    deadline: formatDateTime(end),
    remainingDays: diff === null || Number.isNaN(diff) ? null : diff <= 0 ? 0 : Math.ceil(diff / DAY_MS),
  };
}

/** Jadwal bawaan dari periode pengajuan bila server tidak mengirim jadwal pendaftaran. */
export const effectiveSchedule = (jadwal, period) => jadwal || (period ? {
  tahun_ajaran: period.tahun_ajaran, semester: period.semester,
  tgl_selesai: period.tanggal_selesai || null, is_open: true,
} : null);
