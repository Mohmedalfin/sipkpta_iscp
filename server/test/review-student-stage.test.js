import assert from 'node:assert/strict';
import test from 'node:test';
import { getOwnExtensionReviews, getOwnStageReviews } from '../src/services/review-proposal.service.js';
import { createPengajuanIscpRoutes } from '../src/routes/pengajuan-iscp.routes.js';
import { createPengajuanKpRoutes } from '../src/routes/pengajuan-kp.routes.js';
import { createPengajuanTaRoutes } from '../src/routes/pengajuan-ta.routes.js';
import { createPerpanjanganRoutes } from '../src/routes/perpanjangan.routes.js';

process.env.SIPKITA_ISCP_PROPOSAL_CODE = 'PROPOSAL_ISCP';
process.env.SIPKITA_TA_PROPOSAL_CODE = 'PROPOSAL_TA';

function fakePrisma({ application = { id: 4, jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU',
  status_pengajuan: 'DIAJUKAN', versi_topik_id: 9, status_pemeriksaan_berkas: 'OK_LENGKAP',
  status_pemeriksaan_akademik: 'OK_LENGKAP' } } = {}) {
  const calls = {};
  const record = (name, result) => async (args) => { calls[name] = args; return typeof result === 'function' ? result(args) : result; };
  return { calls, prisma: {
    mahasiswa: { findFirst: record('student', { id: 7 }) },
    pengajuan: { findFirst: record('application', application) },
    $queryRaw: record('proposalIds', [{ id: 55 }]),
    dokumenPengajuan: {
      findFirst: record('proposal', { id: 55, nomor_versi: 2 }),
      findMany: record('versions', [{ id: 55 }]),
    },
    penugasanDosen: { findMany: record('assignments', [{ id: 1, status_penugasan: 'AKTIF',
      dosen: { id: 3, nama_lengkap: 'Dr. Reviewer' }, review_proposal: { riwayat_review: [
        { id: 10n, putaran_ke: 1, dokumen_pengajuan_id: 55, versi_topik_id: 9, hasil_review: 'LAYAK',
          catatan_reviewer: 'Sudah memadai.', reviewed_at: new Date('2026-11-01T00:00:00Z') }] } }]) },
    auditLog: { findMany: record('audit', [{ entitas_id: 55n, keterangan: 'Perbaikan KP', created_at: new Date(),
      data_sesudah: { dokumen_pengajuan_id: 55, catatan: 'Perbaikan tahap' } }]) },
  } };
}

const scopeOf = ({ application }) => JSON.stringify(application.where);

for (const [stage, code] of [['ISCP', 'PROPOSAL_ISCP'], ['TA', 'PROPOSAL_TA']]) {
  test(`catatan review mahasiswa ${stage}: cakupan tahap, kode proposal, dan catatan revisi mengikuti tahap`, async () => {
    const { prisma, calls } = fakePrisma();
    const result = await getOwnStageReviews(prisma, 1, 4, stage);
    assert.ok(scopeOf(calls).includes(`"kode_tahap":"${stage}"`));
    assert.equal(calls.application.where.mahasiswa_id, 7);
    assert.equal(calls.versions.where.persyaratan_pengajuan.jenis_dokumen.kode_jenis, code);
    assert.equal(calls.audit.where.aksi, `${stage}_REVISI_PROPOSAL`);
    assert.equal(result.versi_proposal, 2);
    assert.deepEqual(result.rekap, { jumlah_reviewer_aktif: 1, jumlah_layak_versi_terkini: 1, review_selesai: true });
    assert.equal(result.items[0].hasil_versi_terkini, 'LAYAK');
    assert.equal(result.items[0].riwayat[0].catatan_reviewer, 'Sudah memadai.');
    assert.equal(result.riwayat_revisi[0].catatan_perbaikan, 'Perbaikan tahap');
  });
}

test('catatan review mahasiswa KP tetap memakai tahap, kode proposal, dan log revisi KP', async () => {
  const { prisma, calls } = fakePrisma();
  const result = await getOwnStageReviews(prisma, 1, 4);
  assert.ok(scopeOf(calls).includes('"kode_tahap":"KP"'));
  assert.equal(calls.versions.where.persyaratan_pengajuan.jenis_dokumen.kode_jenis, 'PROPOSAL_KP');
  assert.equal(calls.audit.where.aksi, 'KP_REVISI_PROPOSAL');
  assert.equal(result.riwayat_revisi[0].catatan_perbaikan, 'Perbaikan KP');
});

test('pengajuan yang tidak ditemukan pada cakupan mahasiswa dan tahap menghasilkan 404', async () => {
  const { prisma } = fakePrisma({ application: null });
  await assert.rejects(getOwnStageReviews(prisma, 1, 4, 'ISCP'), { status: 404, code: 'APPLICATION_NOT_FOUND' });
});

test('perpanjangan LANJUT tidak memerlukan review di tahap manapun', async () => {
  const { prisma } = fakePrisma({ application: { id: 4, jenis_pengajuan: 'PERPANJANGAN', pilihan_topik: 'LANJUT',
    status_pengajuan: 'ACC', versi_topik_id: 9 } });
  const result = await getOwnStageReviews(prisma, 1, 4, 'TA');
  assert.equal(result.reviewRequired, false);
  assert.deepEqual(result.items, []);
});

test('route /:id/review tersedia untuk KP, ISCP, dan TA', () => {
  const routes = [createPengajuanKpRoutes, createPengajuanIscpRoutes, createPengajuanTaRoutes]
    .map((create) => create({ prisma: {} }));
  for (const router of routes) {
    assert.ok(router.stack.some((layer) => layer.route?.path === '/:id/review' && layer.route.methods.get));
  }
});

const extensionApplication = (overrides = {}) => ({ id: 4, jenis_pengajuan: 'PERPANJANGAN', pilihan_topik: 'BARU',
  status_pengajuan: 'DIAJUKAN', versi_topik_id: 9, tahap_akademik: { kode_tahap: 'ISCP' }, ...overrides });

test('review perpanjangan BARU yang masih diajukan dibaca sesuai tahap pengajuan', async () => {
  const { prisma, calls } = fakePrisma({ application: extensionApplication() });
  const result = await getOwnExtensionReviews(prisma, 1, 4);
  const where = calls.application.where;
  assert.equal(where.mahasiswa_id, 7);
  assert.equal(where.jenis_pengajuan, 'PERPANJANGAN');
  assert.deepEqual(where.status_pengajuan, { not: 'DRAFT' });
  assert.equal(calls.versions.where.persyaratan_pengajuan.jenis_dokumen.kode_jenis, 'PROPOSAL_ISCP');
  assert.equal(calls.audit.where.aksi, 'PERPANJANGAN_REVISI_PROPOSAL');
  assert.equal(result.items[0].hasil_versi_terkini, 'LAYAK');
  assert.equal(result.rekap.jumlah_reviewer_aktif, 1);
});

test('review perpanjangan LANJUT kosong dan pengajuan yang bukan miliknya 404', async () => {
  const lanjut = fakePrisma({ application: extensionApplication({ pilihan_topik: 'LANJUT' }) });
  const result = await getOwnExtensionReviews(lanjut.prisma, 1, 4);
  assert.equal(result.reviewRequired, false);
  assert.deepEqual(result.items, []);
  const missing = fakePrisma({ application: null });
  await assert.rejects(getOwnExtensionReviews(missing.prisma, 1, 4), { status: 404, code: 'APPLICATION_NOT_FOUND' });
});

test('route review perpanjangan tersedia', () => {
  const router = createPerpanjanganRoutes({ prisma: {} });
  assert.ok(router.stack.some((layer) => layer.route?.path === '/:id/review' && layer.route.methods.get));
});
