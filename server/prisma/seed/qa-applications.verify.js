import assert from 'node:assert/strict';
import { qaContinuationScenarios, qaExtensionRejection, qaPassword, qaReviewScenarios, qaStages, qaStates } from './qa-applications.js';
import { verifyQaKaprodi } from './qa-kaprodi.verify.js';
import { verifyQaGuidance } from './qa-bimbingan.verify.js';
import { verifyQaReviewer } from './qa-reviewer.js';

export async function verifyQaApplications(db, base, { continuationOnly = false, kaprodiOnly = false, guidanceOnly = false, reviewerOnly = false } = {}) {
  async function request(path, token, options) {
    return fetch(base + path, {
      ...options,
      signal: AbortSignal.timeout(8000),
      headers: { ...options?.headers, ...(token && { Authorization: 'Bearer ' + token }) },
    });
  }

  async function read(path, token) {
    const response = await request(path, token);
    assert.equal(response.status, 200, path);
    return (await response.json()).data;
  }

  async function login(id, role) {
    const response = await request('/api/auth/login', null, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ login_id: id, password: qaPassword }),
    });
    assert.equal(response.status, 200, id);
    const { data } = await response.json();
    assert.equal(data.user.activeRole, role, id);
    return data.accessToken;
  }

  function application(id, stage, kind = 'REGULER') {
    return db.pengajuan.findFirstOrThrow({
      where: { mahasiswa: { user: { login_id: id } }, tahap_akademik: { kode_tahap: stage }, jenis_pengajuan: kind },
      include: { dokumen_pengajuan: { include: { persyaratan_pengajuan: { include: { jenis_dokumen: true } } } },
        mahasiswa: { select: { id: true } }, riwayat_status: true },
      orderBy: { id: 'asc' },
    });
  }

  async function verifyContinuationSource(row, eligibility, sourceKey, id) {
    const source = await db.pengajuan.findUniqueOrThrow({
      where: { id: row.pengajuan_prasyarat_id },
      include: { versi_topik: true, topik_penelitian: true },
    });
    const version = await db.versiTopik.findUniqueOrThrow({ where: { id: row.versi_topik_id } });
    assert.equal(eligibility[sourceKey], source.id, id + ' prasyarat');
    assert.equal(source.status_pengerjaan, 'SELESAI', id);
    assert.equal(row.topik_penelitian_id, source.topik_penelitian_id, id + ' topik asal');
    assert.equal(eligibility.prefill_lanjut?.tema_penelitian_id, source.topik_penelitian.tema_penelitian_id, id);
    assert.equal(eligibility.prefill_lanjut?.judul_penelitian, source.versi_topik.judul_penelitian, id);
    assert.ok(version.nomor_versi > source.versi_topik.nomor_versi, id + ' versi topik baru');
  }

  if (kaprodiOnly) return verifyQaKaprodi(db, { request, read, login });
  if (guidanceOnly) return verifyQaGuidance(db, { request, read, login });
  if (reviewerOnly) return verifyQaReviewer(db, { request, read, login });

  const admin = await login('qa.admin', 'ADMIN_PRODI');
  const kaprodi = await login('qa.kaprodi', 'KAPRODI');
  const reviewer = await login('qa.reviewer', 'REVIEWER');
  await login('qa.pembimbing', 'PEMBIMBING');
  const outsider = await login('qa.baru', 'MAHASISWA');

  for (const stage of qaStages.filter((item) => !continuationOnly || item !== 'KP')) {
    const suffix = stage.toLowerCase();
    const studentRoot = stage === 'KP' ? '/api/pengajuan' : '/api/mahasiswa/pengajuan-' + suffix;
    const adminRoot = '/api/admin-prodi/pengajuan' + (stage === 'KP' ? '' : '-' + suffix);
    await read('/api/kaprodi/akademik/penugasan-reviewer/jadwal?tahap=' + stage, kaprodi);
    const continuation = stage === 'KP' ? [] : Object.entries(qaContinuationScenarios)
      .map(([key, scenario]) => ['lanjut.' + key, { ...scenario, isContinuation: true }]);
    const cases = continuationOnly ? continuation :
      [...Object.keys(qaStates).map((key) => [key, null]), ...Object.entries(qaReviewScenarios), ...continuation];
    for (const [key, scenario] of cases) {
      const id = 'qa.' + suffix + '.' + key;
      const token = await login(id, 'MAHASISWA');
      const eligibility = stage === 'KP' ? null : await read('/api/mahasiswa/kelayakan-' + suffix, token);
      const sourceKey = stage === 'ISCP' ? 'eligible_kp_pengajuan_id' : 'eligible_iscp_pengajuan_id';
      const periods = eligibility?.['periode_' + suffix] ?? [];
      if (scenario?.noApplication) {
        assert.deepEqual(await read(studentRoot, token).then((data) => data.items), [], id + ' belum punya pengajuan');
        const opensLanjut = periods.some((period) => period.can_create_jalur.LANJUT);
        if (scenario.prerequisitePending) {
          assert.equal(eligibility[sourceKey], null, id);
          assert.equal(opensLanjut, false, id);
        } else {
          assert.ok(eligibility[sourceKey] && eligibility.prefill_lanjut, id);
          if (periods.some((period) => period.is_open)) assert.equal(opensLanjut, true, id);
        }
        continue;
      }
      const row = await application(id, stage);
      const path = studentRoot + '/' + row.id;
      const detail = await read(path, token);
      assert.equal(detail.status_pengajuan, scenario?.status ?? row.status_pengajuan, id);
      if (eligibility) assert.equal(eligibility[sourceKey], row.pengajuan_prasyarat_id, id + ' prasyarat');
      if (scenario?.isContinuation) {
        assert.equal(detail.pilihan_topik, 'LANJUT', id);
        await verifyContinuationSource(row, eligibility, sourceKey, id);
        const period = periods.find((option) => option.periode.id === row.periode_akademik_id);
        if (scenario.status === 'TIDAK_ACC' && period?.is_open && period.pengajuan_id === row.id) {
          assert.equal(period.penolakan_terakhir?.id, row.id, id);
          assert.equal(period.can_create_jalur.LANJUT, true, id + ' dapat mengajukan lagi');
        }
      }
      const proposal = row.dokumen_pengajuan.find((doc) =>
        doc.is_terkini && doc.persyaratan_pengajuan.jenis_dokumen.kode_jenis === 'PROPOSAL_' + stage);
      if (scenario) assert.ok(proposal, id + ' proposal');
      if (scenario?.isContinuation) {
        assert.equal(proposal.persyaratan_pengajuan.pilihan_topik, 'LANJUT', id);
        assert.equal(proposal.sumber_dokumen, 'UNGGAH_BARU', id);
      }
      if (proposal) {
        assert.equal((await request(path + '/dokumen/' + proposal.id + '/file', token)).status, 200, id + ' PDF mahasiswa');
      }
      if (key === 'kirim' || key === 'lanjut.kirim' || scenario?.adminRevision || scenario?.status === 'TIDAK_ACC') {
        if (row.status_pengajuan !== 'DRAFT') await read(adminRoot + '/' + row.id, admin);
        const foreign = await request(path, outsider);
        assert.ok([403, 404].includes(foreign.status), id + ' pemilik lain tidak berwenang');
      }
      if (scenario?.adminRevision) {
        const isFile = scenario.adminRevision === 'BERKAS';
        const field = isFile ? 'status_pemeriksaan_berkas' : 'status_pemeriksaan_akademik';
        const note = isFile ? 'catatan_pemeriksaan_berkas' : 'catatan_pemeriksaan_akademik';
        assert.equal(detail[field], 'BELUM_OK', id);
        assert.ok(detail[note], id);
        assert.ok(row.riwayat_status.some((event) => event.jenis_status === scenario.adminRevision &&
          event.status_sesudah === 'BELUM_OK' && event.catatan === detail[note]), id);
        if (isFile) assert.equal(proposal.status_pemeriksaan, 'BELUM_OK', id);
      }
      if (scenario?.status === 'TIDAK_ACC') {
        assert.ok(detail.catatan_keputusan, id);
        const decision = row.riwayat_status.find((event) => event.jenis_status === 'PENGAJUAN' && event.status_sesudah === 'TIDAK_ACC');
        const adminUser = await db.user.findUniqueOrThrow({ where: { login_id: 'qa.admin' }, select: { id: true } });
        assert.equal(decision?.diubah_oleh_user_id, adminUser.id, id);
        assert.equal(decision.catatan, detail.catatan_keputusan, id);
      }
      if (scenario?.revision || scenario?.reviewerPending) {
        const review = await read(path + '/review', token);
        const expected = scenario.revision ? 'TIDAK_LAYAK' : 'BELUM_DIREVIEW';
        assert.ok(review.items.some((item) => item.status_penugasan === 'AKTIF' && item.hasil_versi_terkini === expected), id);
        const reviewerPath = '/api/reviewer/pengajuan/' + row.id;
        const query = '?tahap=' + stage;
        const response = await request(reviewerPath + '/proposal/file' + query, reviewer);
        assert.equal(response.status, 200, id + ' PDF reviewer');
        assert.match(response.headers.get('content-type'), /application\/pdf/);
        assert.match(Buffer.from(await response.arrayBuffer()).toString('ascii'), /^%PDF/);
        const reviewerHistory = await read(reviewerPath + '/riwayat' + query, reviewer);
        if (scenario.revision) assert.match(JSON.stringify(reviewerHistory), /Lengkapi metode pengumpulan data/);
      }
    }
    if (continuationOnly) {
      console.log(stage + ' lulus: ' + continuation.length + ' skenario reguler LANJUT.');
      continue;
    }
    const rejectedLogin = 'qa.' + suffix + '.' + qaExtensionRejection;
    const rejected = await application(rejectedLogin, stage, 'PERPANJANGAN');
    const token = await login(rejectedLogin, 'MAHASISWA');
    const extensionPath = '/api/mahasiswa/perpanjangan/' + rejected.id;
    const detail = await read(extensionPath, token);
    assert.equal(detail.status_pengajuan, 'TIDAK_ACC', rejectedLogin);
    assert.equal(detail.pilihan_topik, 'LANJUT', rejectedLogin);
    assert.equal(detail.reviewRequired, false, rejectedLogin);
    assert.ok(detail.previousProposal?.id, rejectedLogin + ' proposal asal');
    assert.ok(detail.riwayat_status.some((item) => item.status_sesudah === 'TIDAK_ACC' &&
      item.catatan === detail.catatan_keputusan), rejectedLogin + ' riwayat');
    const kaprodiPath = '/api/kaprodi/perpanjangan/' + rejected.id;
    const kaprodiDetail = await read(kaprodiPath, kaprodi);
    assert.equal(kaprodiDetail.catatan_keputusan, detail.catatan_keputusan, rejectedLogin);
    assert.equal((await request(kaprodiPath, admin)).status, 403);
    const eligibility = await read('/api/mahasiswa/perpanjangan/eligibility?stage=' + stage, token);
    assert.equal(eligibility.previousApplicationId, rejected.pengajuan_sebelumnya_id, rejectedLogin);
    assert.equal(eligibility.nextExtensionNumber, 1, rejectedLogin);
    assert.equal(eligibility.existingApplicationId, null, rejectedLogin);
    assert.equal(eligibility.canViewSchedule, true, rejectedLogin);
    if (eligibility.schedule?.is_open) {
      assert.equal(eligibility.eligible, true, rejectedLogin);
      assert.ok(eligibility.allowedTopicChoices.includes('LANJUT'));
    }
    const original = await db.pengajuan.findUniqueOrThrow({ where: { id: rejected.pengajuan_sebelumnya_id } });
    assert.equal(original.status_pengajuan, 'ACC', rejectedLogin + ' status asal');
    assert.equal(original.status_pengerjaan, null, rejectedLogin + ' bimbingan asal');
    assert.equal(await db.penugasanDosen.count({ where: { pengajuan_id: rejected.id } }), 0, rejectedLogin);
    console.log(stage + ' lulus: perbaikan Admin, penolakan Admin, review menunggu/Tidak Layak, penolakan perpanjangan Kaprodi.' +
      (continuation.length ? ' Fixture reguler LANJUT: ' + continuation.length + ' skenario lulus.' : ''));
  }
}
