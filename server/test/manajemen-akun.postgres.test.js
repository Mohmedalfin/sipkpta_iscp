import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createApp } from '../src/app.js';
import { hashPassword } from '../src/security/password.js';
import { signAccessToken } from '../src/security/jwt.js';

const TEST_DATABASE = 'sipkita_master_dosen_test';
const BASE_PATH = '/api/admin-prodi';
const USER_LOGINS = ['accounts.admin', 'accounts.lecturer', 'accounts.student', 'accounts.inactive'];
const ROLE_CODES = ['ADMIN_PRODI', 'PEMBIMBING', 'REVIEWER', 'KAPRODI'];
const TEST_PRODI = { kode_prodi: 'ACCOUNTS_TEST' };
const TEST_PERIOD = { tahun_ajaran: '2026/2027', semester: 'GANJIL' };
const TEST_STAGE = { kode_tahap: 'KP' };
const users = { login_id: { in: USER_LOGINS } };
const cleanupFilters = {
  auditLog: { aktor: users },
  refreshToken: { session: { user: users } },
  authSession: { user: users },
  penugasanDosen: { dosen: { user: users } },
  pengajuan: { mahasiswa: { user: users } },
  jadwalProses: { pembuat: users },
  tahapAkademik: TEST_STAGE,
  periodeAkademik: TEST_PERIOD,
  mahasiswa: { user: users },
  dosen: { user: users },
  userRole: { user: users },
  user: users,
  role: { kode_peran: { in: ROLE_CODES } },
  programStudi: { kode_prodi: { in: [TEST_PRODI.kode_prodi, 'ACCOUNTS_OTHER_TEST'] } },
};
const TABLES = Object.keys(cleanupFilters);

async function fixture(db) {
  const prodiData = { nama_prodi: 'Sistem Informasi Test', jenjang: 'S1',
    nama_fakultas: 'Fakultas Test', nama_perguruan_tinggi: 'Universitas Test' };
  const prodi = await db.programStudi.create({ data: { ...TEST_PRODI, ...prodiData } });
  const [adminRole, supervisorRole, reviewerRole, kaprodiRole] = await Promise.all(ROLE_CODES
    .map((code) => db.role.create({ data: { kode_peran: code, nama_peran: code } })));
  const password = randomBytes(20).toString('base64url');
  const password_hash = await hashPassword(password);
  const [admin, lecturer, student, inactive] = await Promise.all(USER_LOGINS
    .map((login_id) => db.user.create({ data: { login_id, password_hash, email: `${login_id}@example.test`,
      ...(login_id === 'accounts.inactive' ? { status_akun: 'NONAKTIF' } : {}) } })));
  await db.userRole.createMany({ data: [
    { user_id: admin.id, role_id: adminRole.id }, { user_id: lecturer.id, role_id: supervisorRole.id },
  ] });
  const date = new Date('1990-01-01');
  const dosen = await db.dosen.create({ data: { user_id: lecturer.id, program_studi_id: prodi.id,
    kode_dosen: 'DSN001', nidn: '000100', nama_lengkap: 'Dosen Uji', tanggal_lahir: date } });
  await db.dosen.create({ data: { user_id: inactive.id, program_studi_id: prodi.id,
    kode_dosen: 'DSN002', nama_lengkap: 'Dosen Nonaktif', tanggal_lahir: date } });
  const mahasiswa = await db.mahasiswa.create({ data: { user_id: student.id, program_studi_id: prodi.id,
    nim: '10001', nama_lengkap: 'Mahasiswa Uji', tanggal_lahir: date } });
  const period = await db.periodeAkademik.create({ data: { ...TEST_PERIOD, status_periode: 'AKTIF',
    tanggal_mulai: new Date('2026-09-01'), tanggal_selesai: new Date('2027-02-01') } });
  const stage = await db.tahapAkademik.create({ data: { ...TEST_STAGE, nama_tahap: 'Kerja Praktik', urutan: 1 } });
  const reviewSchedule = await db.jadwalProses.create({ data: { periode_akademik_id: period.id, tahap_akademik_id: stage.id,
    jenis_proses: 'REVIEW_PROPOSAL', dibuat_oleh_user_id: admin.id, is_aktif: false,
    tanggal_buka: new Date(Date.now() - 60_000), tanggal_tutup: new Date(Date.now() + 600_000) } });
  // Fixture pengajuan bergantung pada kolom dasar yang tersedia di database khusus Master Dosen.
  const [application] = await db.$queryRaw`INSERT INTO pengajuan
    (mahasiswa_id, periode_akademik_id, tahap_akademik_id, jenis_pengajuan, pilihan_topik, updated_at)
    VALUES (${mahasiswa.id}, ${period.id}, ${stage.id}, 'REGULER', 'BARU', CURRENT_TIMESTAMP) RETURNING id`;
  return { prodiData, adminRole, kaprodiRole, reviewerRole, admin, lecturer, student, inactive, dosen, application, password, reviewSchedule };
}

async function sessionToken(db, user, role) {
  const id = randomUUID();
  await db.authSession.create({ data: { id, user_id: user.id, active_role_id: role.id,
    role_version: 0, expires_at: new Date(Date.now() + 600_000) } });
  return (await signAccessToken(user.id, id, role.kode_peran, 0)).token;
}

test('Manajemen Akun Admin Prodi memakai scope, transaksi role, audit dan sesi aktual',
  { skip: process.env.SIPKITA_ACCOUNTS_REAL_DB !== '1' }, async () => {
    const url = new URL(process.env.DATABASE_URL);
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
    assert.equal(url.pathname, `/${TEST_DATABASE}`);
    const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
    let canCleanup = false;
    let server;
    try {
      const [{ name }] = await db.$queryRaw`SELECT current_database() AS name`;
      assert.equal(name, TEST_DATABASE);
      const counts = () => Promise.all(TABLES.map((model) => db[model].count()));
      const empty = TABLES.map(() => 0);
      assert.deepEqual(await counts(), empty, 'Database khusus fixture harus kosong.');
      canCleanup = true;

      const { prodiData, adminRole, kaprodiRole, reviewerRole, admin, lecturer, student, inactive, dosen, application, password, reviewSchedule } = await fixture(db);
      process.env.JWT_ACCESS_SECRET_BASE64 ||= randomBytes(32).toString('base64url');
      const adminToken = await sessionToken(db, admin, adminRole);
      const prisma = db.$extends({ query: { auditLog: { async create({ args, query }) {
        if (args.data.keterangan === 'Simulasi audit gagal') throw new Error('Simulasi audit gagal');
        return query(args);
      } } } });
      server = createApp({ prisma }).listen(0, '127.0.0.1');
      await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
      const origin = `http://127.0.0.1:${server.address().port}`;
      async function request(path, { token = adminToken, body } = {}) {
        const response = await fetch(`${origin}${path}`, {
          method: body === undefined ? 'GET' : 'POST',
          headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        return { status: response.status, body: await response.json() };
      }
      const account = `${BASE_PATH}/accounts/${lecturer.id}`;
      const history = `${account}/role-history`;
      const loginDosen = (login_id = lecturer.login_id) => request('/api/auth/login', { token: null, body: { login_id, password } });
      const selectRole = (token, role) => request('/api/auth/active-role', { token, body: { role } });
      const firstLogin = await loginDosen();
      assert.equal(firstLogin.status, 200);
      assert.deepEqual(firstLogin.body.data.user.roles, ['PEMBIMBING']);
      assert.equal(firstLogin.body.data.user.activeRole, 'PEMBIMBING');
      const supervisorToken = firstLogin.body.data.accessToken;
      const grant = (role_code, reason = 'Kebutuhan review') => request(`${account}/roles`, { body: { role_code, reason } });
      const revoke = (role = 'REVIEWER', reason = 'Penugasan telah selesai') =>
        request(`${account}/roles/${role}/revoke`, { body: { reason } });
      const membership = { user_id: lecturer.id, role_id: reviewerRole.id };

      assert.equal((await request(`${BASE_PATH}/accounts`, { token: null })).status, 401);
      assert.equal((await request(`${BASE_PATH}/accounts`, { token: supervisorToken })).status, 403);
      const list = await request(`${BASE_PATH}/accounts?type=DOSEN&limit=1`);
      assert.equal(list.status, 200);
      assert.deepEqual(list.body.data.pagination, { page: 1, limit: 1, total: 2 });
      assert.equal(list.body.data.items[0].user_id, lecturer.id);
      assert.equal((await request(`${BASE_PATH}/accounts?limit=1&page=2`)).body.data.items[0].user_id, inactive.id);
      const filtered = await request(`${BASE_PATH}/accounts?search=000100&status=AKTIF`);
      assert.deepEqual(filtered.body.data.items.map(({ user_id }) => user_id), [lecturer.id]);
      assert.equal((await request(`${BASE_PATH}/accounts?limit=101`)).status, 400);
      assert.equal((await request(`${BASE_PATH}/accounts?type=MAHASISWA`)).status, 400);
      assert.equal((await request(`${BASE_PATH}/accounts/${student.id}`)).status, 404);
      assert.equal((await request(`${BASE_PATH}/accounts/${student.id}/role-history`)).status, 404);
      assert.equal((await request(account)).body.data.active_reviewer_assignments, 0);
      assert.equal(JSON.stringify(list.body).includes('password_hash'), false);
      assert.deepEqual((await request(`${BASE_PATH}/manageable-roles`)).body.data.map(({ kode_peran }) => kode_peran).sort(),
        ['KAPRODI', 'PEMBIMBING', 'REVIEWER']);

      assert.equal((await grant('REVIEWER', ' ')).status, 400);
      assert.equal((await grant('ADMIN_SISTEM')).status, 403);
      assert.equal((await grant('ADMIN_PRODI')).status, 403);
      assert.equal((await revoke()).body.error.code, 'ROLE_NOT_ASSIGNED');
      const input = { role_code: 'REVIEWER', reason: 'Kebutuhan review' };
      assert.equal((await request(`${account}/roles`, { token: supervisorToken, body: input })).status, 403);
      assert.equal((await request(`${BASE_PATH}/accounts/${admin.id}/roles`, { body: input })).body.error.code, 'SELF_ROLE_CHANGE_FORBIDDEN');
      assert.equal((await request(`${BASE_PATH}/accounts/${inactive.id}/roles`, { body: input })).body.error.code, 'ACCOUNT_INACTIVE');
      assert.equal((await request(`${account}/roles`, { body: { ...input, program_studi_id: 1 } })).status, 400);

      assert.equal((await grant('REVIEWER', 'Simulasi audit gagal')).status, 500);
      assert.equal(await db.userRole.count({ where: membership }), 0);
      assert.equal(await db.auditLog.count(), 0);
      const concurrent = await Promise.all([grant('REVIEWER'), grant('REVIEWER')]);
      assert.deepEqual(concurrent.map(({ status }) => status).sort(), [201, 409]);
      assert.deepEqual(concurrent.find(({ status }) => status === 201).body.data.roles, ['PEMBIMBING', 'REVIEWER']);
      assert.equal(concurrent.find(({ status }) => status === 409).body.error.code, 'ROLE_ALREADY_ASSIGNED');
      assert.equal((await db.userRole.findUnique({ where: { user_id_role_id: membership } })).assigned_by_user_id, admin.id);
      assert.equal(await db.auditLog.count(), 1);
      assert.equal(await db.penugasanDosen.count(), 0);

      const relogin = await loginDosen();
      assert.equal(relogin.status, 200);
      const { accessToken: pickerToken, refreshToken } = relogin.body.data;
      assert.deepEqual(relogin.body.data.user.roles, ['PEMBIMBING', 'REVIEWER']);
      assert.equal(relogin.body.data.user.activeRole, null);
      assert.equal(relogin.body.data.user.roleAvailability.REVIEWER.enabled, false);
      assert.equal((await selectRole(pickerToken, 'REVIEWER')).body.error.code, 'ROLE_UNAVAILABLE');
      await db.jadwalProses.update({ where: { id: reviewSchedule.id }, data: { is_aktif: true } });
      const selected = await selectRole(pickerToken, 'REVIEWER');
      assert.equal(selected.status, 200);
      assert.equal(selected.body.data.user.activeRole, 'REVIEWER');
      const selectedToken = selected.body.data.accessToken;
      assert.equal((await request('/api/auth/me', { token: pickerToken })).status, 401);
      const switched = await selectRole(selectedToken, 'PEMBIMBING');
      assert.equal(switched.status, 200);
      assert.equal(switched.body.data.user.activeRole, 'PEMBIMBING');
      assert.equal((await request('/api/reviewer/pengajuan', { token: switched.body.data.accessToken })).status, 403);
      const refreshed = await request('/api/auth/refresh', { token: null, body: { refreshToken } });
      assert.equal(refreshed.status, 200);
      assert.equal(refreshed.body.data.user.activeRole, 'PEMBIMBING');
      assert.equal((await selectRole(refreshed.body.data.accessToken, 'KAPRODI')).body.error.code, 'ROLE_NOT_OWNED');
      const switchedBack = await selectRole(refreshed.body.data.accessToken, 'REVIEWER');
      assert.equal(switchedBack.status, 200);
      const reviewerToken = switchedBack.body.data.accessToken;
      assert.equal((await request('/api/auth/me', { token: reviewerToken })).body.data.user.activeRole, 'REVIEWER');
      const assignment = await db.penugasanDosen.create({ data: { pengajuan_id: application.id, dosen_id: dosen.id,
        jenis_penugasan: 'REVIEWER', sumber_penugasan: 'KAPRODI' } });
      assert.equal((await request(account)).body.data.active_reviewer_assignments, 1);
      assert.equal((await revoke()).body.error.code, 'ACTIVE_ASSIGNMENT_EXISTS');
      await db.penugasanDosen.update({ where: { id: assignment.id }, data: { status_penugasan: 'NONAKTIF' } });
      assert.equal((await revoke('REVIEWER', 'Simulasi audit gagal')).status, 500);
      assert.equal(await db.userRole.count({ where: membership }), 1);
      assert.equal(await db.auditLog.count(), 1);

      const revoked = await revoke();
      assert.equal(revoked.status, 200);
      assert.deepEqual(revoked.body.data.roles, ['PEMBIMBING']);
      assert.equal((await request('/api/reviewer/pengajuan', { token: reviewerToken })).status, 401);
      assert.equal((await request('/api/auth/refresh', { token: null,
        body: { refreshToken: refreshed.body.data.refreshToken } })).status, 401);
      assert.equal((await request('/api/auth/me', { token: supervisorToken })).status, 200);
      const loginAfterRevoke = await loginDosen();
      assert.equal(loginAfterRevoke.status, 200);
      assert.deepEqual(loginAfterRevoke.body.data.user.roles, ['PEMBIMBING']);
      assert.equal(loginAfterRevoke.body.data.user.activeRole, 'PEMBIMBING');
      assert.deepEqual(await db.penugasanDosen.findUnique({ where: { id: assignment.id },
        select: { status_penugasan: true } }), { status_penugasan: 'NONAKTIF' });
      const latest = (await request(`${history}?limit=1`)).body.data;
      const earlier = (await request(`${history}?limit=1&page=2`)).body.data;
      assert.deepEqual(latest.pagination, { page: 1, limit: 1, total: 2 });
      assert.equal(latest.items[0].action, 'REVOKED');
      assert.equal(latest.items[0].reason, 'Penugasan telah selesai');
      assert.equal(earlier.items[0].action, 'ASSIGNED');
      assert.equal(earlier.items[0].role_code, 'REVIEWER');
      assert.equal(earlier.items[0].actor_user_id, admin.id);
      assert.equal((await grant('REVIEWER')).status, 201);
      assert.equal((await request('/api/auth/me', { token: reviewerToken })).status, 401);

      const guidance = await db.penugasanDosen.create({ data: { pengajuan_id: application.id,
        dosen_id: dosen.id, jenis_penugasan: 'PEMBIMBING', sumber_penugasan: 'KAPRODI' } });
      assert.equal((await request(account)).body.data.active_supervisor_assignments, 1);
      assert.equal((await revoke('PEMBIMBING')).body.error.code, 'ACTIVE_ASSIGNMENT_EXISTS');
      await db.pengajuan.update({ where: { id: application.id }, data: { status_pengerjaan: 'SELESAI' }, select: { id: true } });
      assert.equal((await request(account)).body.data.active_supervisor_assignments, 0);
      const removedSupervisor = await request(`${account}/roles/PEMBIMBING/revoke`, { body: {} });
      assert.equal(removedSupervisor.status, 200);
      assert.deepEqual(removedSupervisor.body.data.roles, ['REVIEWER']);
      assert.equal((await request('/api/auth/me', { token: supervisorToken })).status, 401);
      assert.equal((await db.penugasanDosen.findUniqueOrThrow({ where: { id: guidance.id } })).status_penugasan, 'AKTIF');
      assert.equal((await request(`${account}/roles`, { body: { role_code: 'PEMBIMBING' } })).status, 201);
      assert.equal((await request(history)).body.data.items.some(({ action, role_code, reason }) =>
        action === 'REVOKED' && role_code === 'PEMBIMBING' && reason === 'Dicabut melalui Manajemen Akun.'), true);
      assert.equal((await request(history)).body.data.items[0].reason, 'Ditambahkan melalui Manajemen Akun.');

      await db.user.update({ where: { id: inactive.id }, data: { status_akun: 'AKTIF' } });
      const otherAccount = `${BASE_PATH}/accounts/${inactive.id}`;
      const grantKaprodi = (target) => request(`${target}/roles`, { body: { role_code: 'KAPRODI', reason: 'Penetapan Kaprodi' } });
      const candidates = [account, otherAccount];
      const appointments = await Promise.all(candidates.map(grantKaprodi));
      const winner = appointments.findIndex(({ status }) => status === 201);
      assert.deepEqual(appointments.map(({ status }) => status).sort(), [201, 409]);
      assert.equal(appointments[1 - winner].body.error.code, 'KAPRODI_ALREADY_ASSIGNED');
      const kaprodiLogin = await loginDosen([lecturer, inactive][winner].login_id);
      assert.equal(kaprodiLogin.status, 200);
      assert.ok(kaprodiLogin.body.data.user.roles.includes('KAPRODI'));
      const kaprodiSession = kaprodiLogin.body.data.user.activeRole === 'KAPRODI'
        ? kaprodiLogin.body.data
        : (await selectRole(kaprodiLogin.body.data.accessToken, 'KAPRODI')).body.data;
      assert.equal(kaprodiSession.user.activeRole, 'KAPRODI');
      const kaprodiToken = kaprodiSession.accessToken;
      assert.equal((await request('/api/auth/me', { token: kaprodiToken })).status, 200);
      assert.equal((await request(`${candidates[winner]}/roles/KAPRODI/revoke`, { body: {} })).status, 200);
      assert.equal(await db.userRole.count({ where: { role_id: kaprodiRole.id } }), 0);
      assert.equal((await request('/api/auth/me', { token: kaprodiToken })).status, 401);
      assert.equal((await grantKaprodi(candidates[1 - winner])).status, 201);
      if (winner === 0) {
        assert.equal((await request(`${otherAccount}/roles/KAPRODI/revoke`, { body: {} })).status, 200);
        assert.equal((await grantKaprodi(account)).status, 201);
      }
      const allRoles = await loginDosen();
      assert.equal(allRoles.status, 200);
      assert.deepEqual(allRoles.body.data.user.roles, ['KAPRODI', 'PEMBIMBING', 'REVIEWER']);
      assert.equal(allRoles.body.data.user.activeRole, null);
      const asKaprodi = await selectRole(allRoles.body.data.accessToken, 'KAPRODI');
      assert.equal(asKaprodi.status, 200);
      assert.equal(asKaprodi.body.data.user.activeRole, 'KAPRODI');
      const backToPembimbing = await selectRole(asKaprodi.body.data.accessToken, 'PEMBIMBING');
      assert.equal(backToPembimbing.status, 200);
      assert.equal(backToPembimbing.body.data.user.activeRole, 'PEMBIMBING');

      await db.programStudi.create({ data: { kode_prodi: 'ACCOUNTS_OTHER_TEST', ...prodiData } });
      assert.equal((await request(`${BASE_PATH}/accounts`)).body.error.code, 'PRODI_SCOPE_UNAVAILABLE');
      assert.equal((await request(history)).status, 403);
      assert.equal((await grant('REVIEWER')).status, 403);
    } finally {
      try {
        if (server) {
          server.closeAllConnections();
          await new Promise((resolve) => server.close(resolve));
        }
        if (canCleanup) {
          for (const [model, where] of Object.entries(cleanupFilters)) await db[model].deleteMany({ where });
          assert.deepEqual(await Promise.all(TABLES.map((model) => db[model].count())), TABLES.map(() => 0));
        }
      } finally {
        await db.$disconnect();
      }
    }
  });
