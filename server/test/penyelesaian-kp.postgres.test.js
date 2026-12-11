import 'dotenv/config';
import { readdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/security/jwt.js';

const TEST_DATABASE = 'sipkita_test_kp_d1_spp_20261105070147_1066f27b';
const rules = '/api/admin-prodi/konfigurasi/aturan-penyelesaian';
const supervisor = '/api/pembimbing/penyelesaian-kp';
const student = '/api/mahasiswa/penyelesaian-kp';
const nextStage = '/api/mahasiswa/kelayakan-iscp';

test('Fase J HTTP dan transaksi PostgreSQL TEST', {
  skip: process.env.SIPKITA_PENYELESAIAN_KP_REAL_DB !== '1',
}, async (t) => {
  const url = new URL(process.env.DATABASE_URL);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'Host TEST harus lokal.');
  url.pathname = '/' + TEST_DATABASE;
  url.searchParams.delete('schema');
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
  const tag = randomBytes(4).toString('hex');
  const ids = { users: [], mahasiswa: [], dosen: [], periods: [], applications: [] };
  const oldJwt = process.env.JWT_ACCESS_SECRET_BASE64;
  process.env.JWT_ACCESS_SECRET_BASE64 = randomBytes(32).toString('base64url');
  let server;
  let guarded = false;
  let testStage;
  let extraProdi;

  try {
    const [identity] = await db.$queryRaw`SELECT current_database() AS name`;
    assert.equal(identity.name, TEST_DATABASE);
    guarded = true;
    const migrations = await db.$queryRaw`SELECT migration_name FROM "_prisma_migrations"
        WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name`;
      const expected = (await readdir(new URL('../prisma/migrations/', import.meta.url), { withFileTypes: true }))
        .filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
      assert.deepEqual(migrations.map((entry) => entry.migration_name), expected);

    const prodis = await db.programStudi.findMany();
    assert.equal(prodis.length, 1);
    const [prodi] = prodis;
    const roles = await db.role.findMany();
    const roleIds = new Map(roles.map((row) => [row.kode_peran, row.id]));
    async function account(label, role, profile) {
      assert.ok(roleIds.has(role));
      const user = await db.user.create({ data: {
        login_id: 'j.' + label + '.' + tag, email: 'j.' + label + '.' + tag + '@example.test',
        password_hash: 'fixture-only',
      } });
      ids.users.push(user.id);
      await db.userRole.create({ data: { user_id: user.id, role_id: roleIds.get(role) } });
      const common = { user_id: user.id, program_studi_id: prodi.id,
        nama_lengkap: 'Fixture J ' + label, tanggal_lahir: new Date('2000-01-01T00:00:00Z') };
      let profileId;
      if (profile === 'dosen') {
        profileId = (await db.dosen.create({ data: { ...common, kode_dosen: 'J' + label + tag } })).id;
        ids.dosen.push(profileId);
      }
      if (profile === 'mahasiswa') {
        profileId = (await db.mahasiswa.create({ data: { ...common, nim: 'J' + label + tag } })).id;
        ids.mahasiswa.push(profileId);
      }
      const sessionId = randomUUID();
      await db.authSession.create({ data: { id: sessionId, user_id: user.id,
        active_role_id: roleIds.get(role), expires_at: new Date(Date.now() + 3600000) } });
      const token = (await signAccessToken(user.id, sessionId, role, 0)).token;
      return { id: user.id, profileId, token };
    }
    const admin = await account('admin', 'ADMIN_PRODI');
    const mentor = await account('mentor', 'PEMBIMBING', 'dosen');
    const otherMentor = await account('other', 'PEMBIMBING', 'dosen');
    const reviewer = await account('reviewer', 'REVIEWER');
    const kaprodi = await account('kaprodi', 'KAPRODI');
    const owner = await account('owner', 'MAHASISWA', 'mahasiswa');
    const outsider = await account('outsider', 'MAHASISWA', 'mahasiswa');
    let kp = await db.tahapAkademik.findUnique({ where: { kode_tahap: 'KP' } });
    if (!kp) {
      testStage = await db.tahapAkademik.create({ data: { kode_tahap: 'KP', nama_tahap: 'KP', urutan: 1 } });
      kp = testStage;
    }

    async function makePeriod(semester) {
      const result = await db.periodeAkademik.create({ data: {
        tahun_ajaran: 'J' + tag.slice(0, 3) + '/2027', semester,
        tanggal_mulai: new Date('2020-01-01T00:00:00Z'), tanggal_selesai: new Date('2020-06-30T00:00:00Z'),
        status_periode: 'NONAKTIF',
      } });
      ids.periods.push(result.id);
      return result.id;
    }
    const period = await makePeriod('GANJIL');
    const later = await makePeriod('GENAP');

    async function addGuidance(applicationId, count, status = 'TERVALIDASI') {
      return db.bimbingan.createManyAndReturn({ data: Array.from({ length: count }, (_, i) => ({
        pengajuan_id: applicationId, status_bimbingan: status, ringkasan: 'Fixture sesi',
        versi_pengiriman_terakhir: status === 'DRAFT' ? 0 : 1,
        jenis_bimbingan: i % 2 ? 'OFFLINE' : 'ONLINE',
        ...(i % 2 ? { tanggal_bimbingan: new Date('2020-01-03T00:00:00Z') } : {}),
      })), select: { id: true } });
    }

    async function application(count, {
      who = owner, assigned = mentor, periodId = period, status = 'ACC', kind = 'REGULER', work = null,
    } = {}) {
      const row = await db.pengajuan.create({ data: {
        mahasiswa_id: who.profileId, tahap_akademik_id: kp.id, periode_akademik_id: periodId,
        jenis_pengajuan: kind, pilihan_topik: 'BARU', status_pengajuan: status, status_pengerjaan: work,
      } });
      ids.applications.push(row.id);
      if (assigned) await db.penugasanDosen.create({ data: {
        pengajuan_id: row.id, dosen_id: assigned.profileId, jenis_penugasan: 'PEMBIMBING',
        sumber_penugasan: 'KAPRODI',
      } });
      if (count) await addGuidance(row.id, count);
      return row.id;
    }

    const a = await application(9);
    const b = await application(11);
    const c = await application(10);
    const d = await application(10);
    const under = await application(7);
    const outside = await application(10, { who: outsider, assigned: otherMentor });
    const byPeriod = await application(2, { periodId: later });
    const rejected = await application(10, { who: outsider, status: 'TIDAK_ACC' });
    const closed = await application(10, { work: 'DITUTUP' });
    const legacyMismatch = await application(10, { work: 'SELESAI' });
    const extension = await application(30, { periodId: later, kind: 'PERPANJANGAN' });

    const app = createApp({ prisma: db });
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
    const base = 'http://127.0.0.1:' + server.address().port;
    async function req(path, account, method = 'GET', data) {
      const headers = account ? { Authorization: 'Bearer ' + account.token } : {};
      if (data !== undefined) headers['Content-Type'] = 'application/json';
      const response = await fetch(base + path, { method, headers,
        ...(data !== undefined ? { body: JSON.stringify(data) } : {}) });
      return { status: response.status, body: await response.json() };
    }
    const complete = (id, actor = mentor, data = {}) => req(supervisor + '/' + id + '/acc', actor, 'POST', data);
    const bulk = (items, data = {}) => req(supervisor + '/acc-bulk', mentor, 'POST', { pengajuan_ids: items, ...data });
    async function proofCounts(appIds) {
      const where = { pengajuan_id: { in: appIds } };
      return [await db.penyelesaianTahap.count({ where }), await db.riwayatStatusPengajuan.count({ where })];
    }

    let rule;
    let laterRule;
    await t.test('admin mengatur aturan dengan scope, validasi, pagination dan audit', async () => {
      const input = { tahap_akademik_id: kp.id, periode_akademik_id: period, minimal_bimbingan: 10 };
      assert.equal((await req(rules, null)).status, 401);
      assert.equal((await req(rules, mentor, 'POST', input)).status, 403);
      for (const invalid of [0, -1, '10', 32768]) {
        assert.equal((await req(rules, admin, 'POST', { ...input, minimal_bimbingan: invalid })).status, 400);
      }
      assert.equal((await req(rules, admin, 'POST', { ...input, keterangan_syarat_lain: 'Sertifikat' })).status, 400);
      assert.equal((await req(rules, admin, 'POST', { ...input, program_studi_id: prodi.id })).status, 400);
      const result = await req(rules, admin, 'POST', input);
      assert.equal(result.status, 201, JSON.stringify(result.body));
      rule = result.body.data.id;
      assert.equal(result.body.data.ditetapkan_oleh_user_id, admin.id);
      assert.equal((await req(rules, admin, 'POST', input)).status, 409);
      const detail = await req(rules + '/' + rule, admin);
      assert.equal(detail.body.data.dipakai_oleh_penyelesaian, false);
      const list = await req(rules + '?tahap=' + kp.id + '&periode=' + period + '&is_aktif=true&limit=1', admin);
      assert.equal(list.body.data.pagination.total, 1);
      assert.deepEqual(list.body.data.items.map((item) => item.id), [rule]);
      assert.equal((await req(rules + '/' + rule, mentor, 'PATCH', { minimal_bimbingan: 9 })).status, 403);
      assert.equal((await req(rules + '/' + rule, admin, 'PATCH', { minimal_bimbingan: 9 })).body.data.minimal_bimbingan, 9);
      assert.equal((await req(rules + '/' + rule, admin, 'PATCH', { minimal_bimbingan: 10 })).status, 200);
      assert.equal(await db.auditLog.count({ where: { aktor_user_id: admin.id, entitas_id: BigInt(rule) } }), 2);

      extraProdi = await db.programStudi.create({ data: { kode_prodi: 'JTEST' + tag,
        nama_prodi: 'Fixture Prodi J', jenjang: 'S1', nama_fakultas: 'Fixture', nama_perguruan_tinggi: 'Fixture' } });
      try {
        assert.equal((await req(rules, admin)).status, 403);
        assert.equal((await req(rules + '/' + rule, admin, 'PATCH', { minimal_bimbingan: 1 })).status, 403);
      } finally {
        await db.programStudi.delete({ where: { id: extraProdi.id } });
        extraProdi = null;
      }
    });

    await t.test('gate administratif, bukti edit, aturan periode dan scope akses', async () => {
      assert.equal((await complete(a, null)).status, 401);
      for (const actor of [admin, reviewer, kaprodi, owner]) assert.equal((await complete(a, actor)).status, 403);
      assert.equal((await complete(a, otherMentor)).status, 404);
      const assigned = await db.penugasanDosen.findFirst({ where: { pengajuan_id: a } });
      await db.penugasanDosen.update({ where: { id: assigned.id }, data: { status_penugasan: 'NONAKTIF' } });
      assert.equal((await complete(a)).status, 404);
      assert.equal((await req(student + '/' + a, owner)).body.data.reason_code, 'PEMBIMBING_BELUM_DITETAPKAN');
      await db.penugasanDosen.update({ where: { id: assigned.id }, data: { status_penugasan: 'AKTIF' } });
      assert.equal((await req(student + '/' + a, outsider)).status, 404);
      assert.equal((await req(nextStage, owner)).body.data.is_prasyarat_kp_terpenuhi, false);
      assert.equal((await req(nextStage, outsider)).body.data.is_prasyarat_kp_terpenuhi, false);
      assert.equal((await req(supervisor + '/' + extension, mentor)).status, 404);
      assert.equal((await complete(rejected)).body.error.code, 'BELUM_ACC_ADMINISTRATIF');
      assert.equal((await complete(closed)).body.error.code, 'STATUS_PENGERJAAN_TIDAK_VALID');
      assert.equal((await complete(legacyMismatch)).body.error.code, 'DATA_PENYELESAIAN_TIDAK_KONSISTEN');
      assert.equal((await complete(a)).body.error.code, 'MINIMAL_BIMBINGAN_BELUM_TERPENUHI');
      assert.equal((await complete(a, mentor, { disetujui_oleh_user_id: otherMentor.id })).status, 400);
      assert.deepEqual(await proofCounts([a]), [0, 0]);

      const readiness = await req(student + '/' + a, owner);
      assert.equal(readiness.body.data.status, 'BELUM_MEMENUHI');
      assert.deepEqual(readiness.body.data.requirements.bimbingan,
        { minimal: 10, tervalidasi: 9, kekurangan: 1, terpenuhi: false });
      const filtered = await req(supervisor + '?search=Owner&status=SIAP_ACC&limit=2', mentor);
      assert.equal(filtered.status, 200, JSON.stringify(filtered.body));
      assert.equal(filtered.body.data.pagination.total, 3);
      assert.equal(filtered.body.data.items.length, 2);
      assert.ok(filtered.body.data.items.every((row) => row.status === 'SIAP_ACC'));
      assert.equal(filtered.body.data.summary.SIAP_ACC, 3);
      assert.ok(filtered.body.data.summary.BELUM_MEMENUHI > 0);
      assert.ok(filtered.body.data.periods.some((period) => period.id === later));
      const periodList = await req(supervisor + '?periode_id=' + later, mentor);
      assert.equal(periodList.status, 200, JSON.stringify(periodList.body));
      assert.ok(periodList.body.data.items.some((row) => row.pengajuan_id === byPeriod));
      assert.ok(periodList.body.data.items.every((row) => row.periode.id === later));
      assert.equal(periodList.body.data.summary.KONFIGURASI_BELUM_LENGKAP, 1);
      assert.equal((await req(supervisor + '?periode_id=invalid', mentor)).status, 400);
      const emptyPage = await req(supervisor + '?search=Owner&status=SIAP_ACC&limit=2&page=3', mentor);
      assert.equal(emptyPage.body.data.pagination.total, 3);
      assert.deepEqual(emptyPage.body.data.items, []);

      assert.equal((await complete(byPeriod)).body.error.code, 'ATURAN_TIDAK_TERSEDIA');
      const result = await req(rules, admin, 'POST', {
        tahap_akademik_id: kp.id, periode_akademik_id: later, minimal_bimbingan: 2, is_aktif: false,
      });
      assert.equal(result.status, 201);
      laterRule = result.body.data.id;
      assert.equal((await complete(byPeriod)).body.error.code, 'ATURAN_TIDAK_TERSEDIA');
      await db.aturanPenyelesaianTahap.update({ where: { id: laterRule },
        data: { is_aktif: true, keterangan_syarat_lain: 'Persyaratan kampus lama' } });
      assert.equal((await complete(byPeriod)).body.error.code, 'SYARAT_TAMBAHAN_BELUM_DIDUKUNG');
      assert.equal((await req(rules + '/' + laterRule, admin, 'PATCH', { keterangan_syarat_lain: '' })).status, 200);
      const periodDetail = await req(supervisor + '/' + byPeriod, mentor);
      assert.equal(periodDetail.body.data.status, 'SIAP_ACC');
      assert.equal(periodDetail.body.data.requirements.bimbingan.minimal, 2);
    });

    await t.test('ACC individual, hitung per sesi, retry konkuren dan guard Fase I', async () => {
      const [valid] = await addGuidance(a, 1);
      await db.riwayatBimbingan.createMany({ data: [1, 2, 3].map((version) => ({
        bimbingan_id: valid.id, dilakukan_oleh_user_id: owner.id, aksi: 'KIRIM',
        versi_pengiriman: version, status_sesudah: 'MENUNGGU_VALIDASI',
      })) });
      const [draft] = await addGuidance(a, 1, 'DRAFT');
      const [revision] = await addGuidance(a, 1, 'PERLU_PERBAIKAN');
      const [pending] = await addGuidance(a, 1, 'MENUNGGU_VALIDASI');
      const before = await req(supervisor + '/' + a, mentor);
      assert.equal(before.body.data.requirements.bimbingan.tervalidasi, 10);
      assert.equal(before.body.data.status, 'SIAP_ACC');

      const requests = await Promise.all([complete(a, mentor, { catatan_penyelesaian: 'Selesai' }), complete(a)]);
      assert.deepEqual(requests.map((result) => result.status).sort(), [200, 201], JSON.stringify(requests));
      assert.equal(requests.find((result) => result.status === 200).body.data.already_completed, true);
      assert.equal((await complete(a)).status, 200);
      assert.deepEqual(await proofCounts([a]), [1, 1]);
      const row = await db.pengajuan.findUnique({ where: { id: a }, include: { riwayat_status: true, penyelesaian_tahap: true } });
      assert.equal(row.status_pengajuan, 'ACC');
      assert.equal(row.status_pengerjaan, 'SELESAI');
      assert.equal(row.riwayat_status[0].jenis_status, 'PENGERJAAN');
      assert.equal(row.riwayat_status[0].status_sebelum, null);
      assert.equal(row.riwayat_status[0].status_sesudah, 'SELESAI');
      assert.equal(row.penyelesaian_tahap.jumlah_bimbingan_saat_acc, 10);
      assert.equal(row.penyelesaian_tahap.disetujui_oleh_user_id, mentor.id);

      for (const [path, data, method = 'POST'] of [
        ['', { jenis_bimbingan: 'ONLINE' }], ['/' + draft.id, { ringkasan: 'Edit' }, 'PATCH'],
        ['/' + draft.id + '/kirim', { ringkasan: 'Draft' }], ['/' + revision.id + '/revisi', { ringkasan: 'Revisi' }],
      ]) assert.equal((await req('/api/pengajuan/' + a + '/bimbingan' + path, owner, method, data)).status, 409);
      assert.equal((await req('/api/pembimbing/bimbingan/' + pending.id + '/keputusan', mentor, 'POST',
        { expected_versi_pengiriman: 1, hasil: 'TERVALIDASI' })).status, 409);
      assert.equal((await req('/api/pembimbing/bimbingan/bulk-validasi', mentor, 'POST',
        { konfirmasi_sudah_diperiksa: true, items: [{ bimbingan_id: pending.id, expected_versi_pengiriman: 1 }] })).status, 409);
      assert.equal((await req(student + '/' + a, owner)).body.data.status, 'SUDAH_ACC');
      const next = await req(nextStage, owner);
      assert.equal(next.body.data.is_prasyarat_kp_terpenuhi, true);
      assert.equal(next.body.data.prasyarat.pengajuan_id, a);
      assert.equal(await db.pengajuan.count({ where: { mahasiswa_id: owner.profileId,
        tahap_akademik: { kode_tahap: 'ISCP' } } }), 0);
      assert.equal((await req(rules + '/' + rule, admin)).body.data.dipakai_oleh_penyelesaian, true);
      assert.equal((await req(rules + '/' + rule, admin, 'PATCH', { minimal_bimbingan: 50 })).status, 409);
    });

    await t.test('bulk all-or-nothing, idempotensi, rollback penulisan audit dan konflik paralel', async () => {
      for (const invalid of [[], [b, b], [b, '9'], Array.from({ length: 51 }, (_, i) => i + 1)]) {
        assert.equal((await bulk(invalid)).status, 400);
      }
      const short = await bulk([b, c, under]);
      assert.equal(short.status, 422);
      assert.equal(short.body.error.details.processed_new, 0);
      assert.equal(short.body.error.details.errors[0].tervalidasi, 7);
      const wrongOwner = await bulk([b, outside]);
      assert.equal(wrongOwner.status, 422);
      assert.deepEqual(wrongOwner.body.error.details.errors, [
        { pengajuan_id: outside, code: 'PENGAJUAN_TIDAK_DITEMUKAN' },
      ]);
      assert.deepEqual(await proofCounts([b, c, d]), [0, 0]);

      app.locals.prisma = db.$extends({ query: { riwayatStatusPengajuan: {
        async create({ args, query }) {
          if (args.data.pengajuan_id === c) throw new Error('Fixture rollback');
          return query(args);
        },
      } } });
      try {
        const failed = await bulk([b, c]);
        assert.equal(failed.status, 500);
        assert.deepEqual(await proofCounts([b, c]), [0, 0]);
        assert.equal(await db.pengajuan.count({ where: { id: { in: [b, c] }, status_pengerjaan: 'SELESAI' } }), 0);
      } finally {
        app.locals.prisma = db;
      }

      const result = await bulk([b, c, d]);
      assert.equal(result.status, 200, JSON.stringify(result.body));
      assert.equal(result.body.data.processed_new, 3);
      assert.equal(result.body.data.results[0].jumlah_bimbingan_saat_acc, 11);
      assert.equal((await bulk([b, c, d])).body.data.already_completed, 3);
      const mixed = await bulk([a, byPeriod]);
      assert.equal(mixed.body.data.processed_new, 1);
      assert.equal(mixed.body.data.already_completed, 1);
      assert.equal(mixed.body.data.results[1].minimal_bimbingan_saat_acc, 2);
      assert.equal((await req(rules + '/' + laterRule, admin, 'PATCH', { is_aktif: false })).status, 409);
      assert.deepEqual(await proofCounts([a, b, c, d, byPeriod]), [5, 5]);

      const x = await application(10);
      const y = await application(10);
      const z = await application(10);
      const overlap = await Promise.all([bulk([x, y]), complete(y), bulk([y, z])]);
      assert.ok(overlap.every(({ status }) => status === 200 || status === 201), JSON.stringify(overlap));
      assert.deepEqual(await proofCounts([x, y, z]), [3, 3]);

      await db.penyelesaianTahap.update({ where: { pengajuan_id: x }, data: { disetujui_oleh_user_id: otherMentor.id } });
      const untouched = await application(10);
      assert.equal((await bulk([x, untouched])).status, 409);
      assert.deepEqual(await proofCounts([untouched]), [0, 0]);
    });
    await t.test('mutasi Fase I yang menunggu ACC membaca ulang status selesai', async () => {
      const id = await application(10);
      let reached;
      let release;
      const beforeCommit = new Promise((resolve) => { reached = resolve; });
      const allowCommit = new Promise((resolve) => { release = resolve; });
      app.locals.prisma = db.$extends({ query: { riwayatStatusPengajuan: {
        async create({ args, query }) {
          if (args.data.pengajuan_id === id) {
            reached();
            await allowCommit;
          }
          return query(args);
        },
      } } });

      const completing = complete(id);
      let creating;
      try {
        await Promise.race([beforeCommit, completing.then((result) => {
          assert.fail('ACC gagal sebelum lock diuji: ' + JSON.stringify(result));
        })]);
        creating = req('/api/pengajuan/' + id + '/bimbingan', owner, 'POST', { jenis_bimbingan: 'ONLINE' });
        let waiting = false;
        const deadline = Date.now() + 3000;
        while (!waiting && Date.now() < deadline) {
          const [row] = await db.$queryRaw`SELECT EXISTS (
            SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND NOT granted
              AND classid = 20261108::oid AND objid = ${id}::oid
          ) AS waiting`;
          waiting = row.waiting;
          if (!waiting) await new Promise((resolve) => setTimeout(resolve, 15));
        }
        assert.equal(waiting, true);
      } finally {
        release();
        app.locals.prisma = db;
      }
      assert.equal((await completing).status, 201);
      const blocked = await creating;
      assert.equal(blocked.status, 409, JSON.stringify(blocked));
      assert.equal(blocked.body.error.code, 'BIMBINGAN_UNAVAILABLE');
      assert.equal(await db.bimbingan.count({ where: { pengajuan_id: id } }), 10);
    });
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (guarded) {
      if (extraProdi) await db.programStudi.delete({ where: { id: extraProdi.id } });
      const applications = { pengajuan_id: { in: ids.applications } };
      const bimbingan = await db.bimbingan.findMany({ where: applications, select: { id: true } });
      await db.riwayatBimbingan.deleteMany({ where: { bimbingan_id: { in: bimbingan.map(({ id }) => id) } } });
      await db.bimbingan.deleteMany({ where: applications });
      await db.riwayatStatusPengajuan.deleteMany({ where: applications });
      await db.penyelesaianTahap.deleteMany({ where: applications });
      await db.penugasanDosen.deleteMany({ where: applications });
      await db.pengajuan.deleteMany({ where: { id: { in: ids.applications } } });
      await db.auditLog.deleteMany({ where: { aktor_user_id: { in: ids.users } } });
      await db.aturanPenyelesaianTahap.deleteMany({ where: { periode_akademik_id: { in: ids.periods } } });
      await db.periodeAkademik.deleteMany({ where: { id: { in: ids.periods } } });
      if (testStage) await db.tahapAkademik.delete({ where: { id: testStage.id } });
      await db.authSession.deleteMany({ where: { user_id: { in: ids.users } } });
      await db.userRole.deleteMany({ where: { user_id: { in: ids.users } } });
      await db.mahasiswa.deleteMany({ where: { id: { in: ids.mahasiswa } } });
      await db.dosen.deleteMany({ where: { id: { in: ids.dosen } } });
      await db.user.deleteMany({ where: { id: { in: ids.users } } });
    }
    await db.$disconnect();
    if (oldJwt === undefined) delete process.env.JWT_ACCESS_SECRET_BASE64;
    else process.env.JWT_ACCESS_SECRET_BASE64 = oldJwt;
  }
});
