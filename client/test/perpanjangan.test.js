import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDraftPayload, buildResearchChanges, canSubmitExtension, documentProgress, extensionChecklist, extensionStatusKey,
  isEditable, trackerSteps, validateResearch, withDocumentCodes,
} from '../src/utils/perpanjangan.js';

const requirements = [
  { id: 1, is_wajib: true, jenis_dokumen: { kode_jenis: 'PROPOSAL_KP', nama_jenis: 'Proposal' } },
  { id: 2, is_wajib: false, jenis_dokumen: { kode_jenis: 'SURAT', nama_jenis: 'Surat' } },
];
const base = { id: 9, status_pengajuan: 'DRAFT', status_pemeriksaan_berkas: 'BELUM_DIPERIKSA', pilihan_topik: 'BARU',
  requirements, dokumen_pengajuan: [], penugasan_dosen: [], reviewRequired: true,
  topik_penelitian: { tema_penelitian_id: 4 }, versi_topik: { judul_penelitian: 'Judul A', objek_penelitian: null } };

test('status tampilan membedakan perbaikan berkas dari status pengajuan', () => {
  assert.equal(extensionStatusKey(base), 'DRAFT');
  assert.equal(extensionStatusKey({ ...base, status_pengajuan: 'DIAJUKAN' }), 'DIAJUKAN');
  assert.equal(extensionStatusKey({ ...base, status_pengajuan: 'DIAJUKAN', status_pemeriksaan_berkas: 'BELUM_OK' }), 'PERBAIKAN');
});

test('hanya draf dan perbaikan berkas yang dapat diubah', () => {
  assert.equal(isEditable(base), true);
  assert.equal(isEditable({ ...base, status_pengajuan: 'DIAJUKAN' }), false);
  assert.equal(isEditable({ ...base, status_pengajuan: 'DIAJUKAN', status_pemeriksaan_berkas: 'BELUM_OK' }), true);
  assert.equal(isEditable({ ...base, status_pengajuan: 'ACC' }), false);
  assert.equal(isEditable({ ...base, status_pengerjaan: 'DITUTUP' }), false);
  assert.equal(isEditable(null), false);
});

test('kelengkapan berkas hanya menghitung persyaratan wajib', () => {
  assert.deepEqual(documentProgress(base).missing.map((rule) => rule.id), [1]);
  assert.equal(canSubmitExtension(base), false);
  const uploaded = { ...base, dokumen_pengajuan: [{ id: 5, persyaratan_pengajuan_id: 1, is_terkini: true }] };
  assert.deepEqual(documentProgress(uploaded), { total: 1, done: 1, missing: [] });
  assert.equal(canSubmitExtension(uploaded), true);
  assert.equal(canSubmitExtension({ ...uploaded, status_pengajuan: 'DIAJUKAN' }), false);
});

test('dokumen diberi kode jenis dari persyaratannya', () => {
  const [doc] = withDocumentCodes({ ...base, dokumen_pengajuan: [{ id: 5, persyaratan_pengajuan_id: 2 }] });
  assert.equal(doc.kode_jenis, 'SURAT');
});

test('validasi topik BARU', () => {
  assert.deepEqual(validateResearch({ themeId: '4', title: ' Judul ', object: '' }), {});
  const errors = validateResearch({ themeId: '', title: ' ', object: 'x'.repeat(256) });
  assert.deepEqual(Object.keys(errors).sort(), ['object', 'themeId', 'title']);
  assert.ok(validateResearch({ themeId: '4', title: 'x'.repeat(256), object: '' }).title);
});

test('payload draf: LANJUT tanpa research, BARU dengan research ternormalisasi', () => {
  assert.deepEqual(buildDraftPayload({ previousApplicationId: 3, topicChoice: 'LANJUT', form: {} }),
    { previousApplicationId: 3, topicChoice: 'LANJUT' });
  assert.deepEqual(buildDraftPayload({ previousApplicationId: 3, topicChoice: 'BARU',
    form: { themeId: '4', title: ' Baru ', object: ' ' } }),
  { previousApplicationId: 3, topicChoice: 'BARU', research: { themeId: 4, title: 'Baru', object: null } });
});

test('perubahan topik hanya memuat field yang berbeda', () => {
  const same = { themeId: '4', title: 'Judul A', object: '' };
  assert.deepEqual(buildResearchChanges(same, base), {});
  assert.deepEqual(buildResearchChanges({ ...same, title: 'Judul B' }, base), { title: 'Judul B' });
  assert.deepEqual(buildResearchChanges({ ...same, themeId: '5', object: 'Mitra' }, base), { themeId: 5, object: 'Mitra' });
});

test('langkah progres: review hanya pada jalur BARU dan LANJUT tanpa review', () => {
  const keys = (detail) => trackerSteps(detail).map((step) => step.key);
  assert.deepEqual(keys(base), ['draft', 'submitted', 'files', 'review', 'decision']);
  assert.deepEqual(keys({ ...base, reviewRequired: false }), ['draft', 'submitted', 'files', 'decision']);
});

test('status langkah mengikuti pemeriksaan berkas, review, dan keputusan', () => {
  const state = (detail, key) => trackerSteps(detail).find((step) => step.key === key).state;
  const submitted = { ...base, status_pengajuan: 'DIAJUKAN' };
  assert.equal(state(base, 'submitted'), 'current');
  assert.equal(state(submitted, 'submitted'), 'done');
  assert.equal(state(submitted, 'files'), 'current');
  assert.equal(state({ ...submitted, status_pemeriksaan_berkas: 'BELUM_OK' }, 'files'), 'blocked');
  assert.equal(state({ ...submitted, status_pemeriksaan_berkas: 'OK_LENGKAP' }, 'files'), 'done');
  const reviewed = { ...submitted, penugasan_dosen: [
    { jenis_penugasan: 'REVIEWER', review_proposal: { hasil_review: 'LAYAK' } },
    { jenis_penugasan: 'REVIEWER', review_proposal: { hasil_review: 'REVISI' } }] };
  assert.equal(state(reviewed, 'review'), 'current');
  assert.equal(state({ ...submitted, status_pengajuan: 'ACC' }, 'decision'), 'done');
  assert.equal(state({ ...submitted, status_pengajuan: 'TIDAK_ACC' }, 'decision'), 'blocked');
});

test('checklist kelayakan: topik BARU mengikuti validitas, LANJUT selalu terpenuhi, berkas wajib per butir', () => {
  const withDoc = { ...base, dokumen_pengajuan: [{ persyaratan_pengajuan_id: 1, is_terkini: true }] };
  assert.deepEqual(extensionChecklist(base, false), [
    { label: 'Topik baru lengkap', completed: false },
    { label: 'Proposal', completed: false },
  ]);
  assert.deepEqual(extensionChecklist(withDoc, true).map((item) => item.completed), [true, true]);
  assert.equal(extensionChecklist({ ...withDoc, pilihan_topik: 'LANJUT' }, false)[0].completed, true);
  // berkas opsional tidak menjadi butir; dokumen yang bukan versi terkini tidak dihitung
  assert.equal(extensionChecklist(base, true).length, 2);
  assert.equal(extensionChecklist({ ...base, dokumen_pengajuan: [{ persyaratan_pengajuan_id: 1, is_terkini: false }] }, true)[1].completed, false);
});
