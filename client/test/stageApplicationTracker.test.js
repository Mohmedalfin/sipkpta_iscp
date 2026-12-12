import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled, normalizeMarkup, withFrozenNow } from './helpers/bundleRender.js';
import { createStudentApplicationApi } from '../src/services/studentApplicationApi.js';

const { default: Tracker } = loadBundled('client/test/entries/stageTrackerEntry.jsx');

const topic = { id: 7, judul_penelitian: 'Analitik Penjualan', objek_penelitian: 'Toko Sejahtera', lokasi_penelitian: 'Bogor' };
const detail = (overrides = {}) => ({
  id: 21, nomor_pengajuan: 'ISCP-21', pilihan_topik: 'BARU', status_pengajuan: 'DIAJUKAN', diajukan_at: '2026-10-01T03:00:00.000Z',
  status_pemeriksaan_berkas: 'OK_LENGKAP', status_pemeriksaan_akademik: 'OK_LENGKAP', versi_topik: topic, finalisasi: {}, ...overrides,
});
const reviews = (result) => ({
  dokumen_pengajuan_id: 99, riwayat_revisi: [],
  items: [{
    penugasan_id: 1, reviewer: { nama_lengkap: 'Siti Aminah' }, status_penugasan: 'AKTIF', hasil_versi_terkini: result,
    riwayat: [{ dokumen_pengajuan_id: 99, versi_topik_id: 7, reviewed_at: '2026-10-05T04:00:00.000Z', catatan_reviewer: 'Perjelas metodologi.' }],
  }],
});
const render = (props) => withFrozenNow('2026-12-12T00:00:00Z', () => normalizeMarkup(renderToStaticMarkup(createElement(Tracker, props))));

test('tracker ISCP/TA memakai tampilan progres yang sama dengan KP', () => {
  const html = render({ stage: 'ISCP', detail: detail(), reviews: reviews('LAYAK') });
  for (const text of ['Tahapan Proses Akademik', 'Catatan Evaluasi Reviewer Proposal', 'Rincian Data Usulan ISCP', 'Judul Capstone Project', 'Jalur BARU']) {
    assert.match(html, new RegExp(text));
  }
  assert.doesNotMatch(html, /Gerbang/);
  assert.match(render({ stage: 'TA', detail: detail(), reviews: null }), /Judul Tugas Akhir/);
});

test('catatan reviewer tampil di halaman, bukan hanya di modal riwayat', () => {
  const html = render({ detail: detail(), reviews: reviews('TIDAK_LAYAK') });
  assert.match(html, /Siti Aminah/);
  assert.match(html, /Perjelas metodologi\./);
  assert.match(html, /Tidak layak/);
});

test('tombol revisi proposal hanya muncul untuk hasil tidak layak saat DIAJUKAN', () => {
  const onOpenProposalRevision = () => {};
  const withRevision = (props) => render({ detail: detail(), onOpenProposalRevision, ...props });
  assert.match(withRevision({ reviews: reviews('TIDAK_LAYAK') }), /Unggah Revisi Proposal/);
  assert.doesNotMatch(withRevision({ reviews: reviews('LAYAK') }), /Unggah Revisi Proposal/);
  assert.doesNotMatch(withRevision({ reviews: null }), /Unggah Revisi Proposal/);
  assert.doesNotMatch(withRevision({ reviews: reviews('TIDAK_LAYAK'), detail: detail({ status_pengajuan: 'ACC' }) }), /Unggah Revisi Proposal/);
});

test('tombol Riwayat Status, catatan admin, dan tautan bimbingan dipertahankan', () => {
  const open = detail({ finalisasi: { bimbingan_terbuka: true, pembimbing: { nama_lengkap: 'Dr. Budi' } }, catatan_keputusan: 'Lengkapi lampiran.' });
  const html = render({ detail: open, onOpenHistory: () => {} });
  assert.match(html, /Riwayat Status/);
  assert.match(html, /Buka Bimbingan ISCP/);
  assert.match(html, /bimbingan\/iscp\?pengajuan_id=21/);
  assert.match(html, /Catatan Admin Prodi:<\/strong> Lengkapi lampiran\./);
  assert.match(html, /Dosen Pembimbing Resmi/);
  assert.doesNotMatch(render({ detail: open, guidanceEnabled: false }), /Buka Bimbingan/);
  assert.doesNotMatch(render({ detail: detail() }), /Riwayat Status|Buka Bimbingan/);
});

test('teks pembimbing mengikuti jalur LANJUT dan tahap', () => {
  const lanjut = detail({ pilihan_topik: 'LANJUT' });
  assert.match(render({ stage: 'ISCP', detail: lanjut }), /Diwariskan dari KP/);
  assert.match(render({ stage: 'TA', prerequisiteStage: 'ISCP', detail: lanjut }), /Menunggu penetapan resmi Kaprodi/);
});

test('API tahap mahasiswa membaca review dari endpoint /review', async () => {
  const calls = [];
  const original = (await import('../src/services/api.js')).default;
  const originalGet = original.get;
  original.get = async (url) => { calls.push(url); return { data: { data: { ok: true } } }; };
  try {
    const api = createStudentApplicationApi({ basePath: '/api/mahasiswa/pengajuan-ta', eligibilityPath: '/x' });
    assert.deepEqual(await api.getReviews(5), { ok: true });
    assert.deepEqual(calls, ['/api/mahasiswa/pengajuan-ta/5/review']);
  } finally { original.get = originalGet; }
});
