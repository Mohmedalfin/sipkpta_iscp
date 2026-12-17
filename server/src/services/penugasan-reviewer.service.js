import { reconcileRegularSupervisor as reconcileIscpSupervisor } from './finalisasi-dispatch.service.js';
import { createNotifikasi } from './notifikasi.service.js';
import { createHash } from 'node:crypto';
import { authorizedProdiId } from './mahasiswa.service.js';
import { readPrivateDocument } from './data-diri.service.js';
import { serializable, transactionWithRetry } from './pengajuan-kp.service.js';
import { afterApplicationChange } from './realtime.service.js';
import { lockApplication } from './pengajuan-lock.service.js';
import { ensureReviewerPrivateStorage, extensionReviewerScope, reviewerApplicationScope, reviewerCandidateWhere, reviewerStageEnabled, reviewProposalIds } from './reviewer-stage.service.js';
import { lockLecturerAssignment, requireAssignmentPeriod } from './semester-quota.service.js';
import { resolveFinalisasiKpProdi } from './finalisasi-kp.service.js';
import { EXTENSION_APPLICATION, EXTENSION_STAGES } from './shared/perpanjangan-rules.service.js';

export class PenugasanReviewerKpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const PENUGASAN_REVIEWER_KP = Object.freeze({
  JENIS: 'REVIEWER',
  SUMBER: 'KAPRODI',
  AKTIF: 'AKTIF',
  NONAKTIF: 'NONAKTIF',
});
const { JENIS, SUMBER, AKTIF, NONAKTIF } = PENUGASAN_REVIEWER_KP;
const reviewerWhere = { jenis_penugasan: JENIS, status_penugasan: AKTIF };

function reviewerAssignmentTransaction(db, action, options = {}) {
  return transactionWithRetry(db, action, { ...options, isolationLevel: 'ReadCommitted' });
}

async function scope(prisma) {
  try { return await authorizedProdiId(prisma); }
  catch (error) {
    if (error?.code === 'PRODI_SCOPE_UNAVAILABLE') {
      throw new PenugasanReviewerKpError(403, error.code, error.message);
    }
    throw error;
  }
}

function applicationWhere(prodiId, stage = 'KP') {
  return { ...reviewerApplicationScope(stage), mahasiswa: { program_studi_id: prodiId } };
}

function assignmentSelect() {
  return { id: true, pengajuan_id: true, dosen_id: true, jenis_penugasan: true,
    status_penugasan: true, sumber_penugasan: true, asal_penugasan_id: true,
    ditetapkan_oleh_user_id: true, mulai_at: true, berakhir_at: true,
    alasan_perubahan: true, created_at: true,
    dosen: { select: { id: true, kode_dosen: true, nama_lengkap: true } } };
}

async function application(prisma, id, prodiId, stage) {
  const item = await prisma.pengajuan.findFirst({ where: { id, ...applicationWhere(prodiId, stage),
    ...(stage !== 'KP' ? { status_pengajuan: { not: 'DRAFT' }, diajukan_at: { not: null } } : {}) },
    select: { id: true, status_pengajuan: true, status_pengerjaan: true, diajukan_at: true,
      penyelesaian_tahap: { select: { id: true } } } });
  if (!item) throw new PenugasanReviewerKpError(404, 'APPLICATION_NOT_FOUND', 'Pengajuan tidak ditemukan.');
  return item;
}

function assignable(item, stage) {
  return ['DIAJUKAN', 'ACC'].includes(item.status_pengajuan) &&
    (stage === 'KP' || item.diajukan_at && !['SELESAI', 'DITUTUP'].includes(item.status_pengerjaan));
}

const lecturerSelect = { id: true, kode_dosen: true, nama_lengkap: true };

async function candidate(prisma, id, prodiId) {
  const dosen = await prisma.dosen.findFirst({ where: { id, ...reviewerCandidateWhere(prodiId) },
    select: { ...lecturerSelect, user_id: true, program_studi_id: true } });
  if (!dosen) throw new PenugasanReviewerKpError(422, 'INVALID_REVIEWER', 'Dosen bukan kandidat Reviewer aktif pada Prodi ini.');
  return dosen;
}

function pagination(query, total) {
  return { page: query.page, limit: query.limit, total,
    total_pages: Math.ceil(total / query.limit) };
}

export async function listApplicationsForReviewer(prisma, query) {
  const prodiId = await scope(prisma);
  const activeFilter = query.status_penugasan_reviewer === 'BELUM_ADA'
    ? { none: reviewerWhere } : { some: reviewerWhere };
  const where = { ...applicationWhere(prodiId, query.tahap), status_pengajuan: query.status_pengajuan || { not: 'DRAFT' },
    ...(query.periode ? { periode_akademik_id: query.periode } : {}),
    ...(query.status_penugasan_reviewer ? { penugasan_dosen: activeFilter } : {}),
    ...(query.q ? { OR: [
      { mahasiswa: { nim: { contains: query.q, mode: 'insensitive' } } },
      { mahasiswa: { nama_lengkap: { contains: query.q, mode: 'insensitive' } } },
      { versi_topik: { judul_penelitian: { contains: query.q, mode: 'insensitive' } } },
    ] } : {}),
  };
  const orderBy = query.sort === 'lama' ? [{ diajukan_at: 'asc' }, { id: 'asc' }]
    : [{ diajukan_at: 'desc' }, { id: 'desc' }];
  const [items, total] = await Promise.all([
    prisma.pengajuan.findMany({ where, orderBy, skip: (query.page - 1) * query.limit,
      take: query.limit, select: { id: true, status_pengajuan: true,
        status_pemeriksaan_berkas: true, status_pemeriksaan_akademik: true,
        diajukan_at: true, mahasiswa: { select: { nim: true, nama_lengkap: true } },
        periode_akademik: { select: { id: true, tahun_ajaran: true, semester: true } },
        versi_topik: { select: { judul_penelitian: true } },
        _count: { select: { penugasan_dosen: { where: reviewerWhere } } },
      } }),
    prisma.pengajuan.count({ where }),
  ]);
  return { items: items.map(({ _count, ...item }) => ({ ...item,
    jumlah_reviewer_aktif: _count.penugasan_dosen })), pagination: pagination(query, total) };
}

export async function getApplicationForReviewer(prisma, id, stage = 'KP') {
  const prodiId = await scope(prisma);
  await application(prisma, id, prodiId, stage);
  const proposals = stage !== 'KP' ? await reviewProposalIds(prisma, [id], stage) : [];
  const item = await prisma.pengajuan.findUnique({ where: { id }, select: {
    id: true, status_pengajuan: true, status_pemeriksaan_berkas: true,
    status_pemeriksaan_akademik: true, diajukan_at: true,
    mahasiswa: { select: { nim: true, nama_lengkap: true } },
    periode_akademik: { select: { id: true, tahun_ajaran: true, semester: true } },
    topik_penelitian: { select: { tema_penelitian: { select: { nama_tema: true } } } },
    versi_topik: { select: { id: true, nomor_versi: true, judul_penelitian: true,
      objek_penelitian: true, lokasi_penelitian: true } },
    usulan_pembimbing: { select: { id: true, nama_lengkap: true } },
    dokumen_pengajuan: { where: { is_terkini: true,
      ...(stage !== 'KP' ? { id: { in: proposals } }
        : { persyaratan_pengajuan: { jenis_dokumen: { kode_jenis: 'PROPOSAL_KP' } } }) },
    select: { id: true, nomor_versi: true, dokumen: { select: {
      nama_file_asli: true, mime_type: true, ukuran_bytes: true } } } },
    penugasan_dosen: { where: { jenis_penugasan: JENIS },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }], select: { ...assignmentSelect(),
        ...(stage !== 'KP' ? { review_proposal: { select: { riwayat_review: {
          orderBy: { putaran_ke: 'asc' }, select: { id: true, putaran_ke: true, hasil_review: true,
            dokumen_pengajuan_id: true, versi_topik_id: true, catatan_reviewer: true, reviewed_at: true },
        } } } } : {}),
      } },
  } });
  const history = stage !== 'KP' ? item.penugasan_dosen.map(({ review_proposal, ...assignment }) => ({
    ...assignment, riwayat_review: (review_proposal?.riwayat_review ?? []).map((review) => ({ ...review, id: String(review.id) })),
  })) : item.penugasan_dosen;
  return { ...item, penugasan_dosen: history, dokumen_pengajuan: item.dokumen_pengajuan.map((doc) => ({ ...doc,
    dokumen: { ...doc.dokumen, ukuran_bytes: Number(doc.dokumen.ukuran_bytes) } })),
  jumlah_reviewer_aktif: item.penugasan_dosen.filter((row) => row.status_penugasan === AKTIF).length };
}

export async function downloadApplicationProposalForReviewer(prisma, id, documentId, stage = 'KP') {
  const prodiId = await scope(prisma);
  await application(prisma, id, prodiId, stage);
  if (stage !== 'KP' && !(await reviewProposalIds(prisma, [id], stage)).includes(documentId)) {
    throw new PenugasanReviewerKpError(404, 'DOCUMENT_NOT_FOUND', 'Proposal ISCP terkini tidak ditemukan.');
  }
  const linked = await prisma.dokumenPengajuan.findFirst({ where: { id: documentId,
    pengajuan_id: id }, select: { dokumen: { select: {
      storage_key: true, nama_file_asli: true, mime_type: true } } } });
  if (!linked) throw new PenugasanReviewerKpError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');
  await ensureReviewerPrivateStorage(stage);
  try { return { bytes: await readPrivateDocument(linked.dokumen.storage_key),
    filename: linked.dokumen.nama_file_asli, mimeType: linked.dokumen.mime_type }; }
  catch (error) {
    if (error?.code === 'DOCUMENT_NOT_FOUND') {
      throw new PenugasanReviewerKpError(404, error.code, error.message);
    }
    throw error;
  }
}

export async function listReviewerCandidates(prisma, query) {
  const prodiId = await scope(prisma);
  if (query.pengajuan_id) await application(prisma, query.pengajuan_id, prodiId, query.tahap);
  const where = { ...reviewerCandidateWhere(prodiId),
    ...(query.tahap !== 'KP' && query.pengajuan_id
      ? { penugasan_dosen: { none: { ...reviewerWhere, pengajuan_id: query.pengajuan_id } } } : {}),
    ...(query.q ? { OR: [{ nama_lengkap: { contains: query.q, mode: 'insensitive' } },
      { kode_dosen: { contains: query.q, mode: 'insensitive' } }] } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.dosen.findMany({ where, orderBy: [{ nama_lengkap: 'asc' }, { id: 'asc' }],
      skip: (query.page - 1) * query.limit, take: query.limit,
      select: { id: true, kode_dosen: true, nama_lengkap: true,
        ...(query.pengajuan_id ? { penugasan_dosen: { where: {
          ...reviewerWhere, pengajuan_id: query.pengajuan_id,
        }, select: { pengajuan_id: true } } } : {}),
        _count: { select: { penugasan_dosen: { where: reviewerWhere } } },
      } }),
    prisma.dosen.count({ where }),
  ]);
  return { items: items.map(({ _count, penugasan_dosen, ...item }) => ({ ...item,
    jumlah_penugasan_reviewer_aktif: _count.penugasan_dosen,
    ...(query.pengajuan_id ? { sudah_ditugaskan: penugasan_dosen.length > 0 } : {}) })),
  pagination: pagination(query, total) };
}

export async function listApplicationReviewers(prisma, id, stage = 'KP') {
  const prodiId = await scope(prisma);
  await application(prisma, id, prodiId, stage);
  const items = await prisma.penugasanDosen.findMany({ where: { pengajuan_id: id,
    jenis_penugasan: JENIS }, orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
  select: assignmentSelect() });
  return { items, jumlah_reviewer_aktif: items.filter((row) => row.status_penugasan === AKTIF).length };
}

export async function listReviewerAssignments(prisma, query) {
  const prodiId = await scope(prisma);
  const where = { jenis_penugasan: JENIS,
    pengajuan: { ...applicationWhere(prodiId, query.tahap),
      ...(query.periode ? { periode_akademik_id: query.periode } : {}),
      ...(query.q ? { OR: [
        { mahasiswa: { nim: { contains: query.q, mode: 'insensitive' } } },
        { mahasiswa: { nama_lengkap: { contains: query.q, mode: 'insensitive' } } },
      ] } : {}) },
    ...(query.dosen_id ? { dosen_id: query.dosen_id } : {}),
    ...(query.status ? { status_penugasan: query.status } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.penugasanDosen.findMany({ where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip: (query.page - 1) * query.limit, take: query.limit,
      select: { ...assignmentSelect(), pengajuan: { select: { id: true,
        status_pengajuan: true, mahasiswa: { select: { nim: true, nama_lengkap: true } },
        periode_akademik: { select: { tahun_ajaran: true, semester: true } },
        versi_topik: { select: { judul_penelitian: true } },
      } } } }),
    prisma.penugasanDosen.count({ where }),
  ]);
  return { items, pagination: pagination(query, total) };
}

async function requireStageEnabled(tx, stage) {
  if (!(await reviewerStageEnabled(tx, stage))) {
    throw new PenugasanReviewerKpError(409, 'PROPOSAL_CONFIGURATION_UNAVAILABLE', 'Konfigurasi proposal tahap belum tersedia.');
  }
}

async function requireReviewerMutable(tx, id) {
  const assigned = await tx.penugasanDosen.findFirst({ where: {
    pengajuan_id: id, jenis_penugasan: 'PEMBIMBING', status_penugasan: AKTIF,
  }, select: { id: true } });
  if (assigned) throw new PenugasanReviewerKpError(409, 'APPLICATION_FINALIZED',
    'Pembimbing sudah ditetapkan; penugasan Reviewer terkunci.');
}

async function createAssignment(tx, id, dosen, actorUserId, stage, previous = null, reason = null, extension = false) {
  const application = await tx.pengajuan.findUniqueOrThrow({ where: { id }, select: { periode_akademik_id: true } });
  await lockLecturerAssignment(tx, JENIS, dosen.id);
  await requireAssignmentPeriod(tx, application.periode_akademik_id);
  await candidate(tx, dosen.id, dosen.program_studi_id);
  const created = await tx.penugasanDosen.create({ data: {
    pengajuan_id: id, dosen_id: dosen.id, jenis_penugasan: JENIS,
    sumber_penugasan: SUMBER, ditetapkan_oleh_user_id: actorUserId,
    ...(previous ? { asal_penugasan_id: previous.id } : {}),
  }, select: { id: true } });
  if (previous) await tx.auditLog.create({ data: { aktor_user_id: actorUserId,
    aksi: stage + '_REVIEWER_GANTI', entitas: 'PenugasanDosen', entitas_id: BigInt(created.id),
    data_sebelum: { penugasan_id: previous.id, dosen_id: previous.dosen_id },
    data_sesudah: { penugasan_id: created.id, dosen_id: dosen.id }, keterangan: reason,
  } });
  if (stage === 'KP' || extension) await createNotifikasi(tx, { kategori: extension ? 'PENUGASAN_REVIEWER_PERPANJANGAN' : 'PENUGASAN_REVIEWER_KP',
    judul: extension ? `Penugasan Reviewer Perpanjangan ${stage}` : 'Penugasan Reviewer KP',
    pesan: extension ? `Anda mendapat penugasan review proposal perpanjangan ${stage}.` : 'Anda mendapat penugasan review proposal KP.',
    route: `/reviewer/review-${stage.toLowerCase()}`, actorUserId, recipientIds: [dosen.user_id],
  });
  return created;
}

function clearReviewerDraft(tx, id) {
  return tx.drafPenugasanDosen.deleteMany({ where: { pengajuan_id: id, jenis_penugasan: JENIS } });
}

export async function reviewerDraftStates(db, ids, includeEmpty = false) {
  if (!ids.length) return new Map();
  const select = { id: true, pengajuan_id: true, dosen_id: true, dosen: { select: lecturerSelect } };
  const drafts = await db.drafPenugasanDosen.findMany({
    where: { pengajuan_id: { in: ids }, jenis_penugasan: JENIS },
    orderBy: { urutan: 'asc' }, select,
  });
  const states = new Map((includeEmpty ? ids : [...new Set(drafts.map((row) => row.pengajuan_id))])
    .map((id) => [id, { pilihan: [], aktif: [] }]));
  if (!states.size) return states;
  const active = await db.penugasanDosen.findMany({
    where: { pengajuan_id: { in: [...states.keys()] }, ...reviewerWhere },
    orderBy: { id: 'asc' }, select,
  });
  for (const row of drafts) states.get(row.pengajuan_id).pilihan.push(row);
  for (const row of active) states.get(row.pengajuan_id).aktif.push(row);
  for (const state of states.values()) {
    state.snapshot = createHash('sha256').update(JSON.stringify([
      state.pilihan.map((row) => row.id), state.aktif.map((row) => row.id),
    ])).digest('hex');
  }
  return states;
}

export async function recommendedReviewer(db, dosenId, prodiId) {
  if (!dosenId) return null;
  return db.dosen.findFirst({ where: { id: dosenId, ...reviewerCandidateWhere(prodiId) }, select: lecturerSelect });
}

async function lockedDraftState(tx, id, prodiId, stage, snapshot) {
  await lockApplication(tx, id);
  const item = await application(tx, id, prodiId, stage);
  await requireReviewerMutable(tx, id);
  if (!assignable(item, stage) || item.penyelesaian_tahap || ['SELESAI', 'DITUTUP'].includes(item.status_pengerjaan)) {
    throw new PenugasanReviewerKpError(409, 'APPLICATION_NOT_ASSIGNABLE', 'Pengajuan tidak dapat ditetapkan.');
  }
  const state = (await reviewerDraftStates(tx, [id], true)).get(id);
  if (state.snapshot !== snapshot) {
    throw new PenugasanReviewerKpError(409, 'STALE_REVIEWER_DRAFT',
      'Draf atau penugasan aktif telah berubah. Muat ulang pengajuan.');
  }
  return state;
}

export function saveReviewerDraft(db, id, input, actorUserId, stage) {
  return serializable(db, async (tx) => {
    const prodiId = await scope(tx);
    await requireStageEnabled(tx, stage);
    const state = await lockedDraftState(tx, id, prodiId, stage, input.snapshot);
    if (input.dosenIds.length && !(await reviewProposalIds(tx, [id], stage)).length) {
      throw new PenugasanReviewerKpError(409, 'PROPOSAL_UNAVAILABLE', 'Proposal terkini tidak tersedia.');
    }
    const activeIds = new Set(state.aktif.map((row) => row.dosen_id));
    const changed = input.dosenIds.length > 0 && (input.dosenIds.length !== activeIds.size ||
      input.dosenIds.some((dosenId) => !activeIds.has(dosenId)));
    if (changed) {
      for (const dosenId of input.dosenIds) await candidate(tx, dosenId, prodiId);
    }
    await clearReviewerDraft(tx, id);
    if (changed) {
      await tx.drafPenugasanDosen.createMany({ data: input.dosenIds.map((dosen_id, index) => ({
        pengajuan_id: id, jenis_penugasan: JENIS, dosen_id, urutan: index + 1, diubah_oleh_user_id: actorUserId,
      })) });
    }
    return (await reviewerDraftStates(tx, [id], true)).get(id);
  });
}

export function publishReviewerDrafts(db, items, reason, actorUserId, stage) {
  return afterApplicationChange(db, 'pengajuan.assignment.updated', () => reviewerAssignmentTransaction(db, async (tx) => {
    const prodiId = await scope(tx);
    await requireStageEnabled(tx, stage);
    const ids = [];
    for (const { id, snapshot } of [...items].sort((a, b) => a.id - b.id)) {
      try {
        const state = await lockedDraftState(tx, id, prodiId, stage, snapshot);
        if (!state.pilihan.length || !(await reviewProposalIds(tx, [id], stage)).length) {
          throw new PenugasanReviewerKpError(409, 'DRAFT_NOT_READY', 'Draf belum siap atau proposal terkini tidak tersedia.');
        }
        const desired = new Set(state.pilihan.map((row) => row.dosen_id));
        const current = new Set(state.aktif.map((row) => row.dosen_id));
        const removed = state.aktif.filter((row) => !desired.has(row.dosen_id));
        if (removed.length && !reason) {
          throw new PenugasanReviewerKpError(400, 'REPLACEMENT_REASON_REQUIRED', 'Isi alasan perubahan reviewer aktif.');
        }
        const candidates = [];
        for (const row of state.pilihan) candidates.push(await candidate(tx, row.dosen_id, prodiId));
        for (const row of removed) await endAssignment(tx, row, reason, actorUserId, stage);
        const added = candidates.filter((dosen) => !current.has(dosen.id));
        for (const [index, dosen] of added.entries()) {
          await createAssignment(tx, id, dosen, actorUserId, stage, removed[index], reason);
        }
        if (stage !== 'KP') await tx.pengajuan.update({ where: { id }, data: { updated_at: new Date() } });
        await clearReviewerDraft(tx, id);
        ids.push(id);
      } catch (error) {
        if (error instanceof PenugasanReviewerKpError) error.details = [{ pengajuan_id: id, code: error.code }];
        throw error;
      }
    }

    return { pengajuan_ids: ids, total: ids.length };
  }, { timeout: 60000 }), (result) => result.pengajuan_ids);
}

async function createAssignments(tx, applicationIds, dosenIds, actorUserId, prodiId, stage, extension = false) {
  await requireStageEnabled(tx, stage);
  const applicationScope = extension ? { ...extensionReviewerScope(stage), mahasiswa: { program_studi_id: prodiId } } :
    applicationWhere(prodiId, stage);
  const results = [];
  const errors = [];
  for (const id of applicationIds) {
    await lockApplication(tx, id);
    const item = await tx.pengajuan.findFirst({ where: { id, ...applicationScope },
      select: { id: true, status_pengajuan: true, status_pengerjaan: true, diajukan_at: true } });
    if (!item) errors.push({ pengajuan_id: id, code: 'APPLICATION_NOT_FOUND' });
    else if (extension ? item.status_pengajuan !== 'DIAJUKAN' || item.status_pengerjaan : !assignable(item, stage)) {
      errors.push({ pengajuan_id: id, code: 'APPLICATION_NOT_ASSIGNABLE' });
    }
    else {
      await requireReviewerMutable(tx, id);
      if ((stage !== 'KP' || extension) && !(await reviewProposalIds(tx, [id], stage)).length) {
        errors.push({ pengajuan_id: id, code: 'PROPOSAL_UNAVAILABLE' });
      }
    }
  }
  if (errors.length) throw new PenugasanReviewerKpError(422, 'INVALID_APPLICATIONS',
    'Satu atau lebih pengajuan tidak dapat ditugaskan.', errors);
  const candidates = new Map();
  for (const dosenId of dosenIds) candidates.set(dosenId, await candidate(tx, dosenId, prodiId));
  for (const id of applicationIds) {
    let createdForApplication = false;
    for (const dosenId of dosenIds) {
      const existing = await tx.penugasanDosen.findFirst({ where: { pengajuan_id: id,
        dosen_id: dosenId, ...reviewerWhere }, select: { id: true } });
      if (existing) {
        results.push({ pengajuan_id: id, dosen_id: dosenId,
          penugasan_id: existing.id, result: 'already_assigned' });
        continue;
      }
      const created = await createAssignment(tx, id, candidates.get(dosenId), actorUserId, stage, null, null, extension);
      createdForApplication = true;
      results.push({ pengajuan_id: id, dosen_id: dosenId,
        penugasan_id: created.id, result: 'created' });
    }
    if (createdForApplication) await clearReviewerDraft(tx, id);
    if ((stage !== 'KP' || extension) && createdForApplication) {
      await tx.pengajuan.update({ where: { id }, data: { updated_at: new Date() } });
    }
  }
  const additions = results.filter((row) => row.result === 'created');

  return { created: additions.length,
    already_assigned: results.filter((row) => row.result === 'already_assigned').length,
    items: results };
}

export function assignExtensionReviewers(prisma, actorUserId, id, dosenIds) {
  return reviewerAssignmentTransaction(prisma, async (tx) => {
    const prodiId = await resolveFinalisasiKpProdi(tx, actorUserId);
    const row = await tx.pengajuan.findFirst({ where: { id, jenis_pengajuan: EXTENSION_APPLICATION,
      tahap_akademik: { kode_tahap: { in: EXTENSION_STAGES } },
      diajukan_at: { not: null }, mahasiswa: { program_studi_id: prodiId } },
    select: { pilihan_topik: true, tahap_akademik: { select: { kode_tahap: true } } } });
    if (!row) throw new PenugasanReviewerKpError(404, 'APPLICATION_NOT_FOUND', 'Pengajuan perpanjangan tidak ditemukan.');
    if (row.pilihan_topik !== 'BARU') {
      throw new PenugasanReviewerKpError(409, 'REVIEW_NOT_REQUIRED', 'Jalur LANJUT menggunakan proposal historis.');
    }
    return createAssignments(tx, [id], [...new Set(dosenIds)].sort((a, b) => a - b),
      actorUserId, prodiId, row.tahap_akademik.kode_tahap, true);
  });
}

export function assignApplicationReviewers(prisma, id, dosenIds, actorUserId, stage = 'KP') {
  return afterApplicationChange(prisma, 'pengajuan.assignment.updated',
    () => assignReviewers(prisma, id, dosenIds, actorUserId, stage), (result) => result.created ? [id] : []);
}

export function assignReviewerBulk(prisma, ids, dosenId, actorUserId, stage = 'KP') {
  return afterApplicationChange(prisma, 'pengajuan.assignment.updated',
    () => assignBulk(prisma, ids, dosenId, actorUserId, stage),
    (result) => result.items.filter((item) => item.result === 'created').map((item) => item.pengajuan_id));
}

export function deactivateReviewerAssignment(prisma, id, reason, actorUserId, stage = 'KP') {
  return afterApplicationChange(prisma, 'pengajuan.assignment.updated',
    () => deactivateReviewer(prisma, id, reason, actorUserId, stage), async () => {
      const row = await prisma.penugasanDosen.findUnique({ where: { id }, select: { pengajuan_id: true } });
      return row ? [row.pengajuan_id] : [];
    });
}

export function replaceReviewerAssignment(prisma, id, newDosenId, reason, actorUserId, stage = 'KP') {
  return afterApplicationChange(prisma, 'pengajuan.assignment.updated',
    () => replaceReviewer(prisma, id, newDosenId, reason, actorUserId, stage), (result) => [result.pengajuan_id]);
}

async function assignReviewers(prisma, id, dosenIds, actorUserId, stage = 'KP') {
  return reviewerAssignmentTransaction(prisma, async (tx) => {
    const prodiId = await scope(tx);
    return createAssignments(tx, [id], dosenIds, actorUserId, prodiId, stage);
  });
}

async function assignBulk(prisma, ids, dosenId, actorUserId, stage = 'KP') {
  return reviewerAssignmentTransaction(prisma, async (tx) => {
    const prodiId = await scope(tx);
    return createAssignments(tx, [...ids].sort((a, b) => a - b), [dosenId], actorUserId, prodiId, stage);
  });
}

async function activeAssignment(tx, id, prodiId, stage) {
  const row = await tx.penugasanDosen.findFirst({ where: { id, ...reviewerWhere,
    pengajuan: applicationWhere(prodiId, stage) }, select: {
    id: true, pengajuan_id: true, dosen_id: true,
  } });
  if (!row) throw new PenugasanReviewerKpError(404, 'ASSIGNMENT_NOT_FOUND', 'Penugasan aktif tidak ditemukan.');
  return row;
}

async function endAssignment(tx, row, reason, actorUserId, stage) {
  const now = new Date();
  await tx.penugasanDosen.update({ where: { id: row.id }, data: {
    status_penugasan: NONAKTIF, berakhir_at: now, alasan_perubahan: reason,
  } });
  await tx.auditLog.create({ data: { aktor_user_id: actorUserId,
    aksi: stage + '_REVIEWER_NONAKTIF', entitas: 'PenugasanDosen', entitas_id: BigInt(row.id),
    data_sebelum: { status_penugasan: AKTIF, dosen_id: row.dosen_id },
    data_sesudah: { status_penugasan: NONAKTIF, berakhir_at: now.toISOString() },
    keterangan: reason,
  } });
}

async function deactivateReviewer(prisma, id, reason, actorUserId, stage = 'KP') {
  return serializable(prisma, async (tx) => {
    const prodiId = await scope(tx);
    const initial = await activeAssignment(tx, id, prodiId, stage);
    await lockApplication(tx, initial.pengajuan_id);
    await requireReviewerMutable(tx, initial.pengajuan_id);
    const row = await activeAssignment(tx, id, prodiId, stage);
    if (stage !== 'KP' && !assignable(await application(tx, row.pengajuan_id, prodiId, stage), stage)) {
      throw new PenugasanReviewerKpError(409, 'APPLICATION_NOT_ASSIGNABLE', 'Penugasan Reviewer ISCP sudah terkunci.');
    }
    await endAssignment(tx, row, reason, actorUserId, stage);
    await clearReviewerDraft(tx, row.pengajuan_id);
    if (stage !== 'KP') await tx.pengajuan.update({ where: { id: row.pengajuan_id }, data: { updated_at: new Date() } });
    if (stage === 'TA') await reconcileIscpSupervisor(tx, row.pengajuan_id, actorUserId, stage);
    return { id: row.id, status_penugasan: NONAKTIF };
  });
}

async function replaceReviewer(prisma, id, newDosenId, reason, actorUserId, stage = 'KP') {
  return reviewerAssignmentTransaction(prisma, async (tx) => {
    const prodiId = await scope(tx);
    const initial = await activeAssignment(tx, id, prodiId, stage);
    await lockApplication(tx, initial.pengajuan_id);
    await requireReviewerMutable(tx, initial.pengajuan_id);
    const row = await activeAssignment(tx, id, prodiId, stage);
    await requireStageEnabled(tx, stage);
    const item = await application(tx, row.pengajuan_id, prodiId, stage);
    if (!assignable(item, stage)) throw new PenugasanReviewerKpError(409, 'APPLICATION_NOT_ASSIGNABLE',
      'Pengajuan tidak menerima Reviewer baru.');
    if (stage !== 'KP' && !(await reviewProposalIds(tx, [row.pengajuan_id], stage)).length) {
      throw new PenugasanReviewerKpError(409, 'PROPOSAL_UNAVAILABLE', 'Proposal ISCP terkini tidak tersedia.');
    }
    if (row.dosen_id === newDosenId) throw new PenugasanReviewerKpError(409,
      'SAME_REVIEWER', 'Reviewer pengganti harus berbeda.');
    const reviewer = await candidate(tx, newDosenId, prodiId);
    const existing = await tx.penugasanDosen.findFirst({ where: {
      pengajuan_id: row.pengajuan_id, dosen_id: newDosenId, ...reviewerWhere,
    }, select: { id: true } });
    if (existing) throw new PenugasanReviewerKpError(409, 'REVIEWER_ALREADY_ASSIGNED',
      'Reviewer pengganti sudah aktif pada pengajuan ini.');
    await endAssignment(tx, row, reason, actorUserId, stage);
    const created = await createAssignment(tx, row.pengajuan_id, reviewer, actorUserId, stage, row, reason);

    await clearReviewerDraft(tx, row.pengajuan_id);
    if (stage !== 'KP') await tx.pengajuan.update({ where: { id: row.pengajuan_id }, data: { updated_at: new Date() } });
    return { penugasan_lama_id: row.id, penugasan_baru_id: created.id,
      pengajuan_id: row.pengajuan_id, dosen_id_baru: newDosenId };
  });
}
