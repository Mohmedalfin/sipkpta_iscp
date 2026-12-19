import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';

const { KpGeneralForm, KpDocumentUploader, ToastProvider } = loadBundled('client/test/entries/kpFormEntry.jsx');

const opsiForm = {
  tema_penelitian: [{ id: 1, nama_tema: 'Sistem Informasi' }],
  dosen_pembimbing: [{ id: 7, nama_lengkap: 'Dosen A', sisa_kuota: 2 }],
};
const renderForm = (props) => renderToStaticMarkup(createElement(KpGeneralForm, {
  formData: { memiliki_nilai_de: false, sudah_bayar_spp_variabel: false }, onChange() {}, opsiForm, ...props,
}));
const renderUploader = (props) => renderToStaticMarkup(createElement(ToastProvider, null,
  createElement(KpDocumentUploader, { pengajuanId: 10, dokumenList: [], persyaratan: [], ...props })));

test('formulir KP menampilkan tiga bagian bernomor dan seluruh field', () => {
  const html = renderForm({});
  assert.match(html, /Tempat &amp; mitra Kerja Praktik/);
  assert.match(html, /Topik &amp; usulan dosen pembimbing/);
  assert.match(html, /Data kelayakan akademik/);
  for (const id of ['tema_penelitian_id', 'usulan_pembimbing_id']) assert.match(html, new RegExp(`id="${id}"`));
  for (const name of ['objek_penelitian', 'lokasi_penelitian', 'judul_penelitian', 'ipk_saat_pengajuan',
    'jumlah_sks_saat_pengajuan', 'memiliki_nilai_de', 'sudah_bayar_spp_variabel']) {
    assert.match(html, new RegExp(`name="${name}"`));
  }
  assert.match(html, /0 karakter/);
  assert.doesNotMatch(html, /daftar_mk_nilai_de/);
});

test('daftar nilai D/E muncul hanya saat memilih Ya', () => {
  assert.match(renderForm({ formData: { memiliki_nilai_de: true } }), /name="daftar_mk_nilai_de"/);
});

test('formulir KP: mode hanya-baca menonaktifkan isian dan error tampil', () => {
  const html = renderForm({ readOnly: true, errors: { judul_penelitian: 'Judul wajib diisi', sudah_bayar_spp_variabel: 'Pilih salah satu' } });
  assert.match(html, /<textarea[^>]*disabled=""/);
  assert.match(html, /name="objek_penelitian"[^>]*disabled=""|disabled=""[^>]*name="objek_penelitian"/);
  assert.match(html, /Judul wajib diisi/);
  assert.match(html, /Pilih salah satu/);
});

test('uploader KP menampilkan baris dokumen, penghitung wajib, dan tombol unggah aktif', () => {
  const html = renderUploader({});
  assert.match(html, /Berkas persyaratan Kerja Praktik/);
  assert.match(html, /0 dari 3 wajib terunggah/);
  assert.match(html, /Naskah Proposal Kerja Praktik/);
  assert.match(html, /Wajib salah satu/);
  assert.equal((html.match(/Belum Diunggah/g) || []).length, 4);
  assert.doesNotMatch(html, /disabled=""/);
});

test('uploader KP: SPP menjadi wajib saat sudah bayar dan penghitung ikut berubah', () => {
  const html = renderUploader({ sudahBayarSpp: true });
  assert.match(html, /0 dari 4 wajib terunggah/);
  assert.equal((html.match(/>Kondisional</g) || []).length, 0);
  assert.equal((renderUploader({}).match(/>Kondisional</g) || []).length, 1);
});

test('uploader KP: tombol unggah nonaktif tanpa draf dan hilang saat hanya-baca', () => {
  assert.match(renderUploader({ pengajuanId: null }), /<button[^>]*disabled=""[^>]*>[\s\S]*?Unggah<\/button>/);
  const readOnly = renderUploader({ readOnly: true });
  assert.doesNotMatch(readOnly, />\s*Unggah\s*<\/button>|Unggah<\/button>/);
});

test('uploader KP menampilkan berkas terunggah beserta catatan pemeriksa dan aksinya', () => {
  const html = renderUploader({ dokumenList: [{
    id: 5, kode_jenis: 'PROPOSAL_KP', nomor_versi: 2, is_terkini: true, catatan_pemeriksaan: 'Perbaiki halaman 3',
    dokumen: { nama_file_asli: 'proposal.pdf', ukuran_bytes: 1048576 },
  }] });
  assert.match(html, /Terunggah \(v2\)/);
  assert.match(html, /proposal\.pdf/);
  assert.match(html, /Perbaiki halaman 3/);
  assert.match(html, /Pratinjau/);
  assert.match(html, /Unduh/);
  assert.match(html, /Ganti Berkas/);
  assert.match(html, /1 dari 3 wajib terunggah/);
});
