import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { getExtensionEligibility, getExtensionRequirements } from '../services/perpanjangan.service.js';
import {
  createExtensionDraft, getOwnExtension, listOwnExtensions, submitExtension, updateExtensionDraft,
} from '../services/perpanjangan-mahasiswa.service.js';
import {
  downloadExtensionDocument, downloadOwnExtensionSheet, reuseExtensionDocument, reviseExtensionProposal,
  uploadExtensionDocument,
} from '../services/perpanjangan-dokumen.service.js';
import {
  approveExtensionsBulk, decideExtension, downloadKaprodiExtensionDocument, downloadKaprodiExtensionSheet,
  examineExtensionDocument, getKaprodiExtension,
} from '../services/perpanjangan-kaprodi.service.js';
import { listKaprodiExtensions } from '../services/perpanjangan-kaprodi-antrean.service.js';
import { assignExtensionReviewers } from '../services/penugasan-reviewer.service.js';
import { EXTENSION_STAGES, EXTENSION_TOPIC_CHOICES } from '../services/shared/perpanjangan-rules.service.js';
import { REGULAR_UPLOAD_LIMIT } from '../services/shared/pengajuan-reguler-rules.service.js';

const MAX_ID = 2147483647;
const isId = (value) => Number.isSafeInteger(value) && value > 0 && value <= MAX_ID;
const parseId = (value) => typeof value === 'string' && /^[1-9]\d*$/.test(value) && isId(Number(value))
  ? Number(value) : null;
const hasOnly = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).every((key) => keys.includes(key));

function sendError(response, status, code, message, details) {
  return response.status(status).json({ success: false, error: { code, message, ...(details && { details }) } });
}

function handleError(error, response, next) {
  if (Number.isInteger(error?.status) && typeof error.code === 'string') {
    return sendError(response, error.status, error.code, error.message, error.details);
  }
  return next(error);
}

const invalid = (response) => sendError(response, 400, 'VALIDATION_ERROR', 'Input perpanjangan tidak valid.');

function endpoint(prisma, parse, action, status = 200) {
  return async (request, response, next) => {
    const input = parse(request);
    if (!input) return invalid(response);
    try {
      const data = await action(prisma, request.auth.user.id, ...input);
      return response.status(status).json({ success: true, data });
    } catch (error) {
      return handleError(error, response, next);
    }
  };
}

function eligibilityQuery({ query }, withRequirements) {
  const { stage, topicChoice } = query;
  if (!hasOnly(query, withRequirements ? ['stage', 'topicChoice'] : ['stage']) ||
    !EXTENSION_STAGES.includes(stage) || withRequirements && !EXTENSION_TOPIC_CHOICES.includes(topicChoice)) return null;
  return withRequirements ? [stage, topicChoice] : [stage];
}

const LIST_KEYS = ['stage', 'periode', 'status', 'page', 'limit'];

function listQuery({ query }, extraKeys = []) {
  if (!hasOnly(query, [...LIST_KEYS, ...extraKeys])) return null;
  const { stage, status } = query;
  const period = query.periode === undefined ? undefined : parseId(query.periode);
  const page = query.page === undefined ? 1 : parseId(query.page);
  const limit = query.limit === undefined ? 20 : parseId(query.limit);
  if (!page || !limit || limit > 100 || (page - 1) * limit > MAX_ID || period === null ||
    stage !== undefined && !EXTENSION_STAGES.includes(stage) ||
    status !== undefined && !['DRAFT', 'DIAJUKAN', 'ACC', 'TIDAK_ACC'].includes(status)) return null;
  return [{ stage, period, status, page, limit }];
}

function parseResearch(value, isPartial = false) {
  if (!hasOnly(value, ['themeId', 'title', 'object']) || !Object.keys(value).length) return null;
  const { themeId, title, object } = value;
  if ((!isPartial || themeId !== undefined) && !isId(themeId) ||
    (!isPartial || title !== undefined) && (typeof title !== 'string' || !title.trim() || title.trim().length > 255) ||
    object != null && (typeof object !== 'string' || object.trim().length > 255)) return null;
  return { ...(themeId !== undefined && { themeId }), ...(title !== undefined && { title: title.trim() }),
    ...(object !== undefined && { object: object?.trim() || null }) };
}

function draftBody({ body }) {
  if (!hasOnly(body, ['previousApplicationId', 'topicChoice', 'research']) || !isId(body.previousApplicationId) ||
    !EXTENSION_TOPIC_CHOICES.includes(body.topicChoice)) return null;
  if (body.topicChoice === 'LANJUT') return Object.hasOwn(body, 'research') ? null : [body];
  const research = parseResearch(body.research);
  return research ? [{ ...body, research }] : null;
}

const withId = ({ params }) => {
  const id = parseId(params.id);
  return id ? [id] : null;
};

function editBody(request) {
  const id = withId(request);
  const research = hasOnly(request.body, ['research']) && parseResearch(request.body.research, true);
  return id && research ? [...id, research] : null;
}

export const getExtensionEligibilityController = (prisma) => endpoint(prisma,
  (request) => eligibilityQuery(request, false), getExtensionEligibility);
export const getExtensionRequirementsController = (prisma) => endpoint(prisma,
  (request) => eligibilityQuery(request, true), getExtensionRequirements);
export const listOwnExtensionsController = (prisma) => endpoint(prisma, listQuery, listOwnExtensions);
export const getOwnExtensionController = (prisma) => endpoint(prisma, withId, getOwnExtension);
export const createExtensionDraftController = (prisma) => endpoint(prisma, draftBody, createExtensionDraft, 201);
export const updateExtensionDraftController = (prisma) => endpoint(prisma, editBody, updateExtensionDraft);
// `declarationAccepted` wajib bernilai true; nilai yang hilang/salah ditolak service dengan DECLARATION_REQUIRED.
const submitBody = (request) => {
  const { body } = request;
  if (body !== undefined && !hasOnly(body, ['declarationAccepted'])) return null;
  const input = withId(request);
  return input && [...input, body?.declarationAccepted];
};
export const submitExtensionController = (prisma) => endpoint(prisma, submitBody, submitExtension);
const KAPRODI_FILTER_KEYS = ['q', 'jalur', 'berkas', 'kesiapan', 'sort'];
const READINESS_VALUES = ['PERLU_DIPERIKSA', 'MENUNGGU_REVIEWER', 'SIAP_ACC'];
const MAX_SEARCH_LENGTH = 100;
const MAX_BULK_APPROVAL = 100;

function kaprodiListQuery(request) {
  const { query } = request;
  const base = query.status === 'DRAFT' ? null : listQuery(request, KAPRODI_FILTER_KEYS);
  const { q, jalur, berkas, kesiapan, sort } = query;
  if (!base || q !== undefined && (typeof q !== 'string' || q.length > MAX_SEARCH_LENGTH) ||
    jalur !== undefined && !EXTENSION_TOPIC_CHOICES.includes(jalur) ||
    berkas !== undefined && !['BELUM_DIPERIKSA', 'BELUM_OK', 'OK_LENGKAP'].includes(berkas) ||
    kesiapan !== undefined && !READINESS_VALUES.includes(kesiapan) || sort !== undefined && !['baru', 'lama'].includes(sort)) return null;
  const [{ stage, period, status, page, limit }] = base;
  return [{ stage, period, status, page, limit, search: q?.trim() || undefined, topic: jalur, fileStatus: berkas,
    readiness: kesiapan, sort }];
}

export const listKaprodiExtensionsController = (prisma) => endpoint(prisma, kaprodiListQuery, listKaprodiExtensions);
export const getKaprodiExtensionController = (prisma) => endpoint(prisma, withId, getKaprodiExtension);

function parseNote(value, required) {
  if (value == null) return required ? undefined : null;
  if (typeof value !== 'string' || value.length > 2000 || (required && !value.trim())) return undefined;
  return value.trim() || null;
}

export const examineExtensionDocumentController = (prisma) => endpoint(prisma, (request) => {
  const id = withId(request);
  const documentId = parseId(request.params.documentId);
  if (!id || !documentId || !hasOnly(request.body, ['status', 'note'])) return null;
  const { status } = request.body;
  const note = parseNote(request.body.note, status === 'BELUM_OK');
  return ['BELUM_OK', 'OK_LENGKAP'].includes(status) && note !== undefined ? [...id, documentId, { status, note }] : null;
}, examineExtensionDocument);

export const assignExtensionReviewersController = (prisma) => endpoint(prisma, (request) => {
  const id = withId(request);
  if (!id || !hasOnly(request.body, ['reviewerIds'])) return null;
  const { reviewerIds } = request.body;
  return Array.isArray(reviewerIds) && reviewerIds.length > 0 && reviewerIds.length <= 50 && reviewerIds.every(isId)
    ? [...id, reviewerIds] : null;
}, assignExtensionReviewers);

export const decideExtensionController = (prisma) => endpoint(prisma, (request) => {
  const id = withId(request);
  if (!id || !hasOnly(request.body, ['decision', 'note'])) return null;
  const { decision } = request.body;
  const note = parseNote(request.body.note, decision === 'TIDAK_ACC');
  return ['ACC', 'TIDAK_ACC'].includes(decision) && note !== undefined ? [...id, { decision, note }] : null;
}, decideExtension);

export const approveExtensionsBulkController = (prisma) => endpoint(prisma, ({ body }) => {
  const ids = body?.ids;
  return hasOnly(body, ['ids']) && Array.isArray(ids) && ids.length > 0 && ids.length <= MAX_BULK_APPROVAL &&
    ids.every(isId) ? [ids] : null;
}, approveExtensionsBulk);

const parseUpload = multer({ storage: multer.memoryStorage(), limits: {
  fileSize: REGULAR_UPLOAD_LIMIT, files: 1, fields: 1, parts: 3, fieldSize: 32,
} }).single('file');

export const extensionUploadLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 30,
  keyGenerator: (request) => String(request.auth.user.id), standardHeaders: 'draft-7', legacyHeaders: false,
  handler: (_, response) => sendError(response, 429, 'RATE_LIMITED', 'Terlalu banyak unggahan dokumen perpanjangan.') });

export function writeExtensionDocumentController(prisma) {
  const upload = endpoint(prisma, (request) => {
    const id = withId(request);
    const requirementId = parseId(request.body?.requirementId);
    return id && requirementId && request.file && hasOnly(request.body, ['requirementId'])
      ? [...id, requirementId, request.file] : null;
  }, uploadExtensionDocument, 201);
  const reuse = endpoint(prisma, (request) => {
    const id = withId(request);
    const { body } = request;
    return id && hasOnly(body, ['requirementId', 'sourceDocumentId']) && isId(body.requirementId) && isId(body.sourceDocumentId)
      ? [...id, body.requirementId, body.sourceDocumentId] : null;
  }, reuseExtensionDocument);
  return (request, response, next) => {
    if (!withId(request)) return invalid(response);
    if (request.is('application/json')) return reuse(request, response, next);
    return parseUpload(request, response, (error) => {
      if (error?.code === 'LIMIT_FILE_SIZE') {
        return sendError(response, 413, 'FILE_TOO_LARGE', 'Ukuran dokumen melebihi batas unggahan.');
      }
      if (error) return invalid(response);
      return upload(request, response, next);
    });
  };
}

function download(prisma, action) {
  return async (request, response, next) => {
    const id = parseId(request.params.id);
    const documentId = parseId(request.params.documentId);
    if (!id || !documentId) return invalid(response);
    try {
      const file = await action(prisma, request.auth.user.id, id, documentId);
      return response.attachment(file.name).set({ 'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff' }).type(file.mime).send(file.bytes);
    } catch (error) {
      return handleError(error, response, next);
    }
  };
}

export const downloadExtensionDocumentController = (prisma) => download(prisma, downloadExtensionDocument);
export const downloadOwnExtensionSheetController = (prisma) => download(prisma, downloadOwnExtensionSheet);
export const downloadKaprodiExtensionDocumentController = (prisma) => download(prisma, downloadKaprodiExtensionDocument);
export const downloadKaprodiExtensionSheetController = (prisma) => download(prisma, downloadKaprodiExtensionSheet);

const parseRevision = multer({ storage: multer.memoryStorage(), limits: {
  fileSize: REGULAR_UPLOAD_LIMIT, files: 1, fields: 4, parts: 6, fieldSize: 6000,
} }).single('file');

export function reviseExtensionProposalController(prisma) {
  const revise = endpoint(prisma, (request) => {
    const id = withId(request);
    const body = request.body;
    if (!id || !request.file || !hasOnly(body, ['proposalId', 'topicVersionId', 'note', 'research'])) return null;
    const proposalId = parseId(body.proposalId);
    const topicVersionId = parseId(body.topicVersionId);
    const note = parseNote(body.note, false);
    if (!proposalId || !topicVersionId || note === undefined) return null;
    let research;
    if (body.research !== undefined) {
      try { research = parseResearch(JSON.parse(body.research), true); } catch { return null; }
      if (!research) return null;
    }
    return [...id, { proposalId, topicVersionId, note, research }, request.file];
  }, reviseExtensionProposal, 201);
  return (request, response, next) => parseRevision(request, response, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE') return sendError(response, 413, 'FILE_TOO_LARGE', 'Ukuran proposal melebihi batas unggahan.');
    return error ? invalid(response) : revise(request, response, next);
  });
}
