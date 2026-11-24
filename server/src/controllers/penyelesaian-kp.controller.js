import { getIscpEligibilityDetails } from '../services/pengajuan-iscp-context.service.js';
import {
  approveKpCompletion, getIscpPrerequisite, getKpCompletion, getTaPrerequisite,
} from '../services/penyelesaian-kp.service.js';
import { COMPLETION_STATUSES, listKpReadiness } from '../services/penyelesaian-kp-readiness.service.js';
import {
  createCompletionRule, listCompletionRules, readCompletionRule, updateCompletionRule,
} from '../services/aturan-penyelesaian.service.js';

const MAX_ID = 2147483647;
const positiveId = (value) => Number.isSafeInteger(value) && value > 0 && value <= MAX_ID;

function queryId(value) {
  return typeof value === 'string' && /^[1-9]\d*$/.test(value) && positiveId(Number(value))
    ? Number(value) : null;
}

function allowKeys(value, allowed) {
  return value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).every((key) => allowed.includes(key));
}

function paging(query, allowed) {
  if (!allowKeys(query, ['page', 'limit', ...allowed])) return null;
  const page = query.page === undefined ? 1 : queryId(query.page);
  const limit = query.limit === undefined ? 20 : queryId(query.limit);
  return page && limit && limit <= 100 && (page - 1) * limit <= MAX_ID ? { page, limit } : null;
}

const invalid = (response) => response.status(400).json({ success: false,
  error: { code: 'VALIDATION_ERROR', message: 'Input penyelesaian tidak valid.' } });

function handler(parse, operation, status = 200) {
  return async (request, response, next) => {
    const input = parse(request);
    if (input === null) return invalid(response);
    const actor = { id: request.auth.user.id, role: request.auth.user.activeRole };
    try {
      const data = await operation(request.app.locals.prisma, actor, input);
      response.status(typeof status === 'function' ? status(data) : status).json({ success: true, data });
    } catch (error) {
      if (!Number.isInteger(error.status) || !error.code) return next(error);
      return response.status(error.status).json({ success: false, error: {
        code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}),
      } });
    }
  };
}

function completionQuery({ query }, stage) {
  const pagination = paging(query, ['search', 'status']);
  const search = query.search ?? '';
  if (!pagination || typeof search !== 'string' || search.length > 100 ||
      (query.status !== undefined && !(stage === 'ISCP'
        ? ['BELUM_MEMENUHI', 'SIAP_ACC', 'SUDAH_ACC', 'KONFIGURASI_BELUM_SIAP']
        : COMPLETION_STATUSES).includes(query.status))) return null;
  return { ...pagination, search: search.trim(), status: query.status };
}

function approvalInput(request, bulk) {
  const payload = request.body === undefined && !bulk ? {} : request.body;
  if (!allowKeys(payload, bulk ? ['catatan_penyelesaian', 'pengajuan_ids'] : ['catatan_penyelesaian'])) return null;
  const note = payload.catatan_penyelesaian;
  if (note != null && (typeof note !== 'string' || note.length > 10000 ||
      /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(note))) return null;
  const ids = bulk ? payload.pengajuan_ids : [queryId(request.params.pengajuanId)];
  if (!Array.isArray(ids) || ids.length < 1 || ids.length > 50 || !ids.every(positiveId) ||
      new Set(ids).size !== ids.length) return null;
  return { ids, note: note?.trim() || null };
}

export const completionList = (stage) => handler((r) => completionQuery(r, stage),
  (db, actor, query) => listKpReadiness(db, actor, query, stage));
export const completionDetail = (stage) => handler((r) => queryId(r.params.pengajuanId),
  (db, actor, id) => getKpCompletion(db, actor, id, stage));
export const iscpPrerequisite = handler(() => ({}), async (db, actor) => {
  const base = await getIscpPrerequisite(db, actor);
  return { ...base, ...await getIscpEligibilityDetails(db, actor, base) };
});
export const taPrerequisite = handler(() => ({}), getTaPrerequisite);
export const completeIndividual = (stage) => handler((r) => approvalInput(r, false),
  (db, actor, { ids, note }) => approveKpCompletion(db, actor, ids, note, { stage }),
  (result) => result.already_completed ? 200 : 201);
export const completeBulk = (stage) => handler((r) => approvalInput(r, true),
  (db, actor, { ids, note }) => approveKpCompletion(db, actor, ids, note, { bulk: true, stage }));

function rulesQuery({ query }) {
  const pagination = paging(query, ['tahap', 'periode', 'is_aktif']);
  if (!pagination) return null;
  const result = { ...pagination };
  for (const key of ['tahap', 'periode']) {
    if (query[key] === undefined) continue;
    result[key] = queryId(query[key]);
    if (!result[key]) return null;
  }
  if (query.is_aktif !== undefined) {
    if (!['true', 'false'].includes(query.is_aktif)) return null;
    result.is_aktif = query.is_aktif === 'true';
  }
  return result;
}

function ruleInput({ body, params }, create) {
  const allowed = ['minimal_bimbingan', 'is_aktif', 'keterangan_syarat_lain',
    ...(create ? ['tahap_akademik_id', 'periode_akademik_id'] : [])];
  if (!allowKeys(body, allowed) || !Object.keys(body).length) return null;
  if ((create || Object.hasOwn(body, 'minimal_bimbingan')) &&
    (!positiveId(body.minimal_bimbingan) || body.minimal_bimbingan > 32767)) return null;
  if (Object.hasOwn(body, 'is_aktif') && typeof body.is_aktif !== 'boolean') return null;
  const data = { ...body };
  if (Object.hasOwn(data, 'keterangan_syarat_lain')) {
    const text = data.keterangan_syarat_lain;
    if (text !== null && (typeof text !== 'string' || text.trim())) return null;
    data.keterangan_syarat_lain = null;
  }
  if (create) {
    return positiveId(data.tahap_akademik_id) && positiveId(data.periode_akademik_id) ? { data } : null;
  }
  const id = queryId(params.id);
  return id ? { id, data } : null;
}

export const completionRulesList = handler(rulesQuery, (db, _, query) => listCompletionRules(db, query));
export const completionRuleDetail = handler((r) => queryId(r.params.id), (db, _, id) => readCompletionRule(db, id));
export const completionRuleCreate = handler((r) => ruleInput(r, true),
  (db, actor, { data }) => createCompletionRule(db, actor.id, data), 201);
export const completionRuleUpdate = handler((r) => ruleInput(r, false),
  (db, actor, { id, data }) => updateCompletionRule(db, actor.id, id, data));
