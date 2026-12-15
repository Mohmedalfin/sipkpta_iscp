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
  for (const text of ['Tahapan Proses Akademik', 'Rincian Data Usulan ISCP', 'Judul Capstone Project', 'Jalur BARU']) {
    assert.match(html, new RegExp(text));
  }
  assert.doesNotMatch(html, /Gerbang|Catatan Evaluasi Reviewer Proposal/);
  assert.match(render({ stage: 'TA', detail: detail(), reviews: null }), /Judul Tugas Akhir/);
});

test('pengajuan ISCP dan TA menampilkan revisi ringkas setelah rincian usulan', () => {
  for (const stage of ['ISCP', 'TA']) {
    const html = render({ stage, detail: detail(), reviews: reviews('TIDAK_LAYAK') });
    assert.match(html, /Perlu Revisi Proposal/);
    assert.match(html, /Tahapan Proses Akademik.*Rincian Data Usulan.*aria-label="Revisi proposal".*Ganti berkas.*Kirim revisi proposal/);
    assert.doesNotMatch(html, /Menunggu Verifikasi Admin|Unggah Revisi Proposal|Catatan Evaluasi Reviewer Proposal|role="dialog"|Informasi tambahan/);
    assert.match(render({ stage, detail: detail(), reviews: reviews('LAYAK') }), /Menunggu ACC Administrasi/);
  }
});

test('arahan reviewer hanya tampil sekali di panel revisi sebelum pemilih berkas', () => {
  const html = render({ detail: detail(), reviews: reviews('TIDAK_LAYAK') });
  assert.match(html, /Catatan Reviewer · Siti Aminah.*Perjelas metodologi\..*Ganti berkas/);
  assert.equal(html.match(/Perjelas metodologi\./g).length, 1);
});

test('panel revisi proposal hanya muncul untuk hasil tidak layak saat DIAJUKAN', () => {
  const withRevision = (props) => render({ detail: detail(), ...props });
  assert.match(withRevision({ reviews: reviews('TIDAK_LAYAK') }), /Kirim revisi proposal/);
  assert.doesNotMatch(withRevision({ reviews: reviews('LAYAK') }), /Kirim revisi proposal/);
  assert.doesNotMatch(withRevision({ reviews: null }), /Kirim revisi proposal/);
  assert.doesNotMatch(withRevision({ reviews: reviews('TIDAK_LAYAK'), detail: detail({ status_pengajuan: 'ACC' }) }), /Kirim revisi proposal/);
});

test('riwayat status tertutup awalnya serta catatan admin dan tautan bimbingan tetap tersedia', () => {
  const open = detail({ finalisasi: { bimbingan_terbuka: true, pembimbing: { nama_lengkap: 'Dr. Budi' } }, catatan_keputusan: 'Lengkapi lampiran.' });
  const html = render({ detail: open, getHistory: () => {} });
  assert.match(html, /Riwayat Status/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /aria-label="Linimasa riwayat status" hidden=""/);
  assert.doesNotMatch(html, /role="dialog"/);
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

const extension = (overrides = {}) => detail({
  jenis_pengajuan: 'PERPANJANGAN', pilihan_topik: 'LANJUT', reviewRequired: false,
  status_pemeriksaan_akademik: null, status_pemeriksaan_berkas: 'OK_LENGKAP',
  finalisasi: { pembimbing: { nama_lengkap: 'Dr. Budi' }, bimbingan_terbuka: true }, ...overrides,
});

test('perpanjangan LANJUT: tanpa review, tanpa verifikasi Admin Prodi, diputuskan Kaprodi', () => {
  const html = render({ stage: 'ISCP', detail: extension({ status_pengajuan: 'ACC' }), reviews: null });
  assert.match(html, /Perpanjangan/);
  assert.match(html, /Tidak Diperlukan/);
  assert.match(html, /Kaprodi memeriksa kelengkapan berkas perpanjangan/);
  assert.match(html, /4\. Keputusan Kaprodi/);
  assert.match(html, />Disetujui</);
  assert.doesNotMatch(html, /Admin Prodi memeriksa|ACC Administrasi|Menunggu Verifikasi Admin/);
  // Berkas OK dan keputusan selesai: dua tahap Selesai + pengajuan terkirim.
  assert.equal(html.match(/>Selesai</g).length, 3);
});

test('perpanjangan yang masih diajukan menunggu keputusan Kaprodi, bukan verifikasi Admin', () => {
  const html = render({ detail: extension({ status_pengajuan: 'DIAJUKAN', status_pemeriksaan_berkas: 'BELUM_DIPERIKSA', finalisasi: {} }) });
  assert.match(html, /Menunggu Keputusan Kaprodi/);
  assert.doesNotMatch(html, /Menunggu Verifikasi Admin/);
});

test('perpanjangan BARU tetap memakai review proposal', () => {
  const html = render({ detail: extension({ pilihan_topik: 'BARU', reviewRequired: true }), reviews: reviews('TIDAK_LAYAK'), onOpenProposalRevision: () => {} });
  assert.doesNotMatch(html, /Tidak Diperlukan/);
  assert.match(html, /Siti Aminah/);
  assert.match(html, /Unggah Revisi Proposal/);
});

test('perbaikan berkas perpanjangan memakai istilah Kaprodi', () => {
  const html = render({ detail: extension({ status_pengajuan: 'DIAJUKAN', status_pemeriksaan_berkas: 'BELUM_OK', finalisasi: {} }) });
  assert.match(html, /Perlu Perbaikan Berkas/);
  assert.doesNotMatch(html, /Perbaikan Administrasi/);
});

test('tracker KP juga memperlakukan perpanjangan LANJUT tanpa review dan tanpa Admin Prodi', () => {
  const { default: KpTracker } = loadBundled('client/src/components/mahasiswa/pengajuan-kp/KpApplicationTracker.jsx');
  const pengajuan = extension({ status_pengajuan: 'DIAJUKAN', usulan_pembimbing: null, pembimbing: { dosen: { nama_lengkap: 'Dr. Budi' } }, versi_topik: topic });
  const html = renderToStaticMarkup(createElement(KpTracker, { pengajuan }));
  assert.match(html, /Menunggu Keputusan Kaprodi/);
  assert.match(html, /Tidak Diperlukan/);
  assert.match(html, />Perpanjangan</);
});
