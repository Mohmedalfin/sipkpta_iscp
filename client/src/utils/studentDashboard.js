import { checksComplete, summarizeReviews } from './applicationProgress.js';
import { formatDateTime } from './bimbinganFormat.js';

export const STUDENT_STAGES = ['KP', 'ISCP', 'TA'];
export const STUDENT_STAGE_NAMES = { KP: 'Kerja Praktik', ISCP: 'Capstone Project', TA: 'Tugas Akhir' };
const documentsPath = '/mahasiswa/dokumen';
const applicationPath = (stage) => '/mahasiswa/pengajuan/' + stage.toLowerCase();
export const dashboardGuidancePath = (stage, id) => '/mahasiswa/bimbingan/' + stage.toLowerCase() +
  (stage === 'KP' ? '' : '?pengajuan_id=' + id);

export const GUIDANCE_COMPLETION_LABELS = {
  SIAP_ACC: 'Menunggu ACC Pembimbing',
  SUDAH_ACC: 'Selesai',
  BELUM_MEMENUHI: 'Belum terpenuhi',
  KONFIGURASI_BELUM_LENGKAP: 'Belum tersedia',
};

export function dashboardGuidanceSessions(progress, proof) {
  const requirements = proof?.requirements?.bimbingan;
  const count = progress?.jumlah?.tervalidasi ?? requirements?.tervalidasi;
  const minimum = progress?.minimal_bimbingan ?? requirements?.minimal;
  return {
    count: Number.isInteger(count) && count >= 0 ? count : null,
    target: Number.isInteger(minimum) && minimum > 0 ? minimum : null,
  };
}

export function dashboardNextSteps(action, { guidance, progress, proof } = {}) {
  if (!action) return [];
  if (!guidance || !['guidance', 'revision'].includes(action.kind)) return [{ id: 'action', label: action.title }];

  const { count, target } = dashboardGuidanceSessions(progress, proof);
  const targetReached = target !== null && count !== null && count >= target;
  return [
    { id: 'sessions', label: targetReached
      ? 'Target sesi tervalidasi tercapai' : 'Catat sesi dan pantau validasi Pembimbing',
      done: targetReached },
    ...(progress?.jumlah?.perlu_perbaikan > 0 ? [{ id: 'revision', label: 'Perbaiki catatan yang dikembalikan' }] : []),
    { id: 'completion', label: proof?.status === 'SIAP_ACC' ? GUIDANCE_COMPLETION_LABELS.SIAP_ACC : 'Pantau status penyelesaian',
      done: proof?.status === 'SUDAH_ACC' },
  ];
}

export function resolveDashboardStage(kpCompleted, iscpCompleted) {
  if (iscpCompleted === true) return 'TA';
  if (kpCompleted === false) return 'KP';
  if (kpCompleted === true && iscpCompleted === false) return 'ISCP';
  return null;
}

export function dashboardSchedule(stage, selectedPeriod, kpOptions, now = Date.now(), availability) {
  if (availability) return {
    period: availability.periode, opens: availability.tanggal_buka, closes: availability.tanggal_tutup,
    status: {
      DIBUKA: 'open', BELUM_DIBUKA: 'upcoming', DITUTUP: 'closed', BELUM_DIKONFIGURASI: 'unconfigured',
    }[availability.status_jadwal] ?? 'unavailable',
  };
  const source = stage === 'KP' ? kpOptions?.jadwal : selectedPeriod;
  const period = stage === 'KP' ? selectedPeriod : selectedPeriod?.periode;
  if (!source) return {
    period, status: kpOptions?.unavailable ? 'unavailable' : 'unconfigured',
  };
  const { tanggal_buka: opens, tanggal_tutup: closes, reason_code: reason } = source;
  let status = 'unavailable';
  if (reason !== 'PERIODE_TIDAK_VALID') {
    if (reason === 'JADWAL_BELUM_DIBUKA' || (opens && Date.parse(opens) > now)) status = 'upcoming';
    else if (reason === 'JADWAL_DITUTUP' || (closes && Date.parse(closes) < now)) status = 'closed';
    else if (source.is_open === true) status = 'open';
  }
  return { period, status, opens, closes };
}

export const DASHBOARD_SCHEDULE_LABEL = {
  open: 'Pendaftaran dibuka',
  upcoming: 'Pendaftaran belum dibuka',
  closed: 'Pendaftaran ditutup',
  unconfigured: 'Jadwal belum ditetapkan',
  unavailable: 'Jadwal belum tersedia',
};

export function awaitingSupervisorAssignment(stage, application, kpReviews, kpDocuments) {
  if (application?.jenis_pengajuan !== 'REGULER' || application.status_pengajuan !== 'ACC' ||
      ['SELESAI', 'DITUTUP'].includes(application.status_pengerjaan)) return false;
  if (stage !== 'KP') {
    return ['SIAP_DIWARISKAN', 'PERLU_PENETAPAN_MANUAL'].includes(application.finalisasi?.status_finalisasi);
  }
  const review = summarizeReviews(kpReviews);
  return Boolean(!application.pembimbing && application.diajukan_at && checksComplete(application) &&
    kpDocuments?.status_verifikasi === 'TERVERIFIKASI' && review.currentProposalId && review.reviewComplete);
}

export function selectDashboardDisposition(rows, stage, periodId) {
  return rows?.find((row) => row.tahap === stage && row.periode.id === periodId) ?? null;
}

function guidanceAction(stage, guidance, progress, completionStatus) {
  const revise = progress?.jumlah?.perlu_perbaikan > 0;
  const waiting = !revise && completionStatus === 'SIAP_ACC';
  return {
    kind: revise ? 'revision' : 'guidance',
    title: revise ? `Perbaiki catatan bimbingan ${stage}` : waiting ? 'Menunggu ACC Pembimbing' : `Lanjutkan bimbingan ${stage}`,
    description: revise ? 'Buka catatan yang dikembalikan untuk membaca arahan Pembimbing.' :
      waiting ? 'Syarat penyelesaian sudah terpenuhi. Pantau keputusan Pembimbing di halaman bimbingan.' :
        'Catat sesi baru atau pantau hasil validasi dari Pembimbing.',
    statusLabel: revise ? 'Bimbingan perlu perbaikan' : waiting ? 'Menunggu ACC Pembimbing' : 'Bimbingan aktif',
    label: 'Buka bimbingan', to: dashboardGuidancePath(stage, guidance.id),
  };
}

function applicationRevision(stage, application, proposalRevision) {
  const submitted = application?.status_pengajuan === 'DIAJUKAN';
  const files = submitted && application.status_pemeriksaan_berkas === 'BELUM_OK';
  const grades = submitted && application.status_pemeriksaan_akademik === 'BELUM_OK';
  const count = Number(files) + Number(grades) + Number(proposalRevision);
  if (!count) return null;
  const subject = proposalRevision ? 'proposal' : files ? 'berkas pengajuan' : 'data akademik';
  return {
    kind: 'revision', title: count > 1 ? `Pengajuan ${stage} perlu perbaikan` : `Perbaiki ${subject} ${stage}`,
    description: 'Buka halaman pengajuan untuk melihat catatan dan mengirim perbaikan.',
    label: count > 1 ? 'Lihat perbaikan pengajuan' : `Perbaiki ${subject}`,
  };
}

function identityAction(identity, kpDocuments) {
  const complete = identity?.kelengkapan?.lengkap ?? kpDocuments?.lengkap;
  if (complete === false) return {
    kind: 'identity', title: 'Lengkapi dokumen data diri', label: 'Lengkapi dokumen', to: documentsPath,
    description: 'Lengkapi sebelum pengajuan KP',
  };
  if (identity?.dokumen?.some((doc) => doc.status_dokumen === 'PERLU_PERBAIKAN') ||
      kpDocuments?.status_verifikasi === 'PERLU_PERBAIKAN' && !identity) return {
    kind: 'identity', title: 'Perbaiki dokumen data diri', label: 'Lihat dokumen', to: documentsPath,
    description: 'Buka Dokumen Data Diri untuk melihat berkas yang perlu diperbaiki.',
  };
  return null;
}

export function nextDashboardAction({ stage, application, schedule, taCompleted, proposalRevision = false,
  guidance, progress, completionStatus, identity, kpDocuments, awaitingSupervisor, canCreate, canResume = canCreate }) {
  const to = applicationPath(stage);
  const status = application?.status_pengajuan;
  if (taCompleted) return {
    kind: 'completed', title: 'Tugas Akhir selesai', description: 'Penyelesaian Tugas Akhir telah disetujui Pembimbing.',
  };
  const revision = applicationRevision(stage, application, proposalRevision);
  if (revision) return { ...revision, to };
  if (guidance) return guidanceAction(stage, guidance, progress, completionStatus);
  if (awaitingSupervisor) return {
    kind: 'tracking', title: 'Menunggu penetapan pembimbing', statusLabel: 'Menunggu penetapan pembimbing',
    description: 'Pengajuan Anda siap untuk penetapan Dosen Pembimbing.', label: 'Lihat pengajuan', to, secondary: true,
  };
  if (status && status !== 'DRAFT') {
    const title = status === 'ACC' ? `Pengajuan ${stage} disetujui`
      : status === 'TIDAK_ACC' ? `Pengajuan ${stage} tidak disetujui` : `Pengajuan ${stage} sedang diproses`;
    return {
      kind: 'tracking', title, label: 'Lihat pengajuan', to, secondary: true,
      statusLabel: status === 'ACC' ? 'Pengajuan disetujui'
        : status === 'TIDAK_ACC' ? 'Pengajuan tidak disetujui'
        : [application.status_pemeriksaan_berkas, application.status_pemeriksaan_akademik].includes('BELUM_DIPERIKSA')
          ? 'Menunggu pemeriksaan administrasi' : 'Pengajuan sedang diproses',
      description: status === 'ACC' ? 'Buka pengajuan untuk melihat status penetapan Pembimbing.' :
        'Status dan catatan terbaru tersedia di halaman pengajuan.',
    };
  }
  if (stage === 'KP') {
    const documents = identityAction(identity, kpDocuments);
    if (documents) return documents;
  }
  const identityInReview = stage === 'KP' &&
    (identity?.kelengkapan?.sudah_diverifikasi === false ||
    kpDocuments?.status_verifikasi === 'BELUM_DIVERIFIKASI');

  if (schedule.status === 'open' && (status === 'DRAFT' ? canResume : canCreate)) {
    const label = status === 'DRAFT' ? `Lanjutkan draf ${stage}` : `Mulai pengajuan ${stage}`;
    return { kind: 'apply', title: `Pendaftaran ${stage} dibuka`, label, to,
      statusLabel: status === 'DRAFT' ? 'Draf pengajuan' : 'Siap diajukan',
      description: identityInReview
        ? 'Berkas data diri sudah diunggah dan menunggu verifikasi. Anda bisa membuka pengajuan KP.'
        : 'Buka halaman pengajuan untuk mengisi formulir dan menyiapkan berkas persyaratan.' };
  }
  if (identityInReview) return {
    kind: 'identity-wait', title: 'Dokumen data diri menunggu verifikasi', label: 'Lihat dokumen', to: documentsPath,
    description: 'Berkas sudah diunggah. Status pemeriksaan dapat dilihat di halaman Dokumen Data Diri.', secondary: true,
  };
  const previousStage = STUDENT_STAGES[STUDENT_STAGES.indexOf(stage) - 1];
  const scheduleTitle = { upcoming: 'belum dibuka', closed: 'sudah ditutup' }[schedule.status];
  const titlePrefix = previousStage ? `${previousStage} selesai, pengajuan` : 'Pengajuan';
  return {
    kind: 'schedule', title: scheduleTitle
      ? `${titlePrefix} ${stage} ${scheduleTitle}`
      : `Pengajuan ${stage} belum tersedia`,
    description: schedule.status === 'upcoming' && schedule.opens
      ? `Pendaftaran dibuka pada ${formatDateTime(schedule.opens)}.`
      : 'Lihat informasi periode, persyaratan, dan jadwal pada halaman pengajuan.',
    label: `Lihat informasi ${stage}`, to, secondary: true,
  };
}

export function dashboardStep({ stage, kpCompleted, iscpCompleted, taCompleted, action, schedule, isTrackingUnavailable }) {
  const completed = { KP: kpCompleted, ISCP: iscpCompleted, TA: taCompleted };
  const current = STUDENT_STAGES.indexOf(stage);
  return STUDENT_STAGES.map((code, index) => {
    if (completed[code]) return { code, state: 'completed', label: 'Selesai' };
    if (current < 0) return { code, state: 'pending', label: 'Status belum tersedia' };
    if (current < index) return { code, state: 'pending', label: `Menunggu penyelesaian ${STUDENT_STAGES[index - 1]}` };
    const labels = {
      revision: 'Perlu perbaikan', tracking: action?.statusLabel ?? action?.title,
      guidance: action?.statusLabel ?? 'Bimbingan aktif', apply: action?.statusLabel,
      schedule: schedule.status === 'upcoming' ? 'Menunggu jadwal' : DASHBOARD_SCHEDULE_LABEL[schedule.status],
    };
    return { code, state: 'current', label: isTrackingUnavailable ? 'Status belum tersedia'
      : labels[action?.kind] ?? 'Persiapan pengajuan' };
  });
}

export const APPLICATION_TYPE_LABEL = { REGULER: 'Reguler', PERPANJANGAN: 'Perpanjangan' };
const applicationStatus = { DRAFT: 'Draf', DIAJUKAN: 'Diajukan', ACC: 'ACC', TIDAK_ACC: 'Tidak ACC' };

export function applicationRow(stage, record, step, { loading, unavailable, current }) {
  const emptyStatus = step?.state === 'pending' ? step.label : 'Belum mengajukan';
  return {
    stage, id: record?.id, type: APPLICATION_TYPE_LABEL[record?.jenis_pengajuan],
    status: record ? applicationStatus[record.status_pengajuan] ?? 'Status belum tersedia'
      : loading ? 'Memuat…' : unavailable ? 'Status belum tersedia' : emptyStatus,
    updatedAt: record?.updated_at, submittedAt: record?.diajukan_at,
    to: current ? applicationPath(stage) : null,
  };
}

const historyTitles = {
  'PENGAJUAN:DIAJUKAN': 'Pengajuan {stage} dikirim',
  'PENGAJUAN:ACC': 'Pengajuan {stage} disetujui',
  'PENGAJUAN:TIDAK_ACC': 'Pengajuan {stage} tidak disetujui',
  'BERKAS:OK_LENGKAP': 'Berkas {stage} terverifikasi',
  'BERKAS:BELUM_OK': 'Berkas {stage} perlu perbaikan',
  'NILAI:OK_LENGKAP': 'Nilai {stage} terverifikasi',
  'NILAI:BELUM_OK': 'Nilai {stage} perlu perbaikan',
  'PENGERJAAN:SELESAI': 'Penyelesaian {stage} disetujui',
};

export function recentDashboardActivity(histories, notifications = [], rows = []) {
  const events = new Map();
  const add = (event) => {
    const time = Date.parse(event.at);
    if (event.title && Number.isFinite(time)) events.set(event.id, { ...event, time });
  };
  const submittedStages = new Set();
  for (const { stage, items } of histories) {
    for (const item of items ?? []) {
      const key = `${item.jenis_status}:${item.status_sesudah}`;
      const title = historyTitles[key];
      if (!title || item.id == null) continue;
      if (key === 'PENGAJUAN:DIAJUKAN' && Number.isFinite(Date.parse(item.created_at))) submittedStages.add(stage);
      add({ id: `history:${stage}:${item.id}`, title: title.replace('{stage}', stage), at: item.created_at });
    }
  }
  for (const row of rows) {
    if (row.id && !submittedStages.has(row.stage)) {
      add({ id: `submitted:${row.stage}:${row.id}`, title: `Pengajuan ${row.stage} dikirim`, at: row.submittedAt });
    }
  }
  // These categories describe review/bimbingan events that do not appear in the status history above.
  for (const item of notifications) {
    if (['BIMBINGAN_KP', 'REVIEW_PROPOSAL_KP'].includes(item.kategori_notifikasi) &&
        item.tautan_internal?.startsWith('/mahasiswa/') && item.notifikasi_id != null) {
      add({ id: 'notification:' + item.notifikasi_id, title: item.judul, description: item.pesan, at: item.created_at });
    }
  }
  return [...events.values()].sort((a, b) => b.time - a.time || b.id.localeCompare(a.id, 'id', { numeric: true })).slice(0, 5);
}
