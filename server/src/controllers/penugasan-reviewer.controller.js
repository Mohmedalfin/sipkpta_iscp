import { disabledReviewerWorkspace, WORKSPACE_STAGES } from '../services/kaprodi-workspace.service.js';
import {
  assignReviewerBulk, assignApplicationReviewers, deactivateReviewerAssignment,
  downloadApplicationProposalForReviewer, getApplicationForReviewer, listApplicationsForReviewer,
  listApplicationReviewers, listReviewerAssignments, listReviewerCandidates,
  replaceReviewerAssignment,
  publishReviewerDrafts, saveReviewerDraft,
  PENUGASAN_REVIEWER_KP,
} from '../services/penugasan-reviewer.service.js';

import { REVIEW_STAGES } from '../services/reviewer-stage.service.js';
import { listKaprodiReviewSchedules, saveKaprodiReviewSchedule } from '../services/konfigurasi-akademik.service.js';

function routeStage(request, workspace) {
  return workspace ? REVIEW_STAGES.includes(request.query.tahap) && request.query.tahap : 'KP';
}

function invalid(response) {
  response.status(400).json({ success: false,
    error: { code: 'VALIDATION_ERROR', message: 'Input penugasan tidak valid.' } });
}

function failure(error, response, next) {
  if (!Number.isInteger(error?.status) || typeof error?.code !== 'string') return next(error);
  response.status(error.status).json({ success: false,
    error: { code: error.code, message: error.message,
      ...(error.details ? { details: error.details } : {}) } });
}

function id(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed <= 2147483647 ? parsed : null;
}

function ids(value, limit) {
  if (!Array.isArray(value) || !value.length || value.length > limit ||
    value.some((item) => !Number.isSafeInteger(item) || item <= 0 || item > 2147483647) ||
    new Set(value).size !== value.length) return null;
  return value;
}

function body(value, keys) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    Object.keys(value).every((key) => keys.includes(key));
}

function reason(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= 2000 &&
    !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(trimmed) ? trimmed : null;
}

function query(request, kind, workspace = false) {
  const allowed = kind === 'applications'
    ? ['periode', 'status_pengajuan', 'status_penugasan_reviewer', 'q', 'page', 'limit', 'sort', 'tahap']
    : kind === 'candidates' ? ['q', 'page', 'limit', 'pengajuan_id', ...(workspace ? ['tahap'] : [])]
      : ['dosen_id', 'periode', 'status', 'q', 'page', 'limit', 'tahap'];
  const input = request.query;
  if (workspace && !routeStage(request, true)) return null;
  if (Object.keys(input).some((key) => !allowed.includes(key))) return null;
  const page = input.page === undefined ? 1 : id(input.page);
  const limit = input.limit === undefined ? 20 : id(input.limit);
  const q = input.q === undefined ? '' : input.q;
  if (!page || !limit || limit > 100 || typeof q !== 'string' || q.trim().length > 100 ||
    input.periode !== undefined && !id(input.periode) ||
    input.pengajuan_id !== undefined && !id(input.pengajuan_id) ||
    input.dosen_id !== undefined && !id(input.dosen_id) ||
    input.status_pengajuan !== undefined && !['DIAJUKAN', 'ACC', 'TIDAK_ACC'].includes(input.status_pengajuan) ||
    input.status_penugasan_reviewer !== undefined &&
      !['BELUM_ADA', 'SUDAH_ADA'].includes(input.status_penugasan_reviewer) ||
    input.status !== undefined && ![
      PENUGASAN_REVIEWER_KP.AKTIF, PENUGASAN_REVIEWER_KP.NONAKTIF,
    ].includes(input.status) ||
    input.tahap !== undefined && !WORKSPACE_STAGES.includes(input.tahap) ||
    input.sort !== undefined && !['baru', 'lama'].includes(input.sort)) return null;
  return { page, limit, tahap: input.tahap ?? 'KP', q: q.trim(), sort: input.sort || 'baru',
    periode: input.periode ? id(input.periode) : null,
    pengajuan_id: input.pengajuan_id ? id(input.pengajuan_id) : null,
    dosen_id: input.dosen_id ? id(input.dosen_id) : null,
    status_pengajuan: input.status_pengajuan || null,
    status_penugasan_reviewer: input.status_penugasan_reviewer || null,
    status: input.status || null };
}

function handler(prisma, service, parse, successStatus = 200) {
  return async (request, response, next) => {
    const args = parse(request, response);
    if (!args) return invalid(response);
    try { response.status(successStatus).json({ success: true,
      data: await service(prisma, ...args) }); }
    catch (error) { failure(error, response, next); }
  };
}

function stageAwareKpList(service) {
  return (prisma, parsed) => parsed.tahap === 'KP'
    ? service(prisma, parsed)
    : disabledReviewerWorkspace(prisma, parsed);
}

export function listProcessSchedulesController(prisma, process) {
  return handler(prisma, listKaprodiReviewSchedules, (request) => {
    const stage = routeStage(request, true);
    return stage ? [stage, process] : null;
  });
}

export function saveProcessScheduleController(prisma, process) {
  return handler(prisma, saveKaprodiReviewSchedule, (request) => {
    const stage = routeStage(request, true);
    const periodId = id(request.params.periodeId);
    return stage && periodId && body(request.body, ['tanggal_buka', 'tanggal_tutup', 'is_aktif'])
      ? [stage, periodId, request.body, request.auth.user.id, process] : null;
  });
}

const validSnapshot = (value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);

export function saveReviewerDraftController(prisma) {
  return handler(prisma, saveReviewerDraft, (request) => {
    const stage = routeStage(request, true);
    const applicationId = id(request.params.id);
    if (!stage || !applicationId || !body(request.body, ['dosen_ids', 'snapshot'])) return null;
    const { dosen_ids, snapshot } = request.body;
    const dosenIds = Array.isArray(dosen_ids) && !dosen_ids.length ? [] : ids(dosen_ids, 50);
    return dosenIds && validSnapshot(snapshot)
      ? [applicationId, { dosenIds, snapshot }, request.auth.user.id, stage] : null;
  });
}

export function publishReviewerDraftsController(prisma) {
  return handler(prisma, publishReviewerDrafts, (request) => {
    const stage = routeStage(request, true);
    if (!stage || !body(request.body, ['items', 'alasan'])) return null;
    const { items, alasan } = request.body;
    if (!Array.isArray(items) || !items.length || items.length > 100 ||
        items.some((item) => !body(item, ['id', 'snapshot']) || !validSnapshot(item.snapshot)) ||
        !ids(items.map((item) => item.id), 100) || alasan !== null && !reason(alasan)) return null;
    return [items, alasan === null ? null : reason(alasan), request.auth.user.id, stage];
  });
}

export function listApplicationsForReviewerController(prisma) {
  return handler(prisma, stageAwareKpList(listApplicationsForReviewer), (request) => {
    const parsed = query(request, 'applications');
    return parsed ? [parsed] : null;
  });
}

export function getApplicationForReviewerController(prisma) {
  return handler(prisma, getApplicationForReviewer, (request) => {
    const parsed = id(request.params.id);
    return parsed ? [parsed] : null;
  });
}

export function downloadApplicationProposalForReviewerController(prisma, workspace = false) {
  return async (request, response, next) => {
    const applicationId = id(request.params.id);
    const documentId = id(request.params.dokumenId);
    const stage = routeStage(request, workspace);
    if (!applicationId || !documentId || !stage) return invalid(response);
    try {
      const file = await downloadApplicationProposalForReviewer(prisma, applicationId, documentId, stage);
      response.set({ 'Content-Type': file.mimeType,
        'Content-Disposition': `attachment; filename="${file.filename.replace(/["\\\r\n]/g, '_')}"`,
        'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' });
      response.status(200).send(file.bytes);
    } catch (error) { failure(error, response, next); }
  };
}

export function listReviewerCandidatesController(prisma, workspace = false) {
  return handler(prisma, listReviewerCandidates, (request) => {
    const parsed = query(request, 'candidates', workspace);
    return parsed ? [parsed] : null;
  });
}

export function listApplicationReviewersController(prisma) {
  return handler(prisma, listApplicationReviewers, (request) => {
    const parsed = id(request.params.id);
    return parsed ? [parsed] : null;
  });
}

export function listReviewerAssignmentsController(prisma) {
  return handler(prisma, stageAwareKpList(listReviewerAssignments), (request) => {
    const parsed = query(request, 'assignments');
    return parsed ? [parsed] : null;
  });
}

export function assignApplicationReviewersController(prisma, workspace = false) {
  return handler(prisma, assignApplicationReviewers, (request) => {
    const applicationId = id(request.params.id);
    const dosenIds = body(request.body, ['dosen_ids']) && ids(request.body.dosen_ids, 20);
    const stage = routeStage(request, workspace);
    return applicationId && dosenIds && stage ? [applicationId, dosenIds, request.auth.user.id, stage] : null;
  });
}

export function assignReviewerBulkController(prisma, workspace = false) {
  return handler(prisma, assignReviewerBulk, (request) => {
    const applicationIds = body(request.body, ['pengajuan_ids', 'dosen_id']) &&
      ids(request.body.pengajuan_ids, 100);
    const dosenId = request.body?.dosen_id;
    const stage = routeStage(request, workspace);
    return applicationIds && stage && Number.isSafeInteger(dosenId) && dosenId > 0 && dosenId <= 2147483647
      ? [applicationIds, dosenId, request.auth.user.id, stage] : null;
  });
}

export function deactivateReviewerAssignmentController(prisma, workspace = false) {
  return handler(prisma, deactivateReviewerAssignment, (request) => {
    const assignmentId = id(request.params.id);
    const why = body(request.body, ['alasan']) && reason(request.body.alasan);
    const stage = routeStage(request, workspace);
    return assignmentId && why && stage ? [assignmentId, why, request.auth.user.id, stage] : null;
  });
}

export function replaceReviewerAssignmentController(prisma, workspace = false) {
  return handler(prisma, replaceReviewerAssignment, (request) => {
    const assignmentId = id(request.params.id);
    const why = body(request.body, ['dosen_id_baru', 'alasan']) && reason(request.body.alasan);
    const dosenId = request.body?.dosen_id_baru;
    const stage = routeStage(request, workspace);
    return assignmentId && why && stage && Number.isSafeInteger(dosenId) && dosenId > 0 && dosenId <= 2147483647
      ? [assignmentId, dosenId, why, request.auth.user.id, stage] : null;
  });
}
