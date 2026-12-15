import { EXTENSION_CHOICES } from '../services/perpanjangan.js';

const MAX_TEXT_LENGTH = 255;
export const EXTENSION_INTEGRITY_STATEMENT =
  'Saya menyatakan bahwa seluruh isian data dan berkas yang saya ajukan adalah benar, orisinal, serta memenuhi ketentuan akademik Program Studi.';

export const EXTENSION_STATUS = Object.freeze({
  DRAFT: { label: 'Draf', tone: 'neutral' },
  DIAJUKAN: { label: 'Menunggu Keputusan Kaprodi', tone: 'info' },
  PERBAIKAN: { label: 'Perlu Perbaikan Berkas', tone: 'warning' },
  ACC: { label: 'Disetujui', tone: 'success' },
  TIDAK_ACC: { label: 'Tidak Disetujui', tone: 'danger' },
});

export const EXTENSION_CHOICE_COPY = Object.freeze({
  [EXTENSION_CHOICES.LANJUT]: {
    title: 'Lanjutkan Judul Lama',
    description: 'Memakai topik, judul, dan proposal dari pengajuan sebelumnya. Tidak melalui review Reviewer.',
  },
  [EXTENSION_CHOICES.BARU]: {
    title: 'Ganti dengan Judul Baru',
    description: 'Mengajukan topik, judul, dan proposal baru. Proposal ditelaah Reviewer sebelum keputusan Kaprodi.',
  },
});

export const isCorrection = (detail) => detail?.status_pengajuan === 'DIAJUKAN' &&
  detail?.status_pemeriksaan_berkas === 'BELUM_OK';

/** Kunci status tampilan: perbaikan berkas diperlakukan terpisah dari status pengajuan backend. */
export const extensionStatusKey = (detail) => isCorrection(detail) ? 'PERBAIKAN' : detail?.status_pengajuan ?? 'DRAFT';

export const isEditable = (detail) => Boolean(detail) && !detail.status_pengerjaan &&
  (detail.status_pengajuan === 'DRAFT' || isCorrection(detail));

/** Dokumen backend hanya membawa persyaratan_pengajuan_id; uploader membaca kode jenis dokumen. */
export function withDocumentCodes(detail) {
  const codeById = new Map((detail?.requirements ?? []).map((rule) => [rule.id, rule.jenis_dokumen?.kode_jenis]));
  return (detail?.dokumen_pengajuan ?? []).map((doc) => ({ ...doc, kode_jenis: codeById.get(doc.persyaratan_pengajuan_id) }));
}

export function showsExtensionDocuments(detail) {
  return detail.pilihan_topik === EXTENSION_CHOICES.BARU ||
    Boolean(detail.requirements?.some((rule) => rule.is_wajib) || detail.dokumen_pengajuan?.length);
}

export function documentProgress(detail) {
  const required = (detail?.requirements ?? []).filter((rule) => rule.is_wajib);
  const uploaded = new Set((detail?.dokumen_pengajuan ?? []).filter((doc) => doc.is_terkini !== false)
    .map((doc) => doc.persyaratan_pengajuan_id));
  const missing = required.filter((rule) => !uploaded.has(rule.id));
  return { total: required.length, done: required.length - missing.length, missing };
}

/**
 * Butir kelayakan pengiriman: topik, lalu satu butir per berkas wajib.
 * `topicComplete` hanya relevan untuk jalur BARU; jalur LANJUT memakai topik sebelumnya.
 */
export function extensionChecklist(detail, topicComplete) {
  const uploaded = new Set((detail?.dokumen_pengajuan ?? []).filter((doc) => doc.is_terkini !== false)
    .map((doc) => doc.persyaratan_pengajuan_id));
  const documents = (detail?.requirements ?? []).filter((rule) => rule.is_wajib)
    .map((rule) => ({ label: rule.jenis_dokumen.nama_jenis, completed: uploaded.has(rule.id) }));
  const topic = detail?.pilihan_topik === 'BARU'
    ? { label: 'Topik baru lengkap', completed: Boolean(topicComplete) }
    : { label: 'Topik dari pengajuan sebelumnya', completed: true };
  return [topic, ...documents];
}

export const canSubmitExtension = (detail) => isEditable(detail) && documentProgress(detail).missing.length === 0;

export function researchForm(source) {
  return {
    themeId: source?.topik_penelitian?.tema_penelitian_id ? String(source.topik_penelitian.tema_penelitian_id) : '',
    title: source?.versi_topik?.judul_penelitian ?? '',
    object: source?.versi_topik?.objek_penelitian ?? '',
  };
}

export function validateResearch(form) {
  const errors = {};
  if (!Number(form.themeId)) errors.themeId = 'Pilih tema penelitian.';
  const title = form.title.trim();
  if (!title) errors.title = 'Judul penelitian wajib diisi.';
  else if (title.length > MAX_TEXT_LENGTH) errors.title = `Judul maksimal ${MAX_TEXT_LENGTH} karakter.`;
  if (form.object.trim().length > MAX_TEXT_LENGTH) errors.object = `Objek maksimal ${MAX_TEXT_LENGTH} karakter.`;
  return errors;
}

export const buildResearchPayload = (form) => ({
  themeId: Number(form.themeId), title: form.title.trim(), object: form.object.trim() || null,
});

/** Hanya field yang berubah yang dikirim; backend menolak PATCH kosong. */
export function buildResearchChanges(form, detail) {
  const before = researchForm(detail);
  const next = buildResearchPayload(form);
  return Object.fromEntries(Object.entries(next).filter(([key, value]) => {
    const old = { themeId: Number(before.themeId), title: before.title, object: before.object.trim() || null }[key];
    return value !== old;
  }));
}

export function buildDraftPayload({ previousApplicationId, topicChoice, form }) {
  return topicChoice === EXTENSION_CHOICES.BARU
    ? { previousApplicationId, topicChoice, research: buildResearchPayload(form) }
    : { previousApplicationId, topicChoice };
}

/** Pengajuan yang sedang berjalan pada semester tujuan, bila ada. */
export const currentApplicationId = (eligibility) => eligibility?.existingApplicationId ?? null;
