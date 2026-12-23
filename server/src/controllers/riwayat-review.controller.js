import { HASIL_REVIEW } from '../services/review-proposal.service.js';
import { REVIEW_STAGES } from '../services/reviewer-stage.service.js';
import {
  downloadHistoryProposal, downloadHistorySheet, getReviewHistoryDetail, listReviewHistory,
} from '../services/riwayat-review.service.js';

const LIST_KEYS = ['page', 'limit', 'q', 'tahap', 'periode', 'hasil'];
const RESULTS = [HASIL_REVIEW.LAYAK, HASIL_REVIEW.TIDAK_LAYAK];

function positiveId(value) {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return null;
  const parsed = Number(value);
  return parsed <= 2147483647 ? parsed : null;
}

function listQuery(input) {
  if (Object.keys(input).some((key) => !LIST_KEYS.includes(key))) return null;
  const page = input.page === undefined ? 1 : positiveId(input.page);
  const limit = input.limit === undefined ? 15 : positiveId(input.limit);
  const periode = input.periode === undefined ? null : positiveId(input.periode);
  const q = input.q ?? '';
  if (!page || !limit || limit > 100 || (input.periode !== undefined && !periode) ||
    typeof q !== 'string' || q.length > 100 ||
    (input.tahap !== undefined && !REVIEW_STAGES.includes(input.tahap)) ||
    (input.hasil !== undefined && !RESULTS.includes(input.hasil))) return null;
  return { page, limit, periode, q: q.trim(), tahap: input.tahap ?? null, hasil: input.hasil ?? null };
}

function invalid(response) {
  response.status(400).json({ success: false,
    error: { code: 'VALIDATION_ERROR', message: 'Permintaan riwayat review tidak valid.' } });
}

function failure(error, response, next) {
  if (!Number.isInteger(error?.status) || typeof error?.code !== 'string') return next(error);
  return response.status(error.status).json({ success: false,
    error: { code: error.code, message: error.message } });
}

function jsonController(prisma, service, parse) {
  return async (request, response, next) => {
    const argument = parse(request);
    if (!argument) return invalid(response);
    try {
      return response.status(200).json({ success: true,
        data: await service(prisma, request.auth.user.id, argument) });
    } catch (error) { return failure(error, response, next); }
  };
}

function fileController(prisma, service, documentParam) {
  return async (request, response, next) => {
    const applicationId = positiveId(request.params.id);
    const documentId = positiveId(request.params[documentParam]);
    if (!applicationId || !documentId) return invalid(response);
    try {
      const file = await service(prisma, request.auth.user.id, applicationId, documentId);
      return response.attachment(file.filename).type('application/pdf')
        .set('X-Content-Type-Options', 'nosniff').send(file.bytes);
    } catch (error) { return failure(error, response, next); }
  };
}

export const listReviewHistoryController = (prisma) =>
  jsonController(prisma, listReviewHistory, (request) => listQuery(request.query));

export const getReviewHistoryDetailController = (prisma) =>
  jsonController(prisma, getReviewHistoryDetail, (request) => positiveId(request.params.id));

export const downloadHistoryProposalController = (prisma) =>
  fileController(prisma, downloadHistoryProposal, 'proposalId');

export const downloadHistorySheetController = (prisma) =>
  fileController(prisma, downloadHistorySheet, 'sheetId');
