import { createHash } from 'node:crypto';
import {
  FinalisasiKpError, assignKpSupervisorInTransaction, getKelayakanPenetapan,
  replaceKpSupervisorInTransaction, requireSupervisorCandidate, resolveFinalisasiKpProdi, scopedKpFinalization,
} from './finalisasi-kp.service.js';
import { publishRegularSupervisorInTransaction as publishIscpSupervisorInTransaction } from './finalisasi-dispatch.service.js';
import { readRegularFinalization as readIscpFinalization } from './finalisasi-dispatch.service.js';
import {
  SUPERVISOR_DISPOSITION, findProcessSchedules, requireSupervisorDisposition, scheduleStatus,
} from './konfigurasi-akademik.service.js';
import { lockApplication } from './pengajuan-lock.service.js';
import { serializable, transactionWithRetry } from './pengajuan-kp.service.js';
import { afterApplicationChange } from './realtime.service.js';
import { assignmentPeriodOpen } from './semester-quota.service.js';

const kind = 'PEMBIMBING';
const supervisorSelect = { id: true, dosen_id: true, pengajuan_id: true,
  dosen: { select: { id: true, nama_lengkap: true, kode_dosen: true } } };
const fail = (status, code, message) => { throw new FinalisasiKpError(status, code, message); };

export async function findSupervisorDrafts(db, ids) {
  if (!ids.length) return new Map();
  const rows = await db.drafPenugasanDosen.findMany({
    where: { pengajuan_id: { in: ids }, jenis_penugasan: kind }, select: supervisorSelect,
  });
  return new Map(rows.map((row) => [row.pengajuan_id, row]));
}

export async function supervisorDispositionPeriods(db, stage) {
  const now = new Date();
  const rows = await findProcessSchedules(db, SUPERVISOR_DISPOSITION, stage);
  return new Map(rows.map((row) => [row.periode_akademik_id, scheduleStatus(row, now)]));
}

function stateFor(row, draft) {
  const inherited = row.status_finalisasi === 'SIAP_DIWARISKAN';
  const active = row.pembimbing?.penugasan_id ?? null;
  const snapshot = createHash('sha256').update(JSON.stringify([
    row.id, draft?.id ?? null, active, row.proposal_terkini_id ?? null, row.versi_topik_id ?? null,
    inherited ? row.asal_penugasan_kp_id : null,
  ])).digest('hex');
  return { snapshot, pilihan: draft ?? null };
}

export function presentSupervisorDraft(row, draft, windows) {
  const state = stateFor(row, draft);
  const open = windows.get(row.periode_akademik_id) === 'DIBUKA';
  const inheritance = row.status_finalisasi === 'SIAP_DIWARISKAN';
  const periodOpen = !inheritance || assignmentPeriodOpen(row);
  return { ...state, jadwal_disposisi: windows.get(row.periode_akademik_id) ?? 'BELUM_DIKONFIGURASI',
    ...(inheritance && { alasan_warisan_tertunda: !open ? 'SUPERVISOR_DISPOSITION_CLOSED'
      : !periodOpen ? 'QUOTA_PERIOD_CLOSED' : draft ? 'SUPERVISOR_DRAFT_PENDING' : null }),
    siap_ditetapkan: Boolean(draft && open && periodOpen && canDraft(row) &&
      (!row.pembimbing || row.pembimbing.dosen_id !== draft.dosen_id)),
    dosen_warisan_id: row.status_finalisasi === 'SIAP_DIWARISKAN' ? row.dosen_warisan_id : null,
  };
}

function canDraft(row) {
  const closed = row.sudah_selesai || row.penyelesaian_tahap || ['SELESAI', 'DITUTUP'].includes(row.status_pengerjaan);
  const ready = row.pembimbing
    ? row.status_pengajuan === 'ACC' && !(row.sudah_ada_bimbingan || row.bimbingan?.length) &&
      (row.kode_tahap === 'KP' || row.is_ready)
    : ['SIAP_DITETAPKAN', 'PERLU_PENETAPAN_MANUAL', 'SIAP_DIWARISKAN'].includes(row.status_finalisasi);
  return ready && !closed;
}

async function lockedState(tx, id, stage, prodiId, snapshot) {
  await lockApplication(tx, id);
  const isIscp = stage !== 'KP';
  const item = isIscp ? await readIscpFinalization(tx, id, prodiId, stage)
    : await scopedKpFinalization(tx, id, prodiId);
  if (!item?.diajukan_at) fail(404, 'APPLICATION_NOT_FOUND', 'Pengajuan tidak ditemukan.');
  const readiness = isIscp ? item : getKelayakanPenetapan(item);
  const active = isIscp ? item.pembimbing : readiness.pembimbing && {
    penugasan_id: readiness.pembimbing.id, dosen_id: readiness.pembimbing.dosen_id,
  };
  const row = { ...item, kode_tahap: stage, pembimbing: active, status_finalisasi: readiness.status_finalisasi,
    proposal_terkini_id: isIscp ? item.proposal_terkini_id : readiness.proposal_terkini?.id,
    versi_topik_id: isIscp ? item.versi_topik_id : item.versi_topik?.id,
  };
  const { pilihan, snapshot: latest } = stateFor(row, (await findSupervisorDrafts(tx, [id])).get(id));
  if (latest !== snapshot) fail(409, 'STALE_SUPERVISOR_DRAFT', 'Pengajuan atau draf sudah berubah. Muat ulang.');
  return { item, row, pilihan };
}

function assertDraftable(row) {
  if (!canDraft(row)) {
    fail(409, 'APPLICATION_NOT_READY', 'Pengajuan belum siap untuk disposisi pembimbing.');
  }
}

export function saveSupervisorDraft(db, actorId, { id, stage, dosenId, snapshot }) {
  return serializable(db, async (tx) => {
    const prodiId = await resolveFinalisasiKpProdi(tx, actorId);
    const { row, pilihan } = await lockedState(tx, id, stage, prodiId, snapshot);
    if (dosenId !== null) {
      assertDraftable(row);
      if (row.status_finalisasi === 'SIAP_DIWARISKAN' && row.dosen_warisan_id !== dosenId) {
        fail(409, 'INHERITANCE_AVAILABLE', 'Gunakan pembimbing warisan yang memenuhi syarat.');
      }
      if (row.pembimbing?.dosen_id === dosenId) fail(409, 'SAME_SUPERVISOR', 'Pembimbing pengganti harus berbeda.');
      await requireSupervisorCandidate(tx, dosenId, prodiId);
    }
    const windows = await supervisorDispositionPeriods(tx, stage);
    if (pilihan?.dosen_id === dosenId) return presentSupervisorDraft(row, pilihan, windows);
    await tx.drafPenugasanDosen.deleteMany({ where: { pengajuan_id: id, jenis_penugasan: kind } });
    const draft = dosenId === null ? null : await tx.drafPenugasanDosen.create({
      data: { pengajuan_id: id, dosen_id: dosenId, jenis_penugasan: kind, urutan: 1, diubah_oleh_user_id: actorId },
      select: supervisorSelect,
    });
    return presentSupervisorDraft(row, draft, windows);
  });
}

export function publishSupervisorDrafts(db, actorId, { stage, items, reason }) {
  return afterApplicationChange(db, 'pengajuan.assignment.updated', () => transactionWithRetry(db, async (tx) => {
    const prodi = await resolveFinalisasiKpProdi(tx, actorId);
    const ids = [];
    for (const { id, snapshot } of [...items].sort((a, b) => a.id - b.id)) {
      try {
        const { item, row, pilihan } = await lockedState(tx, id, stage, prodi, snapshot);
        if (!pilihan) fail(409, 'DRAFT_NOT_READY', 'Draf pembimbing belum tersedia.');
        assertDraftable(row);
        await requireSupervisorDisposition(tx, stage, row.periode_akademik_id);
        if (row.pembimbing && !reason) fail(400, 'REPLACEMENT_REASON_REQUIRED', 'Isi alasan pergantian pembimbing.');
        if (stage !== 'KP') {
          const result = await publishIscpSupervisorInTransaction(tx, item, prodi, actorId, {
            dosenId: pilihan.dosen_id, reason, expectedAssignmentId: row.pembimbing?.penugasan_id,
            proposalId: row.proposal_terkini_id, topicId: row.versi_topik_id,
          }, stage);
          if (!['created', 'replaced'].includes(result.result)) {
            fail(409, result.reason_code ?? 'DRAFT_NOT_READY', 'Draf pembimbing tidak dapat ditetapkan.');
          }
        } else if (row.pembimbing) {
          await replaceKpSupervisorInTransaction(tx, actorId, prodi, item, pilihan.dosen_id, reason);
        } else {
          await assignKpSupervisorInTransaction(tx, actorId, prodi, item, pilihan.dosen_id, row.proposal_terkini_id);
        }
        ids.push(id);
      } catch (error) {
        if (Number.isInteger(error.status)) error.details = [{ pengajuan_id: id, code: error.code }];
        throw error;
      }
    }
    return { pengajuan_ids: ids, total: ids.length };
  }, { timeout: 60000, isolationLevel: 'ReadCommitted' }), (result) => result.pengajuan_ids);
}
