import { requireSemesterQuota, requireAssignmentQuota, semesterQuota } from '../src/services/semester-quota.service.js';
import { serializable } from '../src/services/pengajuan-kp.service.js';
import { supervisorInheritanceSource } from '../src/services/supervisor-inheritance-policy.service.js';
import 'dotenv/config';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createApp } from '../src/app.js';
import { uploadIscpDocument } from '../src/services/pengajuan-iscp.service.js';
import { signAccessToken } from '../src/security/jwt.js';
import { writePrivateDocument } from '../src/services/data-diri.service.js';
import { isSupabaseStorageConfigured } from '../src/services/supabase-storage.service.js';

const DATABASE = 'sipkita_test_kp_d1_spp_20261105070147_1066f27b';
const ROOT = '/api/mahasiswa/pengajuan-iscp';
const ADMIN = '/api/admin-prodi/pengajuan-iscp';
const WORKSPACE = '/api/kaprodi/akademik/penugasan-reviewer';
const REVIEW = '/api/reviewer';
const SUPERVISORS = '/api/kaprodi/manajemen-pembimbing';
const ELIGIBILITY = '/api/mahasiswa/kelayakan-iscp';
const RULES = '/api/admin-prodi/konfigurasi/persyaratan-pengajuan';
const PROPOSAL = 'PROPOSAL_ISCP';

test('kebijakan warisan hanya menerima tahap tujuan lanjutan', () => {
  assert.equal(supervisorInheritanceSource('ISCP'), 'KP');
  assert.equal(supervisorInheritanceSource('TA'), 'ISCP');
  assert.equal(supervisorInheritanceSource('KP'), null);
  assert.equal(supervisorInheritanceSource('LAIN'), null);
});

function pdf() {
  let content = '%PDF-1.4\n';
  const offsets = [0];
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>',
    '<< /Length 0 >>\nstream\n\nendstream'];
  for (const [index, value] of objects.entries()) {
    offsets.push(Buffer.byteLength(content));
    content += `${index + 1} 0 obj\n${value}\nendobj\n`;
  }
  const xref = Buffer.byteLength(content);
  content += `xref\n0 5\n0000000000 65535 f \n${offsets.slice(1).map((offset) =>
    `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(content);
}

test('ISCP T1-T7 melalui HTTP dan PostgreSQL TEST', { skip: process.env.SIPKITA_ISCP_REAL_DB !== '1' }, async (t) => {
  const url = new URL(process.env.DATABASE_URL);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
  assert.equal(isSupabaseStorageConfigured(), false, 'Storage pengujian harus lokal.');
  url.pathname = '/' + DATABASE;
  url.searchParams.delete('schema');
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
  const tag = randomBytes(4).toString('hex');
  const variables = ['SIPKITA_PRIVATE_STORAGE_DIR', 'JWT_ACCESS_SECRET_BASE64', 'SIPKITA_ISCP_PROPOSAL_CODE'];
  const previousEnv = new Map(variables.map((key) => [key, process.env[key]]));
  const storage = await mkdtemp(join(tmpdir(), 'sipkita-iscp-'));
  process.env.SIPKITA_PRIVATE_STORAGE_DIR = storage;
  process.env.JWT_ACCESS_SECRET_BASE64 = randomBytes(32).toString('base64url');
  process.env.SIPKITA_ISCP_PROPOSAL_CODE = PROPOSAL;
  const users = [];
  const periods = [];
  const stages = [];
  const types = [];
  let theme;
  let server;
  try {
    const [identity] = await db.$queryRaw`SELECT current_database() AS name`;
    assert.equal(identity.name, DATABASE);
    const [prodi] = await db.programStudi.findMany();
    assert.ok(prodi);
    async function account(label, role) {
      const { id: roleId } = await db.role.findUniqueOrThrow({ where: { kode_peran: role } });
      const login = 'iscp.' + label + '.' + tag;
      const user = await db.user.create({ data: { login_id: login, email: login + '@example.test', password_hash: 'fixture-only' } });
      users.push(user.id);
      const profile = { user_id: user.id, program_studi_id: prodi.id, nama_lengkap: 'Fixture ISCP',
        tanggal_lahir: new Date('2000-01-01T00:00:00Z') };
      const profileId = role === 'MAHASISWA' ? (await db.mahasiswa.create({ data: { ...profile, nim: label + tag } })).id
        : ['REVIEWER', 'PEMBIMBING'].includes(role) ? (await db.dosen.create({ data: { ...profile, kode_dosen: 'R' + label + tag } })).id : null;
      await db.userRole.create({ data: { user_id: user.id, role_id: roleId } });
      const sessionId = randomUUID();
      await db.authSession.create({ data: { id: sessionId, user_id: user.id,
        active_role_id: roleId, expires_at: new Date(Date.now() + 3600000) } });
      return { id: user.id, profileId, token: (await signAccessToken(user.id, sessionId, role, 0)).token };
    }
    const owner = await account('owner', 'MAHASISWA');
    const outsider = await account('other', 'MAHASISWA');
    const admin = await account('admin', 'ADMIN_PRODI');
    const reviewer = await account('review', 'REVIEWER');
    const secondReviewer = await account('second', 'REVIEWER');
    const replacementReviewer = await account('replace', 'REVIEWER');
    const kaprodi = await account('kaprodi', 'KAPRODI');
    const previousMentor = await account('mentorawal', 'PEMBIMBING');
    const completionMentor = await account('mentoracc', 'PEMBIMBING');
    const newMentor = await account('mentorbaru', 'PEMBIMBING');
    async function getStage(code, order) {
      const existing = await db.tahapAkademik.findUnique({ where: { kode_tahap: code } });
      if (existing) return existing.id;
      const stage = await db.tahapAkademik.create({ data: { kode_tahap: code, nama_tahap: code, urutan: order } });
      stages.push(stage.id);
      return stage.id;
    }
    const kp = await getStage('KP', 1);
    const iscp = await getStage('ISCP', 2);
    async function makePeriod(year, semester, closed = false) {
      const now = Date.now();
      const { id } = await db.periodeAkademik.create({ data: {
        tahun_ajaran: year + tag.slice(0, 3) + '/2027', semester, status_periode: 'AKTIF',
        tanggal_mulai: new Date(now - 7 * 86400000), tanggal_selesai: new Date(now + 7 * 86400000),
      } });
      periods.push(id);
      await db.jadwalProses.createMany({ data: [iscp, kp].map((stage) => ({ periode_akademik_id: id,
        tahap_akademik_id: stage, jenis_proses: 'PENGAJUAN_REGULER', tanggal_buka: new Date(now - 7200000),
        tanggal_tutup: new Date(now + (stage === iscp && closed ? -3600000 : 3600000)), dibuat_oleh_user_id: admin.id })) });
      await db.jadwalProses.create({ data: { periode_akademik_id: id, tahap_akademik_id: iscp,
        jenis_proses: 'DISPOSISI_PEMBIMBING', tanggal_buka: new Date(now - 3600000),
        tanggal_tutup: new Date(now + 3600000), dibuat_oleh_user_id: admin.id } });
      // Explicit semester budgets for workflow fixtures. Missing budgets remain zero.
      await db.kuotaReviewer.createMany({ data: [reviewer, secondReviewer, replacementReviewer].map((actor) => ({
        periode_akademik_id: id, dosen_id: actor.profileId, cakupan: 'GABUNGAN', batas_kuota: 100,
        diubah_oleh_user_id: kaprodi.id,
      })) });
      await db.kuotaBimbingan.createMany({ data: [previousMentor, completionMentor, newMentor].map((actor) => ({
        periode_akademik_id: id, dosen_id: actor.profileId, batas_kuota: 100, diubah_oleh_user_id: kaprodi.id,
      })) });
      // KP stays open while ISCP's own review window is tested independently.
      await db.jadwalProses.create({ data: { periode_akademik_id: id, tahap_akademik_id: kp,
        jenis_proses: 'REVIEW_PROPOSAL', ...scheduleInput(-1, 1), dibuat_oleh_user_id: kaprodi.id } });
      return id;
    }
    const current = await makePeriod('I', 'GANJIL');
    const later = await makePeriod('I', 'GENAP');
    const closed = await makePeriod('J', 'GANJIL', true);
    theme = await db.temaPenelitian.create({ data: { kode_tema: 'ISCP_' + tag, nama_tema: 'Fixture ISCP ' + tag } });
    const topic = await db.topikPenelitian.create({ data: { mahasiswa_id: owner.profileId, tema_penelitian_id: theme.id } });
    const originalVersion = await db.versiTopik.create({ data: { topik_penelitian_id: topic.id, nomor_versi: 1,
      judul_penelitian: 'Judul KP', objek_penelitian: 'Objek KP', lokasi_penelitian: 'Lokasi KP' } });
    const original = await db.pengajuan.create({ data: {
      mahasiswa_id: owner.profileId, tahap_akademik_id: kp, periode_akademik_id: closed, jenis_pengajuan: 'REGULER',
      pilihan_topik: 'BARU', topik_penelitian_id: topic.id, versi_topik_id: originalVersion.id,
      status_pengajuan: 'ACC', status_pengerjaan: 'SELESAI', status_pemeriksaan_berkas: 'OK_LENGKAP',
    } });
    const completion = await db.aturanPenyelesaianTahap.create({ data: {
      tahap_akademik_id: kp, periode_akademik_id: closed, minimal_bimbingan: 1, ditetapkan_oleh_user_id: admin.id,
    } });
    const completed = Date.now() - 60_000;
    const at = (offset) => new Date(completed + offset);
    const mentorRecord = (dosen, start, end) => db.penugasanDosen.create({ data: {
      pengajuan_id: original.id, dosen_id: dosen.profileId, jenis_penugasan: 'PEMBIMBING', sumber_penugasan: 'KAPRODI',
      mulai_at: at(start), ...(end === null ? {} : { status_penugasan: 'NONAKTIF', berakhir_at: at(end) }),
    } });
    const earlierAssignment = await mentorRecord(previousMentor, -30_000, -15_000);
    const historicalSource = await mentorRecord(completionMentor, -15_000, 5000);
    const currentKpMentor = await mentorRecord(previousMentor, 5000, null);
    await db.penyelesaianTahap.create({ data: { pengajuan_id: original.id, aturan_penyelesaian_tahap_id: completion.id,
      jumlah_bimbingan_saat_acc: 1, minimal_bimbingan_saat_acc: 1, disetujui_oleh_user_id: completionMentor.id, disetujui_at: at(0) } });
    async function documentType(code) {
      const existing = await db.jenisDokumen.findUnique({ where: { kode_jenis: code } });
      if (existing) return existing.id;
      const { id } = await db.jenisDokumen.create({ data: { kode_jenis: code, nama_jenis: code, kategori_dokumen: 'PENGAJUAN',
        format_diizinkan: ['pdf'], maks_ukuran_mb: 5 } });
      types.push(id);
      return id;
    }
    const proposalType = await documentType(PROPOSAL);
    const reuseCode = 'TEST_ISCP_' + tag.toUpperCase();
    const reuseType = await documentType(reuseCode);
    const rule = (period, path, type = proposalType) => ({ periode_akademik_id: period, tahap_akademik_id: iscp,
      jenis_pengajuan: 'REGULER', pilihan_topik: path, jenis_dokumen_id: type, is_wajib: true,
      boleh_gunakan_dokumen_sebelumnya: false, urutan_tampil: 1 });
    const sourceRule = await db.persyaratanPengajuan.create({ data: { ...rule(closed, 'BARU', reuseType), tahap_akademik_id: kp } });
    const bytes = pdf();
    const storageKey = 'pengajuan/' + randomUUID() + '.pdf';
    await writePrivateDocument(storageKey, bytes);
    const sourceDoc = await db.dokumen.create({ data: { diunggah_oleh_user_id: owner.id,
      nama_file_asli: 'origin.pdf', storage_key: storageKey, mime_type: 'application/pdf', ukuran_bytes: BigInt(bytes.length),
      checksum_sha256: createHash('sha256').update(bytes).digest('hex') } });
    const sourceLink = await db.dokumenPengajuan.create({ data: { pengajuan_id: original.id,
      persyaratan_pengajuan_id: sourceRule.id, dokumen_id: sourceDoc.id, status_pemeriksaan: 'OK_LENGKAP' } });
    let failAudit = false;
    let failInheritance = false;
    const prisma = db.$extends({ query: { auditLog: { async create({ args, query }) {
      if (failAudit && args.data.aksi === 'ISCP_PEMERIKSAAN_BERKAS') throw new Error('Fixture rollback pemeriksaan ISCP');
      if (failInheritance && args.data.aksi === 'ISCP_PEMBIMBING_WARISAN') throw new Error('Fixture rollback pewarisan ISCP');
      return query(args);
    } } } });
    const app = createApp({ prisma });
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
    async function req(path, actor, method = 'GET', body) {
      const headers = actor ? { Authorization: 'Bearer ' + actor.token } : {};
      const json = body !== undefined && !(body instanceof FormData);
      if (json) headers['Content-Type'] = 'application/json';
      const response = await fetch('http://127.0.0.1:' + server.address().port + path,
        { method, headers, body: json ? JSON.stringify(body) : body });
      const data = response.headers.get('content-type')?.includes('json') ? await response.json() : Buffer.from(await response.arrayBuffer());
      return { status: response.status, data: data.data, error: data.error, body: data, headers: response.headers };
    }
    function expect(result, status, code) {
      assert.equal(result.status, status, JSON.stringify(result.body));
      if (code) assert.equal(result.error?.code, code);
      return result.data;
    }
    await t.test('detail bimbingan dosen memakai penugasan aktif dan konteks kuota', async () => {
      const path = (period, lecturer) => SUPERVISORS + '/kuota/' + period + '/dosen/' + lecturer + '/bimbingan';
      const endpoint = path(closed, previousMentor.profileId);
      expect(await req(endpoint + '?cakupan=KP', null), 401);
      expect(await req(endpoint + '?cakupan=KP', admin), 403);
      expect(await req(endpoint + '?cakupan=INVALID', kaprodi), 400, 'VALIDATION_ERROR');
      expect(await req(path(closed, reviewer.profileId) + '?cakupan=KP', kaprodi), 404, 'SUPERVISOR_NOT_FOUND');
      const detail = expect(await req(endpoint + '?cakupan=KP', kaprodi), 200);
      assert.equal(detail.dosen.id, previousMentor.profileId);
      assert.equal(detail.periode.id, closed);
      assert.equal(detail.pagination.total, 1);
      assert.equal(detail.items[0].id, currentKpMentor.id);
      assert.equal(detail.items[0].sumber_penugasan, 'KAPRODI');
      assert.equal(detail.items[0].pengajuan.versi_topik.judul_penelitian, 'Judul KP');
      const nim = detail.items[0].pengajuan.mahasiswa.nim;
      assert.equal(expect(await req(endpoint + '?cakupan=GABUNGAN&q=' + encodeURIComponent(nim), kaprodi), 200).pagination.total, 1);
      assert.equal(expect(await req(endpoint + '?cakupan=KP&q=unknown-' + tag, kaprodi), 200).pagination.total, 0);
      assert.equal(expect(await req(endpoint + '?cakupan=ISCP', kaprodi), 200).pagination.total, 0);
      assert.equal(expect(await req(path(closed, completionMentor.profileId) + '?cakupan=KP', kaprodi), 200).pagination.total, 0);
      assert.equal(expect(await req(path(current, previousMentor.profileId) + '?cakupan=KP', kaprodi), 200).pagination.total, 0);
    });

    const form = { periode_akademik_id: current, pilihan_topik: 'BARU', tema_penelitian_id: theme.id,
      judul_penelitian: 'Riset ISCP', objek_penelitian: 'Objek ISCP', lokasi_penelitian: 'Lokasi ISCP' };
    let proposalRule;
    await t.test('K5 dan kelayakan membedakan jalur, jadwal dan kepemilikan', async () => {
      expect(await req(ROOT, null), 401);
      expect(await req(ROOT, admin), 403);
      expect(await req(ROOT, outsider, 'POST', form), 409, 'KP_BELUM_SELESAI');
      expect(await req(ROOT, outsider, 'POST', { ...form, pengajuan_prasyarat_id: original.id }), 404);
      expect(await req(ROOT, owner, 'POST', { ...form, periode_akademik_id: closed }), 409, 'JADWAL_DITUTUP');
      expect(await req(ROOT, owner, 'POST', form), 409, 'KONFIGURASI_ISCP_BELUM_SIAP');
      expect(await req(RULES, owner, 'POST', rule(current, 'BARU')), 403);
      const completionRule = expect(await req('/api/admin-prodi/konfigurasi/aturan-penyelesaian', admin, 'POST', {
        tahap_akademik_id: iscp, periode_akademik_id: current, minimal_bimbingan: 1,
      }), 201);
      assert.equal(completionRule.tahap_akademik.kode_tahap, 'ISCP');
      expect(await req(RULES, admin, 'POST', { ...rule(current, 'BARU'), is_wajib: false }), 409, 'ISCP_DOCUMENT_POLICY');
      expect(await req(RULES, admin, 'POST', { ...rule(current, 'BARU'), boleh_gunakan_dokumen_sebelumnya: true }), 409, 'ISCP_DOCUMENT_POLICY');
      proposalRule = expect(await req(RULES, admin, 'POST', rule(current, 'BARU')), 201);
      expect(await req(RULES, admin, 'POST', rule(later, 'LANJUT')), 201);
      expect(await req(RULES, admin, 'POST', { ...rule(current, 'BARU', reuseType),
        is_wajib: false, boleh_gunakan_dokumen_sebelumnya: true }), 201);
      const eligible = expect(await req(ELIGIBILITY, owner), 200);
      assert.equal(eligible.eligible_kp_pengajuan_id, original.id);
      assert.equal(eligible.prefill_lanjut.judul_penelitian, 'Judul KP');
      assert.deepEqual(eligible.periode_iscp.find((entry) => entry.periode.id === current).can_create_jalur,
        { BARU: true, LANJUT: false });
      delete process.env.SIPKITA_ISCP_PROPOSAL_CODE;
      try { expect(await req(ROOT, owner, 'POST', form), 409, 'KONFIGURASI_ISCP_BELUM_SIAP'); }
      finally { process.env.SIPKITA_ISCP_PROPOSAL_CODE = PROPOSAL; }
    });

    let draft;
    let continued;
    await t.test('draft BARU dan LANJUT menjaga lineage KP dan mencegah duplikasi', async () => {
      const simultaneous = await Promise.all([req(ROOT, owner, 'POST', form), req(ROOT, owner, 'POST', form)]);
      assert.deepEqual(simultaneous.map((entry) => entry.status).sort(), [201, 409]);
      draft = simultaneous.find((entry) => entry.status === 201).data;
      assert.notEqual(draft.versi_topik.topik_penelitian_id, topic.id);
      assert.equal(draft.pengajuan_prasyarat_id, original.id);
      const eligibility = expect(await req(ELIGIBILITY, owner), 200);
      const draftOption = eligibility.periode_iscp.find((option) => option.periode.id === current);
      assert.equal(draftOption.reason_code, 'PENGAJUAN_AKTIF_SUDAH_ADA');
      assert.equal(draftOption.can_create, false);
      assert.equal(draftOption.is_open, true);
      assert.equal(draftOption.pengajuan_id, draft.id);
      expect(await req(RULES + '/' + proposalRule.id, admin, 'PATCH', { urutan_tampil: 2 }), 409, 'REQUIREMENT_LOCKED');
      continued = expect(await req(ROOT, owner, 'POST', { periode_akademik_id: later, pilihan_topik: 'LANJUT' }), 201);
      assert.equal(continued.versi_topik.topik_penelitian_id, topic.id);
      assert.equal(continued.versi_topik.nomor_versi, 2);
      assert.equal(continued.versi_topik.judul_penelitian, 'Judul KP');
      expect(await req(ROOT + '/' + continued.id, owner, 'PATCH', { judul_penelitian: 'Judul lanjutan ISCP' }), 200);
      assert.equal((await db.versiTopik.findUniqueOrThrow({ where: { id: originalVersion.id } })).judul_penelitian, 'Judul KP');
      const list = expect(await req(ROOT + '?page=1&limit=1&status=DRAFT', owner), 200);
      assert.equal(list.pagination.total, 2);
      assert.equal(list.items.length, 1);
      const detail = expect(await req(ROOT + '/' + draft.id, owner), 200);
      assert.deepEqual(detail.persyaratan.map((item) => item.jenis_dokumen.kode_jenis), [PROPOSAL, reuseCode]);
      expect(await req(ROOT + '/' + draft.id, outsider), 404);
      expect(await req(ROOT + '/' + original.id, owner), 404);
    });

    function file(fields, contents = bytes) {
      const data = new FormData();
      for (const [key, value] of Object.entries(fields)) data.append(key, String(value));
      data.append('file', new Blob([contents], { type: 'application/pdf' }), 'proposal.pdf');
      return data;
    }
    let path;
    let proposal;
    let reused;
    await t.test('PDF privat, reuse eksplisit dan submit atomik idempotent', async () => {
      assert.ok(draft);
      path = ROOT + '/' + draft.id;
      expect(await req(path + '/kirim', owner, 'POST', { setuju_pernyataan: true }), 422, 'INCOMPLETE_DOCUMENTS');
      assert.equal(await db.riwayatStatusPengajuan.count({ where: { pengajuan_id: draft.id } }), 0);
      expect(await req(path + '/dokumen', owner, 'POST', { kode_jenis: PROPOSAL, sumber_dokumen_pengajuan_id: sourceLink.id }),
        422, 'DOCUMENT_REUSE_NOT_ALLOWED');
      reused = expect(await req(path + '/dokumen', owner, 'POST', {
        kode_jenis: reuseCode, sumber_dokumen_pengajuan_id: sourceLink.id }), 200);
      assert.equal(reused.status_pemeriksaan, 'BELUM_DIPERIKSA');
      assert.equal(reused.sumber_dokumen_pengajuan_id, sourceLink.id);
      const retried = expect(await req(path + '/dokumen', owner, 'POST', {
        kode_jenis: reuseCode, sumber_dokumen_pengajuan_id: sourceLink.id }), 200);
      assert.equal(retried.id, reused.id);
      expect(await req(path + '/dokumen', owner, 'POST', file({ kode_jenis: PROPOSAL }, Buffer.from('fake'))), 400, 'INVALID_DOCUMENT');
      const first = expect(await req(path + '/dokumen', owner, 'POST', file({ kode_jenis: PROPOSAL })), 201);
      proposal = expect(await req(path + '/dokumen', owner, 'POST', file({ kode_jenis: PROPOSAL })), 201);
      assert.equal(proposal.nomor_versi, 2);
      assert.equal((await db.dokumenPengajuan.findUniqueOrThrow({ where: { id: first.id } })).is_terkini, false);
      const download = path + '/dokumen/' + proposal.id + '/file';
      expect(await req(download, outsider), 404);
      const response = await req(download, owner);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('cache-control'), 'private, no-store');
      assert.deepEqual(response.body, bytes);
      const sends = await Promise.all([1, 2].map(() => req(path + '/kirim', owner, 'POST', { setuju_pernyataan: true })));
      const [a, b] = sends.map((entry) => expect(entry, 200));
      assert.equal(a.diajukan_at, b.diajukan_at);
      assert.notEqual(a.idempotent, b.idempotent);
      assert.equal(await db.riwayatStatusPengajuan.count({ where: { pengajuan_id: draft.id, status_sesudah: 'DIAJUKAN' } }), 1);
      assert.equal(await db.penugasanDosen.count({ where: { pengajuan_id: draft.id } }), 0);
      expect(await req(path, owner, 'PATCH', { judul_penelitian: 'Perubahan di luar revisi' }), 409);
    });

    const adminDetail = async (id) => expect(await req(ADMIN + '/' + id, admin), 200);
    const adminChange = (id, endpoint, snapshot, payload, actor = admin) => req(ADMIN + '/' + id + '/' + endpoint,
      actor, endpoint === 'keputusan' ? 'POST' : 'PATCH', { expected_snapshot: snapshot, ...payload });
    const fileVerdict = (id, status = 'OK_LENGKAP', catatan) => ({ id, status, catatan });
    const perFile = (detail, id) => detail.dokumen_pengajuan.find((item) => item.id === id);

    await t.test('Admin hanya melihat ISCP yang diajukan, dengan PDF privat dan scope Prodi', async () => {
      expect(await req(ADMIN, null), 401);
      expect(await req(ADMIN, owner), 403);
      expect(await req(ADMIN, reviewer), 403);
      expect(await req(ADMIN + '?limit=101', admin), 400);
      expect(await req(ADMIN + '?antrean=INVALID', admin), 400);
      expect(await req(ADMIN + '/' + continued.id, admin), 404);
      expect(await req(ADMIN + '/' + original.id, admin), 404);
      const rows = expect(await req(ADMIN + '?limit=1&jalur=BARU&periode=' + current + '&status_pengajuan=DIAJUKAN', admin), 200);
      assert.equal(rows.pagination.total, 1);
      assert.equal(rows.items[0].id, draft.id);
      assert.deepEqual(rows.summary, (await req(ADMIN + '?limit=1', admin)).body.data.summary);
      const detail = await adminDetail(draft.id);
      assert.equal(detail.prasyarat.id, original.id);
      assert.equal(detail.proposal_terkini.id, proposal.id);
      assert.equal(detail.review_status.total, 0);
      assert.equal(detail.requirements.length, 2);
      const pdfPath = ADMIN + '/' + draft.id + '/dokumen/' + proposal.id + '/file';
      expect(await req(pdfPath, owner), 403);
      expect(await req(ADMIN + '/' + draft.id + '/dokumen/' + sourceLink.id + '/file', admin), 404);
      const download = await req(pdfPath, admin);
      assert.equal(download.status, 200);
      assert.equal(download.headers.get('cache-control'), 'private, no-store');
      assert.deepEqual(download.body, bytes);
      assert.equal(JSON.stringify(detail).includes('storage_key'), false);
      const extraProdi = await db.programStudi.create({ data: {
        kode_prodi: 'T3' + tag, nama_prodi: 'Fixture Prodi ISCP ' + tag, jenjang: 'S1',
        nama_fakultas: 'Fixture', nama_perguruan_tinggi: 'Fixture',
      } });
      try {
        expect(await req(ADMIN, admin), 403, 'PRODI_SCOPE_UNAVAILABLE');
        expect(await req(pdfPath, admin), 403, 'PRODI_SCOPE_UNAVAILABLE');
      } finally { await db.programStudi.delete({ where: { id: extraProdi.id } }); }
    });

    const ws = (path = '', actor = kaprodi, method = 'GET', body, query = '') =>
      req(WORKSPACE + path + '?tahap=ISCP' + query, actor, method, body);
    const rv = (path, actor = reviewer, method = 'GET', body, query = '') =>
      req(REVIEW + path + '?tahap=ISCP' + query, actor, method, body);
    const reviewInput = (proposalId, topicId) => ({
      expected_dokumen_pengajuan_id: proposalId, expected_versi_topik_id: topicId,
    });
    let primaryAssignment;
    const su = (id = '', action = '', actor = kaprodi, data, query = '') =>
      req(SUPERVISORS + (id ? '/' + id : '') + action + '?tahap=ISCP' + query, actor,
        data === undefined ? 'GET' : 'POST', data);
    const activeMentors = (id) => db.penugasanDosen.findMany({ where: {
      pengajuan_id: id, jenis_penugasan: 'PEMBIMBING', status_penugasan: 'AKTIF',
    } });
    const assignmentInput = (proposalId, topicId, lecturer = newMentor) =>
      ({ dosen_id: lecturer.profileId, ...reviewInput(proposalId, topicId) });

    await t.test('workspace Kaprodi menangani penugasan lintas tahap, bulk atomik dan histori reviewer', async () => {
      const id = draft.id;
      const ids = [id, continued.id];
      const stage = expect(await ws('', kaprodi, 'GET', undefined, '&periode=' + current), 200);
      assert.equal(stage.feature_enabled, true);
      assert.equal(stage.items[0].proposal_terkini_id, proposal.id);
      assert.equal(stage.items[0].status_pemeriksaan_berkas, 'BELUM_DIPERIKSA');
      assert.equal(stage.items[0].can_assign_reviewer, true);
      assert.equal(expect(await ws('', kaprodi, 'GET', undefined,
        '&periode=' + current + '&status=SUDAH_DITUGASKAN&limit=1'), 200).pagination.total, 0);
      delete process.env.SIPKITA_ISCP_PROPOSAL_CODE;
      try {
        assert.equal(expect(await ws(), 200).feature_enabled, false);
        expect(await ws('/' + id + '/reviewer', kaprodi, 'POST', { dosen_ids: [reviewer.profileId] }),
          409, 'PROPOSAL_CONFIGURATION_UNAVAILABLE');
      } finally { process.env.SIPKITA_ISCP_PROPOSAL_CODE = PROPOSAL; }
      expect(await ws('', reviewer), 403);
      expect(await ws('/' + continued.id), 404);
      expect(await ws('/' + original.id), 404);
      expect(await ws('/' + id + '/reviewer', kaprodi, 'POST', { dosen_ids: [2147483647] }),
        422, 'INVALID_REVIEWER');
      const failedBulk = { pengajuan_ids: ids, dosen_id: secondReviewer.profileId };
      expect(await ws('/bulk', kaprodi, 'POST', failedBulk), 422, 'INVALID_APPLICATIONS');
      assert.equal(await db.penugasanDosen.count({ where: { pengajuan_id: { in: ids } } }), 0);
      const nextPath = ROOT + '/' + continued.id;
      const nextProposal = expect(await req(nextPath + '/dokumen', owner, 'POST', file({ kode_jenis: PROPOSAL })), 201);
      expect(await req(nextPath + '/kirim', owner, 'POST', { setuju_pernyataan: true }), 200);
      const next = expect(await ws('/' + continued.id), 200).item;
      assert.equal(next.proposal_terkini_id, nextProposal.id);
      const [first, retry] = await Promise.all([ws('/bulk', kaprodi, 'POST', failedBulk), ws('/bulk', kaprodi, 'POST', failedBulk)]);
      const [assignOne, assignTwo] = [first, retry].map((result) => expect(result, 200));
      assert.deepEqual([assignOne.created, assignTwo.created].sort(), [0, 2]);
      for (const [period, applicationId] of [[current, id], [continued.periode_akademik_id, continued.id]]) {
        const assigned = expect(await ws('', kaprodi, 'GET', undefined,
          '&periode=' + period + '&status=SUDAH_DITUGASKAN&limit=1'), 200);
        assert.equal(assigned.pagination.total, 1);
        assert.equal(assigned.items[0].id, applicationId);
      }
      const secondAssignment = (assignOne.created ? assignOne : assignTwo).items.find((item) => item.pengajuan_id === id);
      const multiple = expect(await ws('/' + id + '/reviewer', kaprodi, 'POST',
        { dosen_ids: [reviewer.profileId, replacementReviewer.profileId] }), 200);
      assert.equal(multiple.created, 2);
      primaryAssignment = multiple.items.find((item) => item.dosen_id === reviewer.profileId);
      const spare = multiple.items.find((item) => item.dosen_id === replacementReviewer.profileId);
      expect(await ws('/penugasan/' + spare.penugasan_id, kaprodi, 'PATCH', { alasan: 'Penyesuaian penugasan' }), 200);
      const candidates = expect(await ws('/kandidat', kaprodi, 'GET', undefined, '&pengajuan_id=' + id + '&q=' + tag), 200);
      assert.deepEqual(candidates.items.map((item) => item.id), [replacementReviewer.profileId]);
      const proposalPath = '/' + id + '/dokumen/' + proposal.id + '/file';
      const pdfResult = await ws(proposalPath);
      assert.equal(pdfResult.status, 200);
      assert.deepEqual(pdfResult.body, bytes);
      expect(await ws('/' + id + '/dokumen/' + sourceLink.id + '/file'), 404);

      const reviewSchedulePath = '/jadwal/' + current;
      const currentTasks = ['GET', undefined, '&periode=' + current];
      const reviewPath = '/pengajuan/' + id;
      expect(await ws(reviewSchedulePath, reviewer, 'PUT', scheduleInput(-1, 1)), 403);
      expect(await ws(reviewSchedulePath, kaprodi, 'PUT', scheduleInput(1, -1)), 400, 'VALIDATION_ERROR');
      expect(await rv(reviewPath), 409, 'REVIEW_SCHEDULE_CLOSED');
      expect(await ws(reviewSchedulePath, kaprodi, 'PUT', scheduleInput(1, 2)), 200);
      const future = expect(await rv('/pengajuan', reviewer, ...currentTasks), 200);
      assert.equal(future.jadwal_review.status_jadwal, 'BELUM_DIBUKA');
      assert.deepEqual(future.items, []);
      expect(await ws(reviewSchedulePath, kaprodi, 'PUT', scheduleInput(-2, -1)), 200);
      expect(await rv(reviewPath + '/proposal/file'), 409, 'REVIEW_SCHEDULE_CLOSED');
      expect(await rv(reviewPath + '/riwayat'), 409, 'REVIEW_SCHEDULE_CLOSED');
      expect(await rv(reviewPath + '/review', reviewer, 'POST', {
        ...reviewInput(proposal.id, draft.versi_topik.id), hasil_review: 'LAYAK',
      }), 409, 'REVIEW_SCHEDULE_CLOSED');
      expect(await rv('/review/bulk-layak', secondReviewer, 'POST', { konfirmasi: true, items: [
        { pengajuan_id: id, ...reviewInput(proposal.id, draft.versi_topik.id) },
      ] }), 409, 'REVIEW_SCHEDULE_CLOSED');
      expect(await rv('/proposal/download-bulk', reviewer, 'POST', { scope: 'ALL_ASSIGNED' }), 409, 'REVIEW_SCHEDULE_CLOSED');
      const inactive = expect(await ws(reviewSchedulePath, kaprodi, 'PUT', {
        ...scheduleInput(-1, 1), is_aktif: false,
      }), 200);
      assert.equal(inactive.status_jadwal, 'NONAKTIF');
      expect(await rv(reviewPath), 409, 'REVIEW_SCHEDULE_CLOSED');
      expect(await req('/api/admin-prodi/konfigurasi/jadwal-proses/' + inactive.id, admin), 404);
      for (const period of new Set([current, continued.periode_akademik_id])) {
        const saved = expect(await ws('/jadwal/' + period, kaprodi, 'PUT', scheduleInput(-1, 1)), 200);
        assert.equal(saved.status_jadwal, 'DIBUKA');
      }
      const configured = expect(await ws('/jadwal'), 200);
      assert.equal(configured.find((period) => period.id === current).jadwal.status_jadwal, 'DIBUKA');

      const list = expect(await rv('/pengajuan', secondReviewer, 'GET', undefined, '&limit=1'), 200);
      assert.equal(list.pagination.total, 2);
      assert.equal(list.jumlah_eligible_bulk, 2);
      expect(await req(REVIEW + '/pengajuan/' + id, reviewer), 403, 'ASSIGNMENT_REQUIRED');
      expect(await rv('/pengajuan/' + id + '/proposal/file', replacementReviewer), 403, 'ASSIGNMENT_REQUIRED');
      expect(await rv('/pengajuan/' + id, owner), 403);
      const task = expect(await rv('/pengajuan/' + id), 200);
      assert.equal(task.versi_proposal.id, proposal.id);
      const signed = await rv('/pengajuan/' + id + '/proposal/file');
      assert.equal(signed.headers.get('cache-control'), 'private, no-store');
      assert.deepEqual(signed.body, bytes);
      const zipped = await rv('/proposal/download-bulk', secondReviewer, 'POST', { scope: 'ALL_ASSIGNED' });
      assert.equal(zipped.status, 200);
      assert.ok(zipped.body.includes('Proposal_ISCP_'));

      const bulkBody = { konfirmasi: true, items: [
        { pengajuan_id: id, ...reviewInput(proposal.id, draft.versi_topik.id) },
        { pengajuan_id: continued.id, ...reviewInput(nextProposal.id, next.versi_topik_id) },
      ] };
      expect(await rv('/review/bulk-layak', secondReviewer, 'POST', { ...bulkBody, items: [
        bulkBody.items[0], { ...bulkBody.items[1], expected_versi_topik_id: originalVersion.id },
      ] }), 409, 'STALE_PROPOSAL');
      assert.equal(expect(await rv('/pengajuan/' + id + '/riwayat', secondReviewer), 200).items.length, 0);
      assert.equal(expect(await rv('/review/bulk-layak', secondReviewer, 'POST', bulkBody), 200).created, 2);
      assert.equal(expect(await rv('/review/bulk-layak', secondReviewer, 'POST', bulkBody), 200).already_layak, 2);
      const replaced = expect(await ws('/penugasan/' + secondAssignment.penugasan_id + '/ganti', kaprodi, 'POST',
        { dosen_id_baru: replacementReviewer.profileId, alasan: 'Rotasi reviewer' }), 200);
      const history = expect(await ws('/' + id), 200).item.penugasan_dosen;
      const old = history.find((assignment) => assignment.id === secondAssignment.penugasan_id);
      assert.equal(old.status_penugasan, 'NONAKTIF');
      assert.equal(old.riwayat_review[0].hasil_review, 'LAYAK');
      assert.equal(history.find((assignment) => assignment.id === replaced.penugasan_baru_id).asal_penugasan_id, old.id);
      expect(await rv('/pengajuan/' + id + '/proposal/file', secondReviewer), 403, 'ASSIGNMENT_REQUIRED');
      const unchanged = await adminDetail(id);
      assert.equal(unchanged.status_pengajuan, 'DIAJUKAN');
      assert.equal(unchanged.status_pemeriksaan_berkas, 'BELUM_DIPERIKSA');
      assert.equal(unchanged.status_pemeriksaan_akademik, 'BELUM_DIPERIKSA');
    });

    await t.test('pemeriksaan berkas atomik dan revisi menjaga status serta histori per versi', async () => {
      const id = draft.id;
      const detail = await adminDetail(id);
      const request = { dokumen: [fileVerdict(proposal.id), fileVerdict(reused.id, 'BELUM_OK', 'Unggah berkas yang terbaca.')],
        status: 'BELUM_OK', catatan: 'Ada satu berkas yang perlu diperbaiki.' };
      expect(await adminChange(id, 'keputusan', detail.snapshot, { status: 'ACC' }), 409, 'CATEGORIES_NOT_APPROVED');
      expect(await adminChange(id, 'pemeriksaan-berkas', detail.snapshot, {
        status: 'OK_LENGKAP', dokumen: [fileVerdict(proposal.id)],
      }), 409, 'DOCUMENTS_NOT_APPROVED');
      expect(await adminChange(id, 'pemeriksaan-berkas', detail.snapshot, {
        ...request, dokumen: [...request.dokumen, fileVerdict(sourceLink.id)],
      }), 404, 'DOCUMENT_NOT_FOUND');
      expect(await adminChange(id, 'pemeriksaan-berkas', detail.snapshot, {
        ...request, dokumen: [fileVerdict(reused.id, 'BELUM_OK')],
      }), 400);
      failAudit = true;
      try { expect(await adminChange(id, 'pemeriksaan-berkas', detail.snapshot, request), 500); }
      finally { failAudit = false; }
      assert.equal((await adminDetail(id)).snapshot, detail.snapshot);
      assert.equal(await db.auditLog.count({ where: { aktor_user_id: admin.id, aksi: 'ISCP_PEMERIKSAAN_BERKAS' } }), 0);
      assert.equal(await db.riwayatStatusPengajuan.count({ where: { pengajuan_id: id, jenis_status: 'BERKAS' } }), 0);
      expect(await adminChange(id, 'pemeriksaan-berkas', detail.snapshot, request), 200);
      expect(await adminChange(id, 'pemeriksaan-nilai', detail.snapshot, { status: 'OK_LENGKAP' }), 409, 'STALE_SNAPSHOT');
      const before = expect(await req(path, owner), 200);
      assert.equal(perFile(before, reused.id).catatan_pemeriksaan, request.dokumen[1].catatan);
      assert.equal(perFile(before, reused.id).diperiksa_oleh_user_id, admin.id);
      assert.equal(perFile(before, proposal.id).status_pemeriksaan, 'OK_LENGKAP');
      expect(await req(path + '/dokumen', owner, 'POST', file({ kode_jenis: PROPOSAL })), 409, 'DOCUMENT_LOCKED');
      expect(await req(path + '/revisi', owner, 'POST', { aksi: 'KIRIM', kategori: 'BERKAS' }), 409, 'REVISION_NOT_READY');
      const corrected = expect(await req(path + '/dokumen', owner, 'POST', file({ kode_jenis: reuseCode })), 201);
      assert.equal(corrected.status_pemeriksaan, 'BELUM_DIPERIKSA');
      assert.equal(corrected.nomor_versi, 2);
      expect(await req(path + '/revisi', owner, 'POST', { aksi: 'KIRIM', kategori: 'BERKAS' }), 200);
      const history = expect(await req(path + '/riwayat', owner), 200);
      const old = perFile(history, reused.id);
      assert.equal(old.is_terkini, false);
      assert.equal(old.catatan_pemeriksaan, request.dokumen[1].catatan);
      const refreshed = await adminDetail(id);
      assert.equal(perFile(refreshed, proposal.id).status_pemeriksaan, 'OK_LENGKAP');
      // Manual document approval can be saved independently of the aggregate result.
      expect(await adminChange(id, 'pemeriksaan-berkas', refreshed.snapshot, { dokumen: [fileVerdict(corrected.id)] }), 200);
      expect(await adminChange(id, 'pemeriksaan-berkas', (await adminDetail(id)).snapshot, { status: 'OK_LENGKAP' }), 200);
    });

    await t.test('Nilai, ACC administratif, revisi Reviewer, dan penguncian pembimbing tetap terpisah', async () => {
      const revision = path + '/revisi';
      expect(await req(revision, owner, 'POST', { aksi: 'KIRIM', kategori: 'NILAI' }), 409);
      const id = draft.id;
      expect(await adminChange(id, 'pemeriksaan-nilai', (await adminDetail(id)).snapshot,
        { status: 'BELUM_OK', catatan: 'Mohon koreksi IPK.' }), 200);
      const needsRevision = expect(await req(ADMIN + '?antrean=BELUM_OK&periode=' + current + '&limit=1', admin), 200);
      assert.equal(needsRevision.pagination.total, 1);
      assert.equal(needsRevision.items[0].id, id);
      assert.equal(needsRevision.items[0].status_pemeriksaan_berkas, 'OK_LENGKAP');
      assert.ok(needsRevision.summary.perluPerbaikan >= 1);
      expect(await adminChange(id, 'pemeriksaan-nilai', (await adminDetail(id)).snapshot,
        { status: 'OK_LENGKAP' }), 409, 'REVISION_PENDING');
      expect(await req(revision, owner, 'POST', { aksi: 'KIRIM', kategori: 'NILAI' }), 409, 'REVISION_NOT_READY');
      expect(await req(revision, owner, 'POST', { aksi: 'SIMPAN', kategori: 'NILAI', fields: { ipk_saat_pengajuan: 3.35 } }), 200);
      expect(await req(revision, owner, 'POST', { aksi: 'KIRIM', kategori: 'NILAI' }), 200);
      expect(await adminChange(id, 'pemeriksaan-nilai', (await adminDetail(id)).snapshot, { status: 'OK_LENGKAP' }), 200);
      expect(await adminChange(id, 'keputusan', (await adminDetail(id)).snapshot, { status: 'ACC' }),
        409, 'PERSONAL_DATA_NOT_VERIFIED');
      await db.verifikasiDataDiri.create({ data: { mahasiswa_id: owner.profileId,
        status_verifikasi: 'TERVERIFIKASI', diverifikasi_at: new Date() } });
      const beforeReview = await adminDetail(id);
      const reviewPath = '/pengajuan/' + id + '/review';
      const outcome = { hasil_review: 'TIDAK_LAYAK', catatan_reviewer: 'Lengkapi metode.',
        ...reviewInput(proposal.id, draft.versi_topik.id) };
      expect(await rv(reviewPath, reviewer, 'POST', { ...outcome, catatan_reviewer: '' }), 400);
      expect(await rv(reviewPath, reviewer, 'POST', { ...outcome, expected_versi_topik_id: originalVersion.id }),
        409, 'STALE_PROPOSAL');
      const createdReview = expect(await rv(reviewPath, reviewer, 'POST', outcome), 200);
      assert.equal(createdReview.dokumen_pengajuan_id, proposal.id);
      assert.equal(createdReview.versi_topik_id, draft.versi_topik.id);
      assert.equal(expect(await rv(reviewPath, reviewer, 'POST', outcome), 200).result, 'already_reviewed');
      const reviewed = await adminDetail(id);
      assert.equal(reviewed.review_status.tidak_layak, 1);
      assert.equal(reviewed.snapshot, beforeReview.snapshot);
      const decisions = await Promise.all([1, 2].map(() =>
        adminChange(id, 'keputusan', beforeReview.snapshot, { status: 'ACC' })));
      assert.deepEqual(decisions.map((result) => result.status).sort(), [200, 409]);
      assert.equal(await db.riwayatStatusPengajuan.count({ where: { pengajuan_id: id, status_sesudah: 'ACC' } }), 1);
      assert.equal(await db.penugasanDosen.count({ where: { pengajuan_id: id, jenis_penugasan: 'PEMBIMBING' } }), 0);
      const fields = { expected_dokumen_pengajuan_id: proposal.id, expected_versi_topik_id: draft.versi_topik.id,
        judul_penelitian: 'Judul revisi ISCP', catatan: 'Perbaikan proposal' };
      const revised = expect(await req(revision, owner, 'POST', file(fields)), 201);
      assert.notEqual(revised.versi_topik_id, draft.versi_topik.id);
      expect(await req(revision, owner, 'POST', file(fields)), 409, 'STALE_PROPOSAL');
      const history = expect(await req(path + '/riwayat', owner), 200);
      const ownReviewHistory = history.penugasan_dosen.find((row) => row.id === primaryAssignment.penugasan_id);
      assert.equal(ownReviewHistory.review_proposal.riwayat_review[0].dokumen_pengajuan_id, proposal.id);
      assert.equal(history.dokumen_pengajuan.find((item) => item.id === proposal.id).is_terkini, false);
      const afterReview = await adminDetail(id);
      assert.equal(afterReview.status_pengajuan, 'ACC');
      assert.equal(afterReview.review_status.belum_diperiksa, 2);
      const updatedReviewerTask = expect(await rv('/pengajuan/' + id), 200);
      assert.equal(updatedReviewerTask.review_saya, 'BELUM_DIREVIEW');
      assert.equal(updatedReviewerTask.proposal.catatan_perbaikan, fields.catatan);
      expect(await rv(reviewPath, reviewer, 'POST', outcome), 409, 'STALE_PROPOSAL');
      assert.equal(afterReview.proposal_terkini.status_pemeriksaan, 'BELUM_DIPERIKSA');
      expect(await adminChange(id, 'pemeriksaan-berkas', afterReview.snapshot, { status: 'BELUM_OK',
        catatan: 'Periksa proposal revisi.', dokumen: [fileVerdict(revised.id, 'BELUM_OK', 'Lampiran proposal buram.')] }), 200);
      const finalDocument = expect(await req(path + '/dokumen', owner, 'POST', file({ kode_jenis: PROPOSAL })), 201);
      expect(await req(revision, owner, 'POST', { aksi: 'KIRIM', kategori: 'BERKAS' }), 200);
      const beforeLock = await adminDetail(id);
      expect(await adminChange(id, 'pemeriksaan-berkas', beforeLock.snapshot,
        { status: 'OK_LENGKAP', dokumen: [fileVerdict(finalDocument.id)] }), 200);
      const approved = { hasil_review: 'LAYAK', ...reviewInput(finalDocument.id, revised.versi_topik_id) };
      expect(await rv(reviewPath, reviewer, 'POST', approved), 200);
      let workspace = expect(await ws('/' + id), 200).item;
      assert.equal(workspace.status_review, 'DALAM_REVIEW');
      assert.equal(workspace.jumlah_reviewer_layak_terkini, 1);
      assert.equal((await activeMentors(id)).length, 0);
      const last = expect(await rv(reviewPath, replacementReviewer, 'POST', approved), 200);
      assert.equal(last.finalisasi.result, 'created');
      workspace = expect(await ws('/' + id), 200).item;
      assert.equal(workspace.status_review, 'REVIEW_SELESAI');
      assert.equal(workspace.jumlah_reviewer_layak_terkini, 2);
      assert.equal(workspace.pembimbing.dosen_id, completionMentor.profileId);
      assert.equal(workspace.pembimbing.asal_penugasan_id, historicalSource.id);
      assert.equal(workspace.pembimbing.tipe, 'WARISAN');
      assert.equal(workspace.can_assign_pembimbing_manually, false);
      assert.equal((await activeMentors(id))[0].ditetapkan_oleh_user_id, null);
      assert.equal(expect(await req(path, owner), 200).finalisasi.bimbingan_terbuka, true);
      const locked = await adminDetail(id);
      assert.equal(locked.is_locked, true);
      expect(await rv(reviewPath, reviewer, 'POST', { hasil_review: 'LAYAK',
        ...reviewInput(finalDocument.id, revised.versi_topik_id) }), 409, 'APPLICATION_FINALIZED');
      expect(await ws('/penugasan/' + primaryAssignment.penugasan_id, kaprodi, 'PATCH',
        { alasan: 'Coba akhiri setelah finalisasi' }), 409, 'APPLICATION_FINALIZED');
      assert.equal(expect(await rv('/pengajuan/' + id + '/riwayat'), 200).items.length, 2);
      expect(await adminChange(id, 'pemeriksaan-berkas', locked.snapshot, { status: 'OK_LENGKAP' }),
        409, 'APPLICATION_FINALIZED');
      expect(await req(revision, owner, 'POST', file(fields)), 409, 'APPLICATION_FINALIZED');
    });

    await t.test('TIDAK_ACC terminal, catatan wajib, dan histori tersedia untuk LANJUT', async () => {
      const studentPath = ROOT + '/' + continued.id;
      const detail = await adminDetail(continued.id);
      expect(await adminChange(continued.id, 'keputusan', detail.snapshot, { status: 'TIDAK_ACC' }), 400);
      expect(await adminChange(continued.id, 'keputusan', detail.snapshot, { status: 'TIDAK_ACC', catatan: 'Syarat tidak terpenuhi.' }), 200);
      expect(await adminChange(continued.id, 'keputusan', (await adminDetail(continued.id)).snapshot, { status: 'ACC' }),
        409, 'APPLICATION_LOCKED');
      expect(await ws('/' + continued.id + '/reviewer', kaprodi, 'POST', { dosen_ids: [reviewer.profileId] }),
        422, 'INVALID_APPLICATIONS');
      expect(await rv('/pengajuan/' + continued.id + '/review', secondReviewer, 'POST', {
        hasil_review: 'LAYAK', ...reviewInput(detail.proposal_terkini.id, detail.versi_topik.id),
      }), 409, 'APPLICATION_LOCKED');
      const history = expect(await req(studentPath + '/riwayat', owner), 200);
      assert.ok(history.riwayat_status.some((event) => event.status_sesudah === 'TIDAK_ACC' && event.catatan === 'Syarat tidak terpenuhi.'));
    });

    function scheduleInput(from, to) {
      const now = Date.now();
      return { tanggal_buka: new Date(now + from * 3600000).toISOString(),
        tanggal_tutup: new Date(now + to * 3600000).toISOString(), is_aktif: true };
    }

    async function preparedIscp(year, path = 'LANJUT', { inspect = true } = {}) {
      const period = await makePeriod(year, 'GANJIL');
      expect(await ws('/jadwal/' + period, kaprodi, 'PUT', scheduleInput(-1, 1)), 200);
      expect(await req(RULES, admin, 'POST', rule(period, path)), 201);
      const payload = path === 'LANJUT' ? { periode_akademik_id: period, pilihan_topik: path }
        : { ...form, periode_akademik_id: period };
      const application = expect(await req(ROOT, owner, 'POST', payload), 201);
      const url = ROOT + '/' + application.id;
      const document = inspect
        ? expect(await req(url + '/dokumen', owner, 'POST', file({ kode_jenis: PROPOSAL })), 201)
        : await uploadIscpDocument(db, owner.id, application.id, PROPOSAL, {
          originalname: 'proposal.pdf', mimetype: 'application/pdf', buffer: bytes,
        });
      expect(await req(url + '/kirim', owner, 'POST', { setuju_pernyataan: true }), 200);
      assert.equal((await activeMentors(application.id)).length, 0);
      expect(await ws('/' + application.id + '/reviewer', kaprodi, 'POST', { dosen_ids: [reviewer.profileId] }), 200);
      if (inspect) {
        let detail = await adminDetail(application.id);
        expect(await adminChange(application.id, 'pemeriksaan-berkas', detail.snapshot, {
          status: 'OK_LENGKAP', dokumen: [fileVerdict(document.id)],
        }), 200);
        detail = await adminDetail(application.id);
        expect(await adminChange(application.id, 'pemeriksaan-nilai', detail.snapshot, { status: 'OK_LENGKAP' }), 200);
      }
      const review = () => rv('/pengajuan/' + application.id + '/review', reviewer, 'POST', {
        hasil_review: 'LAYAK', ...reviewInput(document.id, application.versi_topik.id),
      });
      const approve = async () => adminChange(application.id, 'keputusan', (await adminDetail(application.id)).snapshot,
        { status: 'ACC' });
      return { id: application.id, period, url, review, approve,
        input: assignmentInput(document.id, application.versi_topik.id) };
    }

    await t.test('ACC administratif terpilih ISCP tanpa ACC satuan, atomik jika versi berubah', async () => {
      const a = await preparedIscp('U', 'LANJUT', { inspect: false });
      const b = await preparedIscp('V', 'LANJUT', { inspect: false });
      const before = await Promise.all([a, b].map(({ id }) => adminDetail(id)));
      const items = before.map(({ id, snapshot }) => ({ id, expected_snapshot: snapshot }));
      const batch = (rows, actor = admin) => req(ADMIN + '/acc-terpilih', actor, 'POST', { konfirmasi: true, items: rows });
      expect(await batch(items, null), 401);
      expect(await batch(items, owner), 403);
      expect(await batch([items[0], items[0]]), 400);
      const failed = await batch([items[0], { ...items[1], expected_snapshot: '0'.repeat(64) }]);
      expect(failed, 409, 'STALE_SNAPSHOT');
      assert.equal(failed.body.error.details[0].pengajuan_id, b.id);
      assert.equal((await adminDetail(a.id)).snapshot, items[0].expected_snapshot);
      assert.equal((await activeMentors(a.id)).length, 0);
      assert.equal(expect(await batch(items), 200).total, 2);
      for (const { id } of items) {
        const detail = await adminDetail(id);
        assert.equal(detail.status_pengajuan, 'ACC');
        assert.equal(detail.status_pemeriksaan_berkas, 'OK_LENGKAP');
        assert.equal(detail.status_pemeriksaan_akademik, 'OK_LENGKAP');
        assert.ok(detail.dokumen_pengajuan.every(({ status_pemeriksaan }) => status_pemeriksaan === 'OK_LENGKAP'));
        assert.equal((await activeMentors(id)).length, 0);
      }
      expect(await batch(items), 409, 'APPLICATION_LOCKED');
    });

    await t.test('Kaprodi mengatur kuota pembimbing per cakupan dengan validasi dan audit', async () => {
      const root = '/api/kaprodi/manajemen-pembimbing/kuota';
      const path = root + '/' + current;
      const lecturer = completionMentor.profileId;
      const put = (batas_kuota, cakupan = 'KP', actor = kaprodi, dosenId = lecturer) =>
        req(path + '/' + dosenId, actor, 'PUT', { batas_kuota, cakupan });
      const periods = expect(await req(root, kaprodi), 200);
      assert.ok(periods.some((row) => row.id === current));
      expect(await req(root, admin), 403);
      expect(await req(path + '?cakupan=SALAHTAHAP', kaprodi), 400, 'VALIDATION_ERROR');
      expect(await put(5, 'KP', reviewer), 403);
      expect(await put(-1), 400, 'VALIDATION_ERROR');
      expect(await put(5, 'KP', kaprodi, reviewer.profileId), 422, 'INVALID_SUPERVISOR');
      const query = path + '?cakupan=KP&q=' + tag;
      const before = expect(await req(query, kaprodi), 200).items.find((row) => row.id === lecturer);
      assert.equal(before.kuota, null);
      assert.equal(before.sisa, 0);
      assert.equal(expect(await put(5), 200).batas_kuota, 5);
      assert.equal(expect(await put(0), 200).batas_kuota, 0);
      assert.equal(expect(await put(0), 200).batas_kuota, 0);
      expect(await put(2, 'GABUNGAN'), 200);
      const after = expect(await req(query, kaprodi), 200).items.find((row) => row.id === lecturer);
      assert.equal(after.kuota, null);
      assert.equal(after.konflik_cakupan, 'GABUNGAN');
      const [merged, conflicting] = await Promise.all([
        put(4, 'GABUNGAN', kaprodi, previousMentor.profileId),
        put(2, 'ISCP', kaprodi, previousMentor.profileId),
      ]);
      assert.deepEqual([merged.status, conflicting.status].sort(), [200, 200]);
      assert.equal(await db.kuotaBimbingan.count({ where: {
        periode_akademik_id: current, dosen_id: previousMentor.profileId,
      } }), 1);
      assert.equal(await db.auditLog.count({ where: { aktor_user_id: kaprodi.id, aksi: 'KUOTA_BIMBINGAN_SIMPAN' } }), 5);
    });

    await t.test('kuota Reviewer KP menolak perebutan slot dan mempertahankan pemakaian setelah ACC', async () => {
      const period = await makePeriod('F', 'GENAP');
      const quota = WORKSPACE + '/kuota/' + period;
      const lecturer = reviewer.profileId;
      const setQuota = (limit, actor = kaprodi) =>
        req(quota + '/' + lecturer, actor, 'PUT', { batas_kuota: limit });
      const usage = async () => expect(await req(quota + '?q=' + tag, kaprodi), 200)
        .items.find((row) => row.id === lecturer);
      const assign = (id) => req('/api/kaprodi/pengajuan/' + id + '/reviewer', kaprodi, 'POST', { dosen_ids: [lecturer] });
      const [first, second] = await Promise.all([owner, outsider].map((student) => db.pengajuan.create({
        data: { mahasiswa_id: student.profileId, periode_akademik_id: period, tahap_akademik_id: kp,
          jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU', status_pengajuan: 'DIAJUKAN', diajukan_at: new Date() },
        select: { id: true },
      })));
      expect(await setQuota(1, reviewer), 403);
      expect(await setQuota(-1), 400);
      assert.equal(expect(await setQuota(1), 200).batas_kuota, 1);
      expect(await req('/api/kaprodi/penugasan-reviewer/bulk', kaprodi, 'POST', {
        pengajuan_ids: [first.id, second.id], dosen_id: lecturer,
      }), 409, 'REVIEWER_QUOTA_EXCEEDED');
      assert.equal((await usage()).terpakai, 0);
      const results = await Promise.all([assign(first.id), assign(second.id)]);
      assert.deepEqual(results.map((entry) => entry.status).sort(), [200, 409]);
      assert.equal(results.find((entry) => entry.status === 409).error.code, 'REVIEWER_QUOTA_EXCEEDED');
      assert.equal((await usage()).sisa, 0);
      const [winner, loser] = results[0].status === 200 ? [first, second] : [second, first];
      const assignment = await db.penugasanDosen.findFirstOrThrow({
        where: { pengajuan_id: winner.id, dosen_id: lecturer, jenis_penugasan: 'REVIEWER' },
      });
      await db.reviewProposal.create({ data: {
        penugasan_dosen_id: assignment.id, hasil_review: 'LAYAK', selesai_review_at: new Date(),
      } });
      assert.equal((await usage()).terpakai, 1);
      const rule = await db.aturanPenyelesaianTahap.findFirstOrThrow({ where: { tahap_akademik_id: kp } });
      await db.penyelesaianTahap.create({ data: { pengajuan_id: winner.id,
        aturan_penyelesaian_tahap_id: rule.id, jumlah_bimbingan_saat_acc: 1, minimal_bimbingan_saat_acc: 1,
        disetujui_oleh_user_id: completionMentor.id, disetujui_at: new Date() } });
      assert.equal((await usage()).sisa, 0);
      expect(await assign(loser.id), 409, 'REVIEWER_QUOTA_EXCEEDED');
      expect(await setQuota(2), 200);
      expect(await assign(loser.id), 200);
      assert.equal((await usage()).terpakai, 2);
      assert.equal(expect(await setQuota(0), 200).batas_kuota, 0);
      assert.equal((await usage()).sisa, 0);
      assert.equal((await usage()).terpakai, 2);
    });

    await t.test('kuota Reviewer gabungan berbagi slot KP dan ISCP dengan pilihan cakupan tervalidasi', async () => {
      const iscpApplication = await preparedIscp('G');
      const period = iscpApplication.period;
      const quota = WORKSPACE + '/kuota/' + period;
      const lecturer = secondReviewer.profileId;
      const setQuota = (cakupan, batas_kuota) =>
        req(quota + '/' + lecturer, kaprodi, 'PUT', { cakupan, batas_kuota });
      const read = async (scope) => expect(await req(quota + '?q=' + tag + '&cakupan=' + scope, kaprodi), 200)
        .items.find((row) => row.id === lecturer);
      expect(await setQuota('INVALID', 1), 400, 'VALIDATION_ERROR');
      expect(await setQuota('GABUNGAN', 1), 200);
      expect(await setQuota('ISCP', 1), 200);
      expect(await setQuota('GABUNGAN', 1), 200);
      assert.equal((await read('ISCP')).konflik_cakupan, 'GABUNGAN');
      const kpApplication = await db.pengajuan.create({ data: {
        mahasiswa_id: outsider.profileId, periode_akademik_id: period, tahap_akademik_id: kp,
        jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU', status_pengajuan: 'DIAJUKAN', diajukan_at: new Date(),
      }, select: { id: true } });
      expect(await req('/api/kaprodi/pengajuan/' + kpApplication.id + '/reviewer', kaprodi, 'POST', {
        dosen_ids: [lecturer],
      }), 200);
      assert.equal((await read('GABUNGAN')).sisa, 0);
      const assignIscp = () => ws('/' + iscpApplication.id + '/reviewer', kaprodi, 'POST', { dosen_ids: [lecturer] });
      expect(await assignIscp(), 409, 'REVIEWER_QUOTA_EXCEEDED');
      const rule = await db.aturanPenyelesaianTahap.findFirstOrThrow({ where: { tahap_akademik_id: kp } });
      await db.penyelesaianTahap.create({ data: { pengajuan_id: kpApplication.id,
        aturan_penyelesaian_tahap_id: rule.id, jumlah_bimbingan_saat_acc: 1, minimal_bimbingan_saat_acc: 1,
        disetujui_oleh_user_id: completionMentor.id, disetujui_at: new Date() } });
      assert.equal((await read('GABUNGAN')).sisa, 0);
      expect(await assignIscp(), 409, 'REVIEWER_QUOTA_EXCEEDED');
      expect(await setQuota('GABUNGAN', 2), 200);
      expect(await assignIscp(), 200);
      assert.equal((await read('GABUNGAN')).sisa, 0);

      const detail = (dosenId) => quota + '/dosen/' + dosenId + '/penugasan';
      expect(await req(detail(lecturer) + '?cakupan=GABUNGAN', null), 401);
      expect(await req(detail(lecturer) + '?cakupan=GABUNGAN', admin), 403);
      expect(await req(detail(lecturer) + '?cakupan=INVALID', kaprodi), 400, 'VALIDATION_ERROR');
      expect(await req(detail(newMentor.profileId) + '?cakupan=KP', kaprodi), 404, 'REVIEWER_NOT_FOUND');
      const combined = expect(await req(detail(lecturer) + '?cakupan=GABUNGAN', kaprodi), 200);
      assert.equal(combined.dosen.id, lecturer);
      assert.equal(combined.periode.id, period);
      assert.equal(combined.pagination.total, 2);
      assert.deepEqual(combined.items.map(({ pengajuan }) => pengajuan.tahap_akademik.kode_tahap).sort(), ['ISCP', 'KP']);
      const kpOnly = expect(await req(detail(lecturer) + '?cakupan=KP', kaprodi), 200);
      const nim = kpOnly.items[0].pengajuan.mahasiswa.nim;
      assert.equal(kpOnly.pagination.total, 1);
      assert.equal(expect(await req(detail(lecturer) + '?cakupan=GABUNGAN&q=' + encodeURIComponent(nim), kaprodi), 200).pagination.total, 1);
      assert.equal(expect(await req(detail(lecturer) + '?cakupan=GABUNGAN&page=2', kaprodi), 200).items.length, 0);
      await db.penugasanDosen.create({ data: { pengajuan_id: kpApplication.id, dosen_id: replacementReviewer.profileId,
        jenis_penugasan: 'REVIEWER', sumber_penugasan: 'KAPRODI', status_penugasan: 'NONAKTIF', berakhir_at: new Date() } });
      assert.equal(expect(await req(detail(replacementReviewer.profileId) + '?cakupan=GABUNGAN', kaprodi), 200).pagination.total, 0);
    });

    await t.test('kuota semester baru nol, reservasi bimbingan bersaing atomik dan ACC tidak melepas slot', async () => {
      const period = await makePeriod('Q', 'GENAP');
      const lecturer = newMentor.profileId;
      await db.kuotaBimbingan.deleteMany({ where: { periode_akademik_id: period } });
      await db.kuotaReviewer.deleteMany({ where: { periode_akademik_id: period } });
      const quota = () => semesterQuota(db, 'PEMBIMBING', period, lecturer, 'KP');
      assert.equal((await quota()).batas_kuota, 0);
      assert.equal((await quota()).terpakai, 0);
      assert.equal((await semesterQuota(db, 'REVIEWER', period, reviewer.profileId, 'KP')).batas_kuota, 0);
      await assert.rejects(() => serializable(db, (tx) =>
        requireSemesterQuota(tx, 'PEMBIMBING', period, lecturer, 'KP')), { code: 'SUPERVISOR_QUOTA_EXCEEDED' });
      const applications = await Promise.all([owner, outsider].map((student) => db.pengajuan.create({ data: {
        mahasiswa_id: student.profileId, periode_akademik_id: period, tahap_akademik_id: kp,
        jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU',
      } })));
      const path = '/api/kaprodi/manajemen-pembimbing/kuota/' + period + '/' + lecturer;
      expect(await req(path, kaprodi, 'PUT', { cakupan: 'KP', batas_kuota: 1 }), 200);
      const reserve = (application) => serializable(db, async (tx) => {
        await requireSemesterQuota(tx, 'PEMBIMBING', period, lecturer, 'KP', application.id);
        await tx.pengajuan.update({ where: { id: application.id }, data: { usulan_pembimbing_id: lecturer } });
      });
      const claims = await Promise.allSettled(applications.map(reserve));
      assert.equal(claims.filter((result) => result.status === 'fulfilled').length, 1);
      assert.equal(claims.find((result) => result.status === 'rejected').reason.code, 'SUPERVISOR_QUOTA_EXCEEDED');
      const winner = applications[claims.findIndex((result) => result.status === 'fulfilled')];
      await serializable(db, async (tx) => {
        await requireAssignmentQuota(tx, 'PEMBIMBING', winner.id, lecturer);
        await tx.penugasanDosen.create({ data: { pengajuan_id: winner.id, dosen_id: lecturer,
          jenis_penugasan: 'PEMBIMBING', sumber_penugasan: 'KAPRODI', ditetapkan_oleh_user_id: kaprodi.id } });
      });
      assert.equal((await quota()).terpakai, 1);
      const rule = await db.aturanPenyelesaianTahap.findFirstOrThrow({ where: { tahap_akademik_id: kp } });
      await db.penyelesaianTahap.create({ data: { pengajuan_id: winner.id,
        aturan_penyelesaian_tahap_id: rule.id, jumlah_bimbingan_saat_acc: 1, minimal_bimbingan_saat_acc: 1,
        disetujui_oleh_user_id: completionMentor.id, disetujui_at: new Date() } });
      assert.equal((await quota()).terpakai, 1);
      assert.equal((await quota()).sisa, 0);
      await db.periodeAkademik.update({ where: { id: period }, data: {
        tanggal_mulai: new Date(Date.now() - 10 * 86400000), tanggal_selesai: new Date(Date.now() - 2 * 86400000),
      } });
      await assert.rejects(() => serializable(db, (tx) =>
        requireSemesterQuota(tx, 'PEMBIMBING', period, lecturer, 'KP', winner.id)), { code: 'QUOTA_PERIOD_CLOSED' });
    });

    await t.test('draf reviewer tersimpan lintas permintaan dan penetapan satuan maupun massal atomik', async () => {
      const first = await preparedIscp('Y');
      const second = await preparedIscp('Z');
      const detail = async (target) => expect(await ws('/' + target.id), 200).item;
      const save = (target, snapshot, dosenIds, actor = kaprodi) => ws('/' + target.id + '/draf', actor, 'PUT',
        { snapshot, dosen_ids: dosenIds });
      const finalize = (items, alasan = null, actor = kaprodi) => ws('/tetapkan', actor, 'POST', { items, alasan });

      await db.pengajuan.update({ where: { id: first.id }, data: { usulan_pembimbing_id: replacementReviewer.profileId } });
      const firstDetail = await detail(first);
      assert.equal(firstDetail.reviewer_rekomendasi.id, replacementReviewer.profileId);
      const firstSnapshot = firstDetail.draf_reviewer.snapshot;
      const secondSnapshot = (await detail(second)).draf_reviewer.snapshot;
      const replacement = [replacementReviewer.profileId];
      const additional = [reviewer.profileId, secondReviewer.profileId];
      expect(await save(first, firstSnapshot, replacement, reviewer), 403);
      expect(await save(first, firstSnapshot, [...replacement, ...replacement]), 400);
      expect(await save(first, firstSnapshot, [completionMentor.profileId]), 422, 'INVALID_REVIEWER');
      const draftA = expect(await save(first, firstSnapshot, replacement), 200);
      const draftB = expect(await save(second, secondSnapshot, additional), 200);
      expect(await save(first, firstSnapshot, replacement), 409, 'STALE_REVIEWER_DRAFT');
      expect(await rv('/pengajuan/' + first.id, replacementReviewer), 403, 'ASSIGNMENT_REQUIRED');
      assert.equal((await detail(first)).draf_reviewer.snapshot, draftA.snapshot);
      assert.deepEqual((await detail(first)).draf_reviewer.aktif.map((row) => row.dosen_id), [reviewer.profileId]);
      const ready = expect(await ws('', kaprodi, 'GET', undefined, '&draf_siap=1&limit=1'), 200);
      assert.equal(ready.pagination.total, 2);
      assert.equal(ready.items.length, 1);
      const byPeriod = expect(await ws('', kaprodi, 'GET', undefined, '&draf_siap=1&periode=' + second.period), 200);
      assert.deepEqual(byPeriod.items.map((row) => row.id), [second.id]);

      const itemA = { id: first.id, snapshot: draftA.snapshot };
      const staleItemB = { id: second.id, snapshot: draftB.snapshot };
      expect(await finalize([itemA], null, reviewer), 403);
      expect(await finalize([itemA]), 400, 'REPLACEMENT_REASON_REQUIRED');
      const freshDraftB = expect(await save(second, draftB.snapshot, additional), 200);
      expect(await finalize([itemA, staleItemB], 'Perubahan distribusi reviewer'), 409, 'STALE_REVIEWER_DRAFT');
      assert.equal((await detail(first)).draf_reviewer.snapshot, draftA.snapshot);
      assert.equal((await detail(first)).draf_reviewer.aktif[0].dosen_id, reviewer.profileId);

      const result = expect(await finalize([itemA, { id: second.id, snapshot: freshDraftB.snapshot }],
        'Perubahan distribusi reviewer'), 200);
      assert.deepEqual(result.pengajuan_ids, [first.id, second.id]);
      const official = await detail(first);
      assert.equal(official.draf_reviewer.pilihan.length, 0);
      assert.equal(official.draf_reviewer.aktif[0].dosen_id, replacementReviewer.profileId);
      assert.equal(official.penugasan_dosen.find((row) => row.status_penugasan === 'AKTIF').asal_penugasan_id,
        draftA.aktif[0].id);
      expect(await rv('/pengajuan/' + first.id, replacementReviewer), 200);
      const secondOfficial = await detail(second);
      assert.deepEqual(secondOfficial.draf_reviewer.aktif.map((row) => row.dosen_id), additional);
      const pending = expect(await save(second, secondOfficial.draf_reviewer.snapshot, [secondReviewer.profileId]), 200);
      const single = expect(await finalize([{ id: second.id, snapshot: pending.snapshot }], 'Penyesuaian reviewer'), 200);
      assert.equal(single.total, 1);
      assert.deepEqual((await detail(second)).draf_reviewer.aktif.map((row) => row.dosen_id), [secondReviewer.profileId]);
    });

    await t.test('disposisi menunggu jadwal, menampilkan pengumuman, dan menetapkan draf secara atomik', async () => {
      const first = await preparedIscp('D');
      const second = await preparedIscp('E');
      const noticePath = '/api/konfigurasi/akademik/jadwal-disposisi-pembimbing';
      const schedulePath = (period) => SUPERVISORS + '/jadwal/' + period + '?tahap=ISCP';
      const schedule = (target, from, to) =>
        req(schedulePath(target.period), kaprodi, 'PUT', scheduleInput(from, to));
      const read = async (target) => expect(await su(target.id), 200).item;
      const save = (target, dosenId, snapshot, actor = kaprodi) =>
        req(SUPERVISORS + '/' + target.id + '/draf?tahap=ISCP', actor, 'PUT',
          { dosen_id: dosenId, snapshot });
      const finalize = (items, alasan = null) =>
        req(SUPERVISORS + '/tetapkan?tahap=ISCP', kaprodi, 'POST', { items, alasan });
      const drafts = [];
      expect(await req(schedulePath(first.period), reviewer, 'PUT', scheduleInput(-1, 1)), 403);

      for (const target of [first, second]) {
        assert.equal(expect(await schedule(target, 1, 2), 200).status_jadwal, 'BELUM_DIBUKA');
        expect(await target.review(), 200);
        expect(await target.approve(), 200);
        assert.deepEqual(await activeMentors(target.id), []);
        const row = await read(target);
        assert.equal(row.status_finalisasi, 'SIAP_DIWARISKAN');
        const inheritedId = row.pembimbing_warisan.id;
        expect(await save(target, inheritedId, row.draf_pembimbing.snapshot, reviewer), 403);
        const draft = expect(await save(target, inheritedId, row.draf_pembimbing.snapshot), 200);
        assert.equal(draft.siap_ditetapkan, false);
        drafts.push({ id: target.id, snapshot: draft.snapshot });
      }

      const notice = (rows) => rows.find((row) => row.tahap === 'ISCP' && row.periode.id === first.period);
      assert.equal(notice(expect(await req(noticePath, owner), 200)).status_jadwal, 'BELUM_DIBUKA');
      assert.equal(notice(expect(await req(noticePath, completionMentor), 200)).status_jadwal, 'BELUM_DIBUKA');
      expect(await finalize(drafts), 409, 'SUPERVISOR_DISPOSITION_CLOSED');
      expect(await su(first.id, '/wariskan-ulang', kaprodi, {}), 409, 'SUPERVISOR_DISPOSITION_CLOSED');

      expect(await schedule(first, -2, -1), 200);
      expect(await finalize([drafts[0]]), 409, 'SUPERVISOR_DISPOSITION_CLOSED');
      for (const target of [first, second]) expect(await schedule(target, -1, 1), 200);
      const held = expect(await su(first.id, '/wariskan-ulang', kaprodi, {}), 200);
      assert.equal(held.reason_code, 'SUPERVISOR_DRAFT_PENDING');
      assert.deepEqual(await activeMentors(first.id), []);
      assert.equal(notice(expect(await req(noticePath, owner), 200)).status_jadwal, 'DIBUKA');
      assert.equal((await read(first)).draf_pembimbing.siap_ditetapkan, true);
      const ready = expect(await su('', '', kaprodi, undefined, '&draf_siap=1&periode=' + first.period), 200);
      assert.deepEqual(ready.items.map((row) => row.id), [first.id]);
      assert.equal(ready.items[0].draf_pembimbing.siap_ditetapkan, true);

      expect(await finalize([drafts[0], { ...drafts[1], snapshot: '0'.repeat(64) }]), 409, 'STALE_SUPERVISOR_DRAFT');
      assert.deepEqual(await activeMentors(first.id), []);
      assert.equal((await read(first)).draf_pembimbing.snapshot, drafts[0].snapshot);
      assert.equal(expect(await finalize(drafts), 200).total, 2);
      const official = await read(first);
      assert.equal(official.pembimbing.sumber_penugasan, 'WARISAN');
      assert.equal(official.draf_pembimbing.pilihan, null);
      const replacement = expect(await save(first, previousMentor.profileId, official.draf_pembimbing.snapshot), 200);
      expect(await finalize([{ id: first.id, snapshot: replacement.snapshot }]), 400, 'REPLACEMENT_REASON_REQUIRED');
      assert.equal(expect(await finalize([{ id: first.id, snapshot: replacement.snapshot }], 'Penyesuaian pembimbing'), 200).total, 1);
      const assigned = (await activeMentors(first.id))[0];
      assert.equal(assigned.dosen_id, previousMentor.profileId);
      assert.equal(assigned.asal_penugasan_id, official.pembimbing.penugasan_id);
    });

    const inheritanceLecturer = completionMentor.profileId;
    async function configureInheritanceQuota(period, scope, limit) {
      await db.kuotaBimbingan.deleteMany({ where: { periode_akademik_id: period, dosen_id: inheritanceLecturer } });
      const quotaPath = SUPERVISORS + '/kuota/' + period + '/' + inheritanceLecturer;
      if (scope !== 'GABUNGAN') {
        expect(await req(quotaPath, kaprodi, 'PUT', { cakupan: 'KP', batas_kuota: 15 }), 200);
      }
      if (limit !== null) {
        expect(await req(quotaPath, kaprodi, 'PUT', { cakupan: scope, batas_kuota: limit }), 200);
      }
    }
    async function assertInheritanceUsage(period, scope, limit) {
      const quotaPath = SUPERVISORS + '/kuota/' + period;
      const usage = expect(await req(quotaPath + '?cakupan=' + scope + '&q=' + tag, kaprodi), 200)
        .items.find((item) => item.id === inheritanceLecturer);
      assert.equal(usage.batas_manual, limit);
      assert.equal(usage.sisa, 0);
      assert.equal(usage.terpakai, 1);
      assert.deepEqual(usage.beban.per_tahap.ISCP, { warisan: 1, manual: 0, reservasi: 0, total: 1 });
      if (scope !== 'GABUNGAN') {
        assert.equal((await semesterQuota(db, 'PEMBIMBING', period, inheritanceLecturer, 'KP')).sisa, 15);
      }
    }

    await t.test('ACC Admin terakhir mewariskan Pembimbing LANJUT secara atomik dengan audit', async () => {
      const target = await preparedIscp('K');
      await configureInheritanceQuota(target.period, 'ISCP', null);
      expect(await target.review(), 200);
      assert.equal((await activeMentors(target.id)).length, 0);
      const before = expect(await su(target.id), 200).item;
      assert.equal(before.status_finalisasi, 'BELUM_SIAP');
      assert.ok(before.reasons.includes('ACC_ADMIN_BELUM_TERSEDIA'));
      expect(await su(target.id, '/tetapkan', kaprodi, target.input), 409, 'APPLICATION_NOT_READY');
      failInheritance = true;
      try { expect(await target.approve(), 500); }
      finally { failInheritance = false; }
      assert.equal((await adminDetail(target.id)).status_pengajuan, 'DIAJUKAN');
      assert.equal(await db.riwayatStatusPengajuan.count({ where: { pengajuan_id: target.id, status_sesudah: 'ACC' } }), 0);
      assert.equal((await activeMentors(target.id)).length, 0);
      const approved = expect(await target.approve(), 200);
      assert.equal(approved.finalisasi.pembimbing.asal_penugasan_id, historicalSource.id);
      await assertInheritanceUsage(target.period, 'ISCP', null);
      const repeated = expect(await su(target.id, '/wariskan-ulang', kaprodi, {}), 200);
      assert.equal(repeated.result, 'already_assigned');
      const [assignment] = await activeMentors(target.id);
      assert.equal(assignment.id, repeated.pembimbing.penugasan_id);
      assert.equal(await db.auditLog.count({ where: { aksi: 'ISCP_PEMBIMBING_WARISAN', entitas_id: BigInt(assignment.id) } }), 1);
    });

    await t.test('ACC dan review paralel tetap menghasilkan satu warisan', async () => {
      const target = await preparedIscp('L', 'BARU');
      await configureInheritanceQuota(target.period, 'ISCP', 0);
      const [reviewed, approved] = await Promise.all([target.review(), target.approve()]);
      expect(reviewed, 200);
      expect(approved, 200);
      assert.equal((await activeMentors(target.id)).length, 1);
      await assertInheritanceUsage(target.period, 'ISCP', 0);
      const alternate = await db.penugasanDosen.findUniqueOrThrow({ where: { id: currentKpMentor.id } });
      assert.equal(alternate.status_penugasan, 'AKTIF');
      assert.equal((await db.penugasanDosen.findUniqueOrThrow({ where: { id: earlierAssignment.id } })).status_penugasan, 'NONAKTIF');
    });

    await t.test('sumber ambigu diblokir; sumber sah yang tidak eligible membuka fallback manual', async () => {
      const target = await preparedIscp('M', 'BARU');
      const overlap = await mentorRecord(previousMentor, -2500, 2500);
      try {
        expect(await target.review(), 200);
        const decision = expect(await target.approve(), 200);
        assert.equal(decision.finalisasi.status_finalisasi, 'BELUM_SIAP');
        assert.deepEqual(decision.finalisasi.reasons, ['PEMBIMBING_KP_AMBIGU']);
        assert.equal(decision.finalisasi.bimbingan_terbuka, false);
        expect(await su(target.id, '/tetapkan', kaprodi, target.input), 409, 'APPLICATION_NOT_READY');
      } finally { await db.penugasanDosen.delete({ where: { id: overlap.id } }); }
      const setSourceStatus = (status_data) => db.dosen.update({
        where: { id: completionMentor.profileId }, data: { status_data },
      });
      await setSourceStatus('NONAKTIF');
      try {
        const listing = expect(await su('', '', kaprodi, undefined,
          '&periode=' + target.period + '&status=PERLU_PENETAPAN_MANUAL&limit=1'), 200);
        assert.equal(listing.pagination.total, 1);
        assert.equal(listing.items[0].id, target.id);
        assert.equal(listing.items[0].can_assign_pembimbing_manually, true);
        expect(await su(target.id, '/tetapkan', owner, target.input), 403);
        expect(await su(target.id, '/kandidat', reviewer), 403);
        const candidates = expect(await su(target.id, '/kandidat', kaprodi, undefined, '&q=' + tag + '&limit=10'), 200);
        assert.equal(candidates.items.length, 2);
        expect(await su(target.id, '/tetapkan', kaprodi, { ...target.input, dosen_id: reviewer.profileId }), 422, 'INVALID_SUPERVISOR');
        expect(await su(target.id, '/tetapkan', kaprodi, { ...target.input,
          expected_versi_topik_id: originalVersion.id }), 409, 'STALE_PROPOSAL');
        const quotaPath = SUPERVISORS + '/kuota/' + target.period + '/' + newMentor.profileId;
        expect(await req(quotaPath, kaprodi, 'PUT', { cakupan: 'ISCP', batas_kuota: 0 }), 200);
        expect(await su(target.id, '/tetapkan', kaprodi, target.input), 409, 'SUPERVISOR_QUOTA_EXCEEDED');
        expect(await su(target.id, '/tetapkan', kaprodi, { ...target.input, skipQuota: true, sumber_penugasan: 'WARISAN' }), 400);
        assert.deepEqual(await activeMentors(target.id), []);
        expect(await req(quotaPath, kaprodi, 'PUT', { cakupan: 'ISCP', batas_kuota: 1 }), 200);
        const manual = expect(await su(target.id, '/tetapkan', kaprodi, target.input), 200);
        assert.equal(manual.pembimbing.tipe, 'KAPRODI');
        assert.equal(manual.bimbingan_terbuka, true);
        assert.equal(expect(await su(target.id, '/tetapkan', kaprodi, target.input), 200).result, 'already_assigned');
        const originalAssignment = manual.pembimbing.penugasan_id;
        const replace = { dosen_id_baru: previousMentor.profileId, expected_penugasan_id: originalAssignment, alasan: 'Penyesuaian topik' };
        expect(await su(target.id, '/ganti', reviewer, replace), 403);
        expect(await su(target.id, '/ganti', kaprodi, { ...replace, alasan: ' ' }), 400);
        const changed = expect(await su(target.id, '/ganti', kaprodi, replace), 200);
        assert.equal(changed.pembimbing.tipe, 'DIGANTI');
        assert.equal(changed.pembimbing.asal_penugasan_id, originalAssignment);
        const history = expect(await su(target.id), 200).item.riwayat_pembimbing;
        assert.equal(history.find((assignment) => assignment.id === originalAssignment).status_penugasan, 'NONAKTIF');
        assert.equal(history.find((assignment) => assignment.id === originalAssignment).alasan_perubahan, replace.alasan);
        assert.equal((await activeMentors(target.id)).length, 1);
        const recorded = await db.bimbingan.create({ data: { pengajuan_id: target.id, jenis_bimbingan: 'OFFLINE' } });
        try {
          expect(await su(target.id, '/ganti', kaprodi, { ...replace, dosen_id_baru: newMentor.profileId,
            expected_penugasan_id: changed.pembimbing.penugasan_id }), 409, 'SUPERVISION_STARTED');
        } finally { await db.bimbingan.delete({ where: { id: recorded.id } }); }
      } finally { await setSourceStatus('AKTIF'); }
    });

    await t.test('GET tetap read-only dan retry bersamaan tidak bisa ditimpa fallback manual', async () => {
      const target = await preparedIscp('N');
      await configureInheritanceQuota(target.period, 'GABUNGAN', 0);
      const status = (value) => db.dosen.update({ where: { id: completionMentor.profileId }, data: { status_data: value } });
      await status('NONAKTIF');
      try {
        expect(await target.review(), 200);
        const decision = expect(await target.approve(), 200);
        assert.deepEqual(decision.finalisasi.reasons, ['PEMBIMBING_KP_TIDAK_ELIGIBLE']);
      } finally { await status('AKTIF'); }
      const waiting = expect(await su(target.id), 200).item;
      assert.equal(waiting.status_finalisasi, 'SIAP_DIWARISKAN');
      assert.equal(waiting.can_retry_inheritance, true);
      assert.equal(waiting.can_assign_pembimbing_manually, false);
      assert.equal((await activeMentors(target.id)).length, 0);
      const calendar = await db.periodeAkademik.findUniqueOrThrow({ where: { id: target.period },
        select: { tanggal_mulai: true, tanggal_selesai: true } });
      try {
        await db.periodeAkademik.update({ where: { id: target.period }, data: {
          tanggal_mulai: new Date(Date.now() + 2 * 86400000),
          tanggal_selesai: new Date(Date.now() + 3 * 86400000),
        } });
        const blocked = expect(await su(target.id, '/wariskan-ulang', kaprodi, {}), 200);
        assert.equal(blocked.reason_code, 'QUOTA_PERIOD_CLOSED');
        assert.equal((await activeMentors(target.id)).length, 0);
      } finally {
        await db.periodeAkademik.update({ where: { id: target.period }, data: calendar });
      }
      const [first, second, manual] = await Promise.all([
        su(target.id, '/wariskan-ulang', kaprodi, {}), su(target.id, '/wariskan-ulang', kaprodi, {}),
        su(target.id, '/tetapkan', kaprodi, target.input),
      ]);
      assert.deepEqual([expect(first, 200).result, expect(second, 200).result].sort(), ['already_assigned', 'created']);
      expect(manual, 409);
      assert.ok(['INHERITANCE_AVAILABLE', 'SUPERVISOR_ALREADY_ASSIGNED'].includes(manual.error.code));
      assert.equal((await activeMentors(target.id)).length, 1);
      assert.equal((await activeMentors(target.id))[0].asal_penugasan_id, historicalSource.id);
      await assertInheritanceUsage(target.period, 'GABUNGAN', 0);
    });

    await t.test('Bimbingan ISCP, koreksi versi, lampiran privat dan ACC individual/bulk menutup mutasi', async () => {
      const id = draft.id;
      const target = await preparedIscp('O');
      expect(await req(target.url + '/bimbingan', owner, 'POST', { jenis_bimbingan: 'ONLINE' }), 409, 'BIMBINGAN_UNAVAILABLE');
      const taPath = '/api/mahasiswa/kelayakan-ta';
      assert.equal(expect(await req(taPath, owner), 200).basic_prerequisite_met, false);
      expect(await target.review(), 200);
      expect(await target.approve(), 200);
      const otherId = target.id;
      const activeGuidance = '/api/pembimbing/bimbingan-iscp';
      const iscpRoster = expect(await req(activeGuidance + '/mahasiswa', completionMentor), 200);
      const rosterOwner = iscpRoster.items.find((item) => item.id === owner.profileId);
      assert.deepEqual(rosterOwner?.pengajuan.find((item) => item.id === otherId), {
        id: otherId, periode_akademik_id: target.period, judul_penelitian: 'Judul KP',
      });
      const previousMentorRoster = expect(await req(activeGuidance + '/mahasiswa', previousMentor), 200);
      assert.ok(!previousMentorRoster.items.some((student) => student.pengajuan.some((item) => item.id === otherId)));
      const iscpStudent = expect(await req(activeGuidance + '/mahasiswa/' + owner.profileId, completionMentor), 200);
      assert.ok(iscpStudent.pengajuan.some((item) => item.id === otherId && item.boleh_validasi));
      const previousMentorStudent = expect(await req(activeGuidance + '/mahasiswa/' + owner.profileId, previousMentor), 200);
      assert.ok(!previousMentorStudent.pengajuan.some((item) => [id, otherId].includes(item.id)));
      expect(await req(activeGuidance + '/mahasiswa/' + owner.profileId, outsider), 403);
      expect(await req(activeGuidance + '/mahasiswa/' + outsider.profileId, completionMentor), 404);
      const completionPath = '/api/pembimbing/penyelesaian-iscp';
      const guidancePath = path + '/bimbingan';
      const guidanceContext = ROOT + '/bimbingan/konteks?pengajuan_id=' + id;
      assert.equal(expect(await req(guidanceContext, owner), 200).id, id);
      expect(await req(guidanceContext, outsider), 404);
      const guidanceDecision = (bimbinganId, actor, result, version, catatan) =>
        req(activeGuidance + '/' + bimbinganId + '/keputusan', actor, 'POST', {
          hasil: result, expected_versi_pengiriman: version, ...(catatan ? { catatan } : {}),
        });
      const complete = (applicationId, actor = completionMentor) =>
        req(completionPath + '/' + applicationId + '/acc', actor, 'POST', { catatan_penyelesaian: 'Selesai.' });
      const initial = expect(await req(completionPath + '/' + id, completionMentor), 200);
      assert.equal(initial.status, 'BELUM_MEMENUHI');
      const noRule = expect(await req(completionPath + '/' + otherId, completionMentor), 200);
      assert.equal(noRule.status, 'KONFIGURASI_BELUM_SIAP');
      const notConfigured = expect(await req(completionPath + '?periode_id=' + target.period + '&status=KONFIGURASI_BELUM_SIAP', completionMentor), 200);
      assert.deepEqual(notConfigured.items.map((row) => row.pengajuan_id), [otherId]);
      assert.equal(notConfigured.summary.KONFIGURASI_BELUM_SIAP, 1);
      assert.ok(notConfigured.periods.some((period) => period.id === target.period));
      const statusFiltered = expect(await req(completionPath + '?periode_id=' + target.period + '&status=SUDAH_ACC', completionMentor), 200);
      assert.equal(statusFiltered.pagination.total, 0);
      assert.equal(statusFiltered.summary.KONFIGURASI_BELUM_SIAP, 1);
      expect(await req(completionPath + '?periode_id=invalid', completionMentor), 400);
      expect(await complete(otherId), 422, 'ATURAN_TIDAK_TERSEDIA');
      expect(await complete(id, previousMentor), 404);
      expect(await complete(id, owner), 403);
      expect(await req('/api/pembimbing/penyelesaian-kp/' + id, completionMentor), 404);

      expect(await req(guidancePath, outsider, 'POST', { jenis_bimbingan: 'ONLINE' }), 404);
      expect(await req('/api/pengajuan/' + id + '/bimbingan', owner), 404);
      const offline = expect(await req(guidancePath, owner, 'POST', {
        jenis_bimbingan: 'OFFLINE', tanggal_bimbingan: '2026-01-01',
      }), 201);
      expect(await req(guidancePath + '/' + offline.id, owner, 'PATCH', { ringkasan: 'Draft pertama.' }), 200);
      const online = expect(await req(guidancePath, owner, 'POST', { jenis_bimbingan: 'ONLINE' }), 201);
      const send = new FormData();
      send.append('ringkasan', 'Bukti materi.');
      send.append('files', new Blob([bytes], { type: 'application/pdf' }), 'materi.pdf');
      expect(await req(guidancePath + '/' + offline.id + '/kirim', owner, 'POST', send), 200);
      expect(await req(guidancePath + '/' + online.id + '/kirim', owner, 'POST', { ringkasan: 'Evaluasi.' }), 200);
      expect(await guidanceDecision(offline.id, previousMentor, 'TERVALIDASI', 1), 404);
      expect(await guidanceDecision(offline.id, completionMentor, 'PERLU_PERBAIKAN', 1, 'Perjelas catatan.'), 200);
      expect(await req(guidancePath + '/' + offline.id + '/revisi', owner, 'POST', { ringkasan: 'Catatan diperjelas.' }), 200);
      expect(await guidanceDecision(offline.id, completionMentor, 'TERVALIDASI', 1), 409, 'BIMBINGAN_CONFLICT');
      const validAll = (version) => req(activeGuidance + '/bulk-validasi', completionMentor, 'POST', {
        konfirmasi_sudah_diperiksa: true, items: [
          { bimbingan_id: online.id, expected_versi_pengiriman: 1 },
          { bimbingan_id: offline.id, expected_versi_pengiriman: version },
        ],
      });
      expect(await validAll(1), 409, 'BIMBINGAN_CONFLICT');
      assert.equal((await db.bimbingan.findUniqueOrThrow({ where: { id: online.id } })).status_bimbingan, 'MENUNGGU_VALIDASI');
      assert.equal(expect(await validAll(2), 200).total_diperbarui, 2);
      assert.equal(expect(await validAll(2), 200).total_idempotent, 2);
      const history = expect(await req(guidancePath + '/' + offline.id + '/riwayat', owner), 200);
      const attachment = history[0].lampiran_bimbingan[0];
      const downloadPath = activeGuidance + '/' + offline.id + '/lampiran/' + attachment.id + '/file';
      expect(await req(downloadPath, previousMentor), 404);
      const download = await req(downloadPath, completionMentor);
      assert.equal(download.headers.get('cache-control'), 'private, no-store');
      assert.deepEqual(download.body, bytes);
      const progress = expect(await req(guidancePath + '/progres', owner), 200);
      assert.equal(progress.jumlah.tervalidasi, 2);
      assert.equal(progress.minimal_bimbingan, 1);
      const listing = expect(await req(completionPath + '?status=SIAP_ACC&limit=1', completionMentor), 200);
      assert.equal(listing.items[0].pengajuan_id, id);

      const badBatch = expect(await req(completionPath + '/acc-bulk', completionMentor, 'POST',
        { pengajuan_ids: [id, otherId] }), 422, 'BULK_ACC_NOT_ELIGIBLE');
      assert.equal(badBatch, undefined);
      assert.equal(await db.penyelesaianTahap.count({ where: { pengajuan_id: id } }), 0);
      const result = expect(await complete(id), 201);
      assert.equal(result.jumlah_bimbingan_saat_acc, 2);
      assert.equal(result.minimal_bimbingan_saat_acc, 1);
      assert.equal(expect(await complete(id), 200).already_completed, true);
      assert.equal(await db.riwayatStatusPengajuan.count({ where: { pengajuan_id: id, jenis_status: 'PENGERJAAN' } }), 1);
      assert.equal((await adminDetail(id)).status_pengajuan, 'ACC');
      expect(await req(guidancePath, owner, 'POST', { jenis_bimbingan: 'ONLINE' }), 409, 'BIMBINGAN_UNAVAILABLE');
      expect(await guidanceDecision(online.id, completionMentor, 'TERVALIDASI', 1), 409, 'BIMBINGAN_UNAVAILABLE');
      expect(await req(guidancePath + '/' + offline.id + '/riwayat', owner), 200);
      assert.equal(expect(await req(path, owner), 200).finalisasi.bimbingan_terbuka, false);

      const configured = expect(await req('/api/admin-prodi/konfigurasi/aturan-penyelesaian', admin, 'POST', {
        tahap_akademik_id: iscp, periode_akademik_id: target.period, minimal_bimbingan: 2,
      }), 201);
      assert.equal(configured.minimal_bimbingan, 2);
      async function addValidatedSession(ringkasan) {
        const draftSession = expect(await req(target.url + '/bimbingan', owner, 'POST', { jenis_bimbingan: 'ONLINE' }), 201);
        expect(await req(target.url + '/bimbingan/' + draftSession.id + '/kirim', owner, 'POST', { ringkasan }), 200);
        expect(await guidanceDecision(draftSession.id, completionMentor, 'TERVALIDASI', 1), 200);
      }
      const targetCompletionPath = completionPath + '/' + otherId;
      await addValidatedSession('Sesi pertama.');
      assert.equal(expect(await req(targetCompletionPath, completionMentor), 200).status, 'BELUM_MEMENUHI');
      expect(await complete(otherId), 422);
      await addValidatedSession('Sesi kedua.');
      assert.equal(expect(await req(targetCompletionPath, completionMentor), 200).status, 'SIAP_ACC');
      const targetScope = { pengajuan_id: otherId };
      assert.equal(await db.penyelesaianTahap.count({ where: targetScope }), 0);
      const completeBatch = () => req(completionPath + '/acc-bulk', completionMentor, 'POST', { pengajuan_ids: [id, otherId] });
      const batches = (await Promise.all([completeBatch(), completeBatch()])).map(response => expect(response, 200));
      assert.deepEqual(batches.map(batch => batch.processed_new).sort(), [0, 1]);
      assert.deepEqual(batches.map(batch => batch.already_completed).sort(), [1, 2]);
      assert.equal(await db.penyelesaianTahap.count({ where: targetScope }), 1);
      assert.equal(await db.riwayatStatusPengajuan.count({ where: { ...targetScope, jenis_status: 'PENGERJAAN' } }), 1);
      const eligibility = expect(await req(taPath, owner), 200);
      assert.equal(eligibility.basic_prerequisite_met, true);
      assert.equal(eligibility.pengajuan_iscp_id, otherId);
      assert.equal(typeof eligibility.penyelesaian_iscp_id, 'number');
      assert.equal(expect(await req(taPath, outsider), 200).basic_prerequisite_met, false);
      expect(await req(taPath, completionMentor), 403);
    });
  } finally {
    try {
      if (server) await new Promise((resolve) => server.close(resolve));
      if (users.length) {
        const ownerScope = { mahasiswa: { user_id: { in: users } } };
        const appScope = { pengajuan: ownerScope };
        await db.riwayatReview.deleteMany({ where: { review_proposal: { penugasan_dosen: appScope } } });
        await db.reviewProposal.deleteMany({ where: { penugasan_dosen: appScope } });
        await db.drafPenugasanDosen.deleteMany({ where: appScope });
        await db.penugasanDosen.deleteMany({ where: appScope });
        await db.riwayatStatusPengajuan.deleteMany({ where: appScope });
        await db.dokumenPengajuan.deleteMany({ where: { pengajuan: { ...ownerScope, tahap_akademik: { kode_tahap: 'ISCP' } } } });
        await db.dokumenPengajuan.deleteMany({ where: appScope });
        await db.lampiranBimbingan.deleteMany({ where: { riwayat_bimbingan: { bimbingan: appScope } } });
        await db.riwayatBimbingan.deleteMany({ where: { bimbingan: appScope } });
        await db.bimbingan.deleteMany({ where: appScope });
        await db.penyelesaianTahap.deleteMany({ where: appScope });
        await db.pengajuan.deleteMany({ where: { ...ownerScope, tahap_akademik: { kode_tahap: 'ISCP' } } });
        await db.pengajuan.deleteMany({ where: ownerScope });
        await db.versiTopik.deleteMany({ where: { topik_penelitian: ownerScope } });
        await db.topikPenelitian.deleteMany({ where: ownerScope });
        if (theme) await db.temaPenelitian.delete({ where: { id: theme.id } });
        await db.dokumen.deleteMany({ where: { diunggah_oleh_user_id: { in: users } } });
        await db.auditLog.deleteMany({ where: { aktor_user_id: { in: users } } });
        const periodScope = { periode_akademik_id: { in: periods } };
        await db.kuotaBimbingan.deleteMany({ where: periodScope });
        await db.kuotaReviewer.deleteMany({ where: periodScope });
        await db.persyaratanPengajuan.deleteMany({ where: periodScope });
        await db.aturanPenyelesaianTahap.deleteMany({ where: periodScope });
        await db.jadwalProses.deleteMany({ where: periodScope });
        await db.jenisDokumen.deleteMany({ where: { id: { in: types } } });
        await db.periodeAkademik.deleteMany({ where: { id: { in: periods } } });
        await db.tahapAkademik.deleteMany({ where: { id: { in: stages } } });
        const userScope = { user_id: { in: users } };
        await db.authSession.deleteMany({ where: userScope });
        await db.userRole.deleteMany({ where: userScope });
        await db.verifikasiDataDiri.deleteMany({ where: ownerScope });
        await db.mahasiswa.deleteMany({ where: userScope });
        await db.dosen.deleteMany({ where: userScope });
        const fixtureNotices = { dibuat_oleh_user_id: { in: users } };
        await db.notifikasiPenerima.deleteMany({ where: { OR: [
          { penerima_user_id: { in: users } }, { notifikasi: fixtureNotices },
        ] } });
        await db.notifikasi.deleteMany({ where: fixtureNotices });
        await db.user.deleteMany({ where: { id: { in: users } } });
      }
    } finally {
      await db.$disconnect();
      await rm(storage, { recursive: true, force: true });
      for (const [key, oldValue] of previousEnv) {
        if (oldValue === undefined) delete process.env[key];
        else process.env[key] = oldValue;
      }
    }
  }
});
