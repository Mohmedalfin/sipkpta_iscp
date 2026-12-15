import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { loadBundled } from './helpers/bundleRender.js';
import {
  currentSupervisor, decisionChecklist, documentRows, inheritedSupervisor, isAwaitingDecision, reviewRecap, reviewState,
} from '../src/utils/kaprodiPerpanjangan.js';
import { canApproveExtension } from '../src/services/kaprodiPerpanjangan.js';

const {
  ExtensionTable, ExtensionSummaryCards, AssignmentDraftActions,
} = loadBundled('client/test/entries/kaprodiExtensionEntry.jsx');

const row = (id, overrides = {}) => ({
  id, pilihan_topik: 'BARU', nomor_perpanjangan: 1, siap_acc: false, alasan_belum_siap: 'Berkas belum lengkap.',
  status_pemeriksaan_berkas: 'BELUM_DIPERIKSA', review: { total: 2, layak: 1 }, diajukan_at: null,
  mahasiswa: { nim: `2110${id}`, nama_lengkap: `Mahasiswa ${id}` },
  versi_topik: { judul_penelitian: `Judul ${id}` }, periode_akademik: { tahun_ajaran: '2026/2027', semester: 'GANJIL' },
  ...overrides,
});
const table = (props) => renderToStaticMarkup(createElement(ExtensionTable, {
  items: [], pagination: { page: 1, limit: 15, total: 0, total_pages: 1 }, onToggleSelect() {}, onToggleSelectAll() {},
  onOpen() {}, stage: 'ISCP', ...props,
}));

test('hanya baris siap ACC yang dapat dicentang', () => {
  assert.equal(canApproveExtension(row(1)), false);
  assert.equal(canApproveExtension(row(2, { siap_acc: true })), true);
  const html = table({ items: [row(1), row(2, { siap_acc: true, status_pemeriksaan_berkas: 'OK_LENGKAP', review: { total: 1, layak: 1 } })] });
  const boxes = html.match(/<input[^>]*aria-label="Pilih perpanjangan[^>]*>/g);
  assert.equal(boxes.length, 2);
  assert.match(boxes[0], /disabled=""/);
  assert.match(boxes[0], /Berkas belum lengkap\./);
  assert.doesNotMatch(boxes[1], /disabled=""/);
  assert.match(html, /Tinjau &amp; Putuskan/);
  assert.match(html, /Perpanjangan ke-1/);
  assert.match(html, /1 dari 2 menyatakan layak/);
});

test('tabel menampilkan keadaan kosong dan galat', () => {
  assert.match(table({}), /Belum ada permohonan perpanjangan ISCP/);
  assert.match(table({ error: 'Gagal.' }), /Gagal Memuat Antrean Perpanjangan/);
});

test('status review mengikuti jalur dan hasil reviewer', () => {
  assert.equal(reviewState({ review: null }).key, 'TANPA');
  assert.equal(reviewState({ review: { total: 0, layak: 0 } }).key, 'BELUM');
  assert.equal(reviewState({ review: { total: 2, layak: 1 } }).key, 'DALAM');
  assert.equal(reviewState({ review: { total: 2, layak: 2 } }).key, 'LAYAK');
});

const detail = (overrides = {}) => ({
  id: 10, pengajuan_sebelumnya_id: 4, reviewRequired: true, status_pengajuan: 'DIAJUKAN', status_pemeriksaan_berkas: 'OK_LENGKAP',
  periode_akademik: { status_periode: 'AKTIF' }, versi_topik: { id: 7 },
  requirements: [{ id: 1, jenis_dokumen: { nama_jenis: 'Proposal' } }, { id: 2, jenis_dokumen: { nama_jenis: 'KRS' } }],
  dokumen_pengajuan: [{ id: 91, persyaratan_pengajuan_id: 1, status_pemeriksaan: 'OK_LENGKAP' }],
  penugasan_dosen: [
    { id: 1, pengajuan_id: 10, jenis_penugasan: 'REVIEWER', status_penugasan: 'AKTIF', dosen: { id: 5, nama_lengkap: 'Dr. A' },
      riwayat_review: [{ versi_topik_id: 6, hasil_review: 'REVISI' }, { versi_topik_id: 7, hasil_review: 'LAYAK', catatan_reviewer: 'ok' }] },
    { id: 2, pengajuan_id: 10, jenis_penugasan: 'REVIEWER', status_penugasan: 'NONAKTIF', dosen: { id: 6, nama_lengkap: 'Dr. B' }, riwayat_review: [] },
    { id: 3, pengajuan_id: 4, jenis_penugasan: 'PEMBIMBING', status_penugasan: 'AKTIF', dosen: { id: 8, nama_lengkap: 'Dr. P' }, riwayat_review: [] },
  ],
  ...overrides,
});

test('rekap review hanya memakai reviewer aktif dan versi topik terkini', () => {
  const recap = reviewRecap(detail());
  assert.deepEqual(recap.rows.map((item) => [item.name, item.result, item.note]), [['Dr. A', 'LAYAK', 'ok']]);
  assert.equal(recap.total, 1);
  assert.equal(recap.layak, 1);
});

test('checklist keputusan meniru aturan server', () => {
  const ok = decisionChecklist(detail(), reviewRecap(detail()));
  assert.equal(ok.length, 3);
  assert.equal(ok.filter((item) => item.ok).length, 3);
  const waiting = decisionChecklist(detail(), { total: 2, layak: 1 });
  assert.equal(waiting[2].ok, false);
  assert.equal(waiting[2].label, 'Semua reviewer LAYAK (1/2)');
  assert.equal(ok[1].label, 'Seluruh berkas lengkap (1/1)');
  const lanjut = decisionChecklist(detail({ reviewRequired: false }), reviewRecap(detail()));
  assert.equal(lanjut.length, 2);
  const closed = decisionChecklist(detail({ periode_akademik: { status_periode: 'SELESAI' } }), reviewRecap(detail()));
  assert.equal(closed[0].ok, false);
});

test('baris dokumen, pembimbing, dan status keputusan diturunkan dari detail', () => {
  const rows = documentRows(detail());
  assert.equal(rows[0].file.id, 91);
  assert.equal(rows[1].file, null);
  assert.equal(inheritedSupervisor(detail()).nama_lengkap, 'Dr. P');
  assert.equal(currentSupervisor(detail()), null);
  assert.equal(isAwaitingDecision(detail()), true);
  assert.equal(isAwaitingDecision(detail({ status_pengajuan: 'ACC' })), false);
});

test('kartu ringkasan menampilkan hitungan dan kartu aktif', () => {
  const html = renderToStaticMarkup(createElement(ExtensionSummaryCards, {
    summary: { total: 9, PERLU_DIPERIKSA: 3, MENUNGGU_REVIEWER: 2, SIAP_ACC: 4 }, activeFilter: 'SIAP_ACC',
    onSelectFilter() {}, stage: 'TA',
  }));
  assert.match(html, /Siap ACC/);
  assert.match(html, /Total Perpanjangan TA/);
  assert.equal(html.match(/aria-pressed="true"/g).length, 1);
});

test('aksi draf memakai label bawaan kecuali ditimpa', () => {
  const base = { label: 'Reviewer', selectedCount: 2, onSelectReady() {}, onOpenPublish() {} };
  const normal = renderToStaticMarkup(createElement(AssignmentDraftActions, base));
  assert.match(normal, /Pilih Draf/);
  assert.match(normal, /Tetapkan Reviewer \(2\)/);
  const custom = renderToStaticMarkup(createElement(AssignmentDraftActions,
    { ...base, selectLabel: 'Pilih yang Siap ACC', publishLabel: 'ACC Terpilih' }));
  assert.match(custom, /Pilih yang Siap ACC/);
  assert.match(custom, /ACC Terpilih \(2\)/);
});
