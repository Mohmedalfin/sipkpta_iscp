import assert from 'node:assert/strict';
import test from 'node:test';
import {
  downloadHistoryProposal, downloadHistorySheet, getReviewHistoryDetail, listReviewHistory,
} from '../src/services/riwayat-review.service.js';

const at = (value) => new Date(value);
const round = (id, hasil_review, waktu, nomor_versi, extra = {}) => ({ id: BigInt(id), hasil_review,
  catatan_reviewer: `catatan ${id}`, reviewed_at: at(waktu), dokumen_pengajuan_id: 200 + id,
  lembar_review_dokumen_id: null,
  dokumen_pengajuan: { nomor_versi, is_terkini: true, persyaratan_pengajuan_id: 5 },
  versi_topik: { judul_penelitian: `Judul ${id}` }, ...extra });
const assignment = (id, applicationId, rounds, extra = {}, application = {}) => ({ id, pengajuan_id: applicationId,
  status_penugasan: 'AKTIF', mulai_at: at('2026-10-01'), review_proposal: { riwayat_review: rounds },
  pengajuan: { jenis_pengajuan: 'REGULER', status_pengajuan: 'DIAJUKAN', status_pengerjaan: null, versi_topik_id: 9,
    mahasiswa: { nim: `NIM${applicationId}`, nama_lengkap: `Mahasiswa ${applicationId}` },
    periode_akademik: { id: 3, tahun_ajaran: '2026/2027', semester: 'GANJIL', tanggal_mulai: at('2026-09-01') },
    tahap_akademik: { kode_tahap: 'KP' }, penugasan_dosen: [], ...application },
  ...extra });
const query = { page: 1, limit: 15, q: '', tahap: null, periode: null, hasil: null };

function fakeDb(rows, documents = []) {
  const calls = {};
  return { calls,
    dosen: { findFirst: async () => ({ id: 4, program_studi_id: 1 }) },
    penugasanDosen: { findMany: async ({ where }) => {
      if (!where.dosen_id) return [{ review_proposal: { riwayat_review: [{ hasil_review: 'LAYAK' }] } }];
      calls.where = where;
      return rows.filter((row) => !where.pengajuan_id || row.pengajuan_id === where.pengajuan_id);
    } },
    $queryRaw: async () => [{ id: 202 }],
    dokumenPengajuan: { findMany: async ({ where }) => { calls.versions = where; return documents; } },
    auditLog: { findMany: async () => [{ entitas_id: 202n, keterangan: 'sudah diperbaiki', created_at: at('2026-11-02'),
      data_sesudah: { nomor_versi: 2 } }] } };
}

test('daftar riwayat hanya meminta penugasan milik dosen yang login dan merangkum per pengajuan', async () => {
  const db = fakeDb([
    assignment(1, 11, [round(1, 'TIDAK_LAYAK', '2026-10-05', 1,
      { dokumen_pengajuan: { nomor_versi: 1, is_terkini: false, persyaratan_pengajuan_id: 5 } }),
    round(2, 'LAYAK', '2026-11-12', 2)]),
    assignment(2, 12, [round(3, 'TIDAK_LAYAK', '2026-11-09', 1)]),
    assignment(3, 13, [round(4, 'LAYAK', '2026-10-28', 1)]),
  ]);
  const result = await listReviewHistory(db, 70, query);
  assert.equal(db.calls.where.dosen_id, 4);
  assert.deepEqual(db.calls.where.pengajuan.mahasiswa, { program_studi_id: 1 });
  assert.deepEqual(result.items.map((item) => [item.pengajuan_id, item.hasil_saya, item.jumlah_putaran, item.tindak_lanjut]),
    [[11, 'LAYAK', 2, null], [12, 'TIDAK_LAYAK', 1, 'MENUNGGU_REVISI'], [13, 'LAYAK', 1, null]]);
  assert.deepEqual(result.summary,
    { pengajuan_dinilai: 3, putaran_review: 4, layak_tanpa_revisi: 1, menunggu_revisi: 1 });
  assert.equal(result.periode.length, 1);
});

test('filter dan halaman tidak mengubah ringkasan', async () => {
  const db = fakeDb([
    assignment(2, 12, [round(3, 'TIDAK_LAYAK', '2026-11-09', 1)]),
    assignment(3, 13, [round(4, 'LAYAK', '2026-10-28', 1)]),
  ]);
  const result = await listReviewHistory(db, 70, { ...query, hasil: 'LAYAK', q: 'nim13', limit: 1 });
  assert.deepEqual(result.items.map((item) => item.pengajuan_id), [13]);
  assert.equal(result.pagination.total, 1);
  assert.equal(result.summary.pengajuan_dinilai, 2);
});

test('pengajuan yang pembimbingnya sudah ditetapkan atau penugasannya berakhir tidak menunggu apa pun', async () => {
  const db = fakeDb([
    assignment(1, 11, [round(1, 'TIDAK_LAYAK', '2026-10-05', 1)], {}, { penugasan_dosen: [{ id: 99 }] }),
    assignment(2, 12, [round(2, 'TIDAK_LAYAK', '2026-10-06', 1)], { status_penugasan: 'NONAKTIF' }),
  ]);
  const result = await listReviewHistory(db, 70, query);
  assert.deepEqual(result.items.map((item) => [item.tindak_lanjut, item.penugasan_aktif]),
    [[null, false], [null, true]]);
});

test('rincian mengurutkan putaran dan revisi mahasiswa', async () => {
  const db = fakeDb([assignment(1, 11, [round(2, 'LAYAK', '2026-11-12', 2), round(1, 'TIDAK_LAYAK', '2026-10-21', 1)])],
    [{ id: 202, nomor_versi: 2, created_at: at('2026-11-02') }]);
  const detail = await getReviewHistoryDetail(db, 70, 11);
  assert.deepEqual(detail.kejadian.map((event) => [event.jenis, event.nomor_versi]),
    [['REVIEW', 1], ['REVISI', 2], ['REVIEW', 2]]);
  assert.equal(detail.kejadian[1].catatan, 'sudah diperbaiki');
  assert.deepEqual(detail.tim, { jumlah_reviewer_aktif: 1, jumlah_layak: 1 });
});

test('penugasan berakhir: catatan tetap terbaca, versi lanjutan dan unduhan ditutup', async () => {
  const db = fakeDb([assignment(1, 11, [round(1, 'TIDAK_LAYAK', '2026-10-21', 1)], { status_penugasan: 'NONAKTIF' })]);
  const detail = await getReviewHistoryDetail(db, 70, 11);
  assert.equal(detail.tim, null);
  assert.equal(detail.kejadian[0].catatan, 'catatan 1');
  assert.deepEqual(db.calls.versions.id, { in: [201] });
  await assert.rejects(downloadHistoryProposal(db, 70, 11, 201), { status: 403, code: 'ASSIGNMENT_REQUIRED' });
});

test('pengajuan atau berkas di luar riwayat sendiri tidak ditemukan', async () => {
  const db = fakeDb([assignment(1, 11, [round(1, 'LAYAK', '2026-10-21', 1)])]);
  await assert.rejects(getReviewHistoryDetail(db, 70, 999), { status: 404 });
  await assert.rejects(downloadHistoryProposal(db, 70, 11, 999), { status: 404, code: 'DOCUMENT_NOT_FOUND' });
  await assert.rejects(downloadHistorySheet(db, 70, 11, 999), { status: 404, code: 'DOCUMENT_NOT_FOUND' });
});
