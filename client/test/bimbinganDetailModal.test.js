import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';

const { BimbinganHistory, BimbinganDetailMaterial, BimbinganAttachmentList, BimbinganSessionInfo } =
  loadBundled('client/test/entries/bimbinganDetailEntry.jsx');
const render = (Component, props) => renderToStaticMarkup(createElement(Component, props));

const events = [
  { id: 1, aksi: 'KIRIM', versi_pengiriman: 1, status_sebelum: 'DRAFT', status_sesudah: 'MENUNGGU_VALIDASI',
    ringkasan_snapshot: 'hhh', created_at: '2026-12-14T14:56:00Z', lampiran_bimbingan: [] },
  { id: 2, aksi: 'PERIKSA', versi_pengiriman: 1, status_sebelum: 'MENUNGGU_VALIDASI', status_sesudah: 'PERLU_PERBAIKAN',
    catatan: 'Tambahkan detail pengujian.', created_at: '2026-12-14T14:58:00Z', lampiran_bimbingan: [] },
];

test('riwayat menampilkan aktivitas terbaru di atas dengan label status terbaca', () => {
  const html = render(BimbinganHistory, { items: events, downloadingId: null, onDownload() {} });
  assert.ok(html.indexOf('Arahan perbaikan diterbitkan') < html.indexOf('Pengajuan catatan bimbingan'));
  assert.equal((html.match(/Terkini/g) ?? []).length, 1);
  assert.match(html, /Menunggu validasi/);
  assert.doesNotMatch(html, /MENUNGGU_VALIDASI|PERLU_PERBAIKAN/);
  assert.match(html, /2 aktivitas/);
});

test('catatan arahan perbaikan memakai tint oranye, ringkasan tetap netral', () => {
  const html = render(BimbinganHistory, { items: events, downloadingId: null, onDownload() {} });
  assert.match(html, /border-amber-300[^"]*"><p class="text-\[11px\] font-medium text-amber-800">Catatan pembimbing/);
  assert.match(html, /border-slate-300[^"]*"><p[^>]*>Ringkasan yang dikirim/);
});

test('riwayat kosong menampilkan pesan kosong', () => {
  assert.match(render(BimbinganHistory, { items: [], onDownload() {} }), /Belum ada riwayat aktivitas/);
});

test('materi menampilkan topik, jumlah karakter, dan keadaan kosong', () => {
  const filled = render(BimbinganDetailMaterial, { summary: 'hhhh', topic: 'Aplikasi Monitoring Gudang', stageLabel: 'Kerja Praktik' });
  assert.match(filled, /Topik Kerja Praktik/);
  assert.match(filled, /4 karakter/);
  assert.match(render(BimbinganDetailMaterial, { summary: '', topic: '', stageLabel: 'ISCP' }), /Tidak ada catatan ringkasan materi/);
});

test('lampiran: daftar berkas dengan tombol unduh beraksesibilitas, atau keadaan kosong', () => {
  const file = { id: 9, nama_file_asli: 'laporan.pdf', ukuran_bytes: 438272 };
  const html = render(BimbinganAttachmentList, { files: [file], downloadingId: null, onDownload() {} });
  assert.match(html, /1 berkas/);
  assert.match(html, /aria-label="Unduh berkas laporan.pdf"/);
  assert.match(render(BimbinganAttachmentList, { files: [], onDownload() {} }), /Tidak ada lampiran pada pengiriman ini/);
});

test('informasi sesi menampilkan nama dosen lengkap tanpa pembungkus ikon', () => {
  const html = render(BimbinganSessionInfo, { mode: 'Tatap muka (offline)', dateLabel: { label: 'Tanggal pertemuan', value: 'Senin' },
    version: 2, supervisorName: 'Dosen Multi-Role Demo', supervisorCode: 'DSN001' });
  assert.match(html, /Dosen Multi-Role Demo/);
  assert.match(html, /Kirim ke-2/);
  assert.doesNotMatch(html, /<dd[^>]*truncate/);
});
