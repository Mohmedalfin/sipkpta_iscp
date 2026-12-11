import { publishApplicationChanges } from '../realtime.service.js';
import { lockApplication } from '../pengajuan-lock.service.js';
import { TA_POLICY } from '../ta-policy.service.js';
import { COMPLETED, COMPLETION_HISTORY, completionReasonMessage, lockStageCompletionRules, presentReadiness, readStageReadiness } from './penyelesaian-readiness-core.service.js';
class CompletionError extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, {
      status,
      code,
      details
    });
  }
}
function checkIntegrity(row) {
  if (row?.reason !== 'DATA_PENYELESAIAN_TIDAK_KONSISTEN') return;
  console.error('Bukti penyelesaian tidak konsisten.', {
    tahap: row.tahap,
    pengajuan_id: row.id
  });
}
const inaccessible = () => new CompletionError(404, 'PENGAJUAN_TIDAK_DITEMUKAN', 'Pengajuan tidak ditemukan.');
export async function getStageCompletion(db, actor, id, stage = 'KP') {
  const [row] = await readStageReadiness(db, actor, [id], stage);
  if (!row) throw inaccessible();
  checkIntegrity(row);
  if (row.reason === 'DATA_PENYELESAIAN_TIDAK_KONSISTEN') {
    throw new CompletionError(409, row.reason, completionReasonMessage(row.reason));
  }
  return presentReadiness(row);
}
function approvalProblem(id, row, actor) {
  if (!row) return {
    pengajuan_id: id,
    code: 'PENGAJUAN_TIDAK_DITEMUKAN'
  };
  checkIntegrity(row);
  if (row.status === 'SIAP_ACC' || row.status === 'SUDAH_ACC' && row.pemberi_acc_id === actor.id) return null;
  const code = row.status === 'SUDAH_ACC' ? 'PENYELESAIAN_AKTOR_BERBEDA' : row.reason;
  return {
    pengajuan_id: id,
    code,
    ...(code === 'MINIMAL_BIMBINGAN_BELUM_TERPENUHI' ? {
      tervalidasi: row.tervalidasi,
      minimal: row.minimal_bimbingan
    } : {})
  };
}
function completionResult(row, proof, alreadyCompleted) {
  return {
    pengajuan_id: row.id,
    penyelesaian_id: proof.id,
    status: COMPLETED,
    status_pengerjaan: COMPLETED,
    disetujui_at: proof.disetujui_at,
    jumlah_bimbingan_saat_acc: proof.jumlah_bimbingan_saat_acc,
    minimal_bimbingan_saat_acc: proof.minimal_bimbingan_saat_acc,
    already_completed: alreadyCompleted
  };
}
async function completeOne(tx, row, actor, note) {
  if (row.status === 'SUDAH_ACC') {
    return completionResult(row, {
      ...row,
      id: row.penyelesaian_id
    }, true);
  }
  const proof = await tx.penyelesaianTahap.create({
    data: {
      pengajuan_id: row.id,
      aturan_penyelesaian_tahap_id: row.aturan_id,
      jumlah_bimbingan_saat_acc: row.tervalidasi,
      minimal_bimbingan_saat_acc: row.minimal_bimbingan,
      disetujui_oleh_user_id: actor.id,
      disetujui_at: new Date(),
      catatan_penyelesaian: note
    }
  });
  const updated = await tx.pengajuan.updateMany({
    where: {
      id: row.id,
      status_pengajuan: 'ACC',
      status_pengerjaan: row.status_pengerjaan
    },
    data: {
      status_pengerjaan: COMPLETED
    }
  });
  if (updated.count !== 1) {
    throw new CompletionError(409, 'STATUS_PENGERJAAN_TIDAK_VALID', 'Status pengerjaan berubah. Muat ulang data.');
  }
  await tx.riwayatStatusPengajuan.create({
    data: {
      pengajuan_id: row.id,
      jenis_status: COMPLETION_HISTORY,
      status_sebelum: row.status_pengerjaan,
      status_sesudah: COMPLETED,
      diubah_oleh_user_id: actor.id,
      catatan: note
    }
  });
  return completionResult(row, proof, false);
}
const stateConflicts = new Set(['DATA_PENYELESAIAN_TIDAK_KONSISTEN', 'STATUS_PENGERJAAN_TIDAK_VALID', 'PENYELESAIAN_AKTOR_BERBEDA']);
function rejectApproval(errors, bulk) {
  if (bulk) {
    throw new CompletionError(errors.some(({
      code
    }) => stateConflicts.has(code)) ? 409 : 422, 'BULK_ACC_NOT_ELIGIBLE', 'ACC massal dibatalkan. Semua data tetap seperti sebelum permintaan.', {
      processed_new: 0,
      errors
    });
  }
  const [error] = errors;
  if (error.code === 'PENGAJUAN_TIDAK_DITEMUKAN') throw inaccessible();
  throw new CompletionError(stateConflicts.has(error.code) ? 409 : 422, error.code, completionReasonMessage(error.code) ?? 'Pengajuan telah diselesaikan oleh pembimbing lain.', error);
}
async function ensureTaRuleReferences(tx, rows, actorId) {
  const missing = rows.filter(row => row.status === 'SIAP_ACC' && row.aturan_id === null);
  if (!missing.length) return;

  const stageId = missing[0].tahap_akademik_id;
  const periods = [...new Set(missing.map(row => row.periode_akademik_id))].sort((a, b) => a - b);
  // Bukti ACC membutuhkan FK aturan per periode, meski minimum TA tetap berasal dari kebijakan.
  await tx.aturanPenyelesaianTahap.createMany({
    data: periods.map(period => ({
      tahap_akademik_id: stageId,
      periode_akademik_id: period,
      minimal_bimbingan: TA_POLICY.minimumGuidanceSessions,
      ditetapkan_oleh_user_id: actorId,
    })),
    skipDuplicates: true,
  });
  const rules = await tx.aturanPenyelesaianTahap.findMany({
    where: { tahap_akademik_id: stageId, periode_akademik_id: { in: periods } },
    select: { id: true, periode_akademik_id: true },
  });
  const ruleIds = new Map(rules.map(rule => [rule.periode_akademik_id, rule.id]));
  for (const row of missing) row.aturan_id = ruleIds.get(row.periode_akademik_id);
}

export async function approveStageCompletion(db, actor, ids, note, {
  bulk = false,
  stage = 'KP'
} = {}) {
  if (actor.role !== 'PEMBIMBING') {
    throw new CompletionError(403, 'FORBIDDEN', 'Hanya pembimbing aktif yang dapat memberi ACC penyelesaian.');
  }
  const sortedIds = [...ids].sort((a, b) => a - b);
  try {
    const result = await db.$transaction(async tx => {
      for (const id of sortedIds) await lockApplication(tx, id);
      const fixedMinimum = stage === TA_POLICY.stage;
      const rules = fixedMinimum ? null : await lockStageCompletionRules(tx, actor, sortedIds, stage);
      const rows = await readStageReadiness(tx, actor, sortedIds, stage);
      if (rules && rows.some(row => row.status === 'SIAP_ACC' && !rules.has(row.aturan_id))) {
        throw new CompletionError(409, 'CONCURRENT_UPDATE', 'Aturan penyelesaian berubah. Muat ulang dan coba lagi.', bulk ? {
          processed_new: 0,
          errors: []
        } : undefined);
      }
      const byId = new Map(rows.map(row => [row.id, row]));
      const errors = ids.map(id => approvalProblem(id, byId.get(id), actor)).filter(Boolean);
      if (errors.length) rejectApproval(errors, bulk);
      if (fixedMinimum) await ensureTaRuleReferences(tx, rows, actor.id);
      const results = [];
      for (const id of ids) results.push(await completeOne(tx, byId.get(id), actor, note));
      if (!bulk) return results[0];
      const alreadyCompleted = results.filter(item => item.already_completed).length;
      return {
        code: 'BULK_ACC_SUCCESS',
        requested: ids.length,
        processed_new: ids.length - alreadyCompleted,
        already_completed: alreadyCompleted,
        results
      };
    }, {
      isolationLevel: 'ReadCommitted',
      timeout: 15000
    });
    const changed = (bulk ? result.results : [result]).filter(item => !item.already_completed);
    await publishApplicationChanges(db, changed.map(item => item.pengajuan_id), 'bimbingan.updated');
    return result;
  } catch (error) {
    if (['P2002', 'P2034'].includes(error.code)) {
      throw new CompletionError(409, 'CONCURRENT_UPDATE', 'Penyelesaian berubah bersamaan. Muat ulang dan coba lagi.', bulk ? {
        processed_new: 0,
        errors: []
      } : undefined);
    }
    throw error;
  }
}
