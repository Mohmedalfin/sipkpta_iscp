import { ownStudent } from './pengajuan-kp.service.js';
import { effectiveScheduleOpening, scheduleStatus, wibTime } from './konfigurasi-akademik.service.js';
import { COMPLETED } from './shared/completion-snapshot.service.js';
import {
  EXTENSION_APPLICATION, EXTENSION_PROCESS, EXTENSION_STAGES, EXTENSION_TOPIC_CHOICES,
  EXTENSION_PERIOD_NOT_STARTED, EXTENSION_SOURCE_PERIOD_ONGOING, extensionPeriodStart, extensionProposalCode,
  extensionSourcePeriodEnded, loadExtensionRequirements,
} from './shared/perpanjangan-rules.service.js';

const periodSelect = { id: true, tahun_ajaran: true, semester: true, status_periode: true,
  tanggal_mulai: true, tanggal_selesai: true };
const completionSelect = {
  jumlah_bimbingan_saat_acc: true, minimal_bimbingan_saat_acc: true,
  aturan: { select: { tahap_akademik_id: true, periode_akademik_id: true } },
};
const reasons = {
  [EXTENSION_PERIOD_NOT_STARTED.code]: EXTENSION_PERIOD_NOT_STARTED.message,
  [EXTENSION_SOURCE_PERIOD_ONGOING.code]: EXTENSION_SOURCE_PERIOD_ONGOING.message,
  STAGE_NOT_AVAILABLE: 'Tahap akademik belum aktif atau belum tersedia.',
  STAGE_COMPLETED: 'Tahap akademik ini sudah selesai.',
  SOURCE_NOT_AVAILABLE: 'Belum ada pengajuan yang disetujui dan dapat diperpanjang.',
  HISTORY_INCONSISTENT: 'Riwayat pengajuan atau penyelesaian perlu diperiksa oleh Prodi.',
  PREREQUISITE_NOT_MET: 'Penyelesaian tahap prasyarat belum dapat diverifikasi.',
  TARGET_PERIOD_NOT_AVAILABLE: 'Semester berikutnya belum tersedia atau kalender akademiknya tidak valid.',
  EXTENSION_LIMIT_NOT_CONFIGURED: 'Batas perpanjangan tahap ini belum dikonfigurasi.',
  EXTENSION_DISABLED: 'Tahap ini tidak mengizinkan perpanjangan.',
  EXTENSION_LIMIT_REACHED: 'Batas kesempatan perpanjangan sudah tercapai.',
  APPLICATION_IN_PROGRESS: 'Sudah ada pengajuan pada tahap dan semester tujuan. Lanjutkan pengajuan tersebut.',
  APPLICATION_CONFLICT: 'Ada pengajuan lain yang bertentangan pada semester tujuan.',
  JADWAL_BELUM_DIKONFIGURASI: 'Jadwal perpanjangan pada semester tujuan belum dikonfigurasi.',
  JADWAL_NONAKTIF: 'Tahap, periode, atau jadwal perpanjangan belum aktif.',
  JADWAL_BELUM_DIBUKA: 'Jadwal perpanjangan belum dibuka.',
  JADWAL_DITUTUP: 'Jadwal perpanjangan sudah ditutup.',
  REQUIREMENTS_NOT_CONFIGURED: 'Persyaratan perpanjangan untuk pilihan topik ini belum siap.',
  HISTORICAL_PROPOSAL_NOT_AVAILABLE: 'Topik dan proposal historis belum dapat diverifikasi untuk jalur judul lama.',
  TOPIC_CHOICE_NOT_ALLOWED: 'Pilihan topik ini tidak diizinkan untuk nomor perpanjangan sekarang.',
};
const reason = (code) => ({ code, message: reasons[code] });

function completionState(application) {
  const snapshot = application.penyelesaian_tahap;
  if (!snapshot && application.status_pengerjaan !== COMPLETED) return 'PENDING';
  return snapshot && application.status_pengerjaan === COMPLETED && application.status_pengajuan === 'ACC' &&
    snapshot.aturan.tahap_akademik_id === application.tahap_akademik_id &&
    snapshot.aturan.periode_akademik_id === application.periode_akademik_id &&
    snapshot.minimal_bimbingan_saat_acc >= 1 &&
    snapshot.jumlah_bimbingan_saat_acc >= snapshot.minimal_bimbingan_saat_acc ? 'COMPLETED' : 'INVALID';
}

function nextPeriodKey(period) {
  const [start, end] = period.tahun_ajaran.split('/').map(Number);
  if (!/^\d{4}\/\d{4}$/.test(period.tahun_ajaran) || end !== start + 1) return null;
  if (period.semester === 'GANJIL') return { tahun_ajaran: period.tahun_ajaran, semester: 'GENAP' };
  if (period.semester === 'GENAP') return { tahun_ajaran: `${end}/${end + 1}`, semester: 'GANJIL' };
  return null;
}

export async function findNextExtensionPeriod(db, period) {
  const key = nextPeriodKey(period);
  if (!key) return null;
  const target = await db.periodeAkademik.findUnique({ where: { tahun_ajaran_semester: key }, select: periodSelect });
  if (!target || period.tanggal_selesai >= target.tanggal_mulai || target.tanggal_mulai > target.tanggal_selesai) return null;
  return target;
}

function getExtensionChain(history, source) {
  const byId = new Map(history.map((application) => [application.id, application]));
  const chain = [source];
  let current = source;
  while (current.jenis_pengajuan === EXTENSION_APPLICATION) {
    const previous = byId.get(current.pengajuan_sebelumnya_id);
    const expected = previous && nextPeriodKey(previous.periode_akademik);
    if (!expected || expected.tahun_ajaran !== current.periode_akademik.tahun_ajaran ||
      expected.semester !== current.periode_akademik.semester ||
      previous.periode_akademik.tanggal_selesai >= current.periode_akademik.tanggal_mulai ||
      previous.pengajuan_prasyarat_id !== current.pengajuan_prasyarat_id) return null;
    chain.push(previous);
    current = previous;
  }
  return current.jenis_pengajuan === 'REGULER' ? chain : null;
}

async function loadSourceContext(db, student, chain, stageCode) {
  const source = chain[0];
  const topicMatches = source.versi_topik?.topik_penelitian_id === source.topik_penelitian?.id &&
    source.topik_penelitian?.mahasiswa_id === student.id;
  const proposalCode = extensionProposalCode(stageCode);
  const proposalSources = chain.filter((item) => item.versi_topik?.id === source.versi_topik?.id);
  const proposal = proposalCode && topicMatches ? await db.dokumenPengajuan.findFirst({
    where: { pengajuan_id: { in: proposalSources.map(({ id }) => id) }, is_terkini: true,
      persyaratan_pengajuan: { tahap_akademik_id: source.tahap_akademik_id,
        jenis_dokumen: { kode_jenis: proposalCode, kategori_dokumen: 'PENGAJUAN' } },
      dokumen: { mime_type: 'application/pdf' } },
    select: { id: true, pengajuan_id: true, dokumen: { select: { nama_file_asli: true } } },
    orderBy: { id: 'desc' },
  }) : null;
  const supervisor = await db.penugasanDosen.findFirst({
    where: { pengajuan_id: source.id, jenis_penugasan: 'PEMBIMBING', status_penugasan: 'AKTIF',
      dosen: { program_studi_id: student.program_studi_id } },
    select: { id: true, dosen: { select: { id: true, nama_lengkap: true } } },
  });
  return {
    previousTopic: topicMatches ? { id: source.topik_penelitian.id, versionId: source.versi_topik.id,
      themeId: source.topik_penelitian.tema_penelitian_id, title: source.versi_topik.judul_penelitian,
      object: source.versi_topik.objek_penelitian } : null,
    previousProposal: proposal ? { id: proposal.id, applicationId: proposal.pengajuan_id,
      fileName: proposal.dokumen.nama_file_asli } : null,
    previousSupervisor: supervisor ? { ...supervisor.dosen, assignmentId: supervisor.id } : null,
  };
}

async function hasCompletedPrerequisite(db, studentId, stageCode, source) {
  const previousStage = EXTENSION_STAGES[EXTENSION_STAGES.indexOf(stageCode) - 1];
  if (!previousStage) return true;
  if (!source.pengajuan_prasyarat_id) return false;
  const prerequisite = await db.pengajuan.findFirst({
    where: { id: source.pengajuan_prasyarat_id, mahasiswa_id: studentId, tahap_akademik: { kode_tahap: previousStage },
      jenis_pengajuan: { in: ['REGULER', EXTENSION_APPLICATION] } },
    select: { tahap_akademik_id: true, periode_akademik_id: true, status_pengajuan: true,
      status_pengerjaan: true, penyelesaian_tahap: { select: completionSelect } },
  });
  return prerequisite !== null && completionState(prerequisite) === 'COMPLETED';
}

export async function resolveExtensionEligibility(db, userId, stageCode, now = new Date(),
  { currentApplicationId, allowClosed = false, ignoreScheduleWindow = false } = {}) {
  const student = await ownStudent(db, userId);
  const stage = await db.tahapAkademik.findUnique({ where: { kode_tahap: stageCode } });
  const data = { eligible: false, stage: stageCode, previousApplicationId: null, previousPeriod: null,
    targetPeriodId: null, targetPeriod: null, schedule: null, canViewSchedule: false, extensionCount: null, nextExtensionNumber: null,
    extensionLimit: stage?.maks_perpanjangan ?? null, allowedTopicChoices: [], previousTopic: null,
    previousProposal: null, previousSupervisor: null, existingApplicationId: null,
    existingApplicationStatus: null, reasons: [], topicChoiceReasons: {} };
  const requirements = {};
  function stop(code) {
    data.reasons.push(reason(code));
    return { data, requirements };
  }
  if (!stage?.is_aktif) return stop('STAGE_NOT_AVAILABLE');

  const scope = { mahasiswa_id: student.id, tahap_akademik_id: stage.id };
  const history = await db.pengajuan.findMany({
    where: { ...scope, jenis_pengajuan: { in: ['REGULER', EXTENSION_APPLICATION] }, OR: [
      { status_pengajuan: 'ACC' }, { status_pengerjaan: COMPLETED }, { penyelesaian_tahap: { isNot: null } },
    ] },
    select: { id: true, jenis_pengajuan: true, status_pengajuan: true, status_pengerjaan: true,
      tahap_akademik_id: true, periode_akademik_id: true, pengajuan_prasyarat_id: true, pengajuan_sebelumnya_id: true,
      periode_akademik: { select: periodSelect }, penyelesaian_tahap: { select: completionSelect },
      versi_topik: { select: { id: true, topik_penelitian_id: true, judul_penelitian: true, objek_penelitian: true } },
      topik_penelitian: { select: { id: true, mahasiswa_id: true, tema_penelitian_id: true } } },
    orderBy: [{ periode_akademik: { tanggal_mulai: 'desc' } }, { id: 'desc' }],
  });
  const completion = history.map(completionState);
  if (completion.includes('INVALID')) return stop('HISTORY_INCONSISTENT');
  if (completion.includes('COMPLETED')) return stop('STAGE_COMPLETED');
  const source = history[0];
  if (!source || source.status_pengerjaan === 'DITUTUP') return stop('SOURCE_NOT_AVAILABLE');
  const chain = getExtensionChain(history, source);
  if (!chain || history[1]?.periode_akademik_id === source.periode_akademik_id) return stop('HISTORY_INCONSISTENT');

  data.previousApplicationId = source.id;
  data.previousPeriod = source.periode_akademik;
  data.extensionCount = chain.length - 1;
  data.nextExtensionNumber = chain.length;
  if (!extensionSourcePeriodEnded(source.periode_akademik, now)) return stop(EXTENSION_SOURCE_PERIOD_ONGOING.code);

  const target = await findNextExtensionPeriod(db, source.periode_akademik);
  if (!target) return stop('TARGET_PERIOD_NOT_AVAILABLE');
  data.targetPeriodId = target.id;

  const conflicts = await db.pengajuan.findMany({ where: { ...scope, periode_akademik_id: target.id,
      ...(currentApplicationId && { id: { not: currentApplicationId } }),
      status_pengajuan: { not: 'TIDAK_ACC' } },
    select: { id: true, status_pengajuan: true, jenis_pengajuan: true, pengajuan_sebelumnya_id: true },
    orderBy: { id: 'desc' }, take: 2 });
  if (conflicts.length) {
    const [existing] = conflicts;
    if (conflicts.length > 1 || existing.jenis_pengajuan !== EXTENSION_APPLICATION ||
      existing.pengajuan_sebelumnya_id !== source.id) return stop('APPLICATION_CONFLICT');
    data.existingApplicationId = existing.id;
    data.existingApplicationStatus = existing.status_pengajuan;
  }

  let availableChoices = [];
  let packages = {};
  if (!data.existingApplicationId) {
    if (!(await hasCompletedPrerequisite(db, student.id, stageCode, source))) return stop('PREREQUISITE_NOT_MET');
    if (!Number.isInteger(data.extensionLimit) || data.extensionLimit < 0) return stop('EXTENSION_LIMIT_NOT_CONFIGURED');
    if (data.extensionLimit === 0) return stop('EXTENSION_DISABLED');
    if (data.nextExtensionNumber > data.extensionLimit) return stop('EXTENSION_LIMIT_REACHED');

    const choices = data.extensionCount === 0 ? EXTENSION_TOPIC_CHOICES : ['BARU'];
    packages = await loadExtensionRequirements(db, { periodId: target.id, stageId: stage.id, stageCode }, choices);
    if (choices.some((choice) => packages[choice])) {
      Object.assign(data, await loadSourceContext(db, student, chain, stageCode));
    }
    availableChoices = choices.filter((choice) => {
      const blocker = !packages[choice] ? 'REQUIREMENTS_NOT_CONFIGURED'
        : choice === 'LANJUT' && !data.previousProposal ? 'HISTORICAL_PROPOSAL_NOT_AVAILABLE' : null;
      if (blocker) data.topicChoiceReasons[choice] = reason(blocker);
      return blocker === null;
    });
    if (!availableChoices.length) {
      data.reasons = [...new Set(Object.values(data.topicChoiceReasons).map(({ code }) => code))].map(reason);
      return { data, requirements };
    }
  }

  data.canViewSchedule = true;
  data.targetPeriod = target;
  const schedule = await db.jadwalProses.findUnique({ where: { periode_akademik_id_tahap_akademik_id_jenis_proses: {
      periode_akademik_id: target.id, tahap_akademik_id: stage.id, jenis_proses: EXTENSION_PROCESS,
  } } });
  const scheduleContext = schedule && { ...schedule, periode_akademik: target, tahap_akademik: stage };
  const status = scheduleStatus(scheduleContext, now);
  data.schedule = { status_jadwal: status, is_open: status === 'DIBUKA',
    tanggal_buka: wibTime(scheduleContext && effectiveScheduleOpening(scheduleContext)),
    tanggal_tutup: wibTime(schedule?.tanggal_tutup), zona_waktu: 'Asia/Jakarta' };
  if (now < extensionPeriodStart(target)) return stop(EXTENSION_PERIOD_NOT_STARTED.code);
  if (data.existingApplicationId) return stop('APPLICATION_IN_PROGRESS');
  if (!ignoreScheduleWindow && status !== 'DIBUKA' && !(allowClosed && status === 'DITUTUP')) return stop(`JADWAL_${status}`);

  data.allowedTopicChoices = availableChoices;
  data.eligible = true;
  for (const choice of availableChoices) requirements[choice] = packages[choice];
  return { data, requirements, prerequisiteId: source.pengajuan_prasyarat_id };
}

export async function getExtensionEligibility(prisma, userId, stageCode) {
  const { data } = await prisma.$transaction((tx) => resolveExtensionEligibility(tx, userId, stageCode),
    { isolationLevel: 'RepeatableRead' });
  return data;
}

export function listExtensionThemes(db) {
  return db.temaPenelitian.findMany({
    where: { is_aktif: true }, orderBy: [{ nama_tema: 'asc' }, { id: 'asc' }],
    select: { id: true, kode_tema: true, nama_tema: true },
  });
}

export async function getExtensionRequirements(prisma, userId, stageCode, topicChoice) {
  const { data, requirements } = await prisma.$transaction((tx) => resolveExtensionEligibility(tx, userId, stageCode),
    { isolationLevel: 'RepeatableRead' });
  const available = requirements[topicChoice];
  const themes = available && topicChoice === 'BARU' ? await listExtensionThemes(prisma) : [];
  const errors = available ? [] : data.reasons.length ? data.reasons :
    [data.topicChoiceReasons[topicChoice] ?? reason('TOPIC_CHOICE_NOT_ALLOWED')];
  return { stage: stageCode, topicChoice, targetPeriodId: data.targetPeriodId, eligible: Boolean(available),
    reasons: errors, requirements: available ?? [], themes,
    previousProposal: available && topicChoice === 'LANJUT' ? data.previousProposal : null };
}
