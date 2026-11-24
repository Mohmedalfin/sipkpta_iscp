import { publishApplicationChanges } from './realtime.service.js';
import { lockKpApplication } from './kp-application-lock.service.js';
import {
  KP_COMPLETED, KP_COMPLETION_HISTORY, completionReasonMessage,
  findCompletedApplication, findKpPrerequisite, lockKpCompletionRules, presentReadiness, readKpReadiness,
} from './penyelesaian-kp-readiness.service.js';

class CompletionError extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}

function checkIntegrity(row) {
  if (row?.reason !== 'DATA_PENYELESAIAN_TIDAK_KONSISTEN') return;
  console.error('Bukti penyelesaian tidak konsisten.', { tahap: row.tahap, pengajuan_id: row.id });
}

const inaccessible = () => new CompletionError(404, 'PENGAJUAN_TIDAK_DITEMUKAN', 'Pengajuan tidak ditemukan.');

export async function getKpCompletion(db, actor, id, stage = 'KP') {
  const [row] = await readKpReadiness(db, actor, [id], stage);
  if (!row) throw inaccessible();
  checkIntegrity(row);
  if (row.reason === 'DATA_PENYELESAIAN_TIDAK_KONSISTEN') {
    throw new CompletionError(409, row.reason, completionReasonMessage(row.reason));
  }
  return presentReadiness(row);
}

export async function getIscpPrerequisite(db, actor) {
  const id = await findKpPrerequisite(db, actor);
  return {
    is_prasyarat_kp_terpenuhi: id !== null,
    prasyarat: id === null ? null : { tahap: 'KP', pengajuan_id: id, status_penyelesaian: KP_COMPLETED },
    ...(id === null ? { reason_code: 'KP_BELUM_SELESAI' } : {}),
    next_stage: 'ISCP',
    note: 'Jadwal, dokumen, dan syarat pengajuan ISCP diperiksa terpisah.',
  };
}

export async function getTaPrerequisite(db, actor) {
  const completed = await findCompletedApplication(db, actor, 'ISCP');
  return {
    basic_prerequisite_met: Boolean(completed), penyelesaian_iscp_id: completed?.penyelesaian_id ?? null,
    pengajuan_iscp_id: completed?.id ?? null, ...(completed ? {} : { reason_code: 'ISCP_BELUM_SELESAI' }),
    next_stage: 'TA', note: 'Kelayakan akhir TA mengikuti aturan pengajuan TA saat tersedia.',
  };
}

function approvalProblem(id, row, actor) {
  if (!row) return { pengajuan_id: id, code: 'PENGAJUAN_TIDAK_DITEMUKAN' };
  checkIntegrity(row);
  if (row.status === 'SIAP_ACC' || (row.status === 'SUDAH_ACC' && row.pemberi_acc_id === actor.id)) return null;
  const code = row.status === 'SUDAH_ACC' ? 'PENYELESAIAN_AKTOR_BERBEDA' : row.reason;
  return { pengajuan_id: id, code,
    ...(code === 'MINIMAL_BIMBINGAN_BELUM_TERPENUHI'
      ? { tervalidasi: row.tervalidasi, minimal: row.minimal_bimbingan } : {}),
  };
}

function completionResult(row, proof, alreadyCompleted) {
  return {
    pengajuan_id: row.id, penyelesaian_id: proof.id, status: KP_COMPLETED, status_pengerjaan: KP_COMPLETED,
    disetujui_at: proof.disetujui_at,
    jumlah_bimbingan_saat_acc: proof.jumlah_bimbingan_saat_acc,
    minimal_bimbingan_saat_acc: proof.minimal_bimbingan_saat_acc,
    already_completed: alreadyCompleted,
  };
}

async function completeOne(tx, row, actor, note) {
  if (row.status === 'SUDAH_ACC') {
    return completionResult(row, { ...row, id: row.penyelesaian_id }, true);
  }

  const proof = await tx.penyelesaianTahap.create({ data: {
    pengajuan_id: row.id, aturan_penyelesaian_tahap_id: row.aturan_id,
    jumlah_bimbingan_saat_acc: row.tervalidasi, minimal_bimbingan_saat_acc: row.minimal_bimbingan,
    disetujui_oleh_user_id: actor.id, disetujui_at: new Date(), catatan_penyelesaian: note,
  } });
  const updated = await tx.pengajuan.updateMany({
    where: { id: row.id, status_pengajuan: 'ACC', status_pengerjaan: row.status_pengerjaan },
    data: { status_pengerjaan: KP_COMPLETED },
  });
  if (updated.count !== 1) {
    throw new CompletionError(409, 'STATUS_PENGERJAAN_TIDAK_VALID', 'Status pengerjaan berubah. Muat ulang data.');
  }
  await tx.riwayatStatusPengajuan.create({ data: {
    pengajuan_id: row.id, jenis_status: KP_COMPLETION_HISTORY, status_sebelum: row.status_pengerjaan,
    status_sesudah: KP_COMPLETED, diubah_oleh_user_id: actor.id, catatan: note,
  } });
  return completionResult(row, proof, false);
}

const stateConflicts = new Set([
  'DATA_PENYELESAIAN_TIDAK_KONSISTEN', 'STATUS_PENGERJAAN_TIDAK_VALID', 'PENYELESAIAN_AKTOR_BERBEDA',
]);

function rejectApproval(errors, bulk) {
  if (bulk) {
    throw new CompletionError(errors.some(({ code }) => stateConflicts.has(code)) ? 409 : 422,
      'BULK_ACC_NOT_ELIGIBLE', 'ACC massal dibatalkan. Semua data tetap seperti sebelum permintaan.',
      { processed_new: 0, errors });
  }
  const [error] = errors;
  if (error.code === 'PENGAJUAN_TIDAK_DITEMUKAN') throw inaccessible();
  throw new CompletionError(stateConflicts.has(error.code) ? 409 : 422, error.code,
    completionReasonMessage(error.code) ?? 'Pengajuan telah diselesaikan oleh pembimbing lain.', error);
}

export async function approveKpCompletion(db, actor, ids, note, { bulk = false, stage = 'KP' } = {}) {
  if (actor.role !== 'PEMBIMBING') {
    throw new CompletionError(403, 'FORBIDDEN', 'Hanya pembimbing aktif yang dapat memberi ACC penyelesaian.');
  }
  const sortedIds = [...ids].sort((a, b) => a - b);
  try {
    const result = await db.$transaction(async (tx) => {
      for (const id of sortedIds) await lockKpApplication(tx, id);
      const rules = await lockKpCompletionRules(tx, actor, sortedIds, stage);
      const rows = await readKpReadiness(tx, actor, sortedIds, stage);
      if (rows.some((row) => row.status === 'SIAP_ACC' && !rules.has(row.aturan_id))) {
        throw new CompletionError(409, 'CONCURRENT_UPDATE', 'Aturan penyelesaian berubah. Muat ulang dan coba lagi.',
          bulk ? { processed_new: 0, errors: [] } : undefined);
      }
      const byId = new Map(rows.map((row) => [row.id, row]));
      const errors = ids.map((id) => approvalProblem(id, byId.get(id), actor)).filter(Boolean);
      if (errors.length) rejectApproval(errors, bulk);

      const results = [];
      for (const id of ids) results.push(await completeOne(tx, byId.get(id), actor, note));
      if (!bulk) return results[0];
      const alreadyCompleted = results.filter((item) => item.already_completed).length;
      return { code: 'BULK_ACC_SUCCESS', requested: ids.length,
        processed_new: ids.length - alreadyCompleted, already_completed: alreadyCompleted, results };
    }, { isolationLevel: 'ReadCommitted', timeout: 15000 });
    if (stage === 'ISCP') {
      const changed = (bulk ? result.results : [result]).filter((item) => !item.already_completed);
      await publishApplicationChanges(db, changed.map((item) => item.pengajuan_id), 'bimbingan.updated');
    }
    return result;
  } catch (error) {
    if (['P2002', 'P2034'].includes(error.code)) {
      throw new CompletionError(409, 'CONCURRENT_UPDATE', 'Penyelesaian berubah bersamaan. Muat ulang dan coba lagi.',
        bulk ? { processed_new: 0, errors: [] } : undefined);
    }
    throw error;
  }
}
