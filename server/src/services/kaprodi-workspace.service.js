import { authorizedProdiId } from './mahasiswa.service.js';
import { getApplicationForReviewer, recommendedReviewer, reviewerDraftStates } from './penugasan-reviewer.service.js';
import { getFinalisasiKp, resolveFinalisasiKpProdi } from './finalisasi-kp.service.js';
import { REGULAR_FINALIZATION_STATUSES as ISCP_FINALIZATION_STATUSES, presentRegularFinalization as presentIscpFinalization } from './shared/finalisasi-readiness-core.service.js';
import { queryKaprodiWorkspace } from './kaprodi-workspace-query.service.js';
import { reviewerApplicationScope, reviewerStageEnabled } from './reviewer-stage.service.js';
import { findSupervisorDrafts, presentSupervisorDraft, supervisorDispositionPeriods } from './disposisi-pembimbing.service.js';

export const WORKSPACE_STAGES = Object.freeze(['KP', 'ISCP', 'TA']);
export const REVIEWER_STATUSES = Object.freeze(['BELUM_DITUGASKAN', 'DALAM_REVIEW', 'REVIEW_SELESAI']);
export const SUPERVISOR_STATUSES = Object.freeze(['BELUM_SIAP', 'SIAP_DITETAPKAN', 'SUDAH_DITETAPKAN']);

const notFound = () => Object.assign(new Error('Pengajuan tidak ditemukan.'), {
  status: 404, code: 'APPLICATION_NOT_FOUND',
});

async function stageInfo(db, tahap, workspace, legacyDisabled = false) {
  const enabled = tahap === 'KP' || !legacyDisabled && await reviewerStageEnabled(db, tahap);
  return {
    tahap, feature_enabled: enabled, total_is_authoritative: enabled,
    ...(enabled ? {} : { feature_reason: 'Modul penugasan ' + tahap + ' belum diaktifkan.' }),
    capabilities: {
      can_assign_reviewer: enabled && workspace === 'reviewer',
      can_assign_pembimbing_manually: enabled && workspace === 'pembimbing',
      can_inherit_pembimbing: enabled && workspace === 'pembimbing' && tahap !== 'KP',
    },
  };
}

function pagination({ page, limit }, total) {
  return { page, limit, total, total_pages: Math.ceil(total / limit) };
}

export async function disabledReviewerWorkspace(db, query) {
  await authorizedProdiId(db);
  return { ...await stageInfo(db, query.tahap, 'reviewer', true), items: [], pagination: pagination(query, 0) };
}

function scope(db, workspace, actorId) {
  return workspace === 'reviewer' ? authorizedProdiId(db) : resolveFinalisasiKpProdi(db, actorId);
}

async function assertVisibleApplication(db, prodiId, id, tahap) {
  const item = await db.pengajuan.findFirst({ where: { id, ...reviewerApplicationScope(tahap),
    status_pengajuan: { not: 'DRAFT' }, ...(tahap !== 'KP' ? { diajukan_at: { not: null } } : {}),
    mahasiswa: { program_studi_id: prodiId } }, select: { id: true } });
  if (!item) throw notFound();
}

function presentRow(row, workspace) {
  const isIscp = row.kode_tahap !== 'KP';
  const hasSupervisor = Boolean(row.pembimbing);
  const isClosed = row.sudah_selesai || ['SELESAI', 'DITUTUP'].includes(row.status_pengerjaan);
  const canAssignReviewer = workspace === 'reviewer' && !hasSupervisor && !isClosed &&
    ['DIAJUKAN', 'ACC'].includes(row.status_pengajuan) &&
    (row.kode_tahap === 'KP' || Boolean(row.proposal_terkini_id));
  const canAssignSupervisor = workspace === 'pembimbing' && !isClosed &&
    row.status_finalisasi === (isIscp ? 'PERLU_PENETAPAN_MANUAL' : 'SIAP_DITETAPKAN');
  const canReplace = workspace === 'pembimbing' && hasSupervisor && !row.sudah_ada_bimbingan && !isClosed &&
    row.status_pengajuan === 'ACC' && (!isIscp || row.is_ready);
  const reasons = isIscp && workspace === 'pembimbing' ? [...row.reasons] : [];
  if (workspace === 'reviewer' && hasSupervisor) reasons.push('APPLICATION_FINALIZED');
  if (workspace === 'pembimbing' && row.sudah_ada_bimbingan) reasons.push('SUPERVISION_STARTED');
  if (isClosed && !reasons.includes('APPLICATION_CLOSED')) reasons.push('APPLICATION_CLOSED');
  if (workspace === 'reviewer' && !canAssignReviewer && !reasons.length) reasons.push('APPLICATION_NOT_ASSIGNABLE');
  if (workspace === 'pembimbing' && !canAssignSupervisor && !canReplace && !reasons.length &&
      row.status_finalisasi !== 'SIAP_DIWARISKAN') {
    reasons.push('APPLICATION_NOT_READY');
  }

  return {
    id: row.id, pengajuan_id: row.id, kode_tahap: row.kode_tahap,
    nomor_pengajuan: row.nomor_pengajuan, mahasiswa: row.mahasiswa,
    periode_akademik_id: row.periode_akademik_id, periode_akademik: row.periode_akademik,
    judul_terkini: row.judul_terkini, versi_topik_id: row.versi_topik_id,
    proposal_terkini_id: row.proposal_terkini_id,
    diajukan_at: row.diajukan_at === null ? null : new Date(row.diajukan_at).toISOString(),
    status_pengajuan: row.status_pengajuan, status_pengerjaan: row.status_pengerjaan,
    status_pemeriksaan_berkas: row.status_pemeriksaan_berkas,
    status_pemeriksaan_akademik: row.status_pemeriksaan_akademik,
    status_review: row.status_review, status_finalisasi: row.status_finalisasi,
    jumlah_reviewer_aktif: row.jumlah_reviewer_aktif,
    jumlah_reviewer_layak_terkini: isIscp ? row.jumlah_layak_versi_terkini : row.jumlah_reviewer_layak_terkini,
    pembimbing: row.pembimbing, sudah_ada_bimbingan: row.sudah_ada_bimbingan,
    status_bimbingan: row.sudah_ada_bimbingan ? 'SUDAH_DIMULAI' : 'BELUM_DIMULAI',
    can_assign_reviewer: canAssignReviewer, can_assign_pembimbing_manually: canAssignSupervisor,
    can_replace_pembimbing: canReplace, alasan_aksi_tidak_tersedia: reasons,
    ...(isIscp ? { ...presentIscpFinalization(row), pilihan_topik: row.pilihan_topik,
      can_retry_inheritance: workspace === 'pembimbing' && row.status_finalisasi === 'SIAP_DIWARISKAN' } : {}),
  };
}

export async function listKaprodiWorkspace(db, workspace, actorId, query) {
  const prodiId = await scope(db, workspace, actorId);
  const feature = await stageInfo(db, query.tahap, workspace);
  if (!feature.feature_enabled) return { ...feature, items: [], pagination: pagination(query, 0) };
  if (query.pengajuan_id) await assertVisibleApplication(db, prodiId, query.pengajuan_id, query.tahap);

  const windows = workspace === 'pembimbing' ? await supervisorDispositionPeriods(db, query.tahap) : null;
  const { items, total, counts, approved } = await queryKaprodiWorkspace(db, prodiId, query, workspace, windows);
  const drafts = workspace === 'reviewer' ? await reviewerDraftStates(db, items.map((row) => row.id)) : null;
  const supervisorDrafts = windows ? await findSupervisorDrafts(db, items.map((row) => row.id)) : null;
  const statuses = workspace === 'reviewer' ? REVIEWER_STATUSES
    : query.tahap !== 'KP' ? ISCP_FINALIZATION_STATUSES : SUPERVISOR_STATUSES;
  const summary = Object.fromEntries(statuses.map((status) => [status, counts[status] ?? 0]));
  if (workspace === 'reviewer') summary.ACC = approved;
  return { ...feature, items: items.map((row) => ({
    ...presentRow(row, workspace), ...(drafts ? { draf_reviewer: drafts.get(row.id) ?? null }
      : { draf_pembimbing: presentSupervisorDraft(row, supervisorDrafts.get(row.id), windows) }),
  })),
    pagination: pagination(query, total),
    summary,
  };
}

async function supervisorHistory(db, id) {
  return db.penugasanDosen.findMany({
    where: { pengajuan_id: id, jenis_penugasan: 'PEMBIMBING' },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { id: true, dosen_id: true, status_penugasan: true, sumber_penugasan: true,
      asal_penugasan_id: true, mulai_at: true, berakhir_at: true, alasan_perubahan: true,
      dosen: { select: { id: true, nama_lengkap: true, kode_dosen: true } } },
  });
}

async function reviewerResults(db, id, row, history) {
  if (!row.proposal_terkini_id || !row.versi_topik_id) {
    return history.filter((item) => item.status_penugasan === 'AKTIF').map(({ id: assignmentId }) => ({
      penugasan_id: assignmentId, hasil_versi_terkini: 'BELUM_DIREVIEW', reviewed_at: null,
    }));
  }
  const assignments = await db.penugasanDosen.findMany({
    where: { pengajuan_id: id, jenis_penugasan: 'REVIEWER', status_penugasan: 'AKTIF' },
    select: { id: true, review_proposal: { select: { riwayat_review: {
      where: { dokumen_pengajuan_id: row.proposal_terkini_id, versi_topik_id: row.versi_topik_id },
      orderBy: [{ putaran_ke: 'desc' }, { id: 'desc' }], take: 1,
      select: { hasil_review: true, reviewed_at: true },
    } } } },
  });
  return assignments.map((assignment) => {
    const latest = assignment.review_proposal?.riwayat_review[0];
    return { penugasan_id: assignment.id, hasil_versi_terkini: latest?.hasil_review ?? 'BELUM_DIREVIEW',
      reviewed_at: latest?.reviewed_at ?? null };
  });
}

export async function getKaprodiWorkspaceApplication(db, workspace, actorId, tahap, id) {
  const prodiId = await scope(db, workspace, actorId);
  const feature = await stageInfo(db, tahap, workspace);
  if (!feature.feature_enabled) return { ...feature, item: null };
  const { items } = await queryKaprodiWorkspace(db, prodiId, {
    tahap, pengajuan_id: id, page: 1, limit: 1, sort: 'baru',
  }, workspace);
  const [row] = items;
  if (!row) throw notFound();

  if (workspace === 'reviewer') {
    const detail = await getApplicationForReviewer(db, id, tahap);
    const [reviewer, states, reviewer_rekomendasi] = await Promise.all([
      reviewerResults(db, id, row, detail.penugasan_dosen),
      reviewerDraftStates(db, [id], true),
      recommendedReviewer(db, detail.usulan_pembimbing?.id, prodiId),
    ]);
    return { ...feature, item: { ...detail, ...presentRow(row, workspace), reviewer,
      draf_reviewer: states.get(id), reviewer_rekomendasi } };
  }
  const [riwayat_pembimbing, drafts, windows, pembimbing_warisan] = await Promise.all([
    supervisorHistory(db, id), findSupervisorDrafts(db, [id]), supervisorDispositionPeriods(db, tahap),
    row.status_finalisasi === 'SIAP_DIWARISKAN' ? db.dosen.findUnique({ where: { id: row.dosen_warisan_id },
      select: { id: true, nama_lengkap: true, kode_dosen: true } }) : null,
  ]);
  const draf_pembimbing = presentSupervisorDraft(row, drafts.get(id), windows);
  if (tahap !== 'KP') return { ...feature, item: { ...presentRow(row, workspace), riwayat_pembimbing,
    draf_pembimbing, pembimbing_warisan } };
  const detail = await getFinalisasiKp(db, actorId, id);
  return { ...feature, item: { ...detail, ...presentRow(row, workspace),
    mahasiswa: { ...row.mahasiswa, ...detail.mahasiswa },
    pembimbing: row.pembimbing ? { ...detail.pembimbing, ...row.pembimbing } : null,
    riwayat_pembimbing, draf_pembimbing,
  } };
}
