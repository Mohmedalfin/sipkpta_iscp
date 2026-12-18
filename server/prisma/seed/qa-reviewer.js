import assert from 'node:assert/strict';

export const qaReviewerScenarios = Object.freeze([
  'menunggu', 'layak', 'tidak-layak', 'massal.a', 'massal.b', 'nonaktif',
]);

export async function seedQaReviewer(db, { seed, settings, reviewer }) {
  for (const [order, stage] of settings.stages.entries()) {
    for (const [index, scenario] of qaReviewerScenarios.entries()) {
      const reviewed = scenario === 'layak' || scenario === 'tidak-layak';
      const row = await seed(order, stage, 'reviewer.' + scenario, {
        status: reviewed && scenario === 'layak' ? 'ACC' : 'DIAJUKAN',
        revision: scenario === 'tidak-layak',
        reviewerPending: !reviewed,
      }, 650 + order * 20 + index);
      if (!row || scenario !== 'nonaktif') continue;
      const assignment = await db.penugasanDosen.findFirstOrThrow({
        where: { pengajuan_id: row.id, dosen_id: reviewer.profileId, jenis_penugasan: 'REVIEWER' },
      });
      await db.penugasanDosen.update({
        where: { id: assignment.id },
        data: { status_penugasan: 'NONAKTIF', berakhir_at: new Date(),
          alasan_perubahan: 'Skenario QA penugasan Reviewer nonaktif.' },
      });
    }
  }
}

export async function verifyQaReviewer(db, { read, login, request }) {
  const token = await login('qa.reviewer', 'REVIEWER');
  for (const stage of ['KP', 'ISCP', 'TA']) {
    const listing = await read('/api/reviewer/pengajuan?tahap=' + stage + '&limit=100', token);
    for (const scenario of qaReviewerScenarios) {
      const loginId = 'qa.' + stage.toLowerCase() + '.reviewer.' + scenario;
      const row = await db.pengajuan.findFirstOrThrow({
        where: { mahasiswa: { user: { login_id: loginId } }, tahap_akademik: { kode_tahap: stage } },
        orderBy: { id: 'desc' },
        select: { id: true },
      });
      const task = listing.items.find((item) => item.pengajuan_id === row.id);
      if (scenario === 'nonaktif') {
        assert.equal(task, undefined, loginId + ' tidak tampil dalam antrean aktif');
        const response = await request('/api/reviewer/pengajuan/' + row.id + '?tahap=' + stage, token);
        assert.equal(response.status, 403, loginId + ' detail tertutup');
        continue;
      }
      assert.ok(task, loginId + ' tampil dalam antrean');
      const expected = scenario === 'layak' ? 'LAYAK' : scenario === 'tidak-layak' ? 'TIDAK_LAYAK' : 'BELUM_DIREVIEW';
      assert.equal(task.review_saya, expected, loginId);
      await read('/api/reviewer/pengajuan/' + row.id + '?tahap=' + stage, token);
      const pdf = await request('/api/reviewer/pengajuan/' + row.id + '/proposal/file?tahap=' + stage, token);
      assert.equal(pdf.status, 200, loginId + ' PDF privat');
      assert.match(pdf.headers.get('content-type') ?? '', /pdf/i);
      if (scenario === 'tidak-layak') {
        const history = await read('/api/reviewer/pengajuan/' + row.id + '/riwayat?tahap=' + stage, token);
        assert.ok(history, loginId + ' riwayat review');
      }
    }
  }
  console.log('QA Reviewer PASS: antrean, status, detail, PDF, riwayat, dan nonaktivasi pada KP/ISCP/TA.');
}
