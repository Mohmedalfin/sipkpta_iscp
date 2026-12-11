import { subscribeToUser } from '../src/services/realtime.service.js';
import { semesterQuota } from '../src/services/semester-quota.service.js';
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
import { signAccessToken } from '../src/security/jwt.js';
import { writePrivateDocument } from '../src/services/data-diri.service.js';
import { isSupabaseStorageConfigured } from '../src/services/supabase-storage.service.js';
const DATABASE = 'sipkita_test_kp_d1_spp_20261105070147_1066f27b';
const ROOT = '/api/mahasiswa/pengajuan-ta';
const GUIDANCE_CONTEXT = ROOT + '/bimbingan/konteks';
const ADMIN = '/api/admin-prodi/pengajuan-ta';
const WORKSPACE = '/api/kaprodi/akademik/penugasan-reviewer';
const REVIEW = '/api/reviewer';
const SUPERVISORS = '/api/kaprodi/manajemen-pembimbing';
const ELIGIBILITY = '/api/mahasiswa/kelayakan-ta';
const RULES = '/api/admin-prodi/konfigurasi/persyaratan-pengajuan';
const PROPOSAL = 'PROPOSAL_TA';
function pdf() {
  let content = '%PDF-1.4\n';
  const offsets = [0];
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>', '<< /Length 0 >>\nstream\n\nendstream'];
  for (const [index, value] of objects.entries()) {
    offsets.push(Buffer.byteLength(content));
    content += `${index + 1} 0 obj\n${value}\nendobj\n`;
  }
  const xref = Buffer.byteLength(content);
  content += `xref\n0 5\n0000000000 65535 f \n${offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(content);
}
test('TA PRD 03B melalui HTTP dan PostgreSQL TEST', {
  skip: process.env.SIPKITA_TA_REAL_DB !== '1'
}, async t => {
  const url = new URL(process.env.DATABASE_URL);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
  assert.equal(isSupabaseStorageConfigured(), false, 'Storage pengujian harus lokal.');
  url.pathname = '/' + DATABASE;
  url.searchParams.delete('schema');
  const db = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: url.toString()
    })
  });
  const tag = randomBytes(4).toString('hex');
  const variables = ['SIPKITA_ISCP_PROPOSAL_CODE', 'SIPKITA_PRIVATE_STORAGE_DIR', 'JWT_ACCESS_SECRET_BASE64', 'SIPKITA_TA_PROPOSAL_CODE'];
  const previousEnv = new Map(variables.map(key => [key, process.env[key]]));
  const storage = await mkdtemp(join(tmpdir(), 'sipkita-ta-'));
  process.env.SIPKITA_PRIVATE_STORAGE_DIR = storage;
  process.env.JWT_ACCESS_SECRET_BASE64 = randomBytes(32).toString('base64url');
  process.env.SIPKITA_TA_PROPOSAL_CODE = PROPOSAL;
  process.env.SIPKITA_ISCP_PROPOSAL_CODE = 'PROPOSAL_ISCP';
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
      const {
        id: roleId
      } = await db.role.findUniqueOrThrow({
        where: {
          kode_peran: role
        }
      });
      const login = 'ta.' + label + '.' + tag;
      const user = await db.user.create({
        data: {
          login_id: login,
          email: login + '@example.test',
          password_hash: 'fixture-only'
        }
      });
      users.push(user.id);
      const profile = {
        user_id: user.id,
        program_studi_id: prodi.id,
        nama_lengkap: 'Fixture TA',
        tanggal_lahir: new Date('2000-01-01T00:00:00Z')
      };
      const profileId = role === 'MAHASISWA' ? (await db.mahasiswa.create({
        data: {
          ...profile,
          nim: label + tag
        }
      })).id : ['REVIEWER', 'PEMBIMBING'].includes(role) ? (await db.dosen.create({
        data: {
          ...profile,
          kode_dosen: 'R' + label + tag
        }
      })).id : null;
      await db.userRole.create({
        data: {
          user_id: user.id,
          role_id: roleId
        }
      });
      const sessionId = randomUUID();
      await db.authSession.create({
        data: {
          id: sessionId,
          user_id: user.id,
          active_role_id: roleId,
          expires_at: new Date(Date.now() + 3600000)
        }
      });
      return {
        id: user.id,
        profileId,
        token: (await signAccessToken(user.id, sessionId, role, 0)).token
      };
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
      const existing = await db.tahapAkademik.findUnique({
        where: {
          kode_tahap: code
        }
      });
      if (existing) return existing.id;
      const stage = await db.tahapAkademik.create({
        data: {
          kode_tahap: code,
          nama_tahap: code,
          urutan: order
        }
      });
      stages.push(stage.id);
      return stage.id;
    }
    const iscp = await getStage('ISCP', 2);
    const ta = await getStage('TA', 3);
    async function makePeriod(label, semester, closed = false) {
      const now = Date.now();
      let period;
      for (let attempt = 0; attempt < 5 && !period; attempt++) {
        const suffix = randomBytes(4).toString('hex');
        [period] = await db.periodeAkademik.createManyAndReturn({
          data: [{
            tahun_ajaran: label + suffix.slice(0, 3) + '/' + suffix.slice(3, 7),
            semester,
            status_periode: 'AKTIF',
            tanggal_mulai: new Date(now - 7 * 86400000),
            tanggal_selesai: new Date(now + 7 * 86400000)
          }],
          select: { id: true },
          skipDuplicates: true,
        });
      }
      assert.ok(period, 'Tidak dapat membuat periode fixture unik dalam lima percobaan.');
      const { id } = period;
      periods.push(id);
      await db.jadwalProses.createMany({
        data: [ta, iscp].map(stage => ({
          periode_akademik_id: id,
          tahap_akademik_id: stage,
          jenis_proses: 'PENGAJUAN_REGULER',
          tanggal_buka: new Date(now - 7200000),
          tanggal_tutup: new Date(now + (stage === ta && closed ? -3600000 : 3600000)),
          dibuat_oleh_user_id: admin.id
        }))
      });
      await db.jadwalProses.create({
        data: {
          periode_akademik_id: id,
          tahap_akademik_id: ta,
          jenis_proses: 'DISPOSISI_PEMBIMBING',
          tanggal_buka: new Date(now - 3600000),
          tanggal_tutup: new Date(now + 3600000),
          dibuat_oleh_user_id: admin.id
        }
      });
      // Explicit semester budgets for workflow fixtures. Missing budgets remain zero.
      await db.kuotaReviewer.createMany({
        data: [reviewer, secondReviewer, replacementReviewer].map(actor => ({
          periode_akademik_id: id,
          dosen_id: actor.profileId,
          cakupan: 'GABUNGAN',
          batas_kuota: 100,
          diubah_oleh_user_id: kaprodi.id
        }))
      });
      await db.kuotaBimbingan.createMany({
        data: [previousMentor, completionMentor, newMentor].map(actor => ({
          periode_akademik_id: id,
          dosen_id: actor.profileId,
          batas_kuota: 100,
          diubah_oleh_user_id: kaprodi.id
        }))
      });
      // ISCP stays open while TA's own review window is tested independently.
      await db.jadwalProses.create({
        data: {
          periode_akademik_id: id,
          tahap_akademik_id: iscp,
          jenis_proses: 'REVIEW_PROPOSAL',
          ...scheduleInput(-1, 1),
          dibuat_oleh_user_id: kaprodi.id
        }
      });
      return id;
    }
    const current = await makePeriod('I', 'GANJIL');
    const later = await makePeriod('I', 'GENAP');
    const closed = await makePeriod('J', 'GANJIL', true);
    theme = await db.temaPenelitian.create({
      data: {
        kode_tema: 'TA_' + tag,
        nama_tema: 'Fixture TA ' + tag
      }
    });
    const topic = await db.topikPenelitian.create({
      data: {
        mahasiswa_id: owner.profileId,
        tema_penelitian_id: theme.id
      }
    });
    const originalVersion = await db.versiTopik.create({
      data: {
        topik_penelitian_id: topic.id,
        nomor_versi: 1,
        judul_penelitian: 'Judul ISCP',
        objek_penelitian: 'Objek ISCP',
        lokasi_penelitian: 'Lokasi ISCP'
      }
    });
    const original = await db.pengajuan.create({
      data: {
        mahasiswa_id: owner.profileId,
        tahap_akademik_id: iscp,
        periode_akademik_id: closed,
        jenis_pengajuan: 'REGULER',
        pilihan_topik: 'BARU',
        topik_penelitian_id: topic.id,
        versi_topik_id: originalVersion.id,
        status_pengajuan: 'ACC',
        status_pengerjaan: 'SELESAI',
        status_pemeriksaan_berkas: 'OK_LENGKAP'
      }
    });
    const completion = await db.aturanPenyelesaianTahap.create({
      data: {
        tahap_akademik_id: iscp,
        periode_akademik_id: closed,
        minimal_bimbingan: 1,
        ditetapkan_oleh_user_id: admin.id
      }
    });
    const completed = Date.now() - 60_000;
    const at = offset => new Date(completed + offset);
    const mentorRecord = (dosen, start, end) => db.penugasanDosen.create({
      data: {
        pengajuan_id: original.id,
        dosen_id: dosen.profileId,
        jenis_penugasan: 'PEMBIMBING',
        sumber_penugasan: 'KAPRODI',
        mulai_at: at(start),
        ...(end === null ? {} : {
          status_penugasan: 'NONAKTIF',
          berakhir_at: at(end)
        })
      }
    });
    const earlierAssignment = await mentorRecord(previousMentor, -30_000, -15_000);
    const historicalSource = await mentorRecord(completionMentor, -15_000, 5000);
    const currentKpMentor = await mentorRecord(previousMentor, 5000, null);
    await db.penyelesaianTahap.create({
      data: {
        pengajuan_id: original.id,
        aturan_penyelesaian_tahap_id: completion.id,
        jumlah_bimbingan_saat_acc: 1,
        minimal_bimbingan_saat_acc: 1,
        disetujui_oleh_user_id: completionMentor.id,
        disetujui_at: at(0)
      }
    });
    async function documentType(code) {
      const existing = await db.jenisDokumen.findUnique({
        where: {
          kode_jenis: code
        }
      });
      if (existing) return existing.id;
      const {
        id
      } = await db.jenisDokumen.create({
        data: {
          kode_jenis: code,
          nama_jenis: code,
          kategori_dokumen: 'PENGAJUAN',
          format_diizinkan: ['pdf'],
          maks_ukuran_mb: 5
        }
      });
      types.push(id);
      return id;
    }
    const proposalType = await documentType(PROPOSAL);
    const reuseCode = 'TEST_TA_' + tag.toUpperCase();
    const reuseType = await documentType(reuseCode);
    const rule = (period, path, type = proposalType) => ({
      periode_akademik_id: period,
      tahap_akademik_id: ta,
      jenis_pengajuan: 'REGULER',
      pilihan_topik: path,
      jenis_dokumen_id: type,
      is_wajib: true,
      boleh_gunakan_dokumen_sebelumnya: false,
      urutan_tampil: 1
    });
    const sourceRule = await db.persyaratanPengajuan.create({
      data: {
        ...rule(closed, 'BARU', reuseType),
        tahap_akademik_id: iscp
      }
    });
    const bytes = pdf();
    const storageKey = 'pengajuan/' + randomUUID() + '.pdf';
    await writePrivateDocument(storageKey, bytes);
    const sourceDoc = await db.dokumen.create({
      data: {
        diunggah_oleh_user_id: owner.id,
        nama_file_asli: 'origin.pdf',
        storage_key: storageKey,
        mime_type: 'application/pdf',
        ukuran_bytes: BigInt(bytes.length),
        checksum_sha256: createHash('sha256').update(bytes).digest('hex')
      }
    });
    const sourceLink = await db.dokumenPengajuan.create({
      data: {
        pengajuan_id: original.id,
        persyaratan_pengajuan_id: sourceRule.id,
        dokumen_id: sourceDoc.id,
        status_pemeriksaan: 'OK_LENGKAP'
      }
    });
    let failAudit = false;
    let failInheritance = false;
    const prisma = db.$extends({
      query: {
        auditLog: {
          async create({
            args,
            query
          }) {
            if (failAudit && args.data.aksi === 'TA_PEMERIKSAAN_BERKAS') throw new Error('Fixture rollback pemeriksaan TA');
            if (failInheritance && args.data.aksi === 'TA_PEMBIMBING_WARISAN') throw new Error('Fixture rollback pewarisan TA');
            return query(args);
          }
        }
      }
    });
    const app = createApp({
      prisma
    });
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
    async function req(path, actor, method = 'GET', body) {
      const headers = actor ? {
        Authorization: 'Bearer ' + actor.token
      } : {};
      const json = body !== undefined && !(body instanceof FormData);
      if (json) headers['Content-Type'] = 'application/json';
      const response = await fetch('http://127.0.0.1:' + server.address().port + path, {
        method,
        headers,
        body: json ? JSON.stringify(body) : body
      });
      const data = response.headers.get('content-type')?.includes('json') ? await response.json() : Buffer.from(await response.arrayBuffer());
      return {
        status: response.status,
        data: data.data,
        error: data.error,
        body: data,
        headers: response.headers
      };
    }
    function expect(result, status, code) {
      assert.equal(result.status, status, JSON.stringify(result.body));
      if (code) assert.equal(result.error?.code, code);
      return result.data;
    }
    const form = {
      periode_akademik_id: current,
      pilihan_topik: 'BARU',
      tema_penelitian_id: theme.id,
      judul_penelitian: 'Riset TA',
      objek_penelitian: 'Objek TA',
      lokasi_penelitian: 'Lokasi TA'
    };
    function file(fields, contents = bytes) {
      const data = new FormData();
      for (const [key, value] of Object.entries(fields)) data.append(key, String(value));
      data.append('file', new Blob([contents], {
        type: 'application/pdf'
      }), 'proposal.pdf');
      return data;
    }
    function scheduleInput(from, to) {
      return {
        tanggal_buka: new Date(Date.now() + from * 3600000).toISOString(),
        tanggal_tutup: new Date(Date.now() + to * 3600000).toISOString(),
        is_aktif: true
      };
    }
    const ws = (path = '', actor = kaprodi, method = 'GET', body) => req(WORKSPACE + path + '?tahap=TA', actor, method, body);
    const rv = (path, actor = reviewer, method = 'GET', body) => req(REVIEW + path + '?tahap=TA', actor, method, body);
    const adminDetail = async id => expect(await req(ADMIN + '/' + id, admin), 200);
    const adminChange = async (id, endpoint, payload) => req(ADMIN + '/' + id + '/' + endpoint, admin, endpoint === 'keputusan' ? 'POST' : 'PATCH', {
      ...payload,
      expected_snapshot: (await adminDetail(id)).snapshot
    });
    const su = (id, action = '', body) => req(SUPERVISORS + '/' + id + action + '?tahap=TA', kaprodi, body === undefined ? 'GET' : 'POST', body);
    const mentors = id => db.penugasanDosen.findMany({
      where: {
        pengajuan_id: id,
        jenis_penugasan: 'PEMBIMBING',
        status_penugasan: 'AKTIF'
      }
    });
    await db.verifikasiDataDiri.create({
      data: {
        mahasiswa_id: owner.profileId,
        status_verifikasi: 'TERVERIFIKASI',
        diverifikasi_at: new Date()
      }
    });
    let baru, lanjut;
    await t.test('A: configuration, eligibility, authentication and owner scope', async () => {
      expect(await req(ROOT, null), 401);
      expect(await req(ROOT, admin), 403);
      expect(await req(GUIDANCE_CONTEXT, null), 401);
      expect(await req(GUIDANCE_CONTEXT, admin), 403);
      expect(await req(GUIDANCE_CONTEXT + '?pengajuan_id=invalid', owner), 400);
      assert.equal(expect(await req(GUIDANCE_CONTEXT, owner), 200), null);
      expect(await req(ROOT, outsider, 'POST', form), 409, 'ISCP_BELUM_SELESAI');
      expect(await req(ROOT, outsider, 'POST', {
        ...form,
        pengajuan_prasyarat_id: original.id
      }), 404);
      expect(await req(ROOT, owner, 'POST', form), 409, 'KONFIGURASI_TA_BELUM_SIAP');
      for (const [period, path] of [[current, 'BARU'], [later, 'LANJUT']]) {
        expect(await req(RULES, admin, 'POST', {
          ...rule(period, path),
          is_wajib: false
        }), 409);
        expect(await req(RULES, admin, 'POST', rule(period, path)), 201);
      }
      const eligible = expect(await req(ELIGIBILITY, owner), 200);
      assert.equal(eligible.basic_prerequisite_met, true);
      assert.equal(eligible.eligible_iscp_pengajuan_id, original.id);
      assert.equal(eligible.periode_ta.find(p => p.periode.id === current).can_create_jalur.BARU, true);
    });
    await t.test('B: new and continuation drafts, duplicate protection, new private proposals', async () => {
      const results = await Promise.all([req(ROOT, owner, 'POST', form), req(ROOT, owner, 'POST', form)]);
      assert.deepEqual(results.map(r => r.status).sort(), [201, 409]);
      baru = results.find(r => r.status === 201).data;
      lanjut = expect(await req(ROOT, owner, 'POST', {
        periode_akademik_id: later,
        pilihan_topik: 'LANJUT'
      }), 201);
      assert.equal(lanjut.versi_topik.topik_penelitian_id, original.topik_penelitian_id);
      assert.notEqual(lanjut.versi_topik.id, original.versi_topik_id);
      expect(await req(ROOT + '/' + lanjut.id, owner, 'PATCH', { objek_penelitian: 'Objek TA disempurnakan' }), 200);
      lanjut.versi_topik = expect(await req(ROOT + '/' + lanjut.id, owner), 200).versi_topik;
      for (const application of [baru, lanjut]) {
        const path = ROOT + '/' + application.id;
        expect(await req(path, outsider), 404);
        expect(await req('/api/mahasiswa/pengajuan-iscp/' + application.id, owner), 404);
        expect(await req(path + '/kirim', owner, 'POST', {
          setuju_pernyataan: true
        }), 422);
        expect(await req(path + '/dokumen', owner, 'POST', {
          kode_jenis: PROPOSAL,
          sumber_dokumen_pengajuan_id: sourceLink.id
        }), 422);
        application.proposal = expect(await req(path + '/dokumen', owner, 'POST', file({
          kode_jenis: PROPOSAL
        })), 201);
        assert.deepEqual((await req(path + '/dokumen/' + application.proposal.id + '/file', owner)).body, bytes);
        expect(await req(path + '/kirim', owner, 'POST', {
          setuju_pernyataan: true
        }), 200);
        expect(await req(path + '/kirim', owner, 'POST', {
          setuju_pernyataan: true
        }), 200);
      }
      assert.equal((await db.versiTopik.findUniqueOrThrow({
        where: {
          id: originalVersion.id
        }
      })).judul_penelitian, 'Judul ISCP');
    });
    async function inspect(application) {
      expect(await adminChange(application.id, 'pemeriksaan-berkas', {
        status: 'OK_LENGKAP',
        dokumen: [{
          id: application.proposal.id,
          status: 'OK_LENGKAP'
        }]
      }), 200);
      expect(await adminChange(application.id, 'pemeriksaan-nilai', {
        status: 'OK_LENGKAP'
      }), 200);
    }
    async function assignReviewers(application) {
      expect(await ws('/jadwal/' + application.periode_akademik_id, kaprodi, 'PUT', scheduleInput(-1, 1)), 200);
      const detail = expect(await ws('/' + application.id), 200).item;
      const draft = expect(await ws('/' + application.id + '/draf', kaprodi, 'PUT', {
        snapshot: detail.draf_reviewer.snapshot,
        dosen_ids: [reviewer.profileId, secondReviewer.profileId]
      }), 200);
      expect(await rv('/pengajuan/' + application.id), 403);
      expect(await ws('/tetapkan', kaprodi, 'POST', {
        items: [{
          id: application.id,
          snapshot: draft.snapshot
        }],
        alasan: null
      }), 200);
    }
    async function checkReadEndpoints(application) {
      if (application === baru) {
        const ownList = expect(await req(ROOT + '?page=1&limit=1', owner), 200);
        assert.equal(ownList.items.length, 1);
        expect(await req(ADMIN + '?page=1&limit=1', admin), 200);
        expect(await req(ADMIN + '/' + application.id + '/dokumen/' + application.proposal.id + '/file', admin), 200);
        const task = expect(await rv('/pengajuan/' + application.id), 200);
        assert.equal(task.pengajuan_id, application.id);
        expect(await rv('/pengajuan'), 200);
        assert.deepEqual((await rv('/pengajuan/' + application.id + '/proposal/file')).body, bytes);
        expect(await rv('/pengajuan/' + application.id + '/riwayat'), 200);
        expect(await ws('/kandidat'), 200);
        expect(await req(SUPERVISORS + '/' + application.id + '/kandidat?tahap=TA', kaprodi), 200);
      }

    }
    const review = (application, actor = reviewer) => rv('/pengajuan/' + application.id + '/review', actor, 'POST', {
      hasil_review: 'LAYAK',
      expected_dokumen_pengajuan_id: application.proposal.id,
      expected_versi_topik_id: application.versi_topik.id
    });
    await t.test('C-D-E: admin-last and reviewer-last inherit ISCP without manual TA quota', async () => {
      for (const application of [baru, lanjut]) {
        await db.kuotaBimbingan.deleteMany({
          where: {
            periode_akademik_id: application.periode_akademik_id,
            dosen_id: completionMentor.profileId
          }
        });
        await assignReviewers(application);
        await checkReadEndpoints(application);
        const contextPath = GUIDANCE_CONTEXT + '?pengajuan_id=' + application.id;
        const pending = expect(await req(contextPath, owner), 200);
        assert.equal(pending.id, application.id);
        assert.equal(pending.bimbingan_aktif, false);
        assert.equal(pending.pembimbing, null);
        expect(await req(contextPath, outsider), 404);
        await inspect(application);
        if (application === baru) {
          expect(await review(application), 200);
          expect(await review(application, secondReviewer), 200);
          assert.equal((await mentors(application.id)).length, 0);
          const events = [];
          const unsubscribe = subscribeToUser(owner.id, event => events.push(event));
          failInheritance = true;
          try {
            expect(await adminChange(application.id, 'keputusan', { status: 'ACC' }), 500);
          } finally { failInheritance = false; unsubscribe(); }
          assert.equal(events.length, 0);
          assert.equal((await adminDetail(application.id)).status_pengajuan, 'DIAJUKAN');
          assert.equal((await mentors(application.id)).length, 0);
          expect(await adminChange(application.id, 'keputusan', {
            status: 'ACC'
          }), 200);
        } else {
          expect(await adminChange(application.id, 'keputusan', {
            status: 'ACC'
          }), 200);
          expect(await review(application), 200);
          assert.equal((await mentors(application.id)).length, 0);
          expect(await review(application, secondReviewer), 200);
        }
        const [mentor] = await mentors(application.id);
        assert.equal(mentor.sumber_penugasan, 'WARISAN');
        assert.equal(mentor.asal_penugasan_id, historicalSource.id);
        assert.equal(mentor.dosen_id, completionMentor.profileId);
        const assigned = expect(await req(contextPath, owner), 200);
        assert.equal(assigned.bimbingan_aktif, true);
        assert.equal(assigned.pembimbing.dosen.id, completionMentor.profileId);
        const repeated = expect(await su(application.id, '/wariskan-ulang', {}), 200);
        assert.equal(repeated.result, 'already_assigned');
        assert.equal((await mentors(application.id)).length, 1);
        expect(await req(ROOT + '/' + application.id + '/revisi', owner, 'POST', {}), 400);
      }
    });

    await t.test('HTTP: list dan ringkasan Pembimbing TA serta filter readiness completion', async () => {
      expect(await req('/api/pembimbing/bimbingan-ta?page=1&limit=1', completionMentor), 200);
      expect(await req('/api/pembimbing/bimbingan-ta/ringkasan', completionMentor), 200);
      const taRoster = expect(await req('/api/pembimbing/bimbingan-ta/mahasiswa', completionMentor), 200);
      const rosterOwner = taRoster.items.find((item) => item.id === owner.profileId);
      assert.equal(rosterOwner?.jumlah_sesi, 0);
      assert.deepEqual(rosterOwner.pengajuan.find((item) => item.id === baru.id), {
        id: baru.id, periode_akademik_id: current, judul_penelitian: 'Riset TA',
      });
      const taStudent = '/api/pembimbing/bimbingan-ta/mahasiswa/' + owner.profileId;
      const detail = expect(await req(taStudent, completionMentor), 200);
      assert.ok(detail.pengajuan.some((item) => item.id === baru.id && item.boleh_validasi));
      expect(await req(taStudent, previousMentor), 404);
      const completion = '/api/pembimbing/penyelesaian-ta';
      const waiting = expect(await req(completion + '?periode_id=' + current + '&status=BELUM_MEMENUHI&limit=1', completionMentor), 200);
      assert.equal(waiting.items[0].pengajuan_id, baru.id);
      assert.equal(waiting.items[0].requirements.bimbingan.minimal, 10);
      assert.equal(waiting.summary.BELUM_MEMENUHI, 1);
      assert.ok(waiting.periods.some((period) => period.id === current));
      const filtered = expect(await req(completion + '?periode_id=' + current + '&status=SUDAH_ACC', completionMentor), 200);
      assert.equal(filtered.pagination.total, 0);
      assert.equal(filtered.summary.BELUM_MEMENUHI, 1);
      expect(await req(completion + '?periode_id=invalid', completionMentor), 400);
    });

    await t.test('F-G: guidance, minimum, atomic completion, repeat and terminal lock', async () => {
      const path = '/api/pengajuan/' + baru.id + '/bimbingan';
      const completion = '/api/pembimbing/penyelesaian-ta/' + baru.id + '/acc';
      expect(await req(completion, completionMentor, 'POST', {}), 422);
      expect(await req(completion, owner, 'POST', {}), 403);
      expect(await req('/api/admin-prodi/konfigurasi/aturan-penyelesaian', admin, 'POST', {
        tahap_akademik_id: ta,
        periode_akademik_id: current,
        minimal_bimbingan: 1
      }), 409, 'ATURAN_TA_TETAP');
      const session = expect(await req(path, owner, 'POST', {
        jenis_bimbingan: 'ONLINE'
      }), 201);
      expect(await req(path + '/' + session.id, outsider), 404);
      expect(await req('/api/pembimbing/bimbingan-ta/' + session.id, completionMentor), 404);
      expect(await req(path + '/' + session.id + '/kirim', owner, 'POST', {
        ringkasan: 'Hasil pengujian penelitian TA.'
      }), 200);
      const supervisorQueue = '/api/pembimbing/bimbingan-ta?pengajuan_id=' + baru.id + '&status_bimbingan=MENUNGGU_VALIDASI';
      const queue = expect(await req(supervisorQueue, completionMentor), 200);
      assert.deepEqual(queue.items.map((item) => item.id), [session.id]);
      assert.deepEqual(expect(await req(supervisorQueue, previousMentor), 200).items, []);
      expect(await req(supervisorQueue, owner), 403);
      expect(await req('/api/pembimbing/bimbingan-ta/' + session.id, completionMentor), 200);
      expect(await req('/api/pembimbing/bimbingan-ta/' + session.id + '/keputusan', completionMentor, 'POST', {
        hasil: 'TERVALIDASI',
        expected_versi_pengiriman: 1
      }), 200);
      const addValidatedSessions = (count) => db.bimbingan.createMany({
        data: Array.from({ length: count }, () => ({
          pengajuan_id: baru.id, jenis_bimbingan: 'ONLINE', status_bimbingan: 'TERVALIDASI', versi_pengiriman_terakhir: 1,
        })),
      });
      await addValidatedSessions(8);
      const progress = expect(await req(path + '/progres', owner), 200);
      assert.equal(progress.minimal_bimbingan, 10);
      assert.equal(progress.jumlah.tervalidasi, 9);
      assert.equal(progress.memenuhi_minimum, false);
      expect(await req(completion, completionMentor, 'POST', {}), 422, 'MINIMAL_BIMBINGAN_BELUM_TERPENUHI');
      await addValidatedSessions(1);
      const ready = expect(await req('/api/pembimbing/penyelesaian-ta/' + baru.id, completionMentor), 200);
      assert.equal(ready.status, 'SIAP_ACC');
      assert.equal(ready.aturan, null);
      assert.equal(ready.requirements.bimbingan.minimal, 10);
      const completed = expect(await req(completion, completionMentor, 'POST', {
        catatan_penyelesaian: 'Penelitian selesai.'
      }), 201);
      assert.equal(completed.already_completed, false);
      assert.equal(completed.minimal_bimbingan_saat_acc, 10);
      assert.equal(completed.jumlah_bimbingan_saat_acc, 10);
      assert.equal(expect(await req(completion, completionMentor, 'POST', {}), 200).already_completed, true);
      expect(await req(path, owner, 'POST', {
        jenis_bimbingan: 'ONLINE'
      }), 409);
      const final = await db.pengajuan.findUniqueOrThrow({
        where: {
          id: baru.id
        }
      });
      assert.equal(final.status_pengerjaan, 'SELESAI');
      assert.equal(final.status_pengajuan, 'ACC');
      assert.equal(await db.penyelesaianTahap.count({
        where: {
          pengajuan_id: baru.id
        }
      }), 1);
      const proof = expect(await req('/api/mahasiswa/penyelesaian-ta/' + baru.id, owner), 200);
      assert.equal(proof.penyelesaian.id, completed.penyelesaian_id);
      const mentorProof = expect(await req('/api/pembimbing/penyelesaian-ta/' + baru.id, completionMentor), 200);
      assert.equal(mentorProof.penyelesaian.id, proof.penyelesaian.id);
      assert.equal(mentorProof.is_eligible, false);
      const closedGuidance = expect(await req('/api/pembimbing/bimbingan-ta/mahasiswa/' + owner.profileId, completionMentor), 200);
      assert.equal(closedGuidance.pengajuan.find((item) => item.id === baru.id).boleh_validasi, false);
      expect(await req('/api/pembimbing/penyelesaian-ta/' + baru.id, previousMentor), 404);
      const readOnly = expect(await req(GUIDANCE_CONTEXT + '?pengajuan_id=' + baru.id, owner), 200);
      assert.equal(readOnly.status_pengerjaan, 'SELESAI');
      assert.equal(readOnly.bimbingan_aktif, false);
      const list = expect(await req(path, owner), 200);
      assert.ok(list.items.some((item) => item.id === session.id));
      assert.equal(list.progres.jumlah.tervalidasi, 10);
      assert.equal(expect(await req(GUIDANCE_CONTEXT, owner), 200).id, lanjut.id);
      assert.equal(await db.pengajuan.count({
        where: {
          pengajuan_prasyarat_id: baru.id
        }
      }), 0);
    });
    await t.test('H18-H22: offline attachments, revision, stale bulk rollback and terminal completion', async () => {
      const path = '/api/pengajuan/' + lanjut.id + '/bimbingan';
      const supervisor = '/api/pembimbing/bimbingan-ta';
      const offline = expect(await req(path, owner, 'POST', {
        jenis_bimbingan: 'OFFLINE',
        tanggal_bimbingan: '2026-01-01'
      }), 201);
      const online = expect(await req(path, owner, 'POST', {
        jenis_bimbingan: 'ONLINE'
      }), 201);
      const multipart = new FormData();
      multipart.append('ringkasan', 'Bukti penelitian.');
      multipart.append('files', new Blob([bytes], {
        type: 'application/pdf'
      }), 'materi.pdf');
      expect(await req(path + '/' + offline.id + '/kirim', owner, 'POST', multipart), 200);
      expect(await req(path + '/' + online.id + '/kirim', owner, 'POST', {
        ringkasan: 'Analisis lanjutan.'
      }), 200);
      const decide = (id, hasil, version, catatan) => req(supervisor + '/' + id + '/keputusan', completionMentor, 'POST', {
        hasil,
        expected_versi_pengiriman: version,
        ...(catatan ? {
          catatan
        } : {})
      });
      expect(await decide(offline.id, 'PERLU_PERBAIKAN', 1, 'Perjelas catatan.'), 200);
      expect(await req(path + '/' + offline.id + '/revisi', owner, 'POST', {
        ringkasan: 'Catatan diperjelas.'
      }), 200);
      const bulk = version => req(supervisor + '/bulk-validasi', completionMentor, 'POST', {
        konfirmasi_sudah_diperiksa: true,
        items: [{
          bimbingan_id: online.id,
          expected_versi_pengiriman: 1
        }, {
          bimbingan_id: offline.id,
          expected_versi_pengiriman: version
        }]
      });
      expect(await bulk(1), 409);
      assert.equal((await db.bimbingan.findUniqueOrThrow({
        where: {
          id: online.id
        }
      })).status_bimbingan, 'MENUNGGU_VALIDASI');
      assert.equal(expect(await bulk(2), 200).total_diperbarui, 2);
      assert.equal(expect(await bulk(2), 200).total_idempotent, 2);
      const history = expect(await req(path + '/' + offline.id + '/riwayat', owner), 200);
      const attachment = history[0].lampiran_bimbingan[0];
      const attachmentPath = supervisor + '/' + offline.id + '/lampiran/' + attachment.id + '/file';
      expect(await req(attachmentPath, previousMentor), 404);
      assert.deepEqual((await req(attachmentPath, completionMentor)).body, bytes);
      const progress = expect(await req(path + '/progres', owner), 200);
      assert.equal(progress.jumlah.tervalidasi, 2);
      const mentor = (await mentors(lanjut.id))[0];
      expect(await su(lanjut.id, '/ganti', {
        dosen_id_baru: newMentor.profileId,
        expected_penugasan_id: mentor.id,
        alasan: 'Rotasi dosen.'
      }), 409, 'SUPERVISION_STARTED');
      const legacyRule = await db.aturanPenyelesaianTahap.create({ data: {
        tahap_akademik_id: ta, periode_akademik_id: later, minimal_bimbingan: 2,
        is_aktif: false, keterangan_syarat_lain: 'Aturan lama', ditetapkan_oleh_user_id: admin.id,
      } });
      expect(await req('/api/admin-prodi/konfigurasi/aturan-penyelesaian/' + legacyRule.id, admin, 'PATCH', {
        minimal_bimbingan: 1
      }), 409, 'ATURAN_TA_TETAP');
      await db.bimbingan.createMany({ data: Array.from({ length: 8 }, () => ({
        pengajuan_id: lanjut.id, jenis_bimbingan: 'ONLINE', status_bimbingan: 'TERVALIDASI', versi_pengiriman_terakhir: 1,
      })) });
      const batch = () => req('/api/pembimbing/penyelesaian-ta/acc-bulk', completionMentor, 'POST', {
        pengajuan_ids: [baru.id, lanjut.id]
      });
      const results = await Promise.all([batch(), batch()]);
      assert.deepEqual(results.map(r => expect(r, 200).processed_new).sort(), [0, 1]);
      const completed = await db.penyelesaianTahap.findUniqueOrThrow({ where: { pengajuan_id: lanjut.id } });
      assert.equal(completed.aturan_penyelesaian_tahap_id, legacyRule.id);
      assert.equal(completed.minimal_bimbingan_saat_acc, 10);
      assert.equal((await db.aturanPenyelesaianTahap.findUniqueOrThrow({ where: { id: legacyRule.id } })).minimal_bimbingan, 2);
      assert.equal(await db.penyelesaianTahap.count({
        where: {
          pengajuan_id: lanjut.id
        }
      }), 1);
      const studentAttachment = path + '/' + offline.id + '/lampiran/' + attachment.id + '/file';
      expect(await req(studentAttachment, outsider), 404);
      assert.deepEqual((await req(studentAttachment, owner)).body, bytes);
      expect(await decide(online.id, 'TERVALIDASI', 1), 409);
      expect(await req(ROOT + '/' + lanjut.id + '/riwayat', owner), 200);
    });
    async function preparedTarget(label, path = 'LANJUT', { inspected = true } = {}) {
      const period = await makePeriod(label, 'GANJIL');
      expect(await req(RULES, admin, 'POST', rule(period, path)), 201);
      const application = expect(await req(ROOT, owner, 'POST', path === 'LANJUT' ? {
        periode_akademik_id: period,
        pilihan_topik: path
      } : {
        ...form,
        periode_akademik_id: period
      }), 201);
      application.proposal = expect(await req(ROOT + '/' + application.id + '/dokumen', owner, 'POST', file({
        kode_jenis: PROPOSAL
      })), 201);
      expect(await req(ROOT + '/' + application.id + '/kirim', owner, 'POST', {
        setuju_pernyataan: true
      }), 200);
      await assignReviewers(application);
      if (inspected) await inspect(application);
      await db.kuotaBimbingan.deleteMany({
        where: {
          periode_akademik_id: period,
          dosen_id: completionMentor.profileId
        }
      });
      return application;
    }
    await t.test('ACC administratif terpilih TA menyimpan pemeriksaan dan mengevaluasi warisan secara atomik', async () => {
      const a = await preparedTarget('2', 'LANJUT', { inspected: false });
      const b = await preparedTarget('3', 'LANJUT', { inspected: false });
      expect(await review(a), 200);
      expect(await review(a, secondReviewer), 200);
      const items = await Promise.all([a, b].map(async ({ id }) => ({ id, expected_snapshot: (await adminDetail(id)).snapshot })));
      const batch = (rows, actor = admin) => req(ADMIN + '/acc-terpilih', actor, 'POST', { konfirmasi: true, items: rows });
      expect(await batch(items, null), 401);
      expect(await batch(items, owner), 403);
      expect(await batch([]), 400);
      const failed = await batch([items[0], { ...items[1], expected_snapshot: '0'.repeat(64) }]);
      expect(failed, 409, 'STALE_SNAPSHOT');
      assert.equal(failed.body.error.details[0].pengajuan_id, b.id);
      assert.equal((await adminDetail(a.id)).snapshot, items[0].expected_snapshot);
      assert.equal((await mentors(a.id)).length, 0);
      assert.equal(expect(await batch(items), 200).total, 2);
      for (const { id } of items) {
        const detail = await adminDetail(id);
        assert.equal(detail.status_pengajuan, 'ACC');
        assert.equal(detail.status_pemeriksaan_berkas, 'OK_LENGKAP');
        assert.equal(detail.status_pemeriksaan_akademik, 'OK_LENGKAP');
        assert.ok(detail.dokumen_pengajuan.every(({ status_pemeriksaan }) => status_pemeriksaan === 'OK_LENGKAP'));
      }
      assert.equal((await mentors(a.id)).length, 1);
      assert.equal((await mentors(b.id)).length, 0);
      assert.equal((await batch(items)).status, 409);
      assert.equal((await mentors(a.id)).length, 1);
    });
    await t.test('H08-H09: TA CHECK, illegal scope, reviewer zero quota and rollback publication', async () => {
      const baseline = await db.kuotaReviewer.count();
      await assert.rejects(db.kuotaReviewer.create({
        data: {
          periode_akademik_id: current,
          dosen_id: completionMentor.profileId,
          cakupan: 'INVALID',
          batas_kuota: 1,
          diubah_oleh_user_id: kaprodi.id
        }
      }));
      assert.equal(await db.kuotaReviewer.count(), baseline);
      const quota = WORKSPACE + '/kuota/' + current + '/' + replacementReviewer.profileId;
      expect(await req(quota, kaprodi, 'PUT', {
        cakupan: 'TA',
        batas_kuota: 0
      }), 200);
      const read = expect(await req(WORKSPACE + '/kuota/' + current + '?cakupan=TA', kaprodi), 200);
      assert.ok(read.items.some(r => r.id === replacementReviewer.profileId && r.sisa === 0));
      expect(await req(quota, kaprodi, 'PUT', {
        cakupan: 'INVALID',
        batas_kuota: 1
      }), 400);
    });
    await t.test('H10-H11: partial/stale/rejected reviews do not finalize and revision preserves history', async () => {
      const a = await preparedTarget('R');
      expect(await adminChange(a.id, 'keputusan', {
        status: 'ACC'
      }), 200);
      expect(await review(a), 200);
      assert.equal((await mentors(a.id)).length, 0);
      expect(await rv('/pengajuan/' + a.id + '/review', secondReviewer, 'POST', {
        hasil_review: 'TIDAK_LAYAK',
        catatan_reviewer: 'Lengkapi pengujian.',
        expected_dokumen_pengajuan_id: a.proposal.id,
        expected_versi_topik_id: a.versi_topik.id
      }), 200);
      assert.equal((await mentors(a.id)).length, 0);
      const revision = file({
        expected_dokumen_pengajuan_id: a.proposal.id,
        expected_versi_topik_id: a.versi_topik.id,
        judul_penelitian: 'Judul TA versi revisi'
      });
      const revised = expect(await req(ROOT + '/' + a.id + '/revisi', owner, 'POST', revision), 201);
      expect(await review(a, secondReviewer), 409, 'STALE_PROPOSAL');
      assert.equal((await mentors(a.id)).length, 0);
      assert.equal(await db.dokumenPengajuan.count({
        where: {
          pengajuan_id: a.id
        }
      }), 2);
      assert.equal(await db.riwayatReview.count({
        where: {
          review_proposal: {
            penugasan_dosen: {
              pengajuan_id: a.id
            }
          }
        }
      }), 2);
      const detail = expect(await rv('/pengajuan/' + a.id, secondReviewer), 200);
      assert.notEqual(detail.versi_proposal.id, a.proposal.id);
      assert.notEqual(detail.versi_proposal.versi_topik_id, a.versi_topik.id);
      assert.equal(detail.versi_proposal.nomor_versi, 2);
      assert.equal(detail.review_saya, 'BELUM_DIREVIEW');
      assert.ok(detail.riwayat_saya.some((row) => row.hasil_review === 'TIDAK_LAYAK'));
      assert.equal((await rv('/pengajuan/' + a.id + '/proposal/file', secondReviewer)).status, 200);
      const pdfPath = REVIEW + '/pengajuan/' + a.id + '/proposal/file?tahap=TA&expected_dokumen_pengajuan_id=';
      expect(await req(pdfPath + a.proposal.id, secondReviewer), 409, 'STALE_PROPOSAL');
      expect(await req(pdfPath + 'invalid', secondReviewer), 400, 'VALIDATION_ERROR');
      const currentPdf = await req(pdfPath + detail.versi_proposal.id, secondReviewer);
      assert.equal(currentPdf.status, 200);
      assert.equal(currentPdf.headers.get('cache-control'), 'private, no-store');
      expect(await rv('/pengajuan/' + a.id + '/review', secondReviewer, 'POST', {
        hasil_review: 'LAYAK',
        expected_dokumen_pengajuan_id: detail.versi_proposal.id,
        expected_versi_topik_id: detail.versi_proposal.versi_topik_id,
      }), 200);
      const { items: history } = expect(await rv('/pengajuan/' + a.id + '/riwayat', secondReviewer), 200);
      assert.deepEqual(history.map((row) => row.hasil_review), ['TIDAK_LAYAK', 'LAYAK']);
    });
    await t.test('H16-H17: closed disposition, pending draft, concurrency and idempotent retry', async () => {
      const a = await preparedTarget('S');
      const schedule = SUPERVISORS + '/jadwal/' + a.periode_akademik_id + '?tahap=TA';
      expect(await req(schedule, kaprodi, 'PUT', scheduleInput(1, 2)), 200);
      expect(await review(a), 200);
      expect(await review(a, secondReviewer), 200);
      expect(await adminChange(a.id, 'keputusan', {
        status: 'ACC'
      }), 200);
      assert.equal((await mentors(a.id)).length, 0);
      expect(await su(a.id, '/wariskan-ulang', {}), 409);
      expect(await req(schedule, kaprodi, 'PUT', scheduleInput(-1, 1)), 200);
      const results = await Promise.all([su(a.id, '/wariskan-ulang', {}), su(a.id, '/wariskan-ulang', {})]);
      assert.deepEqual(results.map(r => expect(r, 200).result).sort(), ['already_assigned', 'created']);
      assert.equal((await mentors(a.id)).length, 1);
      const b = await preparedTarget('T', 'BARU');
      expect(await req(SUPERVISORS + '/jadwal/' + b.periode_akademik_id + '?tahap=TA', kaprodi, 'PUT', scheduleInput(1, 2)), 200);
      expect(await review(b), 200);
      expect(await review(b, secondReviewer), 200);
      expect(await adminChange(b.id, 'keputusan', {
        status: 'ACC'
      }), 200);
      const detail = expect(await su(b.id), 200).item;
      expect(await req(SUPERVISORS + '/' + b.id + '/draf?tahap=TA', kaprodi, 'PUT', {
        dosen_id: completionMentor.profileId,
        snapshot: detail.draf_pembimbing.snapshot
      }), 200);
      expect(await req(SUPERVISORS + '/jadwal/' + b.periode_akademik_id + '?tahap=TA', kaprodi, 'PUT', scheduleInput(-1, 1)), 200);
      const pending = expect(await su(b.id, '/wariskan-ulang', {}), 200);
      assert.equal(pending.reason_code, 'SUPERVISOR_DRAFT_PENDING');
      assert.equal((await mentors(b.id)).length, 0);
    });
    await t.test('H15: corrupt source fails closed; eligible-source exception retains manual quota', async () => {
      const a = await preparedTarget('U');
      expect(await review(a), 200);
      expect(await review(a, secondReviewer), 200);
      await db.dosen.update({
        where: {
          id: completionMentor.profileId
        },
        data: {
          status_data: 'NONAKTIF'
        }
      });
      try {
        expect(await adminChange(a.id, 'keputusan', {
          status: 'ACC'
        }), 200);
        const detail = expect(await su(a.id), 200).item;
        assert.equal(detail.status_finalisasi, 'PERLU_PENETAPAN_MANUAL');
        await db.kuotaBimbingan.deleteMany({ where: { periode_akademik_id: a.periode_akademik_id, dosen_id: newMentor.profileId } });
        const input = { dosen_id: newMentor.profileId, expected_dokumen_pengajuan_id: a.proposal.id,
          expected_versi_topik_id: a.versi_topik.id };
        expect(await su(a.id, '/tetapkan', input), 409, 'SUPERVISOR_QUOTA_EXCEEDED');
        const quotaPath = SUPERVISORS + '/kuota/' + a.periode_akademik_id + '/' + newMentor.profileId;
        expect(await req(quotaPath, kaprodi, 'PUT', { cakupan: 'TA', batas_kuota: 0 }), 200);
        expect(await su(a.id, '/tetapkan', input), 409, 'SUPERVISOR_QUOTA_EXCEEDED');
        expect(await req(quotaPath, kaprodi, 'PUT', { cakupan: 'TA', batas_kuota: 1 }), 200);
        expect(await su(a.id, '/tetapkan', {
          dosen_id: newMentor.profileId,
          expected_dokumen_pengajuan_id: a.proposal.id,
          expected_versi_topik_id: a.versi_topik.id
        }), 200);
      } finally {
        await db.dosen.update({
          where: {
            id: completionMentor.profileId
          },
          data: {
            status_data: 'AKTIF'
          }
        });
      }
      const b = await preparedTarget('V');
      expect(await review(b), 200);
      expect(await review(b, secondReviewer), 200);
      await db.penugasanDosen.update({
        where: {
          id: historicalSource.id
        },
        data: {
          berakhir_at: at(-1)
        }
      });
      try {
        expect(await adminChange(b.id, 'keputusan', {
          status: 'ACC'
        }), 200);
        const detail = expect(await su(b.id), 200).item;
        assert.equal(detail.status_finalisasi, 'BELUM_SIAP');
        assert.ok(detail.reasons.includes('PEMBIMBING_ISCP_TIDAK_DITEMUKAN'));
        assert.equal((await mentors(b.id)).length, 0);
      } finally {
        await db.penugasanDosen.update({
          where: {
            id: historicalSource.id
          },
          data: {
            berakhir_at: at(5000)
          }
        });
      }
    });
    await t.test('H13-H14: inheritance counts above zero TA/GABUNGAN limits', async () => {
      for (const [label, scope] of [['W', 'TA'], ['Q', 'GABUNGAN']]) {
        const a = await preparedTarget(label);
        expect(await req(SUPERVISORS + '/kuota/' + a.periode_akademik_id + '/' + completionMentor.profileId, kaprodi, 'PUT', {
          cakupan: scope,
          batas_kuota: 0
        }), 200);
        expect(await review(a), 200);
        expect(await review(a, secondReviewer), 200);
        expect(await adminChange(a.id, 'keputusan', {
          status: 'ACC'
        }), 200);
        const load = await semesterQuota(db, 'PEMBIMBING', a.periode_akademik_id, completionMentor.profileId, 'TA');
        assert.equal(load.terpakai, 1);
        assert.equal(load.sisa, 0);
        assert.equal((await mentors(a.id)).length, 1);
      }
    });

    await t.test('H01-H06-H07: source status, Prodi scope and terminal administrative rejection', async () => {
      const a = await preparedTarget('D');
      const extraProdi = await db.programStudi.create({ data: {
        kode_prodi: 'TA' + tag, nama_prodi: 'Fixture Prodi TA', jenjang: 'S1',
        nama_fakultas: 'Fixture', nama_perguruan_tinggi: 'Fixture',
      } });
      try { expect(await req(ADMIN, admin), 403, 'PRODI_SCOPE_UNAVAILABLE'); }
      finally { await db.programStudi.delete({ where: { id: extraProdi.id } }); }
      expect(await adminChange(a.id, 'keputusan', { status: 'TIDAK_ACC', catatan: 'Syarat TA belum terpenuhi.' }), 200);
      expect(await review(a), 409, 'APPLICATION_LOCKED');
      assert.equal((await mentors(a.id)).length, 0);
      const history = expect(await req(ROOT + '/' + a.id + '/riwayat', owner), 200);
      assert.ok(history.riwayat_status.some(row => row.status_sesudah === 'TIDAK_ACC'));
      await db.pengajuan.update({ where: { id: original.id }, data: { status_pengerjaan: null } });
      try {
        const eligibility = expect(await req(ELIGIBILITY, owner), 200);
        assert.equal(eligibility.basic_prerequisite_met, false);
      } finally { await db.pengajuan.update({ where: { id: original.id }, data: { status_pengerjaan: 'SELESAI' } }); }
    });


    await t.test('H09-H10: quota blocks publication atomically and ending a pending reviewer reconciles readiness', async () => {
      const a = await preparedTarget('E');
      const quota = WORKSPACE + '/kuota/' + a.periode_akademik_id + '/' + replacementReviewer.profileId;
      expect(await req(quota, kaprodi, 'PUT', { cakupan: 'TA', batas_kuota: 0 }), 200);
      const detail = expect(await ws('/' + a.id), 200).item;
      const saved = expect(await ws('/' + a.id + '/draf', kaprodi, 'PUT', {
        snapshot: detail.draf_reviewer.snapshot, dosen_ids: [replacementReviewer.profileId],
      }), 200);
      expect(await ws('/tetapkan', kaprodi, 'POST', {
        items: [{ id: a.id, snapshot: saved.snapshot }], alasan: 'Perubahan pemeriksa.',
      }), 409);
      assert.equal(await db.penugasanDosen.count({ where: { pengajuan_id: a.id, jenis_penugasan: 'REVIEWER', status_penugasan: 'AKTIF' } }), 2);
      expect(await adminChange(a.id, 'keputusan', { status: 'ACC' }), 200);
      expect(await review(a), 200);
      assert.equal((await mentors(a.id)).length, 0);
      const assignment = await db.penugasanDosen.findFirstOrThrow({ where: {
        pengajuan_id: a.id, dosen_id: secondReviewer.profileId, jenis_penugasan: 'REVIEWER', status_penugasan: 'AKTIF',
      } });
      expect(await ws('/penugasan/' + assignment.id, kaprodi, 'PATCH', { alasan: 'Penyesuaian pemeriksa.' }), 200);
      assert.equal((await mentors(a.id)).length, 1);
    });

    await t.test('H25: cohort P1/P2/P3 through official assignment, guidance and completion engines', async () => {
      const kpStage = await getStage('KP', 1);
      const kpType = await documentType('PROPOSAL_KP');
      const iscpType = await documentType('PROPOSAL_ISCP');
      const p1 = await makePeriod('X', 'GANJIL'),
        p2 = await makePeriod('Y', 'GENAP'),
        p3 = await makePeriod('Z', 'GANJIL');
      for (const [period, limit] of [[p1, 10], [p2, 15], [p3, 12]]) {
        await db.kuotaBimbingan.deleteMany({
          where: {
            periode_akademik_id: period,
            dosen_id: completionMentor.profileId
          }
        });
        expect(await req(SUPERVISORS + '/kuota/' + period + '/' + completionMentor.profileId, kaprodi, 'PUT', {
          cakupan: 'KP',
          batas_kuota: limit
        }), 200);
        for (const stage of ['KP', 'ISCP', 'TA']) {
          const stageId = {
            KP: kpStage,
            ISCP: iscp,
            TA: ta
          }[stage];
          await db.jadwalProses.upsert({
            where: {
              periode_akademik_id_tahap_akademik_id_jenis_proses: {
                periode_akademik_id: period,
                tahap_akademik_id: stageId,
                jenis_proses: 'DISPOSISI_PEMBIMBING'
              }
            },
            create: {
              periode_akademik_id: period,
              tahap_akademik_id: stageId,
              jenis_proses: 'DISPOSISI_PEMBIMBING',
              ...scheduleInput(-1, 1),
              dibuat_oleh_user_id: kaprodi.id
            },
            update: scheduleInput(-1, 1)
          });
          expect(await req(WORKSPACE + '/jadwal/' + period + '?tahap=' + stage, kaprodi, 'PUT', scheduleInput(-1, 1)), 200);
          if (stage !== 'TA') expect(await req('/api/admin-prodi/konfigurasi/aturan-penyelesaian', admin, 'POST', {
            tahap_akademik_id: stageId,
            periode_akademik_id: period,
            minimal_bimbingan: 1
          }), 201);
        }
        for (const [stageId, type] of [[iscp, iscpType], [ta, proposalType]]) {
          expect(await req(RULES, admin, 'POST', {
            ...rule(period, 'LANJUT', type),
            tahap_akademik_id: stageId
          }), 201);
        }
      }
      async function finishStage(actor, applicationId, stage) {
        const path = '/api/pengajuan/' + applicationId + '/bimbingan';
        // Dedicated ISCP routing preserves its original contract.
        const studentPath = stage === 'ISCP' ? '/api/mahasiswa/pengajuan-iscp/' + applicationId + '/bimbingan' : path;
        const session = expect(await req(studentPath, actor, 'POST', {
          jenis_bimbingan: 'ONLINE'
        }), 201);
        expect(await req(studentPath + '/' + session.id + '/kirim', actor, 'POST', {
          ringkasan: 'Cohort tervalidasi.'
        }), 200);
        const supervisorPath = '/api/pembimbing/' + (stage === 'KP' ? 'bimbingan' : 'bimbingan-' + stage.toLowerCase());
        expect(await req(supervisorPath + '/' + session.id + '/keputusan', completionMentor, 'POST', {
          hasil: 'TERVALIDASI',
          expected_versi_pengiriman: 1
        }), 200);
        if (stage === 'TA') await db.bimbingan.createMany({ data: Array.from({ length: 9 }, () => ({
          pengajuan_id: applicationId, jenis_bimbingan: 'ONLINE', status_bimbingan: 'TERVALIDASI', versi_pengiriman_terakhir: 1,
        })) });
        expect(await req('/api/pembimbing/penyelesaian-' + stage.toLowerCase() + '/' + applicationId + '/acc', completionMentor, 'POST', {}), 201);
      }
      async function kpApplicant(actor, period) {
        await db.verifikasiDataDiri.create({
          data: {
            mahasiswa_id: actor.profileId,
            status_verifikasi: 'TERVERIFIKASI',
            diverifikasi_at: new Date()
          }
        });
        const topic = await db.topikPenelitian.create({
          data: {
            mahasiswa_id: actor.profileId,
            tema_penelitian_id: theme.id
          }
        });
        const version = await db.versiTopik.create({
          data: {
            topik_penelitian_id: topic.id,
            nomor_versi: 1,
            judul_penelitian: 'Cohort KP',
            objek_penelitian: 'Sistem',
            lokasi_penelitian: 'Prodi'
          }
        });
        // Baseline fixture starts after administrative approval. All assignments,
        // reviews, guidance, and completion below use the production HTTP engines.
        const app = await db.pengajuan.create({
          data: {
            mahasiswa_id: actor.profileId,
            tahap_akademik_id: kpStage,
            periode_akademik_id: period,
            jenis_pengajuan: 'REGULER',
            pilihan_topik: 'BARU',
            status_pengajuan: 'ACC',
            diajukan_at: new Date(),
            diputuskan_at: new Date(),
            diputuskan_oleh_user_id: admin.id,
            topik_penelitian_id: topic.id,
            versi_topik_id: version.id,
            status_pemeriksaan_berkas: 'OK_LENGKAP',
            status_pemeriksaan_akademik: 'OK_LENGKAP'
          }
        });
        const requirement = await db.persyaratanPengajuan.upsert({
          where: {
            periode_akademik_id_tahap_akademik_id_jenis_pengajuan_pilihan_topik_jenis_dokumen_id: {
              periode_akademik_id: period,
              tahap_akademik_id: kpStage,
              jenis_pengajuan: 'REGULER',
              pilihan_topik: 'BARU',
              jenis_dokumen_id: kpType
            }
          },
          create: {
            ...rule(period, 'BARU', kpType),
            tahap_akademik_id: kpStage
          },
          update: {}
        });
        const kpStorageKey = 'pengajuan/' + randomUUID() + '.pdf';
        await writePrivateDocument(kpStorageKey, bytes);
        const doc = await db.dokumen.create({
          data: {
            diunggah_oleh_user_id: actor.id,
            nama_file_asli: 'kp.pdf',
            storage_key: kpStorageKey,
            mime_type: 'application/pdf',
            ukuran_bytes: BigInt(bytes.length),
            checksum_sha256: createHash('sha256').update(bytes).digest('hex')
          }
        });
        const proposal = await db.dokumenPengajuan.create({
          data: {
            pengajuan_id: app.id,
            persyaratan_pengajuan_id: requirement.id,
            dokumen_id: doc.id,
            status_pemeriksaan: 'OK_LENGKAP'
          }
        });
        expect(await req(WORKSPACE + '/' + app.id + '/reviewer?tahap=KP', kaprodi, 'POST', {
          dosen_ids: [reviewer.profileId]
        }), 200);
        expect(await req(REVIEW + '/pengajuan/' + app.id + '/review?tahap=KP', reviewer, 'POST', {
          hasil_review: 'LAYAK',
          expected_dokumen_pengajuan_id: proposal.id,
          expected_versi_topik_id: version.id
        }), 200);
        expect(await req('/api/kaprodi/pengajuan-kp/' + app.id + '/pembimbing', kaprodi, 'POST', {
          dosen_id: completionMentor.profileId,
          expected_dokumen_pengajuan_id: proposal.id
        }), 200);
        return {
          actor,
          kpId: app.id
        };
      }
      async function advance(member, period, stage, complete = true) {
        const root = '/api/mahasiswa/pengajuan-' + stage.toLowerCase();
        const adminRoot = '/api/admin-prodi/pengajuan-' + stage.toLowerCase();
        const a = expect(await req(root, member.actor, 'POST', {
          periode_akademik_id: period,
          pilihan_topik: 'LANJUT'
        }), 201);
        const code = stage === 'TA' ? PROPOSAL : 'PROPOSAL_ISCP';
        const document = expect(await req(root + '/' + a.id + '/dokumen', member.actor, 'POST', file({
          kode_jenis: code
        })), 201);
        expect(await req(root + '/' + a.id + '/kirim', member.actor, 'POST', {
          setuju_pernyataan: true
        }), 200);
        expect(await req(WORKSPACE + '/' + a.id + '/reviewer?tahap=' + stage, kaprodi, 'POST', {
          dosen_ids: [reviewer.profileId]
        }), 200);
        const snapshot = async () => expect(await req(adminRoot + '/' + a.id, admin), 200).snapshot;
        for (const [kind, body] of [['berkas', {
          status: 'OK_LENGKAP',
          dokumen: [{
            id: document.id,
            status: 'OK_LENGKAP'
          }]
        }], ['nilai', {
          status: 'OK_LENGKAP'
        }]]) {
          expect(await req(adminRoot + '/' + a.id + '/pemeriksaan-' + kind, admin, 'PATCH', {
            ...body,
            expected_snapshot: await snapshot()
          }), 200);
        }
        expect(await req(adminRoot + '/' + a.id + '/keputusan', admin, 'POST', {
          status: 'ACC',
          expected_snapshot: await snapshot()
        }), 200);
        expect(await req(REVIEW + '/pengajuan/' + a.id + '/review?tahap=' + stage, reviewer, 'POST', {
          hasil_review: 'LAYAK',
          expected_dokumen_pengajuan_id: document.id,
          expected_versi_topik_id: a.versi_topik.id
        }), 200);
        const [mentor] = await mentors(a.id);
        const [source] = await mentors(stage === 'TA' ? member.iscpId : member.kpId);
        assert.equal(mentor.sumber_penugasan, 'WARISAN');
        assert.equal(mentor.asal_penugasan_id, source.id);
        if (stage === 'TA') {
          const progress = expect(await req('/api/pengajuan/' + a.id + '/bimbingan/progres', member.actor), 200);
          assert.equal(progress.jumlah.tervalidasi, 0, 'Bimbingan ISCP tidak dihitung sebagai TA.');
        }
        if (complete) await finishStage(member.actor, a.id, stage);
        return a.id;
      }
      const cohort1 = [],
        cohort2 = [];
      for (let i = 0; i < 10; i++) {
        const member = await kpApplicant(await account('c1' + i, 'MAHASISWA'), p1);
        await finishStage(member.actor, member.kpId, 'KP');
        cohort1.push(member);
      }
      for (let i = 0; i < 15; i++) {
        const member = await kpApplicant(await account('c2' + i, 'MAHASISWA'), p2);
        await finishStage(member.actor, member.kpId, 'KP');
        cohort2.push(member);
      }
      for (const member of cohort1) member.iscpId = await advance(member, p2, 'ISCP');
      for (let i = 0; i < 12; i++) await kpApplicant(await account('c3' + i, 'MAHASISWA'), p3);
      for (const member of cohort2) await advance(member, p3, 'ISCP', false);
      for (const member of cohort1) await advance(member, p3, 'TA', false);
      for (const [period, kpCount, iscpCount, taCount] of [[p1, 10, 0, 0], [p2, 15, 10, 0], [p3, 12, 15, 10]]) {
        for (const [stage, count] of [['KP', kpCount], ['ISCP', iscpCount], ['TA', taCount]]) {
          const load = await semesterQuota(db, 'PEMBIMBING', period, completionMentor.profileId, stage);
          assert.equal(load.terpakai, count);
          if (stage === 'KP') {
            assert.equal(load.batas_kuota, kpCount);
            assert.equal(load.sisa, 0);
          } else assert.equal(await db.kuotaBimbingan.count({
            where: {
              periode_akademik_id: period,
              dosen_id: completionMentor.profileId,
              tahap_akademik: {
                kode_tahap: stage
              }
            }
          }), 0);
        }
      }
      console.log('H25 cohort PASS P1=10/0/0, P2=15/10/0, P3=12/15/10. KP starts at approved fixture; all official assignment and subsequent lifecycle use HTTP.');
    });
  } finally {
    try {
      if (server) await new Promise(resolve => server.close(resolve));
      if (users.length) {
        const ownerScope = {
          mahasiswa: {
            user_id: {
              in: users
            }
          }
        };
        const appScope = {
          pengajuan: ownerScope
        };
        await db.riwayatReview.deleteMany({
          where: {
            review_proposal: {
              penugasan_dosen: appScope
            }
          }
        });
        await db.reviewProposal.deleteMany({
          where: {
            penugasan_dosen: appScope
          }
        });
        await db.drafPenugasanDosen.deleteMany({
          where: appScope
        });
        await db.penugasanDosen.deleteMany({
          where: appScope
        });
        await db.riwayatStatusPengajuan.deleteMany({
          where: appScope
        });
        await db.dokumenPengajuan.deleteMany({
          where: {
            pengajuan: {
              ...ownerScope,
              tahap_akademik: {
                kode_tahap: 'TA'
              }
            }
          }
        });
        await db.dokumenPengajuan.deleteMany({
          where: appScope
        });
        await db.lampiranBimbingan.deleteMany({
          where: {
            riwayat_bimbingan: {
              bimbingan: appScope
            }
          }
        });
        await db.riwayatBimbingan.deleteMany({
          where: {
            bimbingan: appScope
          }
        });
        await db.bimbingan.deleteMany({
          where: appScope
        });
        await db.penyelesaianTahap.deleteMany({
          where: appScope
        });
        await db.pengajuan.deleteMany({
          where: {
            ...ownerScope,
            tahap_akademik: {
              kode_tahap: 'TA'
            }
          }
        });
        await db.pengajuan.deleteMany({
          where: ownerScope
        });
        await db.versiTopik.deleteMany({
          where: {
            topik_penelitian: ownerScope
          }
        });
        await db.topikPenelitian.deleteMany({
          where: ownerScope
        });
        if (theme) await db.temaPenelitian.delete({
          where: {
            id: theme.id
          }
        });
        await db.dokumen.deleteMany({
          where: {
            diunggah_oleh_user_id: {
              in: users
            }
          }
        });
        await db.auditLog.deleteMany({
          where: {
            aktor_user_id: {
              in: users
            }
          }
        });
        const periodScope = {
          periode_akademik_id: {
            in: periods
          }
        };
        await db.kuotaBimbingan.deleteMany({
          where: periodScope
        });
        await db.kuotaReviewer.deleteMany({
          where: periodScope
        });
        await db.persyaratanPengajuan.deleteMany({
          where: periodScope
        });
        await db.aturanPenyelesaianTahap.deleteMany({
          where: periodScope
        });
        await db.jadwalProses.deleteMany({
          where: periodScope
        });
        await db.jenisDokumen.deleteMany({
          where: {
            id: {
              in: types
            }
          }
        });
        await db.periodeAkademik.deleteMany({
          where: {
            id: {
              in: periods
            }
          }
        });
        await db.tahapAkademik.deleteMany({
          where: {
            id: {
              in: stages
            }
          }
        });
        const userScope = {
          user_id: {
            in: users
          }
        };
        await db.authSession.deleteMany({
          where: userScope
        });
        await db.userRole.deleteMany({
          where: userScope
        });
        await db.verifikasiDataDiri.deleteMany({
          where: ownerScope
        });
        await db.mahasiswa.deleteMany({
          where: userScope
        });
        await db.dosen.deleteMany({
          where: userScope
        });
        const fixtureNotices = {
          dibuat_oleh_user_id: {
            in: users
          }
        };
        await db.notifikasiPenerima.deleteMany({
          where: {
            OR: [{
              penerima_user_id: {
                in: users
              }
            }, {
              notifikasi: fixtureNotices
            }]
          }
        });
        await db.notifikasi.deleteMany({
          where: fixtureNotices
        });
        await db.user.deleteMany({
          where: {
            id: {
              in: users
            }
          }
        });
      }
    } finally {
      await db.$disconnect();
      await rm(storage, {
        recursive: true,
        force: true
      });
      for (const [key, oldValue] of previousEnv) {
        if (oldValue === undefined) delete process.env[key];else process.env[key] = oldValue;
      }
    }
  }
});
