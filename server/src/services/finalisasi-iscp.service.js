import { requireSupervisorDisposition, supervisorDispositionOpen } from './konfigurasi-akademik.service.js';
import {
  PENUGASAN_PEMBIMBING_KP, assertNoSupervisorGuidance, requireSupervisorCandidate,
  resolveFinalisasiKpProdi, supervisorCandidateWhere,
} from './finalisasi-kp.service.js';
import { ISCP_SUPERVISOR_SOURCE, presentIscpFinalization, readIscpFinalization } from './finalisasi-iscp-readiness.service.js';
import { lockKpApplication } from './kp-application-lock.service.js';
import { IscpApplicationError } from './pengajuan-iscp-rules.service.js';
import { serializable } from './pengajuan-kp.service.js';
import { afterKpChange } from './realtime.service.js';

const { JENIS, AKTIF, NONAKTIF } = PENUGASAN_PEMBIMBING_KP;
const { WARISAN, KAPRODI } = ISCP_SUPERVISOR_SOURCE;

function conflict(code, message, details) {
  throw new IscpApplicationError(409, code, message, details);
}

function assertSubmitted(row) {
  if (!row?.diajukan_at || row.status_pengajuan === 'DRAFT') {
    throw new IscpApplicationError(404, 'APPLICATION_NOT_FOUND', 'Pengajuan ISCP tidak ditemukan.');
  }
}

async function createSupervisor(tx, { id, dosenId, source, fromId = null, actorUserId, reason = null, now = new Date() }) {
  let assignment;
  try {
    assignment = await tx.penugasanDosen.create({ data: {
      pengajuan_id: id, dosen_id: dosenId, jenis_penugasan: JENIS, status_penugasan: AKTIF,
      sumber_penugasan: source, asal_penugasan_id: fromId,
      ditetapkan_oleh_user_id: source === WARISAN ? null : actorUserId, mulai_at: now,
    }, select: { id: true } });
  } catch (error) {
    if (error.code === 'P2002') conflict('SUPERVISOR_ALREADY_ASSIGNED', 'Pembimbing berubah bersamaan. Muat ulang pengajuan.');
    throw error;
  }
  const action = source === WARISAN ? 'WARISAN' : fromId ? 'GANTI' : 'TETAP';
  await tx.auditLog.create({ data: {
    aktor_user_id: actorUserId, aksi: 'ISCP_PEMBIMBING_' + action,
    entitas: 'PenugasanDosen', entitas_id: BigInt(assignment.id),
    data_sesudah: { pengajuan_id: id, penugasan_id: assignment.id, dosen_id: dosenId,
      sumber_penugasan: source, asal_penugasan_id: fromId }, keterangan: reason,
  } });
  // Make a waiting transaction under Serializable re-read assignment and readiness.
  await tx.pengajuan.update({ where: { id }, data: { updated_at: now } });
  await tx.drafPenugasanDosen.deleteMany({ where: { pengajuan_id: id, jenis_penugasan: JENIS } });
  return assignment.id;
}

async function inheritIfReady(tx, row, actorUserId) {
  if (row.status_finalisasi !== 'SIAP_DIWARISKAN') {
    return { result: row.pembimbing ? 'already_assigned' : 'not_inherited', ...presentIscpFinalization(row) };
  }
  if (!(await supervisorDispositionOpen(tx, 'ISCP', row.periode_akademik_id))) {
    return { result: 'not_inherited', reason_code: 'SUPERVISOR_DISPOSITION_CLOSED', ...presentIscpFinalization(row) };
  }
  await createSupervisor(tx, { id: row.id, dosenId: row.dosen_warisan_id, source: WARISAN,
    fromId: row.asal_penugasan_kp_id, actorUserId });
  return { result: 'created', ...presentIscpFinalization(await readIscpFinalization(tx, row.id)) };
}

// For callers already holding the application lock inside an Admin or Reviewer transaction.
export async function reconcileIscpSupervisor(tx, id, actorUserId) {
  const row = await readIscpFinalization(tx, id);
  assertSubmitted(row);
  if (row.status_finalisasi === 'SIAP_DIWARISKAN' && await tx.drafPenugasanDosen.findFirst({
    where: { pengajuan_id: id, jenis_penugasan: JENIS }, select: { id: true },
  })) {
    return { result: 'not_inherited', reason_code: 'SUPERVISOR_DRAFT_PENDING', ...presentIscpFinalization(row) };
  }
  return inheritIfReady(tx, row, actorUserId);
}

function withLockedApplication(db, actorUserId, id, action) {
  return afterKpChange(db, 'pengajuan.assignment.updated', () => serializable(db, async (tx) => {
    const prodi = await resolveFinalisasiKpProdi(tx, actorUserId);
    await lockKpApplication(tx, id);
    const row = await readIscpFinalization(tx, id, prodi);
    assertSubmitted(row);
    return action(tx, row, prodi);
  }), (result) => ['created', 'replaced'].includes(result.result) ? [id] : []);
}

export function retryIscpInheritance(db, actorUserId, id) {
  return withLockedApplication(db, actorUserId, id, async (tx, row) => {
    if (row.status_finalisasi === 'SIAP_DIWARISKAN') await requireSupervisorDisposition(tx, 'ISCP', row.periode_akademik_id);
    return inheritIfReady(tx, row, actorUserId);
  });
}

export function assignIscpSupervisorManually(db, actorUserId, id, input) {
  return withLockedApplication(db, actorUserId, id, (tx, row, prodi) =>
    assignIscpSupervisorInTransaction(tx, row, prodi, actorUserId, input));
}

export async function assignIscpSupervisorInTransaction(tx, row, prodi, actorUserId, input) {
  const id = row.id;
  if (input.proposalId !== row.proposal_terkini_id || input.topicId !== row.versi_topik_id) {
    conflict('STALE_PROPOSAL', 'Versi proposal atau topik berubah.');
  }
  if (row.pembimbing?.sumber_penugasan === KAPRODI && !row.pembimbing.asal_penugasan_id &&
      row.pembimbing.dosen_id === input.dosenId) {
    return { result: 'already_assigned', ...presentIscpFinalization(row) };
  }
  if (row.pembimbing) conflict('SUPERVISOR_ALREADY_ASSIGNED', 'Pembimbing ISCP sudah aktif. Gunakan penggantian.');
  if (!row.is_ready) conflict('APPLICATION_NOT_READY', 'Pengajuan ISCP belum siap.', { reasons: row.reasons });
  if (row.status_finalisasi !== 'PERLU_PENETAPAN_MANUAL') {
    conflict('INHERITANCE_AVAILABLE', 'Pembimbing KP memenuhi syarat untuk diwariskan.');
  }
  await requireSupervisorDisposition(tx, 'ISCP', row.periode_akademik_id);
  await requireSupervisorCandidate(tx, input.dosenId, prodi);
  await createSupervisor(tx, { id, dosenId: input.dosenId, source: KAPRODI, actorUserId, reason: input.reason });
  return { result: 'created', ...presentIscpFinalization(await readIscpFinalization(tx, id, prodi)) };
}

export function replaceIscpSupervisor(db, actorUserId, id, input) {
  return withLockedApplication(db, actorUserId, id, (tx, row, prodi) =>
    replaceIscpSupervisorInTransaction(tx, row, prodi, actorUserId, input));
}

export async function replaceIscpSupervisorInTransaction(tx, row, prodi, actorUserId, input) {
  const id = row.id;
  const before = row.pembimbing;
  if (!before) conflict('SUPERVISOR_NOT_ASSIGNED', 'Pembimbing aktif tidak ditemukan.');
  if (before.penugasan_id !== input.expectedAssignmentId) {
    conflict('STALE_ASSIGNMENT', 'Penugasan Pembimbing telah berubah.');
  }
  if (before.dosen_id === input.dosenId) conflict('SAME_SUPERVISOR', 'Pembimbing pengganti harus berbeda.');
  await assertNoSupervisorGuidance(tx, id);
  if (!row.is_ready) conflict('APPLICATION_NOT_READY', 'Pengajuan ISCP tidak dapat diubah.', { reasons: row.reasons });
  await requireSupervisorDisposition(tx, 'ISCP', row.periode_akademik_id);
  await requireSupervisorCandidate(tx, input.dosenId, prodi);
  const now = new Date();
  await tx.penugasanDosen.update({ where: { id: before.penugasan_id }, data: {
    status_penugasan: NONAKTIF, berakhir_at: now, alasan_perubahan: input.reason,
  } });
  await createSupervisor(tx, { id, dosenId: input.dosenId, source: KAPRODI, fromId: before.penugasan_id,
    actorUserId, reason: input.reason, now });
  return { result: 'replaced', ...presentIscpFinalization(await readIscpFinalization(tx, id, prodi)) };
}

export async function publishIscpSupervisorInTransaction(tx, row, prodi, actorUserId, input) {
  assertSubmitted(row);
  if (row.pembimbing) return replaceIscpSupervisorInTransaction(tx, row, prodi, actorUserId, input);
  if (row.status_finalisasi === 'SIAP_DIWARISKAN' && row.dosen_warisan_id === input.dosenId) {
    await requireSupervisorDisposition(tx, 'ISCP', row.periode_akademik_id);
    return inheritIfReady(tx, row, actorUserId);
  }
  return assignIscpSupervisorInTransaction(tx, row, prodi, actorUserId, input);
}

export async function listIscpSupervisorCandidates(db, actorUserId, id, { q, page, limit }) {
  const prodi = await resolveFinalisasiKpProdi(db, actorUserId);
  const row = await readIscpFinalization(db, id, prodi);
  assertSubmitted(row);
  const where = { ...supervisorCandidateWhere(prodi),
    ...(row.pembimbing ? { id: { not: row.pembimbing.dosen_id } } : {}),
    ...(q ? { OR: [{ nama_lengkap: { contains: q, mode: 'insensitive' } },
      { kode_dosen: { contains: q, mode: 'insensitive' } }] } : {}),
  };
  const [items, total] = await Promise.all([
    db.dosen.findMany({ where, orderBy: [{ nama_lengkap: 'asc' }, { id: 'asc' }],
      skip: (page - 1) * limit, take: limit, select: { id: true, kode_dosen: true, nama_lengkap: true } }),
    db.dosen.count({ where }),
  ]);
  return { items, pagination: { page, limit, total, total_pages: Math.ceil(total / limit) } };
}
