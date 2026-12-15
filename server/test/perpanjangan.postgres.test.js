import 'dotenv/config';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/security/jwt.js';
import { resolveExtensionEligibility } from '../src/services/perpanjangan.service.js';
import { scheduleStatus } from '../src/services/konfigurasi-akademik.service.js';
import { decideExtension } from '../src/services/perpanjangan-kaprodi.service.js';
import { writePrivateDocument } from '../src/services/data-diri.service.js';
import { isSupabaseStorageConfigured } from '../src/services/supabase-storage.service.js';

const DATABASE = 'sipkita_test_kp_d1_spp_20261105070147_1066f27b';
const CONFIG = '/api/admin-prodi/konfigurasi';
const EXTENSIONS = '/api/mahasiswa/perpanjangan';

function pdf(note) {
  let content = '%PDF-1.4\n';
  const offsets = [0];
  const stream = `% ${note}`;
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Contents 4 0 R >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(content));
    content += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  return Buffer.from(`${content}xref\n0 5\n0000000000 65535 f \n${offsets.slice(1).map((offset) =>
    `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${Buffer.byteLength(content)}\n%%EOF\n`);
}

test('Konfigurasi, kelayakan, dan pengajuan perpanjangan melalui HTTP dan PostgreSQL TEST',
  { skip: process.env.SIPKITA_EXTENSION_REAL_DB !== '1' }, async (t) => {
    const url = new URL(process.env.DATABASE_URL);
    assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
    url.pathname = `/${DATABASE}`;
    url.searchParams.delete('schema');
    const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
    const fixtures = [];
    const tag = randomBytes(6).toString('hex');
    const previousSecret = process.env.JWT_ACCESS_SECRET_BASE64;
    const previousStorage = process.env.SIPKITA_PRIVATE_STORAGE_DIR;
    let storage;
    let server;

    async function create(model, data) {
      const row = await prisma[model].create({ data });
      fixtures.push(() => prisma[model].delete({ where: { id: row.id } }));
      return row;
    }

    async function createActor(code, suffix) {
      const role = await prisma.role.findUnique({ where: { kode_peran: code } }) ??
        await create('role', { kode_peran: code, nama_peran: code });
      const user = await create('user', { login_id: `extension-${tag}-${suffix}`,
        email: `extension-${tag}-${suffix}@example.invalid`, password_hash: randomBytes(32).toString('hex') });
      const where = { user_id: user.id, role_id: role.id };
      await prisma.userRole.create({ data: where });
      fixtures.push(() => prisma.userRole.deleteMany({ where }));
      const session = await create('authSession', { id: randomUUID(), user_id: user.id,
        active_role_id: role.id, expires_at: new Date(Date.now() + 3600000) });
      fixtures.push(async () => {
        const outgoing = await prisma.notifikasi.findMany({ where: { dibuat_oleh_user_id: user.id }, select: { id: true } });
        await prisma.notifikasiPenerima.deleteMany({ where: { OR: [{ penerima_user_id: user.id },
          { notifikasi_id: { in: outgoing.map(({ id }) => id) } }] } });
        await prisma.notifikasi.deleteMany({ where: { dibuat_oleh_user_id: user.id } });
        await prisma.auditLog.deleteMany({ where: { aktor_user_id: user.id } });
      });
      const { token } = await signAccessToken(user.id, session.id, code, 0);
      return { user, token };
    }

    async function request(path, token, method = 'GET', body) {
      const multipart = body instanceof FormData;
      const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method,
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body === undefined || multipart ? {} : { 'Content-Type': 'application/json' }) },
        body: body === undefined || multipart ? body : JSON.stringify(body) });
      return response;
    }

    async function api(...args) {
      const response = await request(...args);
      return { status: response.status, body: await response.json() };
    }

    try {
      const [{ name }] = await prisma.$queryRaw`SELECT current_database() AS name`;
      assert.equal(name, DATABASE);
      assert.equal(isSupabaseStorageConfigured(), false, 'Storage pengujian harus lokal.');
      storage = await mkdtemp(join(tmpdir(), 'sipkita-extension-'));
      process.env.SIPKITA_PRIVATE_STORAGE_DIR = storage;
      const prodis = await prisma.programStudi.findMany({ take: 2 });
      assert.ok(prodis.length <= 1);
      const prodi = prodis[0] ?? await create('programStudi', { kode_prodi: 'TEST_EXT',
        nama_prodi: 'Test Extension', jenjang: 'S1', nama_fakultas: 'Test', nama_perguruan_tinggi: 'Test' });
      async function prepareStage(code, name, order) {
        const stage = await prisma.tahapAkademik.findUnique({ where: { kode_tahap: code } }) ??
          await create('tahapAkademik', { kode_tahap: code, nama_tahap: name, urutan: order });
        fixtures.push(() => prisma.tahapAkademik.update({ where: { id: stage.id }, data: {
          maks_perpanjangan: stage.maks_perpanjangan, is_aktif: stage.is_aktif, updated_at: stage.updated_at,
        } }));
        await prisma.tahapAkademik.update({ where: { id: stage.id }, data: { is_aktif: true } });
        return stage;
      }
      const kp = await prepareStage('KP', 'Kerja Praktik', 1);
      const iscp = await prepareStage('ISCP', 'Capstone Project', 2);
      const ta = await prepareStage('TA', 'Tugas Akhir', 3);
      process.env.JWT_ACCESS_SECRET_BASE64 = randomBytes(32).toString('base64url');
      const admin = await createActor('ADMIN_PRODI', 'admin');
      const studentActor = await createActor('MAHASISWA', 'student');
      const otherActor = await createActor('MAHASISWA', 'other');
      const [student, other] = await Promise.all([studentActor, otherActor].map((actor, index) =>
        create('mahasiswa', { user_id: actor.user.id, program_studi_id: prodi.id,
          nim: `EX${tag}${index}`, nama_lengkap: 'Mahasiswa Uji Perpanjangan', tanggal_lahir: new Date('2000-01-01') })));
      async function period(schoolYear, term, start, end, status = 'AKTIF') {
        return create('periodeAkademik', { tahun_ajaran: schoolYear, semester: term,
          tanggal_mulai: new Date(start), tanggal_selesai: new Date(end), status_periode: status });
      }
      const now = new Date();
      const dateFromToday = (days) => new Date(now.getTime() + days * 86400000).toISOString().slice(0, 10);
      const previous = await period('2180/2181', 'GANJIL', dateFromToday(-90), dateFromToday(-61), 'NONAKTIF');
      const target = await period('2180/2181', 'GENAP', dateFromToday(-60), dateFromToday(-32));
      const following = await period('2181/2182', 'GANJIL', dateFromToday(-30), dateFromToday(29));
      const start = new Date(now.getTime() - 60000);
      const end = new Date(now.getTime() + 3600000);
      async function schedule(periodId, stageId, type) {
        return create('jadwalProses', { periode_akademik_id: periodId, tahap_akademik_id: stageId,
          jenis_proses: type, tanggal_buka: start, tanggal_tutup: end, dibuat_oleh_user_id: admin.user.id });
      }
      await schedule(target.id, kp.id, 'PENGAJUAN_REGULER');
      await schedule(following.id, kp.id, 'PENGAJUAN_PERPANJANGAN');
      const proposal = await prisma.jenisDokumen.findUnique({ where: { kode_jenis: 'PROPOSAL_KP' } }) ??
        await create('jenisDokumen', { kode_jenis: 'PROPOSAL_KP', nama_jenis: 'Proposal KP',
          kategori_dokumen: 'PENGAJUAN', format_diizinkan: ['pdf'], maks_ukuran_mb: 10 });
      const supporting = await create('jenisDokumen', { kode_jenis: `EXT_${tag.toUpperCase()}`,
        nama_jenis: 'Dokumen administrasi perpanjangan uji', kategori_dokumen: 'PENGAJUAN',
        format_diizinkan: ['pdf'], maks_ukuran_mb: 5 });
      const researchTheme = await create('temaPenelitian', { kode_tema: `EXT_${tag.toUpperCase()}`,
        nama_tema: `Tema Perpanjangan ${tag}` });
      const topic = await create('topikPenelitian', { mahasiswa_id: student.id, tema_penelitian_id: researchTheme.id });
      const version = await create('versiTopik', { topik_penelitian_id: topic.id, nomor_versi: 1,
        judul_penelitian: 'Topik Asal Perpanjangan', objek_penelitian: 'Objek awal' });

      function requirement(periodId, type, choice = 'BARU', kind = 'PERPANJANGAN') {
        return { periode_akademik_id: periodId, tahap_akademik_id: kp.id, jenis_pengajuan: kind,
          pilihan_topik: choice, jenis_dokumen_id: type.id, is_wajib: true,
          boleh_gunakan_dokumen_sebelumnya: false, urutan_tampil: 1 };
      }
      const historicalRule = await create('persyaratanPengajuan', requirement(previous.id, proposal, 'BARU', 'REGULER'));
      const source = await create('pengajuan', { mahasiswa_id: student.id, tahap_akademik_id: kp.id,
        periode_akademik_id: previous.id, jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU', status_pengajuan: 'ACC',
        topik_penelitian_id: topic.id, versi_topik_id: version.id });
      const historicBytes = pdf('historic proposal');
      const storedFile = await create('dokumen', { diunggah_oleh_user_id: studentActor.user.id,
        nama_file_asli: 'proposal.pdf', storage_key: `pengajuan/${randomUUID()}.pdf`, mime_type: 'application/pdf',
        ukuran_bytes: BigInt(historicBytes.length), checksum_sha256: createHash('sha256').update(historicBytes).digest('hex') });
      await writePrivateDocument(storedFile.storage_key, historicBytes);
      const historicalProposal = await create('dokumenPengajuan', { pengajuan_id: source.id,
        persyaratan_pengajuan_id: historicalRule.id, dokumen_id: storedFile.id });
      server = createApp({ prisma, mailService: {} }).listen(0, '127.0.0.1');
      await new Promise((resolve) => server.once('listening', resolve));

      const eligibilityPath = `${EXTENSIONS}/eligibility?stage=KP`;
      const eligibility = async () => {
        const result = await api(eligibilityPath, studentActor.token);
        assert.equal(result.status, 200, JSON.stringify(result.body));
        return result.body.data;
      };
      const firstReason = async () => (await eligibility()).reasons[0]?.code;
      const limitPath = `${CONFIG}/tahap-akademik/${kp.id}`;
      const setLimit = (value) => api(limitPath, admin.token, 'PATCH', { maks_perpanjangan: value });
      const requirementsPath = `${CONFIG}/persyaratan-pengajuan`;
      async function addRequirement(input) {
        const result = await api(requirementsPath, admin.token, 'POST', input);
        if (result.status === 201) {
          fixtures.push(() => prisma.persyaratanPengajuan.delete({ where: { id: result.body.data.id } }));
        }
        return result;
      }
      function createAttempt(status, periodId = target.id, prerequisite = source.id) {
        return create('pengajuan', { mahasiswa_id: student.id, tahap_akademik_id: kp.id,
          periode_akademik_id: periodId, jenis_pengajuan: 'PERPANJANGAN', pilihan_topik: 'BARU',
          pengajuan_sebelumnya_id: prerequisite, status_pengajuan: status });
      }

      function rememberDraft(result, choice) {
        if (result.status === 201) {
          const id = result.body.data.id;
          fixtures.push(async () => {
            const captured = await prisma.pengajuan.findUniqueOrThrow({ where: { id }, select: { topik_penelitian_id: true } });
            const documents = await prisma.dokumenPengajuan.findMany({ where: { pengajuan_id: id, sumber_dokumen: 'UNGGAH_BARU' },
              select: { dokumen_id: true } });
            const reviewScope = { review_proposal: { penugasan_dosen: { pengajuan_id: id } } };
            const sheets = await prisma.riwayatReview.findMany({ where: reviewScope, select: { lembar_review_dokumen_id: true } });
            await prisma.riwayatReview.deleteMany({ where: reviewScope });
            await prisma.reviewProposal.deleteMany({ where: { penugasan_dosen: { pengajuan_id: id } } });
            await prisma.penugasanDosen.deleteMany({ where: { pengajuan_id: id } });
            await prisma.riwayatStatusPengajuan.deleteMany({ where: { pengajuan_id: id } });
            await prisma.dokumenPengajuan.deleteMany({ where: { pengajuan_id: id } });
            await prisma.pengajuan.delete({ where: { id } });
            if (documents.length) await prisma.dokumen.deleteMany({ where: { id: { in: documents.map((item) => item.dokumen_id) } } });
            const sheetIds = sheets.map((item) => item.lembar_review_dokumen_id).filter(Number.isInteger);
            if (sheetIds.length) await prisma.dokumen.deleteMany({ where: { id: { in: sheetIds } } });
            if (choice === 'BARU') {
              await prisma.versiTopik.deleteMany({ where: { topik_penelitian_id: captured.topik_penelitian_id } });
              await prisma.topikPenelitian.delete({ where: { id: captured.topik_penelitian_id } });
            }
          });
        }
        return result;
      }

      async function postDraft(actor, previousApplicationId, research, choice = 'BARU') {
        const result = await api(EXTENSIONS, actor.token, 'POST', { previousApplicationId, topicChoice: choice,
          ...(research && { research }) });
        return rememberDraft(result, choice);
      }

      function upload(actor, id, ruleId, bytes) {
        const form = new FormData();
        form.set('requirementId', String(ruleId));
        form.set('file', new Blob([bytes], { type: 'application/pdf' }), 'uji.pdf');
        return api(`${EXTENSIONS}/${id}/documents`, actor.token, 'POST', form);
      }

      const submit = (actor, id, body = { declarationAccepted: true }) => api(`${EXTENSIONS}/${id}/submit`, actor.token, 'POST', body);
      const detail = (actor, id) => api(`${EXTENSIONS}/${id}`, actor.token);
      const research = (title) => ({ themeId: researchTheme.id, title, object: 'Objek uji' });

      await t.test('role, ownership, input, null, nol, dan jadwal target eksak', async () => {
        assert.equal((await api(eligibilityPath)).status, 401);
        assert.equal((await api(eligibilityPath, admin.token)).status, 403);
        assert.equal((await api(`${eligibilityPath}&targetPeriodId=${following.id}`, studentActor.token)).status, 400);
        assert.equal((await api(`${EXTENSIONS}/requirements?stage=KP&topicChoice=INVALID`, studentActor.token)).status, 400);
        assert.equal((await api(eligibilityPath, otherActor.token)).body.data.previousApplicationId, null);
        assert.equal((await api(limitPath, studentActor.token, 'PATCH', { maks_perpanjangan: 1 })).status, 403);
        assert.equal((await setLimit(-1)).status, 400);
        assert.equal((await setLimit(32768)).status, 400);
        assert.equal((await api(`${CONFIG}/tahap-akademik/2147483647`, admin.token, 'PATCH',
          { maks_perpanjangan: 1 })).status, 404);
        assert.equal((await setLimit(null)).status, 200);
        assert.equal(await firstReason(), 'EXTENSION_LIMIT_NOT_CONFIGURED');
        assert.equal((await setLimit(0)).body.data.maks_perpanjangan, 0);
        assert.equal(await firstReason(), 'EXTENSION_DISABLED');
        assert.equal((await setLimit(2)).body.data.maks_perpanjangan, 2);
        const evaluation = await eligibility();
        assert.equal(evaluation.targetPeriodId, target.id);
        assert.equal(evaluation.reasons[0].code, 'REQUIREMENTS_NOT_CONFIGURED');
        assert.equal(evaluation.canViewSchedule, false);
        assert.equal(evaluation.schedule, null);
      });

      await t.test('paket LANJUT dan BARU, proteksi proposal, serta jadwal WIB', async () => {
        assert.equal(await firstReason(), 'REQUIREMENTS_NOT_CONFIGURED');
        const newPackage = requirement(target.id, proposal);
        assert.equal((await addRequirement({ ...newPackage, pilihan_topik: 'LANJUT' })).status, 409);
        assert.equal((await addRequirement({ ...newPackage, is_wajib: false })).status, 409);
        assert.equal((await addRequirement({ ...newPackage, boleh_gunakan_dokumen_sebelumnya: true })).status, 409);
        const createdNew = await addRequirement(newPackage);
        assert.equal(createdNew.status, 201, JSON.stringify(createdNew.body));
        assert.equal((await addRequirement(newPackage)).body.error.code, 'DUPLICATE_CONFIGURATION');
        assert.equal((await api(`${requirementsPath}/${createdNew.body.data.id}`, admin.token, 'PATCH',
          { is_aktif: false })).body.error.code, 'EXTENSION_DOCUMENT_POLICY');
        const withoutSchedule = await eligibility();
        assert.equal(withoutSchedule.reasons[0].code, 'JADWAL_BELUM_DIKONFIGURASI');
        assert.equal(withoutSchedule.canViewSchedule, true);
        const extensionSchedule = await schedule(target.id, kp.id, 'PENGAJUAN_PERPANJANGAN');
        assert.deepEqual((await eligibility()).allowedTopicChoices, ['BARU']);
        assert.equal((await addRequirement(requirement(target.id, supporting, 'LANJUT'))).status, 201);
        const filters = `periode=${target.id}&jenis_pengajuan=PERPANJANGAN&pilihan_topik=LANJUT&page=1&limit=1`;
        assert.equal((await api(`${requirementsPath}?${filters}`, admin.token)).body.data.pagination.total_items, 1);
        const evaluation = await eligibility();
        assert.equal(evaluation.extensionCount, 0);
        assert.equal(evaluation.nextExtensionNumber, 1);
        assert.equal(evaluation.previousApplicationId, source.id);
        assert.deepEqual(evaluation.allowedTopicChoices, ['LANJUT', 'BARU']);
        assert.equal(evaluation.previousTopic.title, version.judul_penelitian);
        assert.equal(evaluation.previousProposal.id, historicalProposal.id);
        assert.ok(!JSON.stringify(evaluation).includes(storedFile.storage_key));
        assert.match(evaluation.schedule.tanggal_tutup, /\+07:00$/);
        const result = await api(`${EXTENSIONS}/requirements?stage=KP&topicChoice=LANJUT`, studentActor.token);
        assert.equal(result.status, 200);
        assert.equal(result.body.data.requirements[0].jenis_dokumen.id, supporting.id);
        assert.equal(result.body.data.previousProposal.id, historicalProposal.id);
        for (const moment of [start, end]) {
          const { data } = await resolveExtensionEligibility(prisma, studentActor.user.id, 'KP', moment);
          assert.equal(data.eligible, true);
        }
        const closed = await resolveExtensionEligibility(prisma, studentActor.user.id, 'KP', new Date(end.getTime() + 1));
        assert.equal(closed.data.reasons[0].code, 'JADWAL_DITUTUP');
        await prisma.jadwalProses.update({ where: { id: extensionSchedule.id }, data: { is_aktif: false } });
        assert.equal(await firstReason(), 'JADWAL_NONAKTIF');
        await prisma.jadwalProses.update({ where: { id: extensionSchedule.id }, data: { is_aktif: true } });
      });

      await t.test('Semester tujuan belum mulai: konfigurasi, kelayakan, draf, unggah, dan kirim terkunci', async () => {
        const scheduleWhere = { periode_akademik_id: target.id, tahap_akademik_id: kp.id,
          jenis_proses: 'PENGAJUAN_PERPANJANGAN' };
        const registration = await prisma.jadwalProses.findFirstOrThrow({ where: scheduleWhere });
        const futurePeriod = { tanggal_mulai: new Date(dateFromToday(3)), tanggal_selesai: new Date(dateFromToday(30)) };
        const semesterOpening = new Date(dateFromToday(3) + 'T00:00:00+07:00');
        const futureClosing = new Date(dateFromToday(5) + 'T00:00:00+07:00');
        await prisma.periodeAkademik.update({ where: { id: target.id }, data: futurePeriod });
        await prisma.jadwalProses.update({ where: { id: registration.id }, data: { tanggal_tutup: futureClosing } });
        try {
          // Beri jeda antara akhir semester asal dan awal semester tujuan.
          const sourceLastDay = dateFromToday(1);
          const sourceClosing = new Date(dateFromToday(2) + 'T00:00:00+07:00');
          await prisma.periodeAkademik.update({ where: { id: previous.id },
            data: { tanggal_selesai: new Date(sourceLastDay) } });
          try {
            const beforeClosing = await resolveExtensionEligibility(prisma, studentActor.user.id, 'KP',
              new Date(sourceClosing.getTime() - 1));
            assert.equal(beforeClosing.data.reasons[0].code, 'SOURCE_PERIOD_ONGOING');
            assert.equal(beforeClosing.data.canViewSchedule, false);
            assert.equal(beforeClosing.data.targetPeriod, null);
            assert.equal(beforeClosing.data.schedule, null);

            const refused = await postDraft(studentActor, source.id, research('Masih bimbingan'));
            assert.equal(refused.status, 409);
            assert.equal(refused.body.error.code, 'SOURCE_PERIOD_ONGOING');

            const afterClosing = await resolveExtensionEligibility(prisma, studentActor.user.id, 'KP', sourceClosing);
            assert.equal(afterClosing.data.canViewSchedule, true);
            assert.equal(afterClosing.data.eligible, false);
            assert.equal(afterClosing.data.reasons[0].code, 'TARGET_PERIOD_NOT_STARTED');
          } finally {
            await prisma.periodeAkademik.update({ where: { id: previous.id },
              data: { tanggal_selesai: previous.tanggal_selesai } });
          }
          const locked = await eligibility();
          assert.equal(locked.eligible, false);
          assert.equal(locked.canViewSchedule, true);
          await setLimit(0);
          try {
            const disabled = await eligibility();
            assert.equal(disabled.reasons[0].code, 'EXTENSION_DISABLED');
            assert.equal(disabled.canViewSchedule, false);
            assert.equal(disabled.targetPeriod, null);
            assert.equal(disabled.schedule, null);
            const refused = await postDraft(studentActor, source.id, research('Batas nol'));
            assert.equal(refused.body.error.code, 'EXTENSION_DISABLED');
          } finally {
            await setLimit(2);
          }

          const rollback = new Error('Rollback snapshot penyelesaian TEST');
          await assert.rejects(prisma.$transaction(async (tx) => {
            const rule = await tx.aturanPenyelesaianTahap.create({ data: { tahap_akademik_id: kp.id,
              periode_akademik_id: previous.id, minimal_bimbingan: 1, ditetapkan_oleh_user_id: admin.user.id } });
            await tx.pengajuan.update({ where: { id: source.id }, data: { status_pengerjaan: 'SELESAI' } });
            await tx.penyelesaianTahap.create({ data: { pengajuan_id: source.id, aturan_penyelesaian_tahap_id: rule.id,
              jumlah_bimbingan_saat_acc: 1, minimal_bimbingan_saat_acc: 1,
              disetujui_oleh_user_id: admin.user.id, disetujui_at: now } });
            for (const instant of [now, semesterOpening]) {
              const { data } = await resolveExtensionEligibility(tx, studentActor.user.id, 'KP', instant);
              assert.equal(data.reasons[0].code, 'STAGE_COMPLETED');
              assert.equal(data.canViewSchedule, false);
              assert.equal(data.schedule, null);
              assert.equal(data.eligible, false);
            }
            throw rollback;
          }), (error) => error === rollback);
          assert.equal(locked.reasons[0].code, 'TARGET_PERIOD_NOT_STARTED');
          assert.deepEqual(locked.allowedTopicChoices, []);
          assert.equal(locked.schedule.is_open, false);
          assert.equal(new Date(locked.schedule.tanggal_buka).getTime(), semesterOpening.getTime());
          const result = await api(CONFIG + '/jadwal-proses/' + registration.id, admin.token, 'PATCH',
            { tanggal_buka: start.toISOString() });
          assert.equal(result.status, 400);
          assert.equal(result.body.error.code, 'EXTENSION_SCHEDULE_BEFORE_PERIOD');
          const refused = await postDraft(studentActor, source.id, research('Terlalu awal'));
          assert.equal(refused.status, 409);
          assert.equal(refused.body.error.code, 'TARGET_PERIOD_NOT_STARTED');

          const firstInstant = await resolveExtensionEligibility(prisma, studentActor.user.id, 'KP', semesterOpening);
          assert.equal(firstInstant.data.eligible, true);
          const justBefore = await resolveExtensionEligibility(prisma, studentActor.user.id, 'KP',
            new Date(semesterOpening.getTime() - 1));
          assert.equal(justBefore.data.reasons[0].code, 'TARGET_PERIOD_NOT_STARTED');
          const laterOpening = new Date(semesterOpening.getTime() + 3600000);
          const row = { ...registration, tanggal_buka: laterOpening, tanggal_tutup: futureClosing,
            periode_akademik: { ...futurePeriod, status_periode: 'AKTIF' }, tahap_akademik: { is_aktif: true } };
          assert.equal(scheduleStatus(row, semesterOpening), 'BELUM_DIBUKA');
          assert.equal(scheduleStatus(row, laterOpening), 'DIBUKA');

          const early = await createAttempt('DRAFT');
          const rule = await prisma.persyaratanPengajuan.findFirstOrThrow({ where: { ...requirement(target.id, proposal) } });
          for (const response of [
            await api(EXTENSIONS + '/' + early.id, studentActor.token, 'PATCH', { research: { title: 'Draf lama' } }),
            await upload(studentActor, early.id, rule.id, pdf('early proposal')),
            await submit(studentActor, early.id),
          ]) {
            assert.equal(response.status, 409);
            assert.equal(response.body.error.code, 'TARGET_PERIOD_NOT_STARTED');
          }
          const existing = await eligibility();
          assert.equal(existing.reasons[0].code, 'TARGET_PERIOD_NOT_STARTED');
          assert.equal(existing.existingApplicationId, early.id);
          assert.equal(existing.canViewSchedule, true);
          await prisma.pengajuan.update({ where: { id: early.id }, data: { status_pengajuan: 'TIDAK_ACC' } });
        } finally {
          await prisma.periodeAkademik.update({ where: { id: target.id }, data: {
            tanggal_mulai: target.tanggal_mulai, tanggal_selesai: target.tanggal_selesai,
          } });
          await prisma.jadwalProses.update({ where: { id: registration.id }, data: { tanggal_tutup: registration.tanggal_tutup } });
        }
      });

      await t.test('LANJUT: dokumen privat, reuse, perbaikan setelah jadwal tutup, dan percobaan baru', async () => {
        const rule = await prisma.persyaratanPengajuan.findFirstOrThrow({ where: {
          periode_akademik_id: target.id, tahap_akademik_id: kp.id, jenis_pengajuan: 'PERPANJANGAN', pilihan_topik: 'LANJUT',
        } });
        const editableRule = await api(`${requirementsPath}/${rule.id}`, admin.token, 'PATCH',
          { boleh_gunakan_dokumen_sebelumnya: true });
        assert.equal(editableRule.status, 200, JSON.stringify(editableRule.body));
        const optionalType = await create('jenisDokumen', { kode_jenis: `EXT_OPT_${tag.toUpperCase()}`,
          nama_jenis: 'Dokumen tambahan uji', kategori_dokumen: 'PENGAJUAN',
          format_diizinkan: ['pdf'], maks_ukuran_mb: 5 });
        const optional = await addRequirement({ ...requirement(target.id, optionalType, 'LANJUT'), is_wajib: false });
        assert.equal(optional.status, 201);
        const oldRule = await create('persyaratanPengajuan', requirement(previous.id, supporting, 'BARU', 'REGULER'));
        const previousFile = await create('dokumenPengajuan', { pengajuan_id: source.id, dokumen_id: storedFile.id,
          persyaratan_pengajuan_id: oldRule.id, status_pemeriksaan: 'OK_LENGKAP' });
        await prisma.pengajuan.update({ where: { id: source.id }, data: { status_pemeriksaan_berkas: 'OK_LENGKAP' } });
        const forbiddenDraft = await postDraft(otherActor, source.id, null, 'LANJUT');
        assert.equal(forbiddenDraft.status, 404);
        const draft = await postDraft(studentActor, source.id, null, 'LANJUT');
        assert.equal(draft.status, 201, JSON.stringify(draft.body));
        assert.equal(draft.body.data.versi_topik.id, version.id);
        assert.equal(draft.body.data.reviewRequired, false);
        const { id } = draft.body.data;
        assert.equal((await submit(studentActor, id)).body.error.code, 'DOCUMENTS_INCOMPLETE');
        assert.equal((await detail(otherActor, id)).status, 404);
        assert.equal((await detail(admin, id)).status, 403);
        assert.equal((await api(`/api/admin-prodi/pengajuan/${id}`, admin.token)).status, 404);
        assert.equal((await api(`${EXTENSIONS}/${id}`, studentActor.token, 'PATCH',
          { research: { title: 'Ubah judul LANJUT' } })).body.error.code, 'HISTORICAL_TOPIC_LOCKED');
        const ownFile = await request(`${EXTENSIONS}/${id}/documents/${historicalProposal.id}/file`, studentActor.token);
        assert.equal(ownFile.status, 200);
        assert.match(ownFile.headers.get('cache-control'), /no-store/);
        assert.deepEqual(Buffer.from(await ownFile.arrayBuffer()), historicBytes);
        assert.equal((await request(`${EXTENSIONS}/${id}/documents/${historicalProposal.id}/file`, otherActor.token)).status, 404);
        assert.equal((await request(`${EXTENSIONS}/${id}/documents/${previousFile.id}/file`, studentActor.token)).status, 404);
        const reusePath = `${EXTENSIONS}/${id}/documents`;
        const wrong = await api(reusePath, studentActor.token, 'POST', { requirementId: rule.id, sourceDocumentId: historicalProposal.id });
        assert.equal(wrong.status, 404);
        const reuseInput = { requirementId: rule.id, sourceDocumentId: previousFile.id };
        const reused = await api(reusePath, studentActor.token, 'POST', reuseInput);
        assert.equal(reused.status, 200, JSON.stringify(reused.body));
        assert.equal((await api(reusePath, studentActor.token, 'POST', reuseInput)).body.data.idempotent, true);
        const supplementary = await upload(studentActor, id, optional.body.data.id, pdf('unchanged attachment'));
        assert.equal(supplementary.status, 201, JSON.stringify(supplementary.body));
        const withoutDeclaration = await submit(studentActor, id, {});
        assert.equal(withoutDeclaration.status, 400);
        assert.equal(withoutDeclaration.body.error.code, 'DECLARATION_REQUIRED');
        const sent = await Promise.all([submit(studentActor, id), submit(studentActor, id)]);
        assert.ok(sent.every((result) => result.status === 200), JSON.stringify(sent));
        assert.deepEqual(sent.map((result) => result.body.data.idempotent).sort(), [false, true]);
        const firstSentAt = sent[0].body.data.diajukan_at;
        const sendLogs = await prisma.auditLog.findMany({ where: { aksi: 'PERPANJANGAN_KIRIM', entitas_id: BigInt(id) } });
        assert.equal(sendLogs.length, 1);
        assert.equal(sendLogs[0].data_sesudah.pernyataan_disetujui, true);
        const reviewTime = new Date();
        await prisma.pengajuan.update({ where: { id }, data: { status_pemeriksaan_berkas: 'BELUM_OK', diperiksa_berkas_at: reviewTime } });
        await prisma.dokumenPengajuan.update({ where: { id: reused.body.data.id }, data: { status_pemeriksaan: 'BELUM_OK' } });
        await prisma.dokumenPengajuan.update({ where: { id: supplementary.body.data.id }, data: { status_pemeriksaan: 'OK_LENGKAP' } });
        assert.equal((await upload(studentActor, id, optional.body.data.id, pdf('unexpected replacement'))).body.error.code,
          'DOCUMENT_LOCKED');
        const schedule = await prisma.jadwalProses.findFirstOrThrow({ where: { tahap_akademik_id: kp.id,
          periode_akademik_id: target.id, jenis_proses: 'PENGAJUAN_PERPANJANGAN' } });
        await prisma.jadwalProses.update({ where: { id: schedule.id }, data: { tanggal_tutup: new Date(Date.now() - 1000) } });
        try {
          assert.equal((await submit(studentActor, id)).body.error.code, 'DOCUMENTS_REQUIRE_CORRECTION');
          const replacement = await upload(studentActor, id, rule.id, pdf('changed attachment'));
          assert.equal(replacement.status, 201, JSON.stringify(replacement.body));
          assert.equal(replacement.body.data.nomor_versi, 2);
          const resent = await submit(studentActor, id);
          assert.equal(resent.status, 200, JSON.stringify(resent.body));
          assert.equal(resent.body.data.diajukan_at, firstSentAt);
          const current = (await detail(studentActor, id)).body.data;
          assert.equal(current.riwayat_status.length, 2);
          assert.equal(current.dokumen_pengajuan.find((doc) => doc.id === supplementary.body.data.id).status_pemeriksaan, 'OK_LENGKAP');
          assert.equal(current.dokumen_pengajuan.find((doc) => doc.id === reused.body.data.id).is_terkini, false);
          assert.ok(!JSON.stringify(current).includes('storage_key'));
          await prisma.pengajuan.update({ where: { id }, data: { status_pengajuan: 'TIDAK_ACC' } });
          assert.equal((await postDraft(studentActor, source.id, research('Pengajuan setelah jadwal tutup'))).body.error.code, 'JADWAL_DITUTUP');
        } finally {
          await prisma.jadwalProses.update({ where: { id: schedule.id }, data: { tanggal_tutup: schedule.tanggal_tutup } });
        }
        assert.equal((await eligibility()).extensionCount, 0);
      });

      await t.test('BARU: draf paralel, versi topik, dan proposal historis tidak dapat dipakai ulang', async () => {
        const sameTitle = await postDraft(studentActor, source.id, research('  TOPIK  ASAL PERPANJANGAN  '));
        assert.equal(sameTitle.body.error.code, 'HISTORICAL_TITLE_REUSED');
        const requests = await Promise.all(['Riset A', 'Riset B'].map((title) => postDraft(studentActor, source.id, research(title))));
        assert.deepEqual(requests.map((result) => result.status).sort(), [201, 409], JSON.stringify(requests));
        const created = requests.find((result) => result.status === 201).body.data;
        assert.equal(created.extensionNumber, 1);
        assert.equal(created.reviewRequired, true);
        const id = created.id;
        assert.equal((await submit(studentActor, id)).body.error.code, 'DOCUMENTS_INCOMPLETE');
        const draft = (await detail(studentActor, id)).body.data;
        assert.ok(draft.themes.some(({ id }) => id === researchTheme.id));
        const [proposalRule] = draft.requirements;
        assert.equal((await api(`${EXTENSIONS}/${id}/documents`, studentActor.token, 'POST',
          { requirementId: proposalRule.id, sourceDocumentId: historicalProposal.id })).body.error.code, 'DOCUMENT_REUSE_NOT_ALLOWED');
        const beforeFiles = await readdir(join(storage, 'pengajuan'));
        assert.equal((await upload(studentActor, id, proposalRule.id, historicBytes)).body.error.code, 'HISTORICAL_PROPOSAL_REUSED');
        assert.deepEqual(await readdir(join(storage, 'pengajuan')), beforeFiles);
        const first = await upload(studentActor, id, proposalRule.id, pdf('new research v1'));
        assert.equal(first.status, 201, JSON.stringify(first.body));
        const edit = await api(`${EXTENSIONS}/${id}`, studentActor.token, 'PATCH', { research: { title: 'Judul baru diperbaiki' } });
        assert.equal(edit.status, 200, JSON.stringify(edit.body));
        assert.notEqual(edit.body.data.versionId, created.versi_topik.id);
        assert.equal((await submit(studentActor, id)).body.error.code, 'DOCUMENTS_INCOMPLETE');
        const second = await upload(studentActor, id, proposalRule.id, pdf('new research v2'));
        assert.equal(second.status, 201, JSON.stringify(second.body));
        assert.equal(second.body.data.nomor_versi, 2);
        assert.equal((await submit(studentActor, id)).status, 200);
        assert.equal((await api(`${EXTENSIONS}?stage=KP&periode=${target.id}&status=DIAJUKAN&page=1&limit=1`,
          studentActor.token)).body.data.items[0].id, id);
        assert.equal((await api(`${EXTENSIONS}?stage=KP`, otherActor.token)).body.data.pagination.total, 0);
        assert.equal(await prisma.penugasanDosen.count({ where: { pengajuan_id: id } }), 0);
        await prisma.pengajuan.update({ where: { id }, data: { status_pengajuan: 'TIDAK_ACC' } });
      });

      await t.test('draf, pengajuan ulang, rantai ACC, dan kunci persyaratan yang dipakai', async () => {
        const rejected = await createAttempt('TIDAK_ACC');
        assert.equal((await eligibility()).eligible, true);
        assert.equal((await eligibility()).extensionCount, 0);
        const draft = await createAttempt('DRAFT');
        assert.equal(await firstReason(), 'APPLICATION_IN_PROGRESS');
        assert.equal((await eligibility()).existingApplicationId, draft.id);
        const added = await addRequirement(requirement(target.id, supporting));
        assert.equal(added.body.error.code, 'REQUIREMENT_PERIOD_IN_USE');
        const current = await prisma.persyaratanPengajuan.findFirst({ where: {
          periode_akademik_id: target.id, tahap_akademik_id: kp.id, jenis_pengajuan: 'PERPANJANGAN', pilihan_topik: 'BARU',
        } });
        const update = await api(`${requirementsPath}/${current.id}`, admin.token, 'PATCH', { petunjuk: 'Revisi aturan' });
        assert.equal(update.body.error.code, 'REQUIREMENT_LOCKED');
        assert.equal((await addRequirement(requirement(following.id, proposal))).status, 201);
        await prisma.pengajuan.update({ where: { id: draft.id }, data: { status_pengajuan: 'ACC' } });
        const second = await eligibility();
        assert.equal(second.previousApplicationId, draft.id);
        assert.equal(second.targetPeriodId, following.id);
        assert.equal(second.extensionCount, 1);
        assert.equal(second.nextExtensionNumber, 2);
        assert.deepEqual(second.allowedTopicChoices, ['BARU']);
        assert.equal((await prisma.pengajuan.findUnique({ where: { id: rejected.id } })).status_pengajuan, 'TIDAK_ACC');
        const disallowed = await api(`${EXTENSIONS}/requirements?stage=KP&topicChoice=LANJUT`, studentActor.token);
        assert.equal(disallowed.body.data.reasons[0].code, 'TOPIC_CHOICE_NOT_ALLOWED');
        assert.equal((await postDraft(studentActor, draft.id, null, 'LANJUT')).body.error.code, 'TOPIC_CHOICE_NOT_ALLOWED');
        const nextDraft = await postDraft(studentActor, draft.id, research('Topik perpanjangan kedua'));
        assert.equal(nextDraft.status, 201, JSON.stringify(nextDraft.body));
        assert.equal(nextDraft.body.data.extensionNumber, 2);
        assert.equal(nextDraft.body.data.pengajuan_sebelumnya_id, draft.id);
        await prisma.pengajuan.update({ where: { id: nextDraft.body.data.id }, data: { status_pengajuan: 'TIDAK_ACC' } });
        await setLimit(1);
        assert.equal(await firstReason(), 'EXTENSION_LIMIT_REACHED');
      });

      await t.test('prasyarat mahasiswa dan selesai melalui pengajuan perpanjangan', async () => {
        const approved = await prisma.pengajuan.findFirstOrThrow({ where: { mahasiswa_id: student.id,
          periode_akademik_id: target.id, tahap_akademik_id: kp.id, status_pengajuan: 'ACC' } });
        const iscpApplication = await create('pengajuan', { mahasiswa_id: student.id, tahap_akademik_id: iscp.id,
          periode_akademik_id: target.id, jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU', status_pengajuan: 'ACC',
          pengajuan_prasyarat_id: approved.id });
        const iscpEligibility = () => api(`${EXTENSIONS}/eligibility?stage=ISCP`, studentActor.token);
        assert.equal((await iscpEligibility()).body.data.reasons[0].code, 'PREREQUISITE_NOT_MET');
        const waitingTime = new Date(following.tanggal_mulai.getTime() - 8 * 3600000);
        const unmet = await resolveExtensionEligibility(prisma, studentActor.user.id, 'ISCP', waitingTime);
        assert.equal(unmet.data.reasons[0].code, 'PREREQUISITE_NOT_MET');
        assert.equal(unmet.data.canViewSchedule, false);
        assert.equal(unmet.data.schedule, null);
        const rule = await create('aturanPenyelesaianTahap', { tahap_akademik_id: kp.id, periode_akademik_id: target.id,
          minimal_bimbingan: 1, ditetapkan_oleh_user_id: admin.user.id });
        await prisma.pengajuan.update({ where: { id: approved.id }, data: { status_pengerjaan: 'SELESAI' } });
        assert.equal(await firstReason(), 'HISTORY_INCONSISTENT');
        await create('penyelesaianTahap', { pengajuan_id: approved.id, aturan_penyelesaian_tahap_id: rule.id,
          jumlah_bimbingan_saat_acc: 1, minimal_bimbingan_saat_acc: 1,
          disetujui_oleh_user_id: admin.user.id, disetujui_at: now });
        assert.equal(await firstReason(), 'STAGE_COMPLETED');
        const otherApplication = await create('pengajuan', { mahasiswa_id: other.id, tahap_akademik_id: kp.id,
          periode_akademik_id: previous.id, jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU', status_pengajuan: 'ACC' });
        await prisma.pengajuan.update({ where: { id: iscpApplication.id }, data: { pengajuan_prasyarat_id: otherApplication.id } });
        try {
          assert.equal((await iscpEligibility()).body.data.reasons[0].code, 'PREREQUISITE_NOT_MET');
        } finally {
          await prisma.pengajuan.update({ where: { id: iscpApplication.id }, data: { pengajuan_prasyarat_id: approved.id } });
        }
        assert.notEqual((await iscpEligibility()).body.data.reasons[0].code, 'PREREQUISITE_NOT_MET');

        async function configureNewProposal(stage, variable, periodId) {
          const code = `EXT_${stage.kode_tahap}_${tag.toUpperCase()}`;
          const oldValue = process.env[variable];
          process.env[variable] = code;
          fixtures.push(() => {
            if (oldValue === undefined) delete process.env[variable]; else process.env[variable] = oldValue;
          });
          const type = await create('jenisDokumen', { kode_jenis: code, nama_jenis: `Proposal ${stage.kode_tahap}`,
            kategori_dokumen: 'PENGAJUAN', format_diizinkan: ['pdf'], maks_ukuran_mb: 10 });
          const result = await addRequirement({ ...requirement(periodId, type), tahap_akademik_id: stage.id });
          assert.equal(result.status, 201, JSON.stringify(result.body));
          await schedule(periodId, stage.id, 'PENGAJUAN_PERPANJANGAN');
          assert.equal((await api(`${CONFIG}/tahap-akademik/${stage.id}`, admin.token, 'PATCH',
            { maks_perpanjangan: 2 })).status, 200);
          return { requirement: result.body.data, type };
        }
        const iscpConfig = await configureNewProposal(iscp, 'SIPKITA_ISCP_PROPOSAL_CODE', following.id);
        const iscpResult = (await iscpEligibility()).body.data;
        assert.equal(iscpResult.previousApplicationId, iscpApplication.id);
        assert.deepEqual(iscpResult.allowedTopicChoices, ['BARU']);
        const iscpDraft = await postDraft(studentActor, iscpApplication.id, research('Perpanjangan ISCP'));
        assert.equal(iscpDraft.status, 201, JSON.stringify(iscpDraft.body));
        assert.equal(iscpDraft.body.data.pengajuan_prasyarat_id, approved.id);
        assert.equal((await upload(studentActor, iscpDraft.body.data.id, iscpConfig.requirement.id, pdf('ISCP baru'))).status, 201);
        assert.equal((await submit(studentActor, iscpDraft.body.data.id)).status, 200);

        const completionRule = await create('aturanPenyelesaianTahap', { tahap_akademik_id: iscp.id,
          periode_akademik_id: target.id, minimal_bimbingan: 1, ditetapkan_oleh_user_id: admin.user.id });
        await prisma.pengajuan.update({ where: { id: iscpApplication.id }, data: { status_pengerjaan: 'SELESAI' } });
        await create('penyelesaianTahap', { pengajuan_id: iscpApplication.id, aturan_penyelesaian_tahap_id: completionRule.id,
          jumlah_bimbingan_saat_acc: 1, minimal_bimbingan_saat_acc: 1,
          disetujui_oleh_user_id: admin.user.id, disetujui_at: now });
        const taApplication = await create('pengajuan', { mahasiswa_id: student.id, tahap_akademik_id: ta.id,
          periode_akademik_id: target.id, jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU', status_pengajuan: 'ACC',
          pengajuan_prasyarat_id: iscpApplication.id });
        const taConfig = await configureNewProposal(ta, 'SIPKITA_TA_PROPOSAL_CODE', following.id);
        const taResult = (await api(`${EXTENSIONS}/eligibility?stage=TA`, studentActor.token)).body.data;
        assert.equal(taResult.previousApplicationId, taApplication.id);
        assert.equal(taResult.targetPeriodId, following.id);
        assert.deepEqual(taResult.allowedTopicChoices, ['BARU']);
        await schedule(following.id, ta.id, 'PENGAJUAN_REGULER');
        assert.equal((await addRequirement({ ...requirement(following.id, taConfig.type, 'BARU', 'REGULER'),
          tahap_akademik_id: ta.id })).status, 201);
        const taDraft = await postDraft(studentActor, taApplication.id, research('Perpanjangan TA'));
        assert.equal(taDraft.status, 201, JSON.stringify(taDraft.body));
        assert.equal(taDraft.body.data.pengajuan_prasyarat_id, iscpApplication.id);
        const regularDraft = async () => rememberDraft(await api('/api/mahasiswa/pengajuan-ta', studentActor.token, 'POST', {
          periode_akademik_id: following.id, pengajuan_prasyarat_id: iscpApplication.id,
          pilihan_topik: 'BARU', tema_penelitian_id: researchTheme.id, judul_penelitian: 'Konflik Reguler TA',
        }), 'BARU');
        const regular = await regularDraft();
        assert.equal(regular.body.error.code, 'APPLICATION_ALREADY_EXISTS');
        assert.equal((await upload(studentActor, taDraft.body.data.id, taConfig.requirement.id, pdf('TA baru'))).status, 201);
        assert.equal((await submit(studentActor, taDraft.body.data.id)).status, 200);
        await prisma.pengajuan.update({ where: { id: taDraft.body.data.id }, data: { status_pengajuan: 'TIDAK_ACC' } });
        const mixed = await Promise.all([regularDraft(), postDraft(studentActor, taApplication.id, research('TA paralel'))]);
        assert.deepEqual(mixed.map((result) => result.status).sort(), [201, 409], JSON.stringify(mixed));
      });

      await t.test('Keputusan Kaprodi, pewarisan, bimbingan, dan penyelesaian KP/ISCP/TA', async () => {
        const KAPRODI = '/api/kaprodi/perpanjangan';
        const REVIEWER = '/api/reviewer/pengajuan';
        const day = 24 * 3600000;
        const date = (delta) => new Date(Date.now() + delta * day).toISOString().slice(0, 10);
        const sourcePeriod = await period('2182/2183', 'GANJIL', date(-90), date(-4), 'NONAKTIF');
        const nextPeriod = await period('2182/2183', 'GENAP', date(-3), date(30));
        const registration = await schedule(nextPeriod.id, kp.id, 'PENGAJUAN_PERPANJANGAN');
        await schedule(nextPeriod.id, kp.id, 'REVIEW_PROPOSAL');
        assert.equal((await setLimit(2)).status, 200);
        const newRule = await addRequirement(requirement(nextPeriod.id, proposal));
        const adminRule = await addRequirement({ ...requirement(nextPeriod.id, supporting), urutan_tampil: 2 });
        const continuationRule = await addRequirement(requirement(nextPeriod.id, supporting, 'LANJUT'));
        assert.ok([newRule, adminRule, continuationRule].every((result) => result.status === 201));
        const oldRule = await create('persyaratanPengajuan', requirement(sourcePeriod.id, proposal, 'BARU', 'REGULER'));
        const stageRules = [];
        for (const [stage, code] of [[iscp, process.env.SIPKITA_ISCP_PROPOSAL_CODE], [ta, process.env.SIPKITA_TA_PROPOSAL_CODE]]) {
          const type = await prisma.jenisDokumen.findUniqueOrThrow({ where: { kode_jenis: code } });
          const input = { ...requirement(nextPeriod.id, type), tahap_akademik_id: stage.id };
          const currentRule = await addRequirement(input);
          assert.equal(currentRule.status, 201, JSON.stringify(currentRule.body));
          const nextRegularRule = await addRequirement({ ...input, jenis_pengajuan: 'REGULER', pilihan_topik: 'LANJUT' });
          assert.equal(nextRegularRule.status, 201, JSON.stringify(nextRegularRule.body));
          const historicalRule = await create('persyaratanPengajuan', { ...input, periode_akademik_id: sourcePeriod.id,
            jenis_pengajuan: 'REGULER' });
          await schedule(nextPeriod.id, stage.id, 'PENGAJUAN_PERPANJANGAN');
          await schedule(nextPeriod.id, stage.id, 'PENGAJUAN_REGULER');
          await schedule(nextPeriod.id, stage.id, 'REVIEW_PROPOSAL');
          stageRules.push({ stage, rule: currentRule.body.data, historicalRule });
        }

        async function lecturer(role, suffix, program = prodi.id) {
          const actor = await createActor(role, suffix);
          const dosen = await create('dosen', { user_id: actor.user.id, program_studi_id: program,
            kode_dosen: `${suffix}-${tag}`, nama_lengkap: `Dosen ${suffix}`, tanggal_lahir: new Date('1990-01-01') });
          return { ...actor, dosen };
        }
        const kaprodi = await lecturer('KAPRODI', 'kaprodi');
        const mentor = await lecturer('PEMBIMBING', 'mentor');
        const reviewerA = await lecturer('REVIEWER', 'reviewer-a');
        const reviewerB = await lecturer('REVIEWER', 'reviewer-b');
        for (const reviewer of [reviewerA, reviewerB]) {
          await create('kuotaReviewer', { periode_akademik_id: nextPeriod.id, dosen_id: reviewer.dosen.id,
            cakupan: 'KP', batas_kuota: 1, diubah_oleh_user_id: kaprodi.user.id });
        }
        for (const { stage } of stageRules) await create('kuotaReviewer', { periode_akademik_id: nextPeriod.id,
          dosen_id: reviewerA.dosen.id, cakupan: stage.kode_tahap, batas_kuota: 1, diubah_oleh_user_id: kaprodi.user.id });
        const outsideProdi = await create('programStudi', { kode_prodi: `EXT_${tag.toUpperCase()}`,
          nama_prodi: 'Prodi eksternal uji', jenjang: 'S1', nama_fakultas: 'Test', nama_perguruan_tinggi: 'Test' });
        const outsideKaprodi = await lecturer('KAPRODI', 'outside', outsideProdi.id);
        const examiner = (id, docId, status, note) => api(`${KAPRODI}/${id}/documents/${docId}`, kaprodi.token, 'PATCH', { status, note });
        const decide = (id, decision = 'ACC') => api(`${KAPRODI}/${id}/decision`, kaprodi.token, 'POST',
          { decision, note: decision === 'TIDAK_ACC' ? 'Perpanjangan ditolak.' : null });
        const assign = (id, reviewers) => api(`${KAPRODI}/${id}/reviewers`, kaprodi.token, 'POST',
          { reviewerIds: reviewers.map(({ dosen }) => dosen.id) });

        async function setupApplication(suffix, choice, stage = kp, historicalRule = oldRule) {
          const actor = await createActor('MAHASISWA', suffix);
          const owner = await create('mahasiswa', { user_id: actor.user.id, program_studi_id: prodi.id,
            nim: `${tag}-${suffix}`, nama_lengkap: `Uji ${suffix}`, tanggal_lahir: new Date('2000-01-01') });
          const seededTopic = await create('topikPenelitian', { mahasiswa_id: owner.id, tema_penelitian_id: researchTheme.id });
          const seededVersion = await create('versiTopik', { topik_penelitian_id: seededTopic.id, nomor_versi: 1,
            judul_penelitian: `Penelitian asal ${suffix}` });
          let prerequisiteId = null;
          for (const earlierStage of [kp, iscp].slice(0, [kp.id, iscp.id, ta.id].indexOf(stage.id))) {
            const earlier = await create('pengajuan', { mahasiswa_id: owner.id, tahap_akademik_id: earlierStage.id,
              periode_akademik_id: sourcePeriod.id, jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU',
              status_pengajuan: 'ACC', status_pengerjaan: 'SELESAI', pengajuan_prasyarat_id: prerequisiteId });
            const where = { tahap_akademik_id: earlierStage.id, periode_akademik_id: sourcePeriod.id };
            const completionRule = await prisma.aturanPenyelesaianTahap.findFirst({ where }) ??
              await create('aturanPenyelesaianTahap', { ...where, minimal_bimbingan: 1, ditetapkan_oleh_user_id: kaprodi.user.id });
            await create('penyelesaianTahap', { pengajuan_id: earlier.id, aturan_penyelesaian_tahap_id: completionRule.id,
              jumlah_bimbingan_saat_acc: 1, minimal_bimbingan_saat_acc: 1, disetujui_oleh_user_id: mentor.user.id, disetujui_at: now });
            prerequisiteId = earlier.id;
          }
          const original = await create('pengajuan', { mahasiswa_id: owner.id, tahap_akademik_id: stage.id,
            periode_akademik_id: sourcePeriod.id, jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU', status_pengajuan: 'ACC',
            status_pemeriksaan_berkas: 'OK_LENGKAP', versi_topik_id: seededVersion.id,
            topik_penelitian_id: seededTopic.id, pengajuan_prasyarat_id: prerequisiteId });
          fixtures.push(() => prisma.riwayatStatusPengajuan.deleteMany({ where: { pengajuan_id: original.id } }));
          const supervisor = await create('penugasanDosen', { pengajuan_id: original.id, dosen_id: mentor.dosen.id,
            jenis_penugasan: 'PEMBIMBING', sumber_penugasan: 'KAPRODI' });
          const oldFile = await create('dokumenPengajuan', { pengajuan_id: original.id,
            persyaratan_pengajuan_id: historicalRule.id, dokumen_id: storedFile.id });
          const lastDay = new Date(sourcePeriod.tanggal_selesai.toISOString().slice(0, 10) + 'T23:59:59.999+07:00');
          const duringGuidance = await resolveExtensionEligibility(prisma, actor.user.id, stage.kode_tahap, lastDay);
          assert.equal(duringGuidance.data.reasons[0].code, 'SOURCE_PERIOD_ONGOING');
          assert.equal(duringGuidance.data.canViewSchedule, false);
          assert.equal(duringGuidance.data.schedule, null);
          const draft = await postDraft(actor, original.id, choice === 'BARU' ? research(`Perpanjangan ${suffix}`) : null, choice);
          assert.equal(draft.status, 201, JSON.stringify(draft.body));
          const { id } = draft.body.data;
          assert.equal((await api(`${KAPRODI}/${id}`, kaprodi.token)).status, 404);
          return { id, actor, original, supervisor, oldFile, topicVersionId: draft.body.data.versi_topik.id };
        }

        const continuation = await setupApplication('lanjut-kap', 'LANJUT');
        const continuedDoc = await upload(continuation.actor, continuation.id, continuationRule.body.data.id, pdf('lanjut kaprodi'));
        assert.equal(continuedDoc.status, 201);
        assert.equal((await submit(continuation.actor, continuation.id)).status, 200);
        assert.equal((await assign(continuation.id, [reviewerA])).body.error.code, 'REVIEW_NOT_REQUIRED');
        const oldFile = await request(`${KAPRODI}/${continuation.id}/documents/${continuation.oldFile.id}/file`, kaprodi.token);
        assert.deepEqual(Buffer.from(await oldFile.arrayBuffer()), historicBytes);
        assert.equal((await decide(continuation.id)).body.error.code, 'DOCUMENTS_NOT_APPROVED');
        assert.equal((await examiner(continuation.id, continuedDoc.body.data.id, 'BELUM_OK')).status, 400);
        const rejectedFile = await examiner(continuation.id, continuedDoc.body.data.id, 'BELUM_OK', 'Lampiran perlu diperbaiki.');
        assert.equal(rejectedFile.body.data.status_pemeriksaan_berkas, 'BELUM_OK');
        assert.equal((await decide(continuation.id, 'TIDAK_ACC')).body.data.status_pengajuan, 'TIDAK_ACC');
        assert.equal((await decide(continuation.id, 'TIDAK_ACC')).body.data.idempotent, true);
        assert.equal((await prisma.pengajuan.findUnique({ where: { id: continuation.original.id } })).status_pengerjaan, null);
        const retry = await postDraft(continuation.actor, continuation.original.id, null, 'LANJUT');
        assert.equal(retry.status, 201);
        assert.equal(retry.body.data.extensionNumber, 1);
        const retryDoc = await upload(continuation.actor, retry.body.data.id, continuationRule.body.data.id, pdf('lanjut dikirim ulang'));
        assert.equal(retryDoc.status, 201);
        assert.equal((await submit(continuation.actor, retry.body.data.id)).status, 200);
        assert.equal((await examiner(retry.body.data.id, retryDoc.body.data.id, 'OK_LENGKAP')).status, 200);
        assert.equal((await decide(retry.body.data.id)).body.data.pembimbing.asal_penugasan_id, continuation.supervisor.id);

        const fresh = await setupApplication('baru-kap', 'BARU');
        const oldSession = await create('bimbingan', { pengajuan_id: fresh.original.id, jenis_bimbingan: 'OFFLINE', status_bimbingan: 'TERVALIDASI' });
        const initialProposal = await upload(fresh.actor, fresh.id, newRule.body.data.id, pdf('proposal BARU awal'));
        const extraDoc = await upload(fresh.actor, fresh.id, adminRule.body.data.id, pdf('administrasi tetap'));
        assert.equal(initialProposal.status, 201);
        assert.equal(extraDoc.status, 201);
        assert.equal((await submit(fresh.actor, fresh.id)).status, 200);
        assert.equal((await api(KAPRODI)).status, 401);
        assert.equal((await api(KAPRODI, admin.token)).status, 403);
        assert.equal((await api(`${KAPRODI}/${fresh.id}`, outsideKaprodi.token)).status, 404);
        assert.equal((await api(`${KAPRODI}?stage=KP&status=DIAJUKAN&limit=1`, kaprodi.token)).body.data.items[0].id, fresh.id);
        assert.equal((await api(`${REVIEWER}/${fresh.id}`, reviewerA.token)).status, 403);
        const initialId = initialProposal.body.data.id;
        assert.equal((await examiner(fresh.id, initialId, 'OK_LENGKAP')).body.data.status_pemeriksaan_berkas, 'BELUM_DIPERIKSA');
        assert.equal((await examiner(fresh.id, extraDoc.body.data.id, 'OK_LENGKAP')).body.data.status_pemeriksaan_berkas, 'OK_LENGKAP');
        assert.equal((await decide(fresh.id)).body.error.code, 'REVIEW_NOT_COMPLETE');
        const queue = (await api(`${KAPRODI}?stage=KP&status=DIAJUKAN`, kaprodi.token)).body.data;
        const queued = queue.items.find((item) => item.id === fresh.id);
        assert.equal(queued.siap_acc, false);
        assert.equal(queued.nomor_perpanjangan, 1);
        assert.ok(queue.summary.MENUNGGU_REVIEWER >= 1);
        const ready = (await api(`${KAPRODI}?stage=KP&kesiapan=SIAP_ACC`, kaprodi.token)).body.data.items;
        assert.ok(ready.every((item) => item.siap_acc && item.id !== fresh.id));
        const bulkApproval = await api(`${KAPRODI}/decision/bulk`, kaprodi.token, 'POST', { ids: [fresh.id] });
        assert.equal(bulkApproval.status, 409);
        assert.equal(bulkApproval.body.error.code, 'REVIEW_NOT_COMPLETE');
        assert.equal(bulkApproval.body.error.details[0].pengajuan_id, fresh.id);
        assert.equal((await api(`${KAPRODI}/decision/bulk`, kaprodi.token, 'POST', { ids: [] })).status, 400);
        assert.equal((await assign(fresh.id, [reviewerA, reviewerB])).body.data.created, 2);
        assert.equal((await assign(fresh.id, [reviewerA, reviewerB])).body.data.already_assigned, 2);
        const tasks = await api(`${REVIEWER}?tahap=KP`, reviewerA.token);
        assert.equal(tasks.body.data.items.find((item) => item.pengajuan_id === fresh.id).jenis_pengajuan, 'PERPANJANGAN');
        assert.equal((await request(`${REVIEWER}/${fresh.id}/proposal/file`, reviewerA.token)).status, 200);

        function reviewInput(proposalId, topicId, result) {
          return { hasil_review: result, expected_dokumen_pengajuan_id: proposalId, expected_versi_topik_id: topicId,
            ...(result === 'TIDAK_LAYAK' && { catatan_reviewer: 'Lengkapi evaluasi kebutuhan.' }) };
        }

        async function verifyContinuedGuidance(application, stage) {
          const code = stage.kode_tahap.toLowerCase();
          const root = code === 'kp' ? '/api/pengajuan' : `/api/mahasiswa/pengajuan-${code}`;
          const guidanceRoot = code === 'iscp' ? root : '/api/pengajuan';
          const mentorGuidance = code === 'kp' ? '/api/pembimbing/bimbingan' : `/api/pembimbing/bimbingan-${code}`;
          const progress = `${guidanceRoot}/${application.id}/bimbingan/progres`;
          const studentCompletion = `/api/mahasiswa/penyelesaian-${code}/${application.id}`;
          const mentorCompletion = `/api/pembimbing/penyelesaian-${code}/${application.id}/acc`;
          const queryContext = `${root}/bimbingan/konteks`;
          const minimum = code === 'ta' ? 10 : 1;
          const [context, original, tracking, result, listing] = await Promise.all([
            api(queryContext, application.actor.token),
            api(`${guidanceRoot}/${application.original.id}/bimbingan/progres`, application.actor.token),
            api(`${root}/${application.id}`, application.actor.token),
            api(progress, application.actor.token),
            api(root, application.actor.token),
          ]);
          assert.equal(context.status, 200, JSON.stringify(context.body));
          assert.equal(context.body.data.id, application.id);
          assert.equal(context.body.data.bimbingan_aktif, true);
          assert.equal(context.body.data.jenis_pengajuan, 'PERPANJANGAN');
          assert.equal(original.status, 200);
          if (code === 'kp') assert.equal(original.body.data.jumlah.tervalidasi, 1);
          assert.equal(result.status, 200, JSON.stringify(result.body));
          assert.equal(result.body.data.jumlah.tervalidasi, 0);
          assert.equal(tracking.body.data.jenis_pengajuan, 'PERPANJANGAN');
          assert.equal(listing.body.data.items[0].id, application.id);
          const regularEdit = await api(`${root}/${application.id}`, application.actor.token, 'PATCH',
            { judul_penelitian: 'Percobaan ubah lewat jalur reguler' });
          assert.equal(regularEdit.status, 404);
          if (code !== 'kp') {
            assert.equal(tracking.body.data.finalisasi.bimbingan_terbuka, true);
            const history = await api(`${root}/${application.id}/riwayat`, application.actor.token);
            assert.ok(history.body.data.riwayat_status.some((item) => item.status_sesudah === 'ACC'));
          }
          const submitted = { jenis_bimbingan: 'ONLINE' };
          assert.equal((await api(`${guidanceRoot}/${application.original.id}/bimbingan`, application.actor.token, 'POST', submitted)).status, 409);
          assert.equal((await api(`${guidanceRoot}/${application.id}/bimbingan`, otherActor.token, 'POST', submitted)).status, 404);
          const oldAcc = await api(`/api/pembimbing/penyelesaian-${code}/${application.original.id}/acc`, mentor.token, 'POST', {});
          assert.ok([404, 409, 422].includes(oldAcc.status));
          assert.equal(await prisma.penyelesaianTahap.count({ where: { pengajuan_id: application.original.id } }), 0);
          await create('aturanPenyelesaianTahap', { tahap_akademik_id: stage.id, periode_akademik_id: nextPeriod.id,
            minimal_bimbingan: minimum, ditetapkan_oleh_user_id: kaprodi.user.id });
          assert.equal((await api(mentorCompletion, mentor.token, 'POST', {})).body.error.code, 'MINIMAL_BIMBINGAN_BELUM_TERPENUHI');
          const draft = await api(`${guidanceRoot}/${application.id}/bimbingan`, application.actor.token, 'POST', submitted);
          assert.equal(draft.status, 201, JSON.stringify(draft.body));
          const session = draft.body.data.id;
          fixtures.push(async () => {
            await prisma.riwayatBimbingan.deleteMany({ where: { bimbingan_id: session } });
            await prisma.bimbingan.delete({ where: { id: session } });
          });
          const sent = await api(`${guidanceRoot}/${application.id}/bimbingan/${session}/kirim`, application.actor.token, 'POST',
            { ringkasan: 'Konsultasi perpanjangan periode baru.' });
          assert.equal(sent.status, 200, JSON.stringify(sent.body));
          const validation = await api(`${mentorGuidance}/${session}/keputusan`, mentor.token, 'POST',
            { hasil: 'TERVALIDASI', expected_versi_pengiriman: 1 });
          assert.equal(validation.status, 200, JSON.stringify(validation.body));
          assert.equal(await prisma.notifikasiPenerima.count({ where: { penerima_user_id: application.actor.user.id,
            notifikasi: { kategori_notifikasi: `BIMBINGAN_${stage.kode_tahap}`, tautan_internal: `/mahasiswa/bimbingan/${code}` } } }), 1);
          for (let index = 1; index < minimum; index++) {
            await create('bimbingan', { pengajuan_id: application.id, jenis_bimbingan: 'ONLINE', status_bimbingan: 'TERVALIDASI' });
          }
          if (code !== 'ta') {
            const nextStage = code === 'kp' ? 'iscp' : 'ta';
            const beforeAcc = await api(`/api/mahasiswa/kelayakan-${nextStage}`, application.actor.token);
            assert.equal(beforeAcc.body.data.prasyarat?.pengajuan_id ?? beforeAcc.body.data.pengajuan_iscp_id ?? null, null);
          }
          fixtures.push(() => prisma.penyelesaianTahap.deleteMany({ where: { pengajuan_id: application.id } }));
          const complete = await api(mentorCompletion, mentor.token, 'POST', {});
          assert.equal(complete.status, 201, JSON.stringify(complete.body));
          assert.equal(complete.body.data.jumlah_bimbingan_saat_acc, minimum);
          assert.equal((await api(studentCompletion, application.actor.token)).body.data.sudah_acc, true);
          assert.equal((await api(queryContext, application.actor.token)).body.data.bimbingan_aktif, false);
          assert.equal((await api(`${guidanceRoot}/${application.id}/bimbingan`, application.actor.token, 'POST', submitted)).status, 409);
          if (code !== 'ta') {
            const nextStage = code === 'kp' ? 'iscp' : 'ta';
            const eligibility = await api(`/api/mahasiswa/kelayakan-${nextStage}`, application.actor.token);
            assert.equal(eligibility.body.data.prasyarat?.pengajuan_id ?? eligibility.body.data.pengajuan_iscp_id, application.id);
            assert.match(eligibility.body.data.prefill_lanjut.judul_penelitian, /Perpanjangan|Judul baru/);
            const nextDraft = rememberDraft(await api(`/api/mahasiswa/pengajuan-${nextStage}`, application.actor.token, 'POST', {
              periode_akademik_id: nextPeriod.id, pilihan_topik: 'LANJUT', lokasi_penelitian: 'Lokasi uji tahap berikutnya',
            }), 'LANJUT');
            assert.equal(nextDraft.status, 201, JSON.stringify(nextDraft.body));
            assert.equal(nextDraft.body.data.pengajuan_prasyarat_id, application.id);
          }
        }
        const reviewPath = `${REVIEWER}/${fresh.id}/review`;
        assert.equal((await api(reviewPath, reviewerA.token, 'POST', reviewInput(initialId, fresh.topicVersionId, 'LAYAK'))).status, 200);
        const negative = new FormData();
        for (const [key, value] of Object.entries(reviewInput(initialId, fresh.topicVersionId, 'TIDAK_LAYAK'))) negative.set(key, String(value));
        negative.set('sheet', new Blob([pdf('lembar reviewer B')], { type: 'application/pdf' }), 'lembar.pdf');
        const negativeResult = await api(reviewPath, reviewerB.token, 'POST', negative);
        assert.equal(negativeResult.status, 200, JSON.stringify(negativeResult.body));
        const sheetId = negativeResult.body.data.lembar_review_dokumen_id;
        for (const [prefix, token] of [[REVIEWER, reviewerB.token], [KAPRODI, kaprodi.token], [EXTENSIONS, fresh.actor.token]]) {
          assert.equal((await request(`${prefix}/${fresh.id}/review-sheets/${sheetId}/file`, token)).status, 200);
        }
        assert.equal((await request(`${REVIEWER}/${fresh.id}/review-sheets/${sheetId}/file`, reviewerA.token)).status, 404);

        const revision = new FormData();
        revision.set('proposalId', String(initialId));
        revision.set('topicVersionId', String(fresh.topicVersionId));
        revision.set('note', 'Evaluasi kebutuhan dilengkapi.');
        revision.set('research', JSON.stringify({ title: 'Judul baru setelah review' }));
        revision.set('file', new Blob([pdf('versi proposal sudah dikoreksi')], { type: 'application/pdf' }), 'revisi.pdf');
        const changed = await api(`${EXTENSIONS}/${fresh.id}/proposal/revision`, fresh.actor.token, 'POST', revision);
        assert.equal(changed.status, 201, JSON.stringify(changed.body));
        assert.notEqual(changed.body.data.versi_topik_id, fresh.topicVersionId);
        assert.equal((await examiner(fresh.id, initialId, 'OK_LENGKAP')).status, 404);
        const current = (await api(`${KAPRODI}/${fresh.id}`, kaprodi.token)).body.data;
        assert.equal(current.status_pemeriksaan_berkas, 'BELUM_DIPERIKSA');
        assert.equal(current.dokumen_pengajuan.find((doc) => doc.id === extraDoc.body.data.id).status_pemeriksaan, 'OK_LENGKAP');
        assert.equal((await api(reviewPath, reviewerA.token, 'POST', reviewInput(initialId, fresh.topicVersionId, 'LAYAK'))).body.error.code, 'STALE_PROPOSAL');
        assert.equal((await examiner(fresh.id, changed.body.data.id, 'OK_LENGKAP')).status, 200);
        assert.equal((await decide(fresh.id)).body.error.code, 'REVIEW_NOT_COMPLETE');
        const bulkInput = { konfirmasi: true, items: [{ pengajuan_id: fresh.id,
          expected_dokumen_pengajuan_id: changed.body.data.id }] };
        const bulk = await api('/api/reviewer/review/bulk-layak', reviewerA.token, 'POST', bulkInput);
        assert.equal(bulk.body.data.created, 1);
        assert.equal((await api('/api/reviewer/review/bulk-layak', reviewerA.token, 'POST', bulkInput)).body.data.already_layak, 1);
        assert.equal((await api(reviewPath, reviewerB.token, 'POST',
          reviewInput(changed.body.data.id, changed.body.data.versi_topik_id, 'LAYAK'))).status, 200);
        await prisma.dosen.update({ where: { id: mentor.dosen.id }, data: { status_data: 'NONAKTIF' } });
        assert.equal((await decide(fresh.id)).body.error.code, 'SUPERVISOR_NOT_AVAILABLE');
        assert.equal((await prisma.pengajuan.findUnique({ where: { id: fresh.id } })).status_pengajuan, 'DIAJUKAN');
        assert.equal((await prisma.pengajuan.findUnique({ where: { id: fresh.original.id } })).status_pengerjaan, null);
        await prisma.dosen.update({ where: { id: mentor.dosen.id }, data: { status_data: 'AKTIF' } });
        const failing = prisma.$extends({ query: { notifikasi: { create() { throw new Error('forced decision rollback'); } } } });
        await assert.rejects(() => decideExtension(failing, kaprodi.user.id, fresh.id, { decision: 'ACC', note: null }),
          /forced decision rollback/);
        assert.equal((await prisma.pengajuan.findUnique({ where: { id: fresh.id } })).status_pengajuan, 'DIAJUKAN');
        assert.equal((await prisma.pengajuan.findUnique({ where: { id: fresh.original.id } })).status_pengerjaan, null);
        assert.equal((await prisma.penugasanDosen.findUnique({ where: { id: fresh.supervisor.id } })).status_penugasan, 'AKTIF');
        assert.equal(await prisma.penugasanDosen.count({ where: { pengajuan_id: fresh.id, jenis_penugasan: 'PEMBIMBING' } }), 0);
        await prisma.jadwalProses.update({ where: { id: registration.id }, data: { tanggal_tutup: new Date(Date.now() - 1000) } });
        const approvals = await Promise.all([decide(fresh.id), decide(fresh.id)]);
        assert.ok(approvals.every((result) => result.status === 200), JSON.stringify(approvals));
        assert.deepEqual(approvals.map((result) => result.body.data.idempotent).sort(), [false, true]);
        const result = approvals.find((item) => !item.body.data.idempotent).body.data;
        assert.equal(result.pembimbing.asal_penugasan_id, fresh.supervisor.id);
        assert.equal(result.bimbingan_tervalidasi, 0);
        assert.equal(await prisma.bimbingan.count({ where: { pengajuan_id: fresh.id } }), 0);
        assert.equal((await prisma.bimbingan.findUnique({ where: { id: oldSession.id } })).status_bimbingan, 'TERVALIDASI');
        assert.equal((await prisma.pengajuan.findUnique({ where: { id: fresh.original.id } })).status_pengerjaan, 'DITUTUP');
        assert.equal((await prisma.penugasanDosen.findUnique({ where: { id: fresh.supervisor.id } })).status_penugasan, 'NONAKTIF');
        assert.equal(await prisma.riwayatStatusPengajuan.count({ where: { pengajuan_id: fresh.id, status_sesudah: 'ACC' } }), 1);
        const archived = await api(`/api/pembimbing/bimbingan?pengajuan_id=${fresh.original.id}`, mentor.token);
        assert.equal(archived.body.data.items[0].id, oldSession.id);
        assert.equal(archived.body.data.items[0].boleh_validasi, false);
        await verifyContinuedGuidance(fresh, kp);

        for (const { stage, rule, historicalRule } of stageRules) {
          const code = stage.kode_tahap;
          const application = await setupApplication(`${code.toLowerCase()}-kap`, 'BARU', stage, historicalRule);
          const uploaded = await upload(application.actor, application.id, rule.id, pdf(`proposal ${code} perpanjangan`));
          assert.equal(uploaded.status, 201, JSON.stringify(uploaded.body));
          assert.equal((await submit(application.actor, application.id)).status, 200);
          const documentId = uploaded.body.data.id;
          assert.equal((await examiner(application.id, documentId, 'OK_LENGKAP')).status, 200);
          const assigned = await assign(application.id, [reviewerA]);
          assert.equal(assigned.status, 200, JSON.stringify(assigned.body));
          assert.equal((await api(`${REVIEWER}/${application.id}/review?tahap=${code}`, reviewerA.token, 'POST',
            reviewInput(documentId, application.topicVersionId, 'LAYAK'))).status, 200);
          const approved = await decide(application.id);
          assert.equal(approved.status, 200, JSON.stringify(approved.body));
          const activated = await prisma.pengajuan.findUnique({ where: { id: application.id } });
          assert.equal(activated.pengajuan_prasyarat_id, application.original.pengajuan_prasyarat_id);
          assert.equal(approved.body.data.pembimbing.asal_penugasan_id, application.supervisor.id);
          await verifyContinuedGuidance(application, stage);
        }
      });
    } finally {
      try {
        if (server) await new Promise((resolve) => server.close(resolve));
        for (const cleanup of fixtures.reverse()) await cleanup();
      } finally {
        if (previousSecret === undefined) delete process.env.JWT_ACCESS_SECRET_BASE64;
        else process.env.JWT_ACCESS_SECRET_BASE64 = previousSecret;
        if (previousStorage === undefined) delete process.env.SIPKITA_PRIVATE_STORAGE_DIR;
        else process.env.SIPKITA_PRIVATE_STORAGE_DIR = previousStorage;
        if (storage && dirname(resolve(storage)) === resolve(tmpdir())) await rm(storage, { recursive: true, force: true });
        await prisma.$disconnect();
      }
    }
  });
