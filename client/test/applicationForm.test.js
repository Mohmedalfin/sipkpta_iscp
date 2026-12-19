import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';

const { ApplicationForm } = loadBundled('client/test/entries/applicationFormEntry.jsx');

const base = {
  stage: 'ISCP', prerequisiteStage: 'KP', formData: { memiliki_nilai_de: false }, onChange() {},
  pilihanTopik: 'BARU', onSelectPilihanTopik() {}, temaOptions: [{ id: 1, nama_tema: 'Sistem Informasi' }],
  canContinuation: true, canStartNew: true,
};
const render = (props) => renderToStaticMarkup(createElement(ApplicationForm, { ...base, ...props }));

test('formulir menampilkan tiga bagian bernomor dengan judul sesuai tahap', () => {
  const html = render({});
  assert.match(html, /Jalur pengajuan topik ISCP/);
  assert.match(html, /Rencana topik &amp; judul ISCP/);
  assert.match(html, /Prasyarat akademik/);
  assert.match(html, /id="tema_penelitian_id"/);
  for (const field of ['judul_penelitian', 'objek_penelitian', 'lokasi_penelitian',
    'ipk_saat_pengajuan', 'jumlah_sks_saat_pengajuan', 'memiliki_nilai_de']) {
    assert.match(html, new RegExp(`name="${field}"`));
  }
  assert.doesNotMatch(html, /daftar_mk_nilai_de/);
});

test('daftar mata kuliah D/E muncul hanya saat memilih Ya', () => {
  const html = render({ formData: { memiliki_nilai_de: true } });
  assert.match(html, /name="daftar_mk_nilai_de"/);
});

test('jalur yang belum memenuhi syarat dinonaktifkan dan diredupkan', () => {
  const html = render({ canContinuation: false, pilihanTopik: 'BARU' });
  const [lanjut, baru] = html.match(/<button[^>]*aria-pressed[^>]*>[\s\S]*?<\/button>/g);
  assert.match(lanjut, /Lanjutkan topik KP/);
  assert.match(lanjut, /disabled=""/);
  assert.match(lanjut, /opacity-50/);
  assert.match(baru, /Topik baru ISCP/);
  assert.doesNotMatch(baru, /disabled=""|opacity-50/);
  assert.match(baru, /aria-pressed="true"/);
});

test('jalur LANJUT mengunci tema dan menawarkan data tahap sebelumnya', () => {
  const html = render({ pilihanTopik: 'LANJUT', formData: { tema_penelitian_id: '1', memiliki_nilai_de: false },
    prefillLanjut: { judul_penelitian: 'Judul KP Lama' } });
  assert.match(html, /Mengikuti tema KP/);
  assert.match(html, /Judul KP Lama/);
  assert.match(html, /Gunakan data KP/);
  assert.doesNotMatch(html, /id="tema_penelitian_id"/);
});

test('mode hanya-baca menonaktifkan seluruh isian dan menyembunyikan pengisian otomatis', () => {
  const html = render({ readOnly: true, pilihanTopik: 'LANJUT', prefillLanjut: { judul_penelitian: 'x' } });
  assert.doesNotMatch(html, /Gunakan data KP/);
  assert.match(html, /<textarea[^>]*disabled=""/);
  assert.match(html, /<input[^>]*name="ipk_saat_pengajuan"[^>]*disabled=""|<input[^>]*disabled=""[^>]*name="ipk_saat_pengajuan"/);
});

test('pesan error ditampilkan di bawah isian terkait', () => {
  const html = render({ errors: { judul_penelitian: 'Judul terlalu pendek', memiliki_nilai_de: 'Pilih salah satu' } });
  assert.match(html, /Judul terlalu pendek/);
  assert.match(html, /Pilih salah satu/);
});
