import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { parseKpForm } from '../pengajuan-kp.controller.js';
import { REGULAR_PATHS, REGULAR_UPLOAD_LIMIT } from '../../services/shared/pengajuan-reguler-rules.service.js';
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: REGULAR_UPLOAD_LIMIT,
    files: 1,
    fields: 6,
    parts: 7,
    fieldSize: 6000
  }
}).single('file');
const regularUploadLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: request => String(request.auth.user.id),
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_, response) => response.status(429).json({
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Terlalu banyak unggahan dokumen ISCP.'
    }
  })
});
export function createRegularApplicationController(services) {
  const {
    createRegularDraft,
    getOwnRegular,
    getOwnRegularHistory,
    listOwnRegular,
    reviseRegularAdministration,
    submitRegular,
    updateRegularDraft,
    downloadRegularDocument,
    reuseRegularDocument,
    reviseRegularProposal,
    uploadRegularDocument
  } = services;
  const MAX_ID = 2147483647;
  const TOPIC = ['judul_penelitian', 'objek_penelitian', 'lokasi_penelitian'];
  const ACADEMIC = ['ipk_saat_pengajuan', 'jumlah_sks_saat_pengajuan', 'memiliki_nilai_de', 'daftar_mk_nilai_de'];
  const FORM = ['tema_penelitian_id', ...TOPIC, ...ACADEMIC];
  const id = value => Number.isSafeInteger(value) && value > 0 && value <= MAX_ID;
  const numeric = value => typeof value === 'string' && /^[1-9]\d*$/.test(value) && id(Number(value)) ? Number(value) : null;
  const hasKeys = (body, keys) => Boolean(body && typeof body === 'object' && !Array.isArray(body) && Object.keys(body).every(key => keys.includes(key)));
  const documentCode = value => typeof value === 'string' && /^[A-Z][A-Z0-9_]{1,49}$/.test(value);
  function invalid(response, message = 'Input pengajuan ISCP tidak valid.') {
    return response.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message
      }
    });
  }
  function failure(error, response, next) {
    if (!Number.isInteger(error?.status) || typeof error.code !== 'string') return next(error);
    return response.status(error.status).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? {
          details: error.details
        } : {})
      }
    });
  }
  function handler(parse, run, status = 200) {
    return async (request, response, next) => {
      const input = parse(request);
      if (!input) return invalid(response);
      try {
        const data = await run(request.app.locals.prisma, request.auth.user.id, ...input, response.locals.applicationStage ?? 'ISCP');
        return response.status(status).json({
          success: true,
          data
        });
      } catch (error) {
        return failure(error, response, next);
      }
    };
  }
  function form(body, allowed) {
    if (!hasKeys(body, allowed) || !Object.keys(body).length || Object.hasOwn(body, 'tema_penelitian_id') && !id(body.tema_penelitian_id)) return null;
    return parseKpForm(body, {
      partial: true
    });
  }
  function draft({
    body
  }) {
    if (!hasKeys(body, [...FORM, 'periode_akademik_id', 'pilihan_topik', 'pengajuan_prasyarat_id'])) return null;
    const {
      periode_akademik_id,
      pilihan_topik,
      pengajuan_prasyarat_id,
      ...fields
    } = body;
    if (!id(periode_akademik_id) || !REGULAR_PATHS.includes(pilihan_topik) || pengajuan_prasyarat_id !== undefined && !id(pengajuan_prasyarat_id)) return null;
    const parsed = Object.keys(fields).length ? form(fields, FORM) : {};
    if (!parsed || pilihan_topik === 'BARU' && (!parsed.tema_penelitian_id || !parsed.judul_penelitian)) return null;
    return [{
      periode_akademik_id,
      pilihan_topik,
      pengajuan_prasyarat_id,
      ...parsed
    }];
  }
  function list({
    query
  }) {
    if (!hasKeys(query, ['page', 'limit', 'periode', 'status'])) return null;
    const page = query.page === undefined ? 1 : numeric(query.page);
    const limit = query.limit === undefined ? 20 : numeric(query.limit);
    const periode = query.periode === undefined ? undefined : numeric(query.periode);
    if (!page || !limit || limit > 100 || (page - 1) * limit > MAX_ID || periode === null || query.status !== undefined && !['DRAFT', 'DIAJUKAN', 'ACC', 'TIDAK_ACC'].includes(query.status)) return null;
    return [{
      page,
      limit,
      periode,
      status: query.status
    }];
  }
  function forApplication(request, data) {
    const applicationId = numeric(request.params.id);
    return applicationId && data !== null ? [applicationId, ...(data ?? [])] : null;
  }
  const regularList = handler(list, listOwnRegular);
  const regularDraft = handler(draft, createRegularDraft, 201);
  const regularDetail = handler(r => forApplication(r), getOwnRegular);
  const regularHistory = handler(r => forApplication(r), getOwnRegularHistory);
  const regularUpdate = handler(r => {
    const fields = form(r.body, FORM);
    return forApplication(r, fields ? [fields] : null);
  }, updateRegularDraft);
  const regularSubmit = handler(r => forApplication(r, hasKeys(r.body, ['setuju_pernyataan']) && r.body.setuju_pernyataan === true ? [] : null), submitRegular);
  function multipart(handler, request, response, next) {
    if (!request.is('multipart/form-data')) return invalid(response, 'Gunakan multipart/form-data untuk unggah PDF.');
    return upload(request, response, error => {
      if (error) return invalid(response, 'Berkas atau parameter unggahan tidak valid.');
      return handler(request, response, next);
    });
  }
  const uploadDocument = handler(r => {
    const code = r.body?.kode_jenis;
    return forApplication(r, hasKeys(r.body, ['kode_jenis']) && documentCode(code) && r.file ? [code, r.file] : null);
  }, uploadRegularDocument, 201);
  const reuseDocument = handler(r => {
    const body = r.body;
    return forApplication(r, hasKeys(body, ['kode_jenis', 'sumber_dokumen_pengajuan_id']) && documentCode(body.kode_jenis) && id(body.sumber_dokumen_pengajuan_id) ? [body.kode_jenis, body.sumber_dokumen_pengajuan_id] : null);
  }, reuseRegularDocument);
  const regularDocument = (r, response, next) => r.is('application/json') ? reuseDocument(r, response, next) : multipart(uploadDocument, r, response, next);
  async function regularDownload(request, response, next) {
    const applicationId = numeric(request.params.id);
    const documentId = numeric(request.params.docId);
    if (!applicationId || !documentId) return invalid(response);
    try {
      const file = await downloadRegularDocument(request.app.locals.prisma, request.auth.user.id, applicationId, documentId, response.locals.applicationStage ?? 'ISCP');
      return response.set({
        'Content-Type': file.mime,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'attachment; filename="' + file.name.replace(/["\\\r\n]/g, '_') + '"'
      }).send(file.data);
    } catch (error) {
      return failure(error, response, next);
    }
  }
  const administrativeRevision = handler(r => {
    if (!hasKeys(r.body, ['aksi', 'kategori', 'fields'])) return null;
    const {
      aksi,
      kategori,
      fields
    } = r.body;
    if (!['BERKAS', 'NILAI'].includes(kategori)) return null;
    if (aksi === 'KIRIM' && fields === undefined) return forApplication(r, [{
      aksi,
      kategori
    }]);
    const parsed = aksi === 'SIMPAN' && form(fields, kategori === 'BERKAS' ? TOPIC : ACADEMIC);
    return forApplication(r, parsed ? [{
      aksi,
      kategori,
      fields: parsed
    }] : null);
  }, reviseRegularAdministration);
  const proposalRevision = handler(r => {
    if (!hasKeys(r.body, ['expected_dokumen_pengajuan_id', 'expected_versi_topik_id', 'catatan', ...TOPIC]) || !r.file) return null;
    const {
      expected_dokumen_pengajuan_id: proposalId,
      expected_versi_topik_id: topicId,
      catatan,
      ...fields
    } = r.body;
    const topic = Object.keys(fields).length ? form(fields, TOPIC) : {};
    if (!numeric(proposalId) || !numeric(topicId) || !topic || Object.values(topic).some(value => !value) || catatan !== undefined && (typeof catatan !== 'string' || catatan.length > 5000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(catatan))) return null;
    return forApplication(r, [{
      expected_dokumen_pengajuan_id: Number(proposalId),
      expected_versi_topik_id: Number(topicId),
      catatan: catatan?.trim() || null,
      topic
    }, r.file]);
  }, reviseRegularProposal, 201);
  const regularRevision = (r, response, next) => r.is('application/json') ? administrativeRevision(r, response, next) : multipart(proposalRevision, r, response, next);
  return {
    regularList,
    regularDraft,
    regularDetail,
    regularHistory,
    regularUpdate,
    regularSubmit,
    regularDocument,
    regularDownload,
    regularRevision
  };
}
export { regularUploadLimit };
