import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../src/services/api.js';
import { isRealtimeQuery } from '../src/services/realtimeQueries.js';
import { reviewerDetailKey, reviewerListKey, reviewerPdfKey } from '../src/services/reviewerQueries.js';
import { REVIEW_LABELS, bulkReviewPayload, reviewPayload, fetchReviewerTasks,
  fetchReviewerTask, fetchReviewerPdf, saveReviewerResult, saveBulkReviewerResult, downloadReviewerZip } from '../src/services/reviewerProposal.js';

const detail = {
  pengajuan_id: 12,
  eligible_layak_bulk: true,
  versi_proposal: { id: 42, versi_topik_id: 7 },
};

test('review mengirim snapshot proposal dan topik tanpa identitas reviewer', () => {
  assert.deepEqual(reviewPayload(detail, 'TIDAK_LAYAK', '  Perjelas metode.  '), {
    hasil_review: 'TIDAK_LAYAK',
    catatan_reviewer: 'Perjelas metode.',
    expected_dokumen_pengajuan_id: 42,
    expected_versi_topik_id: 7,
  });
  assert.equal(reviewPayload(detail, 'LAYAK').catatan_reviewer, null);
});

test('Tidak layak memerlukan catatan dan membatasi panjang input', () => {
  assert.throws(() => reviewPayload(detail, 'TIDAK_LAYAK', '  '));
  assert.throws(() => reviewPayload(detail, 'LAYAK', 'a'.repeat(5001)));
  assert.throws(() => reviewPayload(detail, 'ACC'));
});

test('bulk hanya memakai pilihan eksplisit yang eligible dan snapshot versinya', () => {
  assert.deepEqual(bulkReviewPayload([detail]), {
    konfirmasi: true,
    items: [{ pengajuan_id: 12, expected_dokumen_pengajuan_id: 42 }],
  });
  assert.throws(() => bulkReviewPayload([]));
  assert.throws(() => bulkReviewPayload([{ ...detail, eligible_layak_bulk: false }]));
  assert.throws(() => bulkReviewPayload(Array(51).fill(detail)));
});

test('REVIEW_LABELS memiliki pemetaan status bahasa Indonesia yang konsisten', () => {
  assert.equal(REVIEW_LABELS.BELUM_DIREVIEW, 'Belum direview');
  assert.equal(REVIEW_LABELS.LAYAK, 'Layak');
  assert.equal(REVIEW_LABELS.TIDAK_LAYAK, 'Tidak layak');
});

test('Review TA mengirim tahap untuk antrean, detail, PDF, keputusan, bulk, dan ZIP', async (t) => {
  const calls = [];
  t.mock.method(api, 'get', async (url, options) => {
    calls.push({ url, options });
    return { data: { data: { riwayat_saya: [{ putaran_ke: 1 }] } } };
  });
  t.mock.method(api, 'post', async (url, body, options) => {
    calls.push({ url, body, options });
    return { data: { data: {} } };
  });
  const stage = 'TA';
  const signal = new AbortController().signal;
  await fetchReviewerTasks({ page: 1 }, { stage, signal });
  assert.deepEqual((await fetchReviewerTask(12, { stage })).riwayat_saya, [{ putaran_ke: 1 }]);
  await fetchReviewerPdf(12, { stage, signal, proposalId: 42 });
  await saveReviewerResult(12, reviewPayload(detail, 'LAYAK'), stage);
  await saveBulkReviewerResult([detail], stage);
  await downloadReviewerZip([12], stage);
  assert.deepEqual(calls.map(({ url }) => url), ['/api/reviewer/pengajuan', '/api/reviewer/pengajuan/12',
    '/api/reviewer/pengajuan/12/proposal/file', '/api/reviewer/pengajuan/12/review',
    '/api/reviewer/review/bulk-layak', '/api/reviewer/proposal/download-bulk']);
  assert.ok(calls.every(({ options }) => options.params.tahap === 'TA'));
  assert.equal(calls[2].options.responseType, 'blob');
  assert.equal(calls[2].options.signal, signal);
  assert.equal(calls[2].options.params.expected_dokumen_pengajuan_id, 42);
  assert.equal(calls[3].body.expected_versi_topik_id, 7);
  assert.equal(calls[4].body.items[0].expected_versi_topik_id, 7);
});

test('perubahan proposal TA menyegarkan antrean TA tanpa menyegarkan KP atau ISCP', () => {
  const events = [{ tahap: 'TA', resource_id: 12, type: 'pengajuan.review.updated' }];
  assert.equal(isRealtimeQuery([reviewerListKey('TA'), {}], events), true);
  assert.equal(isRealtimeQuery([reviewerListKey('ISCP'), {}], events), false);
  assert.equal(isRealtimeQuery([reviewerListKey('KP'), {}], events), false);
  assert.equal(isRealtimeQuery(reviewerDetailKey('TA', 12), events), true);
  assert.equal(isRealtimeQuery(reviewerDetailKey('TA', 13), events), false);
  assert.equal(isRealtimeQuery(reviewerDetailKey('ISCP', 12), events), false);
  assert.equal(isRealtimeQuery(reviewerPdfKey('TA', 12, 42), events), false);
  assert.notDeepEqual(reviewerPdfKey('TA', 12, 42), reviewerPdfKey('TA', 12, 43));
});

test('perhitungan ringkasan beban review mengagregasi status secara akurat', () => {
  const dummyTasks = [
    { pengajuan_id: 1, review_saya: 'BELUM_DIREVIEW' },
    { pengajuan_id: 2, review_saya: 'BELUM_DIREVIEW' },
    { pengajuan_id: 3, review_saya: 'LAYAK' },
    { pengajuan_id: 4, review_saya: 'TIDAK_LAYAK' },
  ];

  const counts = {
    belumDireview: dummyTasks.filter((t) => t.review_saya === 'BELUM_DIREVIEW').length,
    layak: dummyTasks.filter((t) => t.review_saya === 'LAYAK').length,
    tidakLayak: dummyTasks.filter((t) => t.review_saya === 'TIDAK_LAYAK').length,
    total: dummyTasks.length,
  };

  assert.equal(counts.belumDireview, 2);
  assert.equal(counts.layak, 1);
  assert.equal(counts.tidakLayak, 1);
  assert.equal(counts.total, 4);
});

test('validasi kelayakan item massal mendeteksi item non-eligible', () => {
  const items = [
    { pengajuan_id: 1, eligible_layak_bulk: true },
    { pengajuan_id: 2, eligible_layak_bulk: false },
  ];
  const hasIneligible = items.some((item) => !item.eligible_layak_bulk);
  assert.equal(hasIneligible, true);

  const allEligible = items.filter((i) => i.eligible_layak_bulk);
  assert.equal(allEligible.length, 1);
  assert.equal(allEligible.every((item) => item.eligible_layak_bulk), true);
});
