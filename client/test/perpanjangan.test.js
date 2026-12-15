import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDraftPayload, buildResearchChanges, canSubmitExtension, documentProgress, extensionChecklist, extensionStatusKey,
  isEditable, validateResearch, withDocumentCodes,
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

test('progres perpanjangan terkirim memakai tampilan bersama dengan istilah Kaprodi', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { loadBundled, normalizeMarkup } = await import('./helpers/bundleRender.js');
  const { default: View } = loadBundled('client/test/entries/extensionProgressEntry.jsx');
  const render = (props) => normalizeMarkup(renderToStaticMarkup(createElement(View, props)));
  const sent = { ...base, status_pengajuan: 'DIAJUKAN', status_pemeriksaan_berkas: 'BELUM_DIPERIKSA', diajukan_at: '2026-12-01T03:00:00Z',
    nomor_pengajuan: null, periode_akademik: { semester: 'GENAP', tahun_ajaran: '2026/2027' },
    versi_topik: { id: 3, judul_penelitian: 'Judul A', objek_penelitian: 'Mitra X' } };

  const lanjut = render({ detail: { ...sent, pilihan_topik: 'LANJUT', reviewRequired: false } });
  for (const text of ['Perpanjangan', 'Menunggu Keputusan Kaprodi', 'Tidak Diperlukan', 'Genap 2026/2027', 'Rincian Data Perpanjangan ISCP', 'Mengikuti pembimbing pengajuan sebelumnya']) {
    assert.ok(lanjut.includes(text), text);
  }
  assert.ok(!lanjut.includes('Verifikasi Admin'));

  const reviews = { dokumen_pengajuan_id: 7, riwayat_revisi: [], items: [{ penugasan_id: 1, status_penugasan: 'AKTIF',
    hasil_versi_terkini: 'TIDAK_LAYAK', reviewer: { nama_lengkap: 'Siti Aminah' },
    riwayat: [{ dokumen_pengajuan_id: 7, versi_topik_id: 3, catatan_reviewer: 'Perjelas metodologi.' }] }] };
  const baru = render({ detail: sent, reviews, stage: 'TA' });
  assert.ok(baru.includes('Catatan Evaluasi Reviewer Proposal') && baru.includes('Perjelas metodologi.'));
  assert.ok(!baru.includes('Tidak Diperlukan'));
  assert.ok(baru.includes('Judul Tugas Akhir'));

  const approved = render({ detail: { ...sent, status_pengajuan: 'ACC', status_pemeriksaan_berkas: 'OK_LENGKAP', reviewRequired: false, pilihan_topik: 'LANJUT',
    catatan_keputusan: 'Disetujui.', penugasan_dosen: [{ jenis_penugasan: 'PEMBIMBING', dosen: { nama_lengkap: 'Dr. Budi' } }] } });
  assert.ok(approved.includes('Dr. Budi') && approved.includes('>Disetujui<') && approved.includes('Catatan keputusan Kaprodi'));
});

test('tombol revisi proposal perpanjangan hanya untuk BARU yang diajukan dengan hasil tidak layak', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { loadBundled } = await import('./helpers/bundleRender.js');
  const { default: View } = loadBundled('client/test/entries/extensionProgressEntry.jsx');
  const render = (props) => renderToStaticMarkup(createElement(View, props));
  const sent = { ...base, status_pengajuan: 'DIAJUKAN', periode_akademik: { semester: 'GANJIL', tahun_ajaran: '2026/2027' },
    versi_topik: { id: 3, judul_penelitian: 'Judul A' } };
  const reviews = (result) => ({ dokumen_pengajuan_id: 7, riwayat_revisi: [], items: [{ penugasan_id: 1, status_penugasan: 'AKTIF',
    hasil_versi_terkini: result, reviewer: { nama_lengkap: 'Siti' }, riwayat: [] }] });
  const label = 'Unggah Revisi Proposal';
  assert.ok(render({ detail: sent, reviews: reviews('TIDAK_LAYAK') }).includes(label));
  assert.ok(!render({ detail: sent, reviews: reviews('LAYAK') }).includes(label));
  assert.ok(!render({ detail: sent, reviews: null }).includes(label));
  assert.ok(!render({ detail: { ...sent, pilihan_topik: 'LANJUT' }, reviews: reviews('TIDAK_LAYAK') }).includes(label));
  assert.ok(!render({ detail: { ...sent, status_pengajuan: 'ACC' }, reviews: reviews('TIDAK_LAYAK') }).includes(label));
});

test('extensionApi.reviseProposal mengirim multipart sesuai kontrak server', async () => {
  const api = (await import('../src/services/api.js')).default;
  const { extensionApi } = await import('../src/services/perpanjangan.js');
  const original = api.post;
  let call;
  api.post = async (url, body, config) => { call = { url, body, config }; return { data: { data: { id: 1 } } }; };
  try {
    const file = new Blob(['%PDF'], { type: 'application/pdf' });
    await extensionApi.reviseProposal(9, { proposalId: 7, topicVersionId: 3, note: 'Sudah diperbaiki', research: { title: 'Judul B' }, file });
    assert.equal(call.url, '/api/mahasiswa/perpanjangan/9/proposal/revision');
    assert.equal(call.body.get('proposalId'), '7');
    assert.equal(call.body.get('topicVersionId'), '3');
    assert.equal(call.body.get('note'), 'Sudah diperbaiki');
    assert.deepEqual(JSON.parse(call.body.get('research')), { title: 'Judul B' });
    assert.ok(call.body.get('file'));
    await extensionApi.reviseProposal(9, { proposalId: 7, topicVersionId: 3, file });
    assert.equal(call.body.has('note'), false);
    assert.equal(call.body.has('research'), false);
  } finally { api.post = original; }
});

test('Jalur BARU menampilkan berkas dan Simpan Draf sebelum unggah aktif pada KP, ISCP, dan TA', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { loadBundled } = await import('./helpers/bundleRender.js');
  const { default: View } = loadBundled('client/test/entries/extensionDraftEntry.jsx');
  const render = (props) => renderToStaticMarkup(createElement(View, props));
  const themes = [{ id: 4, nama_tema: 'Sistem Informasi' }];
  const eligibility = { eligible: true, allowedTopicChoices: ['BARU'], previousApplicationId: 3 };

  for (const stage of ['KP', 'ISCP', 'TA']) {
    const rules = [{ id: 1, is_wajib: true,
      jenis_dokumen: { kode_jenis: 'PROPOSAL_' + stage, nama_jenis: 'Proposal ' + stage, maks_ukuran_mb: 10 } }];
    const initial = render({ stage, eligibility, requirements: { eligible: true, requirements: rules, themes } });
    assert.match(initial, /Simpan Draf/);
    assert.match(initial, new RegExp('Proposal ' + stage));
    assert.match(initial, /<input[^>]+type="file"[^>]+disabled=""/);
    const submitButton = initial.match(/<button\b[^>]*>[\s\S]*?<\/button>/g)
      .find((button) => button.includes('Kirim Perpanjangan'));
    assert.match(submitButton, /^<button[^>]* disabled=""/);

    const detail = { ...base, themes, requirements: rules, periode_akademik: { semester: 'GENAP', tahun_ajaran: '2026/2027' },
      dokumen_pengajuan: [{ id: 5, persyaratan_pengajuan_id: 1, is_terkini: false,
        dokumen: { nama_file_asli: 'versi-lama.pdf' } }] };
    const saved = render({ stage, detail, eligibility: { existingApplicationId: detail.id } });
    assert.match(saved, /Sistem Informasi/);
    assert.match(saved, /<input[^>]+type="file"(?![^>]*disabled="")[^>]*>/);
    assert.doesNotMatch(saved, /versi-lama.pdf/);
  }
});

test('Jalur LANJUT menampilkan periode dan proposal lama tanpa kartu unggah opsional', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { loadBundled } = await import('./helpers/bundleRender.js');
  const { default: View } = loadBundled('client/test/entries/extensionDraftEntry.jsx');
  const targetPeriod = { semester: 'GENAP', tahun_ajaran: '2026/2027' };
  const eligibility = { eligible: true, canViewSchedule: true, allowedTopicChoices: ['LANJUT'], previousApplicationId: 3, targetPeriod,
    previousProposal: { fileName: 'proposal-asal.pdf' },
    schedule: { is_open: true, status_jadwal: 'DIBUKA', tanggal_buka: '2026-12-12T00:00:00+07:00' } };
  const supportRule = { id: 2, is_wajib: false,
    jenis_dokumen: { kode_jenis: 'PENDUKUNG_PERPANJANGAN', nama_jenis: 'Dokumen Pendukung Perpanjangan' } };
  const initial = renderToStaticMarkup(createElement(View, {
    stage: 'KP', eligibility, requirements: { eligible: true, requirements: [supportRule] },
  }));
  assert.match(initial, /Periode 2026\/2027 GENAP/);
  assert.match(initial, /Pendaftaran Dibuka/);
  assert.match(initial, /proposal-asal\.pdf/);
  assert.doesNotMatch(initial, /Dokumen Pendukung Perpanjangan|type="file"/);

  const detail = { ...base, pilihan_topik: 'LANJUT', requirements: [supportRule], periode_akademik: targetPeriod };
  const renderDraft = (rules) => renderToStaticMarkup(createElement(View, {
    stage: 'KP', eligibility: { ...eligibility, existingApplicationId: detail.id },
    detail: { ...detail, requirements: rules },
  }));
  assert.doesNotMatch(renderDraft([supportRule]), /type="file"/);
  assert.match(renderDraft([{ ...supportRule, is_wajib: true }]), /type="file"/);
});

test('jadwal perpanjangan tampil bagi mahasiswa yang layak menunggu, tanpa membuka form', async () => {
  const { createElement } = await import('react');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { loadBundled } = await import('./helpers/bundleRender.js');
  const { default: View } = loadBundled('client/test/entries/extensionDraftEntry.jsx');
  const context = { eligible: false, targetPeriod: { tahun_ajaran: '2026/2027', semester: 'GENAP' },
    schedule: { status_jadwal: 'BELUM_DIBUKA', tanggal_buka: '2027-02-01T00:00:00+07:00' } };
  const render = (stage, canViewSchedule, code, message) => renderToStaticMarkup(createElement(View, {
    stage, eligibility: { ...context, canViewSchedule, reasons: [{ code, message }] },
  }));
  const waiting = render('KP', true, 'TARGET_PERIOD_NOT_STARTED', 'Semester tujuan belum dimulai.');
  assert.match(waiting, /Pendaftaran Belum Dibuka/);
  assert.match(waiting, /1 Feb 2027/);
  assert.doesNotMatch(waiting, /Pilih Jalur Perpanjangan/);

  const blocked = render('ISCP', false, 'PREREQUISITE_NOT_MET', 'Prasyarat belum terpenuhi.');
  assert.match(blocked, /Perpanjangan ISCP Belum Tersedia/);
  assert.match(blocked, /Prasyarat belum terpenuhi/);
  assert.doesNotMatch(blocked, /1 Feb 2027|Pilih Jalur Perpanjangan/);

  for (const stage of ['KP', 'ISCP', 'TA']) {
    const guiding = render(stage, false, 'SOURCE_PERIOD_ONGOING', 'Anda masih dalam masa bimbingan.');
    assert.match(guiding, /<img[^>]+alt=""/);
    assert.match(guiding, /Anda masih dalam masa bimbingan/);
    assert.doesNotMatch(guiding, /1 Feb 2027|Pendaftaran Belum Dibuka|Pilih Jalur Perpanjangan/);
  }

  const complete = render('TA', false, 'STAGE_COMPLETED', 'Tahap akademik ini sudah selesai.');
  assert.match(complete, /TA sudah selesai/);
  assert.doesNotMatch(complete, /1 Feb 2027|Pilih Jalur Perpanjangan/);
});

test('event ACC penyelesaian memperbarui kelayakan perpanjangan pada tahap terkait dan tahap sesudahnya', async () => {
  const { isRealtimeQuery, shouldSyncOnInitialRealtimeConnection } = await import('../src/services/realtimeQueries.js');
  const { extensionEligibilityQuery, extensionRequirementsQuery } = await import('../src/services/perpanjangan.js');
  const keys = (stage) => [extensionEligibilityQuery(stage).queryKey, extensionRequirementsQuery(stage, 'BARU').queryKey];
  const kpEvent = { type: 'bimbingan.updated', resource_id: 10 };
  const iscpEvent = { ...kpEvent, tahap: 'ISCP' };
  const taEvent = { ...kpEvent, tahap: 'TA' };
  const affected = (event) => ['KP', 'ISCP', 'TA'].filter((stage) =>
    keys(stage).every((key) => isRealtimeQuery(key, [event])));
  assert.deepEqual(affected(kpEvent), ['KP', 'ISCP']);
  assert.deepEqual(affected(iscpEvent), ['ISCP', 'TA']);
  assert.deepEqual(affected(taEvent), ['TA']);
  assert.deepEqual(affected({ ...kpEvent, type: 'bimbingan.draft.updated' }), []);
  assert.deepEqual(affected({ ...kpEvent, type: 'pengajuan.assignment.updated' }), ['KP']);

  const query = { queryKey: keys('KP')[0], state: { data: undefined, fetchStatus: 'fetching' } };
  assert.equal(shouldSyncOnInitialRealtimeConnection(query, []), false);
  assert.equal(shouldSyncOnInitialRealtimeConnection(query, [kpEvent]), true);
});
