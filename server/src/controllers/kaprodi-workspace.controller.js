import {
  WORKSPACE_STAGES, REVIEWER_STATUSES, SUPERVISOR_STATUSES,
  listKaprodiWorkspace, getKaprodiWorkspaceApplication,
} from '../services/kaprodi-workspace.service.js';
import { REGULAR_FINALIZATION_STATUSES as ISCP_FINALIZATION_STATUSES } from '../services/shared/finalisasi-readiness-core.service.js';
import { publishSupervisorDrafts, saveSupervisorDraft } from '../services/disposisi-pembimbing.service.js';
import { REVIEW_STAGES } from '../services/reviewer-stage.service.js';
import { REVIEWER_QUOTA_SCOPES, getReviewerQuotaAssignments, listReviewerQuotas, saveReviewerQuota } from '../services/kuota-reviewer.service.js';
import {
  KUOTA_SCOPES, QUOTA_PAGE_SIZE, getSupervisorGuidance, listQuotaPeriods, listSupervisorQuotas, saveSupervisorQuota,
} from '../services/kuota-bimbingan.service.js';
import { assignRegularSupervisorManually as assignIscpSupervisorManually, listRegularSupervisorCandidates as listIscpSupervisorCandidates, replaceRegularSupervisor as replaceIscpSupervisor, retryRegularInheritance as retryIscpInheritance } from '../services/finalisasi-dispatch.service.js';

const MAX_ID = 2147483647;
function id(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number <= MAX_ID ? number : null;
}

function listInput(input, workspace) {
  const reviewer = workspace === 'reviewer';
  const allowed = ['tahap', 'periode', 'q', 'page', 'limit', 'sort', 'pengajuan_id', 'status', 'dosen_id', 'draf_siap',
    ...(reviewer ? ['status_pengajuan'] : ['status_finalisasi', 'pembimbing_id'])];
  if (Object.keys(input).some((key) => !allowed.includes(key)) || !WORKSPACE_STAGES.includes(input.tahap)) return null;
  const page = input.page === undefined ? 1 : id(input.page);
  const limit = input.limit === undefined ? 20 : id(input.limit);
  const sort = input.sort ?? 'baru';
  const q = input.q ?? '';
  const statuses = reviewer ? [...REVIEWER_STATUSES, 'SUDAH_DITUGASKAN']
    : ['ISCP', 'TA'].includes(input.tahap) ? ISCP_FINALIZATION_STATUSES : SUPERVISOR_STATUSES;
  const status = input.status ?? input.status_finalisasi;
  if (input.status !== undefined && input.status_finalisasi !== undefined) return null;
  if (!page || !limit || limit > 100 || (page - 1) * limit > MAX_ID ||
      typeof q !== 'string' || q.trim().length > 100 ||
      !['baru', 'lama', 'nama_asc'].includes(sort) ||
      status !== undefined && !statuses.includes(status) ||
      input.draf_siap !== undefined && input.draf_siap !== '1' ||
      input.status_pengajuan !== undefined && !['DIAJUKAN', 'ACC', 'TIDAK_ACC'].includes(input.status_pengajuan)) return null;
  const query = { tahap: input.tahap, page, limit, sort, q: q.trim(), status, status_pengajuan: input.status_pengajuan,
    draf_siap: input.draf_siap === '1' };
  if (input.dosen_id !== undefined && input.pembimbing_id !== undefined) return null;
  for (const key of ['periode', 'pengajuan_id', 'dosen_id', 'pembimbing_id']) {
    if (input[key] === undefined) continue;
    const value = id(input[key]);
    if (!value) return null;
    query[key === 'pembimbing_id' ? 'dosen_id' : key] = value;
  }
  return query;
}

function handler(parse, action) {
  return async (request, response, next) => {
    const input = parse(request);
    if (!input) return response.status(400).json({ success: false, error: {
      code: 'VALIDATION_ERROR', message: 'Parameter penugasan Kaprodi tidak valid.',
    } });
    try {
      const data = await action(request.app.locals.prisma, request.auth.user.id, input);
      return response.json({ success: true, data });
    } catch (error) {
      if (!Number.isInteger(error?.status) || typeof error.code !== 'string') return next(error);
      return response.status(error.status).json({ success: false, error: {
        code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}),
      } });
    }
  };
}

export function workspaceList(workspace) {
  return handler((request) => listInput(request.query, workspace),
    (db, actor, input) => listKaprodiWorkspace(db, workspace, actor, input));
}

export function workspaceDetail(workspace) {
  return handler(({ params, query }) => {
    const pengajuanId = id(params.pengajuanId);
    return pengajuanId && Object.keys(query).length === 1 && WORKSPACE_STAGES.includes(query.tahap)
      ? { pengajuanId, tahap: query.tahap } : null;
  }, (db, actor, { pengajuanId, tahap }) => getKaprodiWorkspaceApplication(db, workspace, actor, tahap, pengajuanId));
}

function iscpApplication(request, extras = []) {
  const { params, query } = request;
  if (!['ISCP', 'TA'].includes(query.tahap) || Object.keys(query).some((key) => key !== 'tahap' && !extras.includes(key))) return null;
  const applicationId = id(params.pengajuanId);
  return applicationId ? { applicationId, stage: query.tahap } : null;
}

function objectWithKeys(body, keys) {
  return body && typeof body === 'object' && !Array.isArray(body) &&
    Object.keys(body).every((key) => keys.includes(key));
}

const integerId = (value) => Number.isInteger(value) ? id(String(value)) : null;

export const quotaPeriods = handler(({ query }) => Object.keys(query).length === 0, listQuotaPeriods);

function quotaListInput({ params, query }, scopes, defaultScope) {
  const periodId = id(params.periodeId);
  const page = query.page === undefined ? 1 : id(query.page);
  const scope = query.cakupan ?? defaultScope;
  const q = query.q ?? '';
  const allowed = ['cakupan', 'page', 'q'];
  if (Object.keys(query).some((key) => !allowed.includes(key)) ||
    !periodId || !page || (page - 1) * QUOTA_PAGE_SIZE > MAX_ID ||
    !scopes.includes(scope) || typeof q !== 'string' || q.trim().length > 100) return null;
  return { periodId, page, scope, q: q.trim() };
}

function quotaSaveInput({ params, body, query }, scopes, defaultScope) {
  const periodId = id(params.periodeId);
  const lecturerId = id(params.dosenId);
  if (Object.keys(query).length || !periodId || !lecturerId ||
    !objectWithKeys(body, ['cakupan', 'batas_kuota'])) return null;
  const { cakupan = defaultScope, batas_kuota } = body;
  if (!scopes.includes(cakupan) || !Number.isInteger(batas_kuota) ||
    batas_kuota < 0 || batas_kuota > MAX_ID) return null;
  return { periodId, lecturerId, scope: cakupan, limit: batas_kuota };
}

function lecturerQuotaDetailInput(request, scopes) {
  const filters = quotaListInput(request, scopes);
  const lecturerId = id(request.params.dosenId);
  return filters && lecturerId ? { ...filters, lecturerId } : null;
}

export const supervisorQuotas = handler((request) => quotaListInput(request, KUOTA_SCOPES), listSupervisorQuotas);
export const supervisorGuidance = handler((request) => lecturerQuotaDetailInput(request, KUOTA_SCOPES), getSupervisorGuidance);
export const supervisorQuotaSave = handler((request) => quotaSaveInput(request, KUOTA_SCOPES), saveSupervisorQuota);
export const reviewerQuotas = handler((request) => quotaListInput(request, REVIEWER_QUOTA_SCOPES, 'KP'), listReviewerQuotas);
export const reviewerQuotaAssignments = handler((request) => lecturerQuotaDetailInput(request, REVIEWER_QUOTA_SCOPES), getReviewerQuotaAssignments);
export const reviewerQuotaSave = handler((request) => quotaSaveInput(request, REVIEWER_QUOTA_SCOPES, 'KP'), saveReviewerQuota);

function supervisorReason(text) {
  if (typeof text !== 'string') return null;
  const note = text.trim();
  return note.length && note.length <= 2000 && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(note) ? note : null;
}

const draftSnapshot = (input) => typeof input === 'string' && /^[a-f0-9]{64}$/.test(input);
const supervisorStage = (query) => Object.keys(query).length === 1 && REVIEW_STAGES.includes(query.tahap)
  ? query.tahap : null;

export const supervisorDraftSave = handler(({ params, query, body }) => {
  const applicationId = id(params.pengajuanId);
  const stage = supervisorStage(query);
  if (!applicationId || !stage || !objectWithKeys(body, ['dosen_id', 'snapshot']) ||
      !draftSnapshot(body.snapshot)) return null;
  const dosenId = body.dosen_id === null ? null : integerId(body.dosen_id);
  if (!dosenId && body.dosen_id !== null) return null;
  return { id: applicationId, stage, dosenId, snapshot: body.snapshot };
}, saveSupervisorDraft);

export const supervisorDraftPublish = handler(({ query, body }) => {
  const stage = supervisorStage(query);
  if (!stage || !objectWithKeys(body, ['items', 'alasan']) || !Array.isArray(body.items) ||
      !body.items.length || body.items.length > 100) return null;
  const reason = body.alasan === undefined || body.alasan === null ? null : supervisorReason(body.alasan);
  if (reason === false || (body.alasan != null && !reason) || body.items.some((item) =>
    !objectWithKeys(item, ['id', 'snapshot']) || !integerId(item.id) || !draftSnapshot(item.snapshot))) return null;
  if (new Set(body.items.map((item) => item.id)).size !== body.items.length) return null;
  return { stage, items: body.items, reason };
}, publishSupervisorDrafts);

export const iscpSupervisorCandidates = handler((request) => {
  const applicationId = iscpApplication(request, ['page', 'limit', 'q']);
  const { page, limit, q } = { page: '1', limit: '20', q: '', ...request.query };
  const parsedPage = id(page);
  const parsedLimit = id(limit);
  if (!applicationId || !parsedPage || !parsedLimit || parsedLimit > 100 ||
      (parsedPage - 1) * parsedLimit > MAX_ID || typeof q !== 'string' || q.trim().length > 100) return null;
  return { ...applicationId, query: { q: q.trim(), page: parsedPage, limit: parsedLimit } };
}, (db, actor, { applicationId, stage, query }) => listIscpSupervisorCandidates(db, actor, applicationId, query, stage));

export const iscpSupervisorRetry = handler((request) => {
  const applicationId = iscpApplication(request);
  return applicationId && (request.body === undefined || objectWithKeys(request.body, [])) ? applicationId : null;
}, (db, actor, { applicationId, stage }) => retryIscpInheritance(db, actor, applicationId, stage));

export const iscpSupervisorAssign = handler((request) => {
  const applicationId = iscpApplication(request);
  const body = request.body;
  if (!applicationId || !objectWithKeys(body, ['dosen_id', 'expected_dokumen_pengajuan_id', 'expected_versi_topik_id', 'alasan'])) return null;
  const dosenId = integerId(body.dosen_id);
  const proposalId = integerId(body.expected_dokumen_pengajuan_id);
  const topicId = integerId(body.expected_versi_topik_id);
  const reason = supervisorReason(body.alasan);
  return dosenId && proposalId && topicId && (body.alasan === undefined || reason)
    ? { ...applicationId, input: { dosenId, proposalId, topicId, reason } } : null;
}, (db, actor, { applicationId, stage, input }) => assignIscpSupervisorManually(db, actor, applicationId, input, stage));

export const iscpSupervisorReplace = handler((request) => {
  const applicationId = iscpApplication(request);
  const body = request.body;
  if (!applicationId || !objectWithKeys(body, ['dosen_id_baru', 'expected_penugasan_id', 'alasan'])) return null;
  const dosenId = integerId(body.dosen_id_baru);
  const expectedAssignmentId = integerId(body.expected_penugasan_id);
  const reason = supervisorReason(body.alasan);
  return dosenId && expectedAssignmentId && reason
    ? { ...applicationId, input: { dosenId, expectedAssignmentId, reason } } : null;
}, (db, actor, { applicationId, stage, input }) => replaceIscpSupervisor(db, actor, applicationId, input, stage));
