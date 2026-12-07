import { lockSemesterQuota, requireAssignmentPeriod, requireAssignmentQuota } from '../semester-quota.service.js';
import { requireSupervisorDisposition, supervisorDispositionOpen } from '../konfigurasi-akademik.service.js';
import { PENUGASAN_PEMBIMBING_KP, assertNoSupervisorGuidance, requireSupervisorCandidate, resolveFinalisasiKpProdi, supervisorCandidateWhere } from '../finalisasi-kp.service.js';
import { REGULAR_SUPERVISOR_SOURCE, presentRegularFinalization, readRegularFinalization } from './finalisasi-readiness-core.service.js';
import { lockApplication } from '../pengajuan-lock.service.js';
import { RegularApplicationError } from './pengajuan-reguler-rules.service.js';
import { transactionWithRetry } from '../pengajuan-kp.service.js';
import { afterApplicationChange } from '../realtime.service.js';
const {
  JENIS,
  AKTIF,
  NONAKTIF
} = PENUGASAN_PEMBIMBING_KP;
const {
  WARISAN,
  KAPRODI
} = REGULAR_SUPERVISOR_SOURCE;
function conflict(code, message, details) {
  throw new RegularApplicationError(409, code, message, details);
}
function assertSubmitted(row, stage = 'ISCP') {
  if (!row?.diajukan_at || row.status_pengajuan === 'DRAFT') {
    throw new RegularApplicationError(404, 'APPLICATION_NOT_FOUND', `Pengajuan ${stage} tidak ditemukan.`);
  }
}
async function createSupervisor(tx, {
  id,
  dosenId,
  source,
  fromId = null,
  actorUserId,
  reason = null,
  now = new Date()
}, stage = 'ISCP') {
  let assignment;
  try {
    assignment = await tx.penugasanDosen.create({
      data: {
        pengajuan_id: id,
        dosen_id: dosenId,
        jenis_penugasan: JENIS,
        status_penugasan: AKTIF,
        sumber_penugasan: source,
        asal_penugasan_id: fromId,
        ditetapkan_oleh_user_id: source === WARISAN ? null : actorUserId,
        mulai_at: now
      },
      select: {
        id: true
      }
    });
  } catch (error) {
    if (error.code === 'P2002') conflict('SUPERVISOR_ALREADY_ASSIGNED', 'Pembimbing berubah bersamaan. Muat ulang pengajuan.', undefined);
    throw error;
  }
  const action = source === WARISAN ? 'WARISAN' : fromId ? 'GANTI' : 'TETAP';
  await tx.auditLog.create({
    data: {
      aktor_user_id: actorUserId,
      aksi: `${stage}_PEMBIMBING_` + action,
      entitas: 'PenugasanDosen',
      entitas_id: BigInt(assignment.id),
      data_sesudah: {
        pengajuan_id: id,
        penugasan_id: assignment.id,
        dosen_id: dosenId,
        sumber_penugasan: source,
        asal_penugasan_id: fromId
      },
      keterangan: reason
    }
  });
  // Make a waiting transaction under Serializable re-read assignment and readiness.
  await tx.pengajuan.update({
    where: {
      id
    },
    data: {
      updated_at: now
    }
  });
  await tx.drafPenugasanDosen.deleteMany({
    where: {
      pengajuan_id: id,
      jenis_penugasan: JENIS
    }
  });
  return assignment.id;
}
async function inheritIfReady(tx, row, actorUserId, publishedDraft = false, stage = 'ISCP') {
  if (row.status_finalisasi !== 'SIAP_DIWARISKAN') {
    if (row.pembimbing && !row.pembimbing_valid) {
      return {
        result: 'not_inherited',
        reason_code: 'PEMBIMBING_AKTIF_TIDAK_VALID',
        ...presentRegularFinalization(row)
      };
    }
    return {
      result: row.pembimbing ? 'already_assigned' : 'not_inherited',
      ...presentRegularFinalization(row)
    };
  }
  if (!(await supervisorDispositionOpen(tx, stage, row.periode_akademik_id))) {
    return {
      result: 'not_inherited',
      reason_code: 'SUPERVISOR_DISPOSITION_CLOSED',
      ...presentRegularFinalization(row)
    };
  }
  if (!publishedDraft && (await tx.drafPenugasanDosen.findFirst({
    where: {
      pengajuan_id: row.id,
      jenis_penugasan: JENIS
    },
    select: {
      id: true
    }
  }))) {
    return {
      result: 'not_inherited',
      reason_code: 'SUPERVISOR_DRAFT_PENDING',
      ...presentRegularFinalization(row)
    };
  }
  // The lecturer lock also orders this write against manual quota checks.
  await lockSemesterQuota(tx, 'PEMBIMBING', row.dosen_warisan_id);
  let eligibleLecturer;
  try {
    // Transaksi pemeriksaan dapat memakai Serializable. Kunci membership untuk mendeteksi snapshot yang sudah usang.
    [eligibleLecturer] = await tx.$queryRaw`SELECT ur.user_id FROM dosen d
      JOIN users u ON u.id = d.user_id
      JOIN user_roles ur ON ur.user_id = u.id
      JOIN roles r ON r.id = ur.role_id
      WHERE d.id = ${row.dosen_warisan_id} AND r.kode_peran = ${JENIS}
        AND d.status_data = 'AKTIF' AND u.status_akun = 'AKTIF'
      FOR KEY SHARE OF ur`;
  } catch (error) {
    if (error.code === 'P2010' && error.meta?.code === '40001') {
      conflict('CONCURRENT_UPDATE', 'Role Pembimbing berubah bersamaan. Silakan muat ulang dan coba lagi.');
    }
    throw error;
  }
  if (!eligibleLecturer) {
    const current = await readRegularFinalization(tx, row.id, undefined, stage);
    return { result: 'not_inherited', ...presentRegularFinalization(current) };
  }
  try {
    await requireAssignmentPeriod(tx, row.periode_akademik_id);
  } catch (error) {
    if (error.code !== 'QUOTA_PERIOD_CLOSED') throw error;
    return {
      result: 'not_inherited',
      reason_code: error.code,
      ...presentRegularFinalization(row)
    };
  }
  await createSupervisor(tx, {
    id: row.id,
    dosenId: row.dosen_warisan_id,
    source: WARISAN,
    fromId: row.asal_penugasan_kp_id,
    actorUserId
  }, stage);
  return {
    result: 'created',
    ...presentRegularFinalization(await readRegularFinalization(tx, row.id, undefined, stage))
  };
}

// For callers already holding the application lock inside an Admin or Reviewer transaction.
export async function reconcileRegularSupervisor(tx, id, actorUserId, stage = 'ISCP') {
  const row = await readRegularFinalization(tx, id, undefined, stage);
  assertSubmitted(row, stage);
  return inheritIfReady(tx, row, actorUserId, undefined, stage);
}
function withLockedApplication(db, actorUserId, id, action, stage = 'ISCP') {
  return afterApplicationChange(db, 'pengajuan.assignment.updated', () => transactionWithRetry(db, async tx => {
    const prodi = await resolveFinalisasiKpProdi(tx, actorUserId);
    await lockApplication(tx, id);
    const row = await readRegularFinalization(tx, id, prodi, stage);
    assertSubmitted(row, stage);
    return action(tx, row, prodi);
  }, {
    isolationLevel: 'ReadCommitted'
  }), result => ['created', 'replaced'].includes(result.result) ? [id] : []);
}
export function retryRegularInheritance(db, actorUserId, id, stage = 'ISCP') {
  return withLockedApplication(db, actorUserId, id, async (tx, row) => {
    if (row.status_finalisasi === 'SIAP_DIWARISKAN') await requireSupervisorDisposition(tx, stage, row.periode_akademik_id);
    return inheritIfReady(tx, row, actorUserId, undefined, stage);
  }, stage);
}
export function assignRegularSupervisorManually(db, actorUserId, id, input, stage = 'ISCP') {
  return withLockedApplication(db, actorUserId, id, (tx, row, prodi) => assignRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, stage), stage);
}
export async function assignRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, stage = 'ISCP') {
  const id = row.id;
  if (input.proposalId !== row.proposal_terkini_id || input.topicId !== row.versi_topik_id) {
    conflict('STALE_PROPOSAL', 'Versi proposal atau topik berubah.', undefined);
  }
  if (row.pembimbing?.sumber_penugasan === KAPRODI && !row.pembimbing.asal_penugasan_id && row.pembimbing.dosen_id === input.dosenId) {
    return {
      result: 'already_assigned',
      ...presentRegularFinalization(row)
    };
  }
  if (row.pembimbing) conflict('SUPERVISOR_ALREADY_ASSIGNED', `Pembimbing ${stage} sudah aktif. Gunakan penggantian.`, undefined);
  if (!row.is_ready) conflict('APPLICATION_NOT_READY', `Pengajuan ${stage} belum siap.`, {
    reasons: row.reasons
  });
  if (row.status_finalisasi !== 'PERLU_PENETAPAN_MANUAL') {
    conflict('INHERITANCE_AVAILABLE', `Pembimbing ${stage === 'TA' ? 'ISCP' : 'KP'} memenuhi syarat untuk diwariskan.`, undefined);
  }
  await requireSupervisorDisposition(tx, stage, row.periode_akademik_id);
  await requireSupervisorCandidate(tx, input.dosenId, prodi);
  await requireAssignmentQuota(tx, 'PEMBIMBING', id, input.dosenId);
  await requireSupervisorCandidate(tx, input.dosenId, prodi);
  await createSupervisor(tx, {
    id,
    dosenId: input.dosenId,
    source: KAPRODI,
    actorUserId,
    reason: input.reason
  }, stage);
  return {
    result: 'created',
    ...presentRegularFinalization(await readRegularFinalization(tx, id, prodi, stage))
  };
}
export function replaceRegularSupervisor(db, actorUserId, id, input, stage = 'ISCP') {
  return withLockedApplication(db, actorUserId, id, (tx, row, prodi) => replaceRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, stage), stage);
}
export async function replaceRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, stage = 'ISCP') {
  const id = row.id;
  const before = row.pembimbing;
  if (!before) conflict('SUPERVISOR_NOT_ASSIGNED', 'Pembimbing aktif tidak ditemukan.', undefined);
  if (before.penugasan_id !== input.expectedAssignmentId) {
    conflict('STALE_ASSIGNMENT', 'Penugasan Pembimbing telah berubah.', undefined);
  }
  if (before.dosen_id === input.dosenId) conflict('SAME_SUPERVISOR', 'Pembimbing pengganti harus berbeda.', undefined);
  await assertNoSupervisorGuidance(tx, id);
  if (!row.is_ready) conflict('APPLICATION_NOT_READY', `Pengajuan ${stage} tidak dapat diubah.`, {
    reasons: row.reasons
  });
  await requireSupervisorDisposition(tx, stage, row.periode_akademik_id);
  await requireSupervisorCandidate(tx, input.dosenId, prodi);
  await requireAssignmentQuota(tx, 'PEMBIMBING', id, input.dosenId);
  await requireSupervisorCandidate(tx, input.dosenId, prodi);
  const now = new Date();
  await tx.penugasanDosen.update({
    where: {
      id: before.penugasan_id
    },
    data: {
      status_penugasan: NONAKTIF,
      berakhir_at: now,
      alasan_perubahan: input.reason
    }
  });
  await createSupervisor(tx, {
    id,
    dosenId: input.dosenId,
    source: KAPRODI,
    fromId: before.penugasan_id,
    actorUserId,
    reason: input.reason,
    now
  }, stage);
  return {
    result: 'replaced',
    ...presentRegularFinalization(await readRegularFinalization(tx, id, prodi, stage))
  };
}
export async function publishRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, stage = 'ISCP') {
  assertSubmitted(row, stage);
  if (row.pembimbing) return replaceRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, stage);
  if (row.status_finalisasi === 'SIAP_DIWARISKAN' && row.dosen_warisan_id === input.dosenId) {
    await requireSupervisorDisposition(tx, stage, row.periode_akademik_id);
    return inheritIfReady(tx, row, actorUserId, true, stage);
  }
  return assignRegularSupervisorInTransaction(tx, row, prodi, actorUserId, input, stage);
}
export async function listRegularSupervisorCandidates(db, actorUserId, id, {
  q,
  page,
  limit
}, stage = 'ISCP') {
  const prodi = await resolveFinalisasiKpProdi(db, actorUserId);
  const row = await readRegularFinalization(db, id, prodi, stage);
  assertSubmitted(row, stage);
  const where = {
    ...supervisorCandidateWhere(prodi),
    ...(row.pembimbing ? {
      id: {
        not: row.pembimbing.dosen_id
      }
    } : {}),
    ...(q ? {
      OR: [{
        nama_lengkap: {
          contains: q,
          mode: 'insensitive'
        }
      }, {
        kode_dosen: {
          contains: q,
          mode: 'insensitive'
        }
      }]
    } : {})
  };
  const [items, total] = await Promise.all([db.dosen.findMany({
    where,
    orderBy: [{
      nama_lengkap: 'asc'
    }, {
      id: 'asc'
    }],
    skip: (page - 1) * limit,
    take: limit,
    select: {
      id: true,
      kode_dosen: true,
      nama_lengkap: true
    }
  }), db.dosen.count({
    where
  })]);
  return {
    items,
    pagination: {
      page,
      limit,
      total,
      total_pages: Math.ceil(total / limit)
    }
  };
}
