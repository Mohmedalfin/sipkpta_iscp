import assert from 'node:assert/strict';
import { BIMBINGAN } from '../../src/services/bimbingan.service.js';
import { qaGuidancePlan, qaGuidanceScenarios } from './qa-bimbingan.js';

export async function verifyQaGuidance(db, { request, read, login }) {
  const supervisor = await login('qa.pembimbing', 'PEMBIMBING');
  const other = await login('qa.pembimbing.cadangan', 'PEMBIMBING');
  for (const stage of ['KP', 'ISCP', 'TA']) {
    const suffix = stage.toLowerCase();
    const root = '/api/pembimbing/' + (stage === 'KP' ? 'bimbingan' : 'bimbingan-' + suffix);
    const completion = '/api/pembimbing/penyelesaian-' + suffix;
    const studentRoot = stage === 'ISCP' ? '/api/mahasiswa/pengajuan-iscp' : '/api/pengajuan';
    assert.equal((await request(root + '/mahasiswa')).status, 401);
    const roster = await read(root + '/mahasiswa?q=bimbingan&limit=100', supervisor);
    const cases = roster.items.filter(({ nama_lengkap }) => nama_lengkap.startsWith('QA ' + stage + ' bimbingan '));
    assert.equal(cases.length, qaGuidanceScenarios.length, stage + ' daftar mahasiswa');
    for (const key of qaGuidanceScenarios) {
      const loginId = `qa.${suffix}.bimbingan.${key}`;
      const application = await db.pengajuan.findFirstOrThrow({ where: {
        mahasiswa: { user: { login_id: loginId } }, tahap_akademik: { kode_tahap: stage },
      }, include: { bimbingan: { orderBy: { id: 'asc' } } } });
      const token = await login(loginId, 'MAHASISWA');
      const readiness = await read(completion + '/' + application.id, supervisor);
      const minimum = readiness.requirements.bimbingan.minimal;
      const plan = qaGuidancePlan(key, minimum);
      assert.deepEqual(application.bimbingan.map(({ status_bimbingan }) => status_bimbingan), plan.map(({ status }) => status), loginId);
      const ready = ['siap-acc', 'acc-massal.a', 'acc-massal.b'].includes(key);
      assert.equal(readiness.status, key === 'selesai' ? 'SUDAH_ACC' : ready ? 'SIAP_ACC' : 'BELUM_MEMENUHI', loginId);
      const progress = await read(`${studentRoot}/${application.id}/bimbingan/progres`, token);
      assert.equal(progress.jumlah.tervalidasi, plan.filter(({ status }) => status === BIMBINGAN.VALID).length, loginId);
      const sessions = await read(root + '?pengajuan_id=' + application.id + '&limit=100', supervisor);
      assert.equal(sessions.pagination.total, plan.filter(({ status }) => status !== BIMBINGAN.DRAFT).length, loginId);
      assert.equal((await request(completion + '/' + application.id, other)).status, 404, loginId);
      assert.equal((await request(completion + '/' + application.id, token)).status, 403, loginId);
      for (const session of application.bimbingan) {
        const detailPath = root + '/' + session.id;
        if (session.status_bimbingan === BIMBINGAN.DRAFT) {
          assert.equal((await request(detailPath, supervisor)).status, 404, loginId);
          continue;
        }
        const detail = await read(detailPath, supervisor);
        assert.equal(detail.status_bimbingan, session.status_bimbingan, loginId);
        assert.equal((await request(detailPath, other)).status, 404, loginId);
        assert.ok(detail.riwayat.length >= 1, loginId);
        const attachment = detail.riwayat.flatMap(({ lampiran_bimbingan }) => lampiran_bimbingan)[0];
        assert.ok(attachment, loginId);
        if (['offline', 'online', 'perbaikan'].includes(key)) {
          const path = `${detailPath}/lampiran/${attachment.id}/file`;
          const file = await request(path, supervisor);
          assert.equal(file.status, 200, loginId);
          assert.equal(Buffer.from(await file.arrayBuffer()).subarray(0, 5).toString(), '%PDF-', loginId);
          assert.equal((await request(path, other)).status, 404, loginId);
          assert.equal((await request(path)).status, 401, loginId);
        }
      }
    }
    console.log(`${stage} PASS — 14 akun, status sesi, histori, lampiran privat, progres dan kesiapan ACC.`);
  }
}
