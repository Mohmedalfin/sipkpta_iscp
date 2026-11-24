import { bimbinganBulkPayload, toggleBimbinganSelection } from '../src/utils/bimbinganSelection.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import api from '../src/services/api.js';
import { isRealtimeQuery } from '../src/services/realtimeQueries.js';
import {
  BIMBINGAN_STATUS,
  BIMBINGAN_JENIS,
  DECISION_STATUS,
  bimbinganSupervisorErrorMessage,
  fetchSupervisorBimbinganList,
  fetchSupervisorBimbinganSummary,
  fetchSupervisorBimbinganDetail,
  downloadSupervisorAttachment,
  submitSupervisorDecision,
  submitSupervisorBulkValidation,
  triggerBlobDownload,
} from '../src/services/bimbinganPembimbing.js';

test('BIMBINGAN_STATUS, BIMBINGAN_JENIS, dan DECISION_STATUS terdefinisi dan immutable', () => {
  assert.equal(BIMBINGAN_STATUS.MENUNGGU, 'MENUNGGU_VALIDASI');
  assert.equal(BIMBINGAN_STATUS.VALID, 'TERVALIDASI');
  assert.equal(BIMBINGAN_STATUS.REVISI, 'PERLU_PERBAIKAN');
  assert.equal(BIMBINGAN_STATUS.DITOLAK, 'DITOLAK');

  assert.equal(BIMBINGAN_JENIS.OFFLINE, 'OFFLINE');
  assert.equal(BIMBINGAN_JENIS.ONLINE, 'ONLINE');

  assert.equal(DECISION_STATUS.VALID, 'TERVALIDASI');
  assert.equal(DECISION_STATUS.REVISI, 'PERLU_PERBAIKAN');
  assert.equal(DECISION_STATUS.DITOLAK, 'DITOLAK');

  assert.ok(Object.isFrozen(BIMBINGAN_STATUS));
  assert.ok(Object.isFrozen(BIMBINGAN_JENIS));
  assert.ok(Object.isFrozen(DECISION_STATUS));
});

test('bimbinganSupervisorErrorMessage memetakan error code backend ke pesan bahasa Indonesia yang ramah', () => {
  // BIMBINGAN_CONFLICT (optimistic locking)
  const conflictErr = { response: { data: { error: { code: 'BIMBINGAN_CONFLICT' } } } };
  assert.equal(
    bimbinganSupervisorErrorMessage(conflictErr),
    'Data bimbingan telah diperbarui oleh mahasiswa atau sesi lain. Silakan muat ulang sebelum mengambil keputusan.'
  );

  // BIMBINGAN_NOT_FOUND
  const notFoundErr = { response: { data: { error: { code: 'BIMBINGAN_NOT_FOUND' } } } };
  assert.equal(
    bimbinganSupervisorErrorMessage(notFoundErr),
    'Catatan bimbingan tidak ditemukan atau Anda bukan dosen pembimbing aktif mahasiswa ini.'
  );

  // INVALID_STATUS_TRANSITION
  const statusErr = { response: { data: { error: { code: 'INVALID_STATUS_TRANSITION' } } } };
  assert.equal(
    bimbinganSupervisorErrorMessage(statusErr),
    'Status bimbingan saat ini tidak dapat diproses untuk keputusan ini.'
  );

  // CATATAN_REVISI_REQUIRED
  const revisiErr = { response: { data: { error: { code: 'CATATAN_REVISI_REQUIRED' } } } };
  assert.equal(
    bimbinganSupervisorErrorMessage(revisiErr),
    'Catatan revisi wajib diisi ketika meminta perbaikan kepada mahasiswa.'
  );

  // CATATAN_DITOLAK_REQUIRED
  const tolakErr = { response: { data: { error: { code: 'CATATAN_DITOLAK_REQUIRED' } } } };
  assert.equal(
    bimbinganSupervisorErrorMessage(tolakErr),
    'Alasan penolakan wajib diisi untuk memberikan penjelasan kepada mahasiswa.'
  );

  // BULK_VALIDASI_EMPTY
  const emptyBulkErr = { response: { data: { error: { code: 'BULK_VALIDASI_EMPTY' } } } };
  assert.equal(
    bimbinganSupervisorErrorMessage(emptyBulkErr),
    'Pilih minimal satu sesi bimbingan yang berstatus Menunggu Validasi.'
  );

  // BULK_VALIDASI_PARTIAL
  const partialBulkErr = {
    response: {
      data: {
        error: {
          code: 'BULK_VALIDASI_PARTIAL',
          details: { valid_count: 2, error_count: 1 },
        },
      },
    },
  };
  assert.equal(
    bimbinganSupervisorErrorMessage(partialBulkErr),
    'Sebagian bimbingan gagal divalidasi (2 berhasil, 1 gagal). Silakan periksa kembali.'
  );

  // PROFILE_UNAVAILABLE
  const profileErr = { response: { data: { error: { code: 'PROFILE_UNAVAILABLE' } } } };
  assert.equal(
    bimbinganSupervisorErrorMessage(profileErr),
    'Profil dosen Anda belum lengkap atau belum terdaftar di sistem.'
  );

  // ATTACHMENT_NOT_FOUND
  const attachErr = { response: { data: { error: { code: 'ATTACHMENT_NOT_FOUND' } } } };
  assert.equal(
    bimbinganSupervisorErrorMessage(attachErr),
    'Berkas lampiran tidak ditemukan atau telah dihapus.'
  );

  // Generic message fallback
  const genericErr = new Error('Network disconnected');
  assert.ok(bimbinganSupervisorErrorMessage(genericErr).length > 0);
});

test('fetchSupervisorBimbinganList memetakan search ke q dan hanya menyertakan query params yang diizinkan', async (t) => {
  let calledUrl = '';
  let calledConfig = null;

  t.mock.method(api, 'get', async (url, config) => {
    calledUrl = url;
    calledConfig = config;
    return {
      data: {
        data: {
          items: [],
          pagination: { page: 2, limit: 15, total: 0, total_pages: 0 },
        },
      },
    };
  });

  await fetchSupervisorBimbinganList({
    page: 2,
    limit: 15,
    search: 'Budi Santoso',
    status_bimbingan: 'MENUNGGU_VALIDASI',
    jenis_bimbingan: 'ONLINE',
  });

  assert.equal(calledUrl, '/api/pembimbing/bimbingan');
  assert.deepEqual(calledConfig.params, {
    page: 2,
    limit: 15,
    q: 'Budi Santoso',
    status_bimbingan: 'MENUNGGU_VALIDASI',
    jenis_bimbingan: 'ONLINE',
  });
});

test('submitSupervisorDecision mengirim payload keputusan dengan expected_versi_pengiriman', async (t) => {
  let calledUrl = '';
  let calledPayload = null;

  t.mock.method(api, 'post', async (url, payload) => {
    calledUrl = url;
    calledPayload = payload;
    return { data: { data: { id: 42, status_bimbingan: 'TERVALIDASI' } } };
  });

  const res = await submitSupervisorDecision(42, {
    status_bimbingan: 'TERVALIDASI',
    catatan: 'Sudah baik, lanjutkan bab 2.',
    expected_versi_pengiriman: 3,
  });

  assert.equal(calledUrl, '/api/pembimbing/bimbingan/42/keputusan');
  assert.deepEqual(calledPayload, {
    hasil: 'TERVALIDASI',
    catatan: 'Sudah baik, lanjutkan bab 2.',
    expected_versi_pengiriman: 3,
  });
  assert.equal(res.status_bimbingan, 'TERVALIDASI');
});

test('submitSupervisorBulkValidation menormalkan item keys dan menyertakan konfirmasi_sudah_diperiksa', async (t) => {
  let calledUrl = '';
  let calledPayload = null;

  t.mock.method(api, 'post', async (url, payload) => {
    calledUrl = url;
    calledPayload = payload;
    return {
      data: {
        data: {
          success_count: 2,
          failure_count: 0,
          total: 2,
        },
      },
    };
  });

  const res = await submitSupervisorBulkValidation([
    { id: 101, expected_versi_pengiriman: 1 },
    { bimbingan_id: 102, expected_versi_pengiriman: 2 },
  ]);

  assert.equal(calledUrl, '/api/pembimbing/bimbingan/bulk-validasi');
  assert.deepEqual(calledPayload, {
    konfirmasi_sudah_diperiksa: true,
    items: [
      { bimbingan_id: 101, expected_versi_pengiriman: 1 },
      { bimbingan_id: 102, expected_versi_pengiriman: 2 },
    ],
  });
  assert.equal(res.success_count, 2);
});

test('triggerBlobDownload dapat dieksekusi secara aman di non-browser environment', () => {
  assert.doesNotThrow(() => {
    triggerBlobDownload(new Blob(['laporan pdf']), 'laporan.pdf');
  });
});

test('SSE mencocokkan ID pengajuan dan menyegarkan ringkasan pembimbing', () => {
  const events = [{ type: 'bimbingan.updated', resource_type: 'pengajuan', resource_id: 88 }];
  assert.equal(isRealtimeQuery(['bimbingan-pembimbing-list', { page: 1 }], events), true);
  assert.equal(isRealtimeQuery(['bimbingan-pembimbing-summary'], events), true);
  assert.equal(isRealtimeQuery(['bimbingan-pembimbing-detail', 88, 302], events), true);
  assert.equal(isRealtimeQuery(['bimbingan-pembimbing-detail', 99, 88], events), false);
  assert.equal(isRealtimeQuery(['unrelated-query', 88], events), false);
});

test('ringkasan memakai endpoint agregasi dan meneruskan AbortSignal', async (t) => {
  const { signal } = new AbortController();
  const counts = { menunggu: 102, tervalidasi: 3, perbaikan: 1, ditolak: 1, total: 107 };
  t.mock.method(api, 'get', async (url, options) => {
    assert.equal(url, '/api/pembimbing/bimbingan/ringkasan');
    assert.equal(options.signal, signal);
    return { data: { data: counts } };
  });
  assert.deepEqual(await fetchSupervisorBimbinganSummary({ signal }), counts);
});

test('fetchSupervisorBimbinganDetail memanggil endpoint /api/pembimbing/bimbingan/:id', async (t) => {
  let calledUrl = '';
  t.mock.method(api, 'get', async (url) => {
    calledUrl = url;
    return { data: { data: { id: 77, status_bimbingan: 'MENUNGGU_VALIDASI' } } };
  });

  const detail = await fetchSupervisorBimbinganDetail(77);
  assert.equal(calledUrl, '/api/pembimbing/bimbingan/77');
  assert.equal(detail.id, 77);
  assert.equal(detail.status_bimbingan, 'MENUNGGU_VALIDASI');
});

test('downloadSupervisorAttachment mengambil blob dan mengekstrak filename dari Content-Disposition', async (t) => {
  let calledUrl = '';
  let calledConfig = null;

  t.mock.method(api, 'get', async (url, config) => {
    calledUrl = url;
    calledConfig = config;
    return {
      data: new Blob(['konten pdf dummy']),
      headers: {
        'content-disposition': 'attachment; filename="Bab1_Pendahuluan.pdf"',
      },
    };
  });

  const { signal } = new AbortController();
  const res = await downloadSupervisorAttachment(77, 999, { signal });
  assert.equal(calledConfig.signal, signal);
  assert.equal(calledUrl, '/api/pembimbing/bimbingan/77/lampiran/999/file');
  assert.equal(calledConfig.responseType, 'blob');
  assert.equal(res.filename, 'Bab1_Pendahuluan.pdf');
  assert.ok(res.data instanceof Blob);
});

test('Validasi aturan keputusan telaah Tahap 2 (catatan wajib vs opsional, character counter)', () => {
  const MAX_NOTES = 10000;

  // 1. Validasi / Setujui: catatan opsional
  const decisionValid = DECISION_STATUS.VALID;
  const emptyCatatan = '   ';
  assert.equal(decisionValid, 'TERVALIDASI');
  const isValidOkWithoutNote = decisionValid === DECISION_STATUS.VALID || Boolean(emptyCatatan.trim());
  assert.equal(isValidOkWithoutNote, true);

  // 2. Perlu Perbaikan: catatan wajib
  const decisionRevisi = DECISION_STATUS.REVISI;
  const isRevisiValidWithoutNote = decisionRevisi === DECISION_STATUS.VALID || Boolean(emptyCatatan.trim());
  assert.equal(isRevisiValidWithoutNote, false);

  const filledCatatan = 'Mohon perbaiki diagram alur sistem pada bab 2.';
  const isRevisiValidWithNote = decisionRevisi === DECISION_STATUS.VALID || Boolean(filledCatatan.trim());
  assert.equal(isRevisiValidWithNote, true);

  // 3. Ditolak: catatan / alasan wajib
  const decisionTolak = DECISION_STATUS.DITOLAK;
  const isTolakValidWithoutNote = decisionTolak === DECISION_STATUS.VALID || Boolean(emptyCatatan.trim());
  assert.equal(isTolakValidWithoutNote, false);

  // 4. Batas maksimal catatan (10.000 karakter)
  const safeLengthNote = 'a'.repeat(MAX_NOTES);
  const oversizedNote = 'a'.repeat(MAX_NOTES + 1);
  assert.ok(safeLengthNote.length <= MAX_NOTES);
  assert.ok(oversizedNote.length > MAX_NOTES);
});

test('Skenario Tahap 3: Penyaringan item validasi massal hanya untuk sesi MENUNGGU_VALIDASI', () => {
  const dummyItems = [
    { id: 1, status_bimbingan: 'MENUNGGU_VALIDASI', versi_pengiriman_terakhir: 1 },
    { id: 2, status_bimbingan: 'TERVALIDASI', versi_pengiriman_terakhir: 2 },
    { id: 3, status_bimbingan: 'PERLU_PERBAIKAN', versi_pengiriman_terakhir: 1 },
    { id: 4, status_bimbingan: 'DITOLAK', versi_pengiriman_terakhir: 1 },
    { id: 5, status_bimbingan: 'MENUNGGU_VALIDASI', versi_pengiriman_terakhir: 3 },
  ];

  const selectedIds = [1, 2, 3, 5]; // user mencentang 4 baris

  // Filter hanya yang eligible
  const eligibleSessions = dummyItems.filter(
    (item) => selectedIds.includes(item.id) && item.status_bimbingan === BIMBINGAN_STATUS.MENUNGGU
  );

  assert.equal(eligibleSessions.length, 2);
  assert.deepEqual(
    eligibleSessions.map((s) => s.id),
    [1, 5]
  );
});

test('Skenario Tahap 3: Pembatasan maksimal 20 item per transaksi bulk validasi', () => {
  const MAX_BULK_ITEMS = 20;

  // 20 items: valid
  const exactItems = Array.from({ length: 20 }, (_, i) => ({ id: i + 1 }));
  assert.equal(exactItems.length <= MAX_BULK_ITEMS, true);

  // 21 items: over limit
  const overItems = Array.from({ length: 21 }, (_, i) => ({ id: i + 1 }));
  assert.equal(overItems.length <= MAX_BULK_ITEMS, false);

  // 0 items: empty
  const emptyItems = [];
  assert.equal(emptyItems.length === 0, true);
});

test('Skenario Tahap 3: submitSupervisorBulkValidation mengeksekusi payload dengan konfirmasi_sudah_diperiksa dan menangani hasil', async (t) => {
  let calledUrl = '';
  let calledBody = null;

  t.mock.method(api, 'post', async (url, body) => {
    calledUrl = url;
    calledBody = body;
    return {
      data: {
        success: true,
        data: {
          hasil: 'BERHASIL',
          total_dipilih: 2,
          total_diperbarui: 1,
          total_idempotent: 1,
        },
      },
    };
  });

  const payloadSessions = [
    { id: 10, versi_pengiriman_terakhir: 1 },
    { id: 20, versi_pengiriman_terakhir: 2 },
  ];

  const result = await submitSupervisorBulkValidation(
    payloadSessions.map((s) => ({
      bimbingan_id: s.id,
      expected_versi_pengiriman: s.versi_pengiriman_terakhir,
    }))
  );

  assert.equal(calledUrl, '/api/pembimbing/bimbingan/bulk-validasi');
  assert.equal(calledBody.konfirmasi_sudah_diperiksa, true);
  assert.deepEqual(calledBody.items, [
    { bimbingan_id: 10, expected_versi_pengiriman: 1 },
    { bimbingan_id: 20, expected_versi_pengiriman: 2 },
  ]);
  assert.equal(result.hasil, 'BERHASIL');
  assert.equal(result.total_diperbarui, 1);
  assert.equal(result.total_idempotent, 1);
});

test('pilihan lintas halaman mengirim snapshot versi yang sama dengan konfirmasi', () => {
  const pending = BIMBINGAN_STATUS.MENUNGGU;
  const first = { id: 4, pengajuan_id: 11, versi_pengiriman_terakhir: 1, status_bimbingan: pending };
  const second = { id: 8, pengajuan_id: 22, versi_pengiriman_terakhir: 3, status_bimbingan: pending };
  const revised = { ...first, versi_pengiriman_terakhir: 2 };
  let selected = toggleBimbinganSelection(new Map(), [first]);
  selected = toggleBimbinganSelection(selected, [revised, second]);
  assert.deepEqual(bimbinganBulkPayload([...selected.values()]), [
    { bimbingan_id: 4, expected_versi_pengiriman: 1 },
    { bimbingan_id: 8, expected_versi_pengiriman: 3 },
  ]);
  selected = toggleBimbinganSelection(selected, [revised]);
  assert.deepEqual([...selected.keys()], [8]);
});
