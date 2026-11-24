import {
  WORKSPACE_STAGES, REVIEWER_STATUSES, SUPERVISOR_STATUSES,
  listKaprodiWorkspace, readKaprodiWorkspace,
} from '../services/kaprodi-workspace.service.js';
import { ISCP_FINALIZATION_STATUSES } from '../services/finalisasi-iscp-readiness.service.js';
import {
  assignIscpSupervisorManually, listIscpSupervisorCandidates, replaceIscpSupervisor, retryIscpInheritance,
} from '../services/finalisasi-iscp.service.js';

const MAX_ID = 2147483647;
function id(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number <= MAX_ID ? number : null;
}

function listInput(input, workspace) {
  const reviewer = workspace === 'reviewer';
  const allowed = ['tahap', 'periode', 'q', 'page', 'limit', 'sort', 'pengajuan_id', 'status', 'dosen_id',
    ...(reviewer ? ['status_pengajuan'] : ['status_finalisasi', 'pembimbing_id'])];
  if (Object.keys(input).some((key) => !allowed.includes(key)) || !WORKSPACE_STAGES.includes(input.tahap)) return null;
  const page = input.page === undefined ? 1 : id(input.page);
  const limit = input.limit === undefined ? 20 : id(input.limit);
  const sort = input.sort ?? 'baru';
  const q = input.q ?? '';
  const statuses = reviewer ? [...REVIEWER_STATUSES, 'SUDAH_DITUGASKAN']
    : input.tahap === 'ISCP' ? ISCP_FINALIZATION_STATUSES : SUPERVISOR_STATUSES;
  const status = input.status ?? input.status_finalisasi;
  if (input.status !== undefined && input.status_finalisasi !== undefined) return null;
  if (!page || !limit || limit > 100 || (page - 1) * limit > MAX_ID ||
      typeof q !== 'string' || q.trim().length > 100 ||
      !['baru', 'lama', 'nama_asc'].includes(sort) ||
      status !== undefined && !statuses.includes(status) ||
      input.status_pengajuan !== undefined && !['DIAJUKAN', 'ACC', 'TIDAK_ACC'].includes(input.status_pengajuan)) return null;
  const query = { tahap: input.tahap, page, limit, sort, q: q.trim(), status, status_pengajuan: input.status_pengajuan };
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
  }, (db, actor, { pengajuanId, tahap }) => readKaprodiWorkspace(db, workspace, actor, tahap, pengajuanId));
}

function iscpApplication(request, extras = []) {
  const { params, query } = request;
  if (query.tahap !== 'ISCP' || Object.keys(query).some((key) => key !== 'tahap' && !extras.includes(key))) return null;
  return id(params.pengajuanId);
}

function objectWithKeys(body, keys) {
  return body && typeof body === 'object' && !Array.isArray(body) &&
    Object.keys(body).every((key) => keys.includes(key));
}

const integerId = (value) => Number.isInteger(value) ? id(String(value)) : null;

function supervisorReason(text) {
  if (typeof text !== 'string') return null;
  const note = text.trim();
  return note.length && note.length <= 2000 && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(note) ? note : null;
}

export const iscpSupervisorCandidates = handler((request) => {
  const applicationId = iscpApplication(request, ['page', 'limit', 'q']);
  const { page, limit, q } = { page: '1', limit: '20', q: '', ...request.query };
  const parsedPage = id(page);
  const parsedLimit = id(limit);
  if (!applicationId || !parsedPage || !parsedLimit || parsedLimit > 100 ||
      (parsedPage - 1) * parsedLimit > MAX_ID || typeof q !== 'string' || q.trim().length > 100) return null;
  return { applicationId, query: { q: q.trim(), page: parsedPage, limit: parsedLimit } };
}, (db, actor, { applicationId, query }) => listIscpSupervisorCandidates(db, actor, applicationId, query));

export const iscpSupervisorRetry = handler((request) => {
  const applicationId = iscpApplication(request);
  return applicationId && (request.body === undefined || objectWithKeys(request.body, [])) ? applicationId : null;
}, retryIscpInheritance);

export const iscpSupervisorAssign = handler((request) => {
  const applicationId = iscpApplication(request);
  const body = request.body;
  if (!applicationId || !objectWithKeys(body, ['dosen_id', 'expected_dokumen_pengajuan_id', 'expected_versi_topik_id', 'alasan'])) return null;
  const dosenId = integerId(body.dosen_id);
  const proposalId = integerId(body.expected_dokumen_pengajuan_id);
  const topicId = integerId(body.expected_versi_topik_id);
  const reason = supervisorReason(body.alasan);
  return dosenId && proposalId && topicId && (body.alasan === undefined || reason)
    ? { applicationId, input: { dosenId, proposalId, topicId, reason } } : null;
}, (db, actor, { applicationId, input }) => assignIscpSupervisorManually(db, actor, applicationId, input));

export const iscpSupervisorReplace = handler((request) => {
  const applicationId = iscpApplication(request);
  const body = request.body;
  if (!applicationId || !objectWithKeys(body, ['dosen_id_baru', 'expected_penugasan_id', 'alasan'])) return null;
  const dosenId = integerId(body.dosen_id_baru);
  const expectedAssignmentId = integerId(body.expected_penugasan_id);
  const reason = supervisorReason(body.alasan);
  return dosenId && expectedAssignmentId && reason
    ? { applicationId, input: { dosenId, expectedAssignmentId, reason } } : null;
}, (db, actor, { applicationId, input }) => replaceIscpSupervisor(db, actor, applicationId, input));
