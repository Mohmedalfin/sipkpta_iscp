import { parseAdminApplicationNote, parseAdminApplicationPayload, parseAdminApplicationId } from './admin-pengajuan-kp.controller.js';
import {
  detailAdminIscp, downloadAdminIscp, ISCP_ADMIN_QUEUE_FILTERS, ISCP_ADMIN_STATUSES, listAdminIscp,
} from '../services/admin-pengajuan-iscp-query.service.js';
import { decideAdminIscp, examineAdminIscp } from '../services/admin-pengajuan-iscp.service.js';
import { ISCP_PATHS } from '../services/pengajuan-iscp-rules.service.js';

const reviewStatuses = ['BELUM_DIPERIKSA', 'BELUM_OK', 'OK_LENGKAP'];
const allowed = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).every((key) => keys.includes(key));

function parseList({ query }) {
  if (!allowed(query, ['page', 'limit', 'search', 'periode', 'jalur', 'status_berkas', 'status_nilai', 'status_pengajuan', 'antrean'])) return null;
  const page = query.page === undefined ? 1 : parseAdminApplicationId(query.page);
  const limit = query.limit === undefined ? 20 : parseAdminApplicationId(query.limit);
  const periode = query.periode === undefined ? undefined : parseAdminApplicationId(query.periode);
  const search = query.search === undefined ? '' : typeof query.search === 'string' ? query.search.trim() : null;
  if (!page || !limit || limit > 100 || (page - 1) * limit > 2147483647 || periode === null ||
      search === null || search.length > 100 || query.jalur !== undefined && !ISCP_PATHS.includes(query.jalur) ||
      query.status_pengajuan !== undefined && !ISCP_ADMIN_STATUSES.includes(query.status_pengajuan) ||
      query.antrean !== undefined && !ISCP_ADMIN_QUEUE_FILTERS.includes(query.antrean) ||
      ['status_berkas', 'status_nilai'].some((key) => query[key] !== undefined && !reviewStatuses.includes(query[key]))) return null;
  return [{ ...query, page, limit, periode, search }];
}

function parseFileReviews(input) {
  if (!Array.isArray(input) || input.length > 100) return null;
  const ids = new Set();
  const parsed = [];
  for (const entry of input) {
    if (!allowed(entry, ['id', 'status', 'catatan']) || !Number.isInteger(entry.id) ||
        !parseAdminApplicationId(String(entry.id)) || ids.has(entry.id) ||
        !['BELUM_OK', 'OK_LENGKAP'].includes(entry.status)) return null;
    const note = parseAdminApplicationNote(entry.catatan);
    if (note === undefined || entry.status === 'BELUM_OK' && !note) return null;
    ids.add(entry.id);
    parsed.push({ id: entry.id, status: entry.status, note });
  }
  return parsed;
}

function parseMutation(request, category) {
  const id = parseAdminApplicationId(request.params.id);
  if (!id) return null;
  const input = request.body;
  let payload;
  let documents;
  if (category === 'BERKAS') {
    if (!allowed(input, ['status', 'expected_snapshot', 'catatan', 'dokumen'])) return null;
    const { dokumen = [], ...rest } = input;
    documents = parseFileReviews(dokumen);
    if (!documents) return null;
    payload = parseAdminApplicationPayload(rest, 'category');
    if (!payload && rest.status === undefined && rest.catatan === undefined && documents.length &&
        documents.every((document) => document.status === 'OK_LENGKAP')) {
      const checked = parseAdminApplicationPayload({ ...rest, status: 'OK_LENGKAP' }, 'category');
      if (checked) payload = { ...checked, status: null };
    }
  } else {
    payload = parseAdminApplicationPayload(input, category ? 'category' : 'decision');
  }
  return payload ? [{ id, category, ...payload, documents, actorUserId: request.auth.user.id }] : null;
}

function failure(error, response, next) {
  if (!Number.isInteger(error?.status) || typeof error.code !== 'string') return next(error);
  return response.status(error.status).json({ success: false,
    error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) } });
}

function handler(parse, run, send = (response, data) => response.json({ success: true, data })) {
  return async (request, response, next) => {
    const args = parse(request);
    if (!args) return response.status(400).json({ success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Data pemeriksaan ISCP tidak valid.' } });
    try { return send(response, await run(request.app.locals.prisma, ...args)); }
    catch (error) { return failure(error, response, next); }
  };
}

export const listAdminIscpController = handler(parseList, listAdminIscp);
export const detailAdminIscpController = handler(({ params }) => {
  const id = parseAdminApplicationId(params.id);
  return id ? [id] : null;
}, detailAdminIscp);
export const downloadAdminIscpController = handler(({ params }) => {
  const id = parseAdminApplicationId(params.id);
  const document = parseAdminApplicationId(params.dokumenId);
  return id && document ? [id, document] : null;
}, downloadAdminIscp, (res, file) => res.set({
  'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="' + file.filename.replace(/["\\\r\n]/g, '_') + '"',
  'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store',
}).send(file.bytes));
export const examineAdminIscpController = (category) => handler((request) => parseMutation(request, category), examineAdminIscp);
export const decideAdminIscpController = handler((request) => parseMutation(request), decideAdminIscp);
