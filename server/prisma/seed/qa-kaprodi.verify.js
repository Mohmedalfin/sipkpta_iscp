import assert from 'node:assert/strict';

const REVIEWER = '/api/kaprodi/akademik/penugasan-reviewer';
const SUPERVISOR = '/api/kaprodi/manajemen-pembimbing';

function fixture(db, stage, key) {
  return db.pengajuan.findFirstOrThrow({ where: { tahap_akademik: { kode_tahap: stage }, jenis_pengajuan: 'REGULER',
    mahasiswa: { user: { login_id: `qa.${stage.toLowerCase()}.kaprodi.${key}` } } },
  select: { id: true, periode_akademik_id: true } });
}

async function verifyReviewer(db, { read, request, kaprodi }, stage) {
  const stageQuery = `tahap=${stage}`;
  const draft = async (key) => (await read(`${REVIEWER}/${(await fixture(db, stage, key)).id}?${stageQuery}`, kaprodi)).item;
  const { id, periode_akademik_id: period } = await fixture(db, stage, 'reviewer.satuan');
  const listQuery = `${stageQuery}&periode=${period}&q=kaprodi%20reviewer&limit=2&sort=nama_asc`;
  const first = await read(`${REVIEWER}?${listQuery}`, kaprodi);
  const last = await read(`${REVIEWER}?${listQuery}&page=2`, kaprodi);
  assert.equal(first.feature_enabled, true, stage);
  assert.equal(first.pagination.total, 4, stage);
  assert.equal(first.pagination.total_pages, 2, stage);
  const rows = [...first.items, ...last.items];
  assert.equal(new Set(rows.map((row) => row.id)).size, 4, stage);
  assert.ok(rows.every((row) => row.kode_tahap === stage && row.periode_akademik_id === period), stage);
  assert.equal(first.summary.BELUM_DITUGASKAN, 3, stage);

  const unassigned = await draft('reviewer.satuan');
  assert.equal(unassigned.id, id);
  assert.equal(unassigned.can_assign_reviewer, true, stage);
  assert.equal(unassigned.jumlah_reviewer_aktif, 0, stage);
  assert.equal(unassigned.status_pemeriksaan_berkas, 'BELUM_DIPERIKSA', stage);
  const pdf = await request(`${REVIEWER}/${id}/dokumen/${unassigned.proposal_terkini_id}/file?${stageQuery}`, kaprodi);
  assert.equal(pdf.status, 200, stage);
  assert.match(pdf.headers.get('content-type') ?? '', /application\/pdf/i, stage);
  assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString(), '%PDF-', stage);

  for (const key of ['reviewer.massal.a', 'reviewer.massal.b']) {
    const row = await draft(key);
    assert.equal(row.draf_reviewer.pilihan[0]?.dosen.kode_dosen, 'qa.reviewer.slot', key);
    assert.equal(row.draf_reviewer.aktif.length, 0, key);
  }
  const replacement = await draft('reviewer.ganti');
  assert.equal(replacement.reviewer[0]?.hasil_versi_terkini, 'TIDAK_LAYAK', stage);
  const workload = await read(REVIEWER + '/beban/' + period + '?cakupan=' + stage + '&q=qa.reviewer.slot', kaprodi);
  const batchReviewer = workload.items.find(({ kode_dosen }) => kode_dosen === 'qa.reviewer.slot');
  assert.ok(batchReviewer, stage);
  const detail = await read(REVIEWER + '/beban/' + period + '/dosen/' + batchReviewer.id + '/penugasan?cakupan=' + stage, kaprodi);
  assert.equal(batchReviewer.jumlah_penugasan_aktif, detail.pagination.total, stage);
  const candidates = await read(`${REVIEWER}/kandidat?${stageQuery}&pengajuan_id=${id}`, kaprodi);
  assert.ok(candidates.items.some(({ kode_dosen }) => kode_dosen === 'qa.reviewer.cadangan'), stage);
}

async function verifySupervisor(db, { read, kaprodi }, stage) {
  const detail = async (key) => (await read(`${SUPERVISOR}/${(await fixture(db, stage, key)).id}?tahap=${stage}`, kaprodi)).item;
  const replaceable = await detail('pembimbing.ganti');
  assert.equal(replaceable.can_replace_pembimbing, true, stage);
  assert.equal(replaceable.riwayat_pembimbing[0]?.status_penugasan, 'AKTIF', stage);
  const locked = await detail('pembimbing.terkunci');
  assert.equal(locked.can_replace_pembimbing, false, stage);
  assert.ok(locked.alasan_aksi_tidak_tersedia.includes('SUPERVISION_STARTED'), stage);

  const ready = await detail('pembimbing.siap');
  assert.equal(ready.pembimbing, null, stage);
  if (stage === 'KP') {
    assert.equal(ready.status_finalisasi, 'SIAP_DITETAPKAN');
    for (const key of ['pembimbing.massal.a', 'pembimbing.massal.b']) {
      const row = await detail(key);
      assert.equal(row.draf_pembimbing.pilihan?.dosen.kode_dosen, 'qa.pembimbing.cadangan', key);
      assert.equal(row.pembimbing, null, key);
    }
    return;
  }
  assert.equal(ready.status_finalisasi, 'SIAP_DIWARISKAN', stage);
  assert.equal(ready.pilihan_topik, 'BARU', stage);
  assert.equal(ready.pembimbing_warisan?.kode_dosen, 'qa.pembimbing.waris', stage);
  const continuation = await detail('pembimbing.lanjut');
  assert.equal(continuation.pilihan_topik, 'LANJUT', stage);
  assert.equal(continuation.status_finalisasi, 'SIAP_DIWARISKAN', stage);
  assert.equal(continuation.draf_pembimbing.pilihan?.dosen.kode_dosen, 'qa.pembimbing.waris', stage);
  assert.equal((await detail('pembimbing.otomatis')).status_finalisasi, 'BELUM_SIAP', stage);
  assert.equal((await detail('pembimbing.manual')).status_finalisasi, 'PERLU_PENETAPAN_MANUAL', stage);
  const quotas = await read(`${SUPERVISOR}/kuota/${ready.periode_akademik_id}?cakupan=${stage}&q=qa.pembimbing.waris`, kaprodi);
  assert.equal(quotas.items[0]?.batas_manual, null, stage);
}

export async function verifyQaKaprodi(db, { read, request, login }) {
  const kaprodi = await login('qa.kaprodi', 'KAPRODI');
  const reviewer = await login('qa.reviewer.cadangan', 'REVIEWER');
  await login('qa.reviewer.slot', 'REVIEWER');
  await login('qa.pembimbing.cadangan', 'PEMBIMBING');
  for (const path of [REVIEWER, SUPERVISOR]) {
    assert.equal((await request(`${path}?tahap=KP`)).status, 401, path);
    assert.equal((await request(`${path}?tahap=KP`, reviewer)).status, 403, path);
  }
  for (const stage of ['KP', 'ISCP', 'TA']) {
    await verifyReviewer(db, { read, request, kaprodi }, stage);
    await verifySupervisor(db, { read, kaprodi }, stage);
    console.log(`${stage} lulus: antrean, PDF, draf dan beban Reviewer, status Pembimbing serta pembatasan akses.`);
  }
}
