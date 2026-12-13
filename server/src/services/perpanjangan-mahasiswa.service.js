import { ownStudent, serializable, transactionWithRetry } from './pengajuan-kp.service.js';
import { lockApplication, lockStudentApplications } from './pengajuan-lock.service.js';
import { findNextExtensionPeriod, listExtensionThemes, resolveExtensionEligibility } from './perpanjangan.service.js';
import { createApplicationTopic, createRegularTopicVersion } from './shared/pengajuan-reguler-core.service.js';
import {
  EXTENSION_APPLICATION, EXTENSION_PERIOD_NOT_STARTED, EXTENSION_STAGES, extensionPeriodStart, extensionProposalCode, findHistoricalProposal,
  loadExtensionRequirements, lockExtensionRequirements,
} from './shared/perpanjangan-rules.service.js';

export class ExtensionApplicationError extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}

const fail = (status, code, message, details) => { throw new ExtensionApplicationError(status, code, message, details); };
const stageSelect = { id: true, kode_tahap: true, nama_tahap: true };
const periodSelect = { id: true, tahun_ajaran: true, semester: true };
const summarySelect = { id: true, jenis_pengajuan: true, pilihan_topik: true, status_pengajuan: true,
  status_pemeriksaan_berkas: true, diajukan_at: true, updated_at: true,
  pengajuan_sebelumnya_id: true, pengajuan_prasyarat_id: true,
  tahap_akademik: { select: stageSelect }, periode_akademik: { select: periodSelect },
  versi_topik: { select: { id: true, judul_penelitian: true, objek_penelitian: true } } };
const mutationSelect = { ...summarySelect, mahasiswa_id: true, topik_penelitian_id: true, versi_topik_id: true,
  tahap_akademik_id: true, periode_akademik_id: true, status_pengerjaan: true, diperiksa_berkas_at: true,
  periode_akademik: { select: { ...periodSelect, tanggal_mulai: true } },
  topik_penelitian: { select: { mahasiswa_id: true, tema_penelitian_id: true } } };
const docSelect = { id: true, persyaratan_pengajuan_id: true, nomor_versi: true, is_terkini: true,
  sumber_dokumen: true, sumber_dokumen_pengajuan_id: true, status_pemeriksaan: true, catatan_pemeriksaan: true,
  created_at: true, dokumen: { select: { nama_file_asli: true, mime_type: true } } };
const needsCorrection = (status) => ['BELUM_OK', 'DITOLAK'].includes(status);

function presentApplication(row) {
  return { ...row, reviewRequired: row.pilihan_topik === 'BARU' };
}

export async function ownedExtension(db, studentId, id, select = mutationSelect) {
  const row = await db.pengajuan.findFirst({ where: { id, mahasiswa_id: studentId,
    jenis_pengajuan: EXTENSION_APPLICATION }, select });
  if (!row) fail(404, 'APPLICATION_NOT_FOUND', 'Pengajuan perpanjangan tidak ditemukan.');
  return row;
}

export function extensionIsCorrection(row) {
  return row.status_pengajuan === 'DIAJUKAN' && row.status_pemeriksaan_berkas === 'BELUM_OK';
}

export function assertExtensionPeriodStarted(row, now = new Date()) {
  if (now < extensionPeriodStart(row.periode_akademik)) {
    fail(409, EXTENSION_PERIOD_NOT_STARTED.code, EXTENSION_PERIOD_NOT_STARTED.message);
  }
}

export function assertExtensionEditable(row) {
  assertExtensionPeriodStarted(row);
  if (row.status_pengerjaan || row.status_pengajuan !== 'DRAFT' && !extensionIsCorrection(row)) {
    fail(409, 'APPLICATION_LOCKED', 'Pengajuan perpanjangan tidak dapat diubah.');
  }
}

async function getEligibility(db, userId, stage, sourceId, choice, current, now = new Date(), ignoreScheduleWindow = false) {
  const { data, requirements, prerequisiteId } = await resolveExtensionEligibility(db, userId, stage, now,
    { currentApplicationId: current?.id, allowClosed: current ? extensionIsCorrection(current) : false, ignoreScheduleWindow });
  if (!data.eligible || !requirements[choice]) {
    const reason = data.topicChoiceReasons[choice] ?? data.reasons[0];
    fail(409, reason?.code ?? 'TOPIC_CHOICE_NOT_ALLOWED', reason?.message ?? 'Pilihan topik tidak diizinkan.',
      data.existingApplicationId ? { existingApplicationId: data.existingApplicationId } : undefined);
  }
  if (sourceId !== data.previousApplicationId || current && (data.targetPeriodId !== current.periode_akademik_id ||
    prerequisiteId !== current.pengajuan_prasyarat_id)) {
    fail(409, 'APPLICATION_CONTEXT_CHANGED', 'Pengajuan asal atau periode tujuan sudah berubah.');
  }
  return { data, requirements: requirements[choice], prerequisiteId };
}

export function validateExtensionForDecision(db, row, now) {
  return getEligibility(db, row.mahasiswa.user_id, row.tahap_akademik.kode_tahap,
    row.pengajuan_sebelumnya_id, row.pilihan_topik, row, now, true);
}

const normalizedTitle = (value) => value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('id');

async function assertNewTitle(db, studentId, stageId, title) {
  const previous = await db.pengajuan.findMany({ where: { mahasiswa_id: studentId, tahap_akademik_id: stageId,
    status_pengajuan: 'ACC', versi_topik_id: { not: null } },
  select: { versi_topik: { select: { judul_penelitian: true } } } });
  const normalized = normalizedTitle(title);
  if (previous.some((row) => normalizedTitle(row.versi_topik.judul_penelitian) === normalized)) {
    fail(422, 'HISTORICAL_TITLE_REUSED', 'Gunakan judul penelitian baru untuk jalur BARU.');
  }
}

function createTopicVersion(tx, topicId, research) {
  return createRegularTopicVersion(tx, topicId, {
    judul_penelitian: research.title, objek_penelitian: research.object,
  });
}

export async function createExtensionDraft(prisma, userId, input) {
  const student = await ownStudent(prisma, userId);
  const source = await prisma.pengajuan.findFirst({ where: { id: input.previousApplicationId, mahasiswa_id: student.id,
    jenis_pengajuan: { in: ['REGULER', EXTENSION_APPLICATION] }, status_pengajuan: 'ACC' },
  select: { id: true, tahap_akademik: { select: stageSelect }, periode_akademik: { select: {
    tahun_ajaran: true, semester: true, tanggal_selesai: true,
  } } } });
  if (!source) fail(404, 'SOURCE_APPLICATION_NOT_FOUND', 'Pengajuan asal perpanjangan tidak ditemukan.');
  const stage = source.tahap_akademik.kode_tahap;
  if (!EXTENSION_STAGES.includes(stage)) fail(409, 'STAGE_NOT_AVAILABLE', 'Tahap perpanjangan tidak tersedia.');
  // Match the regular writer's isolation level for this stage and share its student lock.
  const transaction = stage === 'KP' ? serializable : transactionWithRetry;
  return transaction(prisma, async (tx) => {
    await lockStudentApplications(tx, student.id);
    const target = await findNextExtensionPeriod(tx, source.periode_akademik);
    if (!target) fail(409, 'TARGET_PERIOD_NOT_AVAILABLE', 'Semester berikutnya belum tersedia.');
    await lockExtensionRequirements(tx, target.id);
    const { data, requirements, prerequisiteId } = await getEligibility(tx, userId, stage, source.id, input.topicChoice);
    if (data.targetPeriodId !== target.id) {
      fail(409, 'APPLICATION_CONTEXT_CHANGED', 'Periode tujuan perpanjangan sudah berubah.');
    }
    const documentTypes = requirements.map((rule) => rule.jenis_dokumen.id).sort((a, b) => a - b);
    // Serialize a first use of these requirements against changes to their document masters.
    await tx.$queryRaw`SELECT id FROM jenis_dokumen WHERE id = ANY(${documentTypes}::int[]) ORDER BY id FOR SHARE`;
    const packages = await loadExtensionRequirements(tx, { periodId: target.id,
      stageId: source.tahap_akademik.id, stageCode: stage }, [input.topicChoice]);
    if (!packages[input.topicChoice]) fail(409, 'REQUIREMENTS_NOT_CONFIGURED', 'Persyaratan perpanjangan belum siap.');
    let topicId = data.previousTopic?.id;
    let versionId = data.previousTopic?.versionId;
    if (input.topicChoice === 'BARU') {
      await assertNewTitle(tx, student.id, source.tahap_akademik.id, input.research.title);
      const topic = await createApplicationTopic(tx, student.id, input.research.themeId);
      topicId = topic.id;
      versionId = (await createTopicVersion(tx, topic.id, input.research)).id;
    }
    const draft = await tx.pengajuan.create({ data: { mahasiswa_id: student.id,
      tahap_akademik_id: source.tahap_akademik.id, periode_akademik_id: data.targetPeriodId,
      jenis_pengajuan: EXTENSION_APPLICATION, pilihan_topik: input.topicChoice,
      pengajuan_sebelumnya_id: source.id, pengajuan_prasyarat_id: prerequisiteId,
      topik_penelitian_id: topicId, versi_topik_id: versionId }, select: summarySelect });
    return { ...presentApplication(draft), extensionNumber: data.nextExtensionNumber };
  }, { isolationLevel: 'ReadCommitted' });
}

export async function extensionRequirementsForApplication(db, row) {
  const packages = await loadExtensionRequirements(db, { periodId: row.periode_akademik_id,
    stageId: row.tahap_akademik_id, stageCode: row.tahap_akademik.kode_tahap }, [row.pilihan_topik]);
  return packages[row.pilihan_topik];
}

export async function listOwnExtensions(prisma, userId, query) {
  const { id: studentId } = await ownStudent(prisma, userId);
  const where = { mahasiswa_id: studentId, jenis_pengajuan: EXTENSION_APPLICATION,
    ...(query.stage && { tahap_akademik: { kode_tahap: query.stage } }),
    ...(query.period && { periode_akademik_id: query.period }),
    ...(query.status && { status_pengajuan: query.status }) };
  const [rows, total] = await prisma.$transaction([
    prisma.pengajuan.findMany({ where, select: summarySelect, orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip: (query.page - 1) * query.limit, take: query.limit }), prisma.pengajuan.count({ where }),
  ]);
  return { items: rows.map(presentApplication), pagination: { page: query.page, limit: query.limit, total,
    total_pages: Math.ceil(total / query.limit) } };
}

export async function getOwnExtension(prisma, userId, id) {
  const student = await ownStudent(prisma, userId);
  const row = await ownedExtension(prisma, student.id, id, { ...mutationSelect, catatan_pemeriksaan_berkas: true,
    catatan_keputusan: true, diputuskan_at: true, pernyataan_kebenaran_disetujui_at: true,
    dokumen_pengajuan: { select: docSelect, orderBy: [{ persyaratan_pengajuan_id: 'asc' }, { nomor_versi: 'desc' }] },
    riwayat_status: { select: { id: true, jenis_status: true, status_sebelum: true, status_sesudah: true,
      catatan: true, created_at: true }, orderBy: [{ created_at: 'desc' }, { id: 'desc' }] },
    penugasan_dosen: { where: { jenis_penugasan: { in: ['REVIEWER', 'PEMBIMBING'] }, status_penugasan: 'AKTIF' },
      select: { jenis_penugasan: true, dosen: { select: { nama_lengkap: true } }, review_proposal: { select: {
        status_review: true, hasil_review: true, catatan_akhir: true, riwayat_review: { select: {
          id: true, hasil_review: true, reviewed_at: true, catatan_reviewer: true, lembar_review_dokumen_id: true,
          dokumen_pengajuan_id: true, versi_topik_id: true }, orderBy: { putaran_ke: 'desc' } },
      } } } },
  });
  const needsThemes = row.pilihan_topik === 'BARU' && !row.status_pengerjaan &&
    (row.status_pengajuan === 'DRAFT' || extensionIsCorrection(row));
  const [requirements, previousProposal, themes] = await Promise.all([
    extensionRequirementsForApplication(prisma, row), findHistoricalProposal(prisma, row),
    needsThemes ? listExtensionThemes(prisma) : [],
  ]);
  const assignments = row.penugasan_dosen.map(({ review_proposal: review, ...assignment }) => ({ ...assignment,
    review_proposal: review ? { ...review, riwayat_review: review.riwayat_review.map((item) => ({
      ...item, id: item.id.toString() })) } : null }));
  return presentApplication({ ...row, penugasan_dosen: assignments, requirements: requirements ?? [], previousProposal, themes,
    riwayat_status: row.riwayat_status.map((item) => ({ ...item, id: item.id.toString() })) });
}

export async function updateExtensionDraft(prisma, userId, id, research) {
  const student = await ownStudent(prisma, userId);
  return serializable(prisma, async (tx) => {
    await lockApplication(tx, id);
    const row = await ownedExtension(tx, student.id, id);
    assertExtensionEditable(row);
    if (row.pilihan_topik !== 'BARU') fail(409, 'HISTORICAL_TOPIC_LOCKED', 'Topik jalur LANJUT mengikuti pengajuan asal.');
    const code = extensionProposalCode(row.tahap_akademik.kode_tahap);
    const proposal = code && await tx.dokumenPengajuan.findFirst({ where: { pengajuan_id: id, is_terkini: true,
      persyaratan_pengajuan: { jenis_dokumen: { kode_jenis: code } } }, select: { id: true, status_pemeriksaan: true } });
    if (extensionIsCorrection(row) && proposal && !needsCorrection(proposal.status_pemeriksaan)) {
      fail(409, 'PROPOSAL_LOCKED', 'Topik dapat diperbaiki saat proposal perlu diperbaiki.');
    }
    const result = await recordExtensionTopicChange(tx, row, research);
    if (proposal && !result.idempotent) await tx.dokumenPengajuan.update({ where: { id: proposal.id }, data: { is_terkini: false } });
    return result;
  });
}

export async function recordExtensionTopicChange(tx, row, research) {
  const current = row.versi_topik;
  if (!current || row.topik_penelitian?.mahasiswa_id !== row.mahasiswa_id) {
    fail(409, 'APPLICATION_CONTEXT_CHANGED', 'Topik pengajuan tidak dapat diverifikasi.');
  }
  const themeId = research.themeId ?? row.topik_penelitian.tema_penelitian_id;
  const title = research.title ?? current.judul_penelitian;
  const object = Object.hasOwn(research, 'object') ? research.object : current.objek_penelitian;
  if (themeId === row.topik_penelitian.tema_penelitian_id && title === current.judul_penelitian &&
    object === current.objek_penelitian) return { id: row.id, versionId: current.id, idempotent: true };
  await assertNewTitle(tx, row.mahasiswa_id, row.tahap_akademik_id, title);
  const topicId = themeId === row.topik_penelitian.tema_penelitian_id ? row.topik_penelitian_id :
    (await createApplicationTopic(tx, row.mahasiswa_id, themeId)).id;
  const version = await createTopicVersion(tx, topicId, { title, object });
  await tx.pengajuan.update({ where: { id: row.id }, data: { topik_penelitian_id: topicId, versi_topik_id: version.id } });
  return { id: row.id, versionId: version.id, idempotent: false };
}

async function assertReadyToSubmit(tx, row, requirements) {
  const docs = await tx.dokumenPengajuan.findMany({ where: { pengajuan_id: row.id, is_terkini: true }, select: docSelect });
  const byRequirement = new Map(docs.map((doc) => [doc.persyaratan_pengajuan_id, doc]));
  const missing = requirements.filter((rule) => rule.is_wajib && !byRequirement.has(rule.id)).map((rule) => rule.id);
  if (missing.length) fail(422, 'DOCUMENTS_INCOMPLETE', 'Berkas wajib perpanjangan belum lengkap.', { missing });
  const rejected = docs.filter((doc) => needsCorrection(doc.status_pemeriksaan)).map((doc) => doc.id);
  if (rejected.length) fail(422, 'DOCUMENTS_REQUIRE_CORRECTION', 'Perbaiki semua berkas yang ditolak.', { rejected });
  if (row.pilihan_topik === 'BARU') {
    if (!row.versi_topik || row.topik_penelitian?.mahasiswa_id !== row.mahasiswa_id) {
      fail(409, 'APPLICATION_CONTEXT_CHANGED', 'Topik pengajuan tidak dapat diverifikasi.');
    }
    const code = extensionProposalCode(row.tahap_akademik.kode_tahap);
    const proposal = requirements.find((rule) => rule.jenis_dokumen.kode_jenis === code);
    if (!proposal || byRequirement.get(proposal.id)?.sumber_dokumen !== 'UNGGAH_BARU') {
      fail(422, 'NEW_PROPOSAL_REQUIRED', 'Proposal PDF baru wajib untuk jalur BARU.');
    }
    await assertNewTitle(tx, row.mahasiswa_id, row.tahap_akademik_id, row.versi_topik.judul_penelitian);
  } else if (!(await findHistoricalProposal(tx, row))) {
    fail(409, 'HISTORICAL_PROPOSAL_NOT_AVAILABLE', 'Proposal historis tidak dapat diverifikasi.');
  }
  if (extensionIsCorrection(row) && (!row.diperiksa_berkas_at ||
    !docs.some((doc) => doc.created_at > row.diperiksa_berkas_at))) {
    fail(409, 'REVISION_NOT_READY', 'Simpan perbaikan berkas sebelum mengirim ulang.');
  }
}

export async function submitExtension(prisma, userId, id, declarationAccepted) {
  if (declarationAccepted !== true) {
    fail(400, 'DECLARATION_REQUIRED', 'Pernyataan kebenaran data wajib disetujui sebelum pengajuan dikirim.');
  }
  const student = await ownStudent(prisma, userId);
  return serializable(prisma, async (tx) => {
    await lockApplication(tx, id);
    const row = await ownedExtension(tx, student.id, id);
    const correction = extensionIsCorrection(row);
    if (row.status_pengajuan === 'DIAJUKAN' && row.diajukan_at && !correction) {
      return { id, status_pengajuan: row.status_pengajuan, diajukan_at: row.diajukan_at, idempotent: true };
    }
    assertExtensionEditable(row);
    const now = new Date();
    const { requirements } = await getEligibility(tx, userId, row.tahap_akademik.kode_tahap,
      row.pengajuan_sebelumnya_id, row.pilihan_topik, row, now);
    await assertReadyToSubmit(tx, row, requirements);
    const data = correction ? { status_pemeriksaan_berkas: 'BELUM_DIPERIKSA' } :
      { status_pengajuan: 'DIAJUKAN', diajukan_at: now };
    await tx.pengajuan.update({ where: { id }, data });
    await tx.riwayatStatusPengajuan.create({ data: { pengajuan_id: id, diubah_oleh_user_id: userId, created_at: now,
      jenis_status: correction ? 'BERKAS' : 'PENGAJUAN', status_sebelum: correction ? 'BELUM_OK' : 'DRAFT',
      status_sesudah: correction ? 'BELUM_DIPERIKSA' : 'DIAJUKAN',
      catatan: correction ? 'Perbaikan berkas perpanjangan dikirim oleh mahasiswa.' : null } });
    await tx.auditLog.create({ data: { aktor_user_id: userId, aksi: correction ? 'PERPANJANGAN_KIRIM_PERBAIKAN' : 'PERPANJANGAN_KIRIM',
      entitas: 'Pengajuan', entitas_id: BigInt(id), data_sebelum: { status_pengajuan: row.status_pengajuan },
      data_sesudah: { status_pengajuan: 'DIAJUKAN', pernyataan_disetujui: true } } });
    return { id, status_pengajuan: 'DIAJUKAN', diajukan_at: row.diajukan_at ?? now, idempotent: false };
  });
}
