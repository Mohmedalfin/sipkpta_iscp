import { createHash, randomUUID } from 'node:crypto';
import { REQUIRED_DOCUMENT_CODES, removePrivateDocument, writePrivateDocument } from '../../src/services/data-diri.service.js';
import { hashPassword } from '../../src/security/password.js';
import { createRegularTopicVersion } from '../../src/services/shared/pengajuan-reguler-core.service.js';
import { seedQaKaprodi } from './qa-kaprodi.js';
import { seedQaGuidance } from './qa-bimbingan.js';
import { seedQaReviewer } from './qa-reviewer.js';

const birthDate = '2002-02-15';
export const qaPassword = birthDate.split('-').reverse().join('');
export const qaStages = ['KP', 'ISCP', 'TA'];
export const qaStates = { draf: 'DRAFT', kirim: 'DIAJUKAN', revisi: 'DIAJUKAN', acc: 'ACC' };
export const qaReviewScenarios = {
  'admin.berkas': { status: 'DIAJUKAN', adminRevision: 'BERKAS' },
  'admin.nilai': { status: 'DIAJUKAN', adminRevision: 'NILAI' },
  'admin.tolak': { status: 'TIDAK_ACC' },
  'review.menunggu': { status: 'ACC', reviewerPending: true },
  'review.tidak-layak': { status: 'DIAJUKAN', revision: true },
};
export const qaExtensionRejection = 'kaprodi.tolak';
export const qaContinuationScenarios = {
  siap: { noApplication: true },
  terkunci: { noApplication: true, prerequisitePending: true },
  draf: { status: 'DRAFT' },
  kirim: { status: 'DIAJUKAN' },
  ...qaReviewScenarios,
  acc: { status: 'ACC' },
};

const stageNames = ['Kerja Praktik', 'Capstone Project', 'Tugas Akhir'];
const kpDocuments = ['PROPOSAL_KP', 'BUKTI_BAYAR_PROPOSAL_KP', 'BUKTI_SPP_VARIABEL_KP',
  'SERTIFIKAT_SOSIALISASI_KP', 'SURAT_PERNYATAAN_SOSIALISASI_KP'];
const qaPeriods = [
  { tahun_ajaran: '2025/2026', semester: 'GANJIL', mulai: '2025-08-01', selesai: '2026-01-31' },
  { tahun_ajaran: '2025/2026', semester: 'GENAP', mulai: '2026-02-01', selesai: '2026-07-31' },
  { tahun_ajaran: '2026/2027', semester: 'GANJIL', mulai: '2026-08-01', selesai: '2027-01-31' },
];
const documentRevisionNote = 'Unggah ulang proposal dengan halaman pengesahan yang terbaca.';
const academicRevisionNote = 'Periksa kembali IPK dan jumlah SKS yang tercatat.';
const adminRejectionNote = 'Pengajuan belum memenuhi ketentuan administrasi pada periode ini.';
const reviewerRejectionNote = 'Lengkapi metode pengumpulan data dan skenario pengujian.';
const kaprodiRejectionNote = 'Rencana penyelesaian pada semester tujuan perlu diperjelas. Ajukan kembali setelah diperbaiki.';
const applicationOptions = { jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU' };
const now = new Date();
const minusMinutes = (minutes) => new Date(now.getTime() - minutes * 60000);

function samplePdf(code) {
  const stream = 'BT /F1 18 Tf 55 742 Td (SIPKITA - QA ' + code + ') Tj ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
    '<< /Length ' + stream.length + ' >>\nstream\n' + stream + '\nendstream',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let contents = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = contents.length;
    contents += (index + 1) + ' 0 obj\n' + object + '\nendobj\n';
    return offset.toString().padStart(10, '0') + ' 00000 n \n';
  });
  const xref = contents.length;
  contents += 'xref\n0 6\n0000000000 65535 f \n' + offsets.join('') +
    'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  return Buffer.from(contents);
}

async function createAccount(db, { login, name, role, roleId, prodiId, passwordHash, index }) {
  const user = await db.user.create({ data: {
    login_id: login, email: login + '@example.test', password_hash: passwordHash,
    user_roles_diperoleh: { create: { role_id: roleId } },
  } });
  const profile = { user_id: user.id, program_studi_id: prodiId, nama_lengkap: name, tanggal_lahir: new Date(birthDate) };
  if (role === 'MAHASISWA') {
    const student = await db.mahasiswa.create({ data: { ...profile, nim: String(599900000 + index), tahun_angkatan: 2022 } });
    return { ...user, profileId: student.id };
  }
  if (role !== 'ADMIN_PRODI') {
    const lecturer = await db.dosen.create({ data: { ...profile, kode_dosen: login, nidn: String(9900000000 + index), is_homebase_si: true } });
    return { ...user, profileId: lecturer.id };
  }
  return user;
}

async function createSettings(db, admin, kaprodi, supervisor) {
  const stages = [];
  for (const [index, code] of qaStages.entries()) {
    stages.push(await db.tahapAkademik.create({ data: { kode_tahap: code, nama_tahap: stageNames[index], urutan: index + 1 } }));
  }
  const periods = [];
  for (const period of qaPeriods) {
    periods.push(await db.periodeAkademik.create({ data: {
      tahun_ajaran: period.tahun_ajaran, semester: period.semester, status_periode: 'AKTIF',
      tanggal_mulai: new Date(period.mulai), tanggal_selesai: new Date(period.selesai),
    } }));
  }
  const current = periods.at(-1);
  const documentTypes = {};
  for (const code of [...REQUIRED_DOCUMENT_CODES, ...kpDocuments, 'PROPOSAL_ISCP', 'PROPOSAL_TA']) {
    documentTypes[code] = await db.jenisDokumen.create({ data: {
      kode_jenis: code, nama_jenis: code.replaceAll('_', ' '),
      kategori_dokumen: REQUIRED_DOCUMENT_CODES.includes(code) ? 'DATA_DIRI' : 'PENGAJUAN',
      format_diizinkan: ['pdf'], maks_ukuran_mb: code.startsWith('PROPOSAL_') ? 10 : 5,
    } });
  }
  const rules = new Map();
  for (const stage of stages) {
    const code = stage.kode_tahap;
    const codes = code === 'KP' ? kpDocuments : ['PROPOSAL_' + code];
    for (const period of periods) {
      const scope = { periode_akademik_id: period.id, tahap_akademik_id: stage.id };
      const completion = await db.aturanPenyelesaianTahap.create({ data: {
        ...scope, minimal_bimbingan: code === 'TA' ? 10 : 1, ditetapkan_oleh_user_id: admin.id,
      } });
      const requirements = [];
      for (const path of code === 'KP' ? ['BARU'] : ['BARU', 'LANJUT']) {
        for (const [index, doc] of codes.entries()) {
          const row = await db.persyaratanPengajuan.create({ data: {
            ...scope, ...applicationOptions, pilihan_topik: path, jenis_dokumen_id: documentTypes[doc].id,
            is_wajib: code !== 'KP' || index < 2, urutan_tampil: index + 1,
          } });
          requirements.push({ id: row.id, code: doc, path });
        }
      }
      rules.set(period.id + ':' + code, { completion, requirements });
    }
    await db.jadwalProses.createMany({ data: ['PENGAJUAN_REGULER', 'REVIEW_PROPOSAL', 'DISPOSISI_PEMBIMBING'].map((process) => ({
      periode_akademik_id: current.id, tahap_akademik_id: stage.id, jenis_proses: process,
      tanggal_buka: new Date('2026-11-01T00:00:00+07:00'), tanggal_tutup: new Date('2027-01-31T23:59:59+07:00'),
      dibuat_oleh_user_id: process === 'PENGAJUAN_REGULER' ? admin.id : kaprodi.id,
    })) });
  }
  await db.kuotaBimbingan.create({ data: { periode_akademik_id: current.id, dosen_id: supervisor.profileId,
    batas_kuota: 30, diubah_oleh_user_id: kaprodi.id } });
  const theme = await db.temaPenelitian.create({ data: { kode_tema: 'QA_SI', nama_tema: 'Pengembangan Sistem Informasi' } });
  return { stages, periods, current, rules, documentTypes, theme };
}

async function seedIdentity(db, owner, admin, settings, savePdf) {
  const verification = await db.verifikasiDataDiri.create({ data: {
    mahasiswa_id: owner.profileId, status_verifikasi: 'TERVERIFIKASI', diverifikasi_at: minusMinutes(120),
    diperiksa_oleh_user_id: admin.id, diperiksa_at: minusMinutes(120),
  } });
  for (const code of REQUIRED_DOCUMENT_CODES) {
    const doc = await savePdf('data-diri', owner, code);
    await db.dokumenDataDiri.create({ data: {
      verifikasi_data_diri_id: verification.id, jenis_dokumen_id: settings.documentTypes[code].id,
      dokumen_id: doc.id, status_dokumen: 'TERVERIFIKASI', diperiksa_oleh_user_id: admin.id, diperiksa_at: minusMinutes(120),
    } });
  }
}

async function seedApplication(db, context, input) {
  const { owner, admin, reviewer, supervisor, settings, savePdf } = context;
  const { stage, period, status, previous, completed, revision, adminRevision, reviewerPending, supervisorPending, submittedAt,
    path = applicationOptions.pilihan_topik } = input;
  const code = stage.kode_tahap;
  const timestamp = submittedAt ?? (completed ? new Date(period.tanggal_selesai.getTime() - 2 * 86400000) : minusMinutes(60));
  const approved = status === 'ACC';
  const rejected = status === 'TIDAK_ACC';
  const submitted = status !== 'DRAFT';
  const fileStatus = adminRevision === 'BERKAS' ? 'BELUM_OK' : approved || revision ? 'OK_LENGKAP' : 'BELUM_DIPERIKSA';
  const academicStatus = adminRevision === 'NILAI' ? 'BELUM_OK' : approved || revision ? 'OK_LENGKAP' : 'BELUM_DIPERIKSA';
  const decisionActor = admin.id;
  const decisionNote = rejected ? adminRejectionNote : null;
  const reviewResult = revision ? 'TIDAK_LAYAK' : approved && !reviewerPending ? 'LAYAK' : null;
  const topicId = path === 'LANJUT' ? previous.topik_penelitian_id :
    (await db.topikPenelitian.create({ data: { mahasiswa_id: owner.profileId, tema_penelitian_id: settings.theme.id } })).id;
  const topicFields = path === 'LANJUT' ? await db.versiTopik.findUniqueOrThrow({
    where: { id: previous.versi_topik_id },
    select: { judul_penelitian: true, objek_penelitian: true, lokasi_penelitian: true },
  }) : {
    judul_penelitian: code + ' - Sistem Inventaris Laboratorium', objek_penelitian: 'Inventaris perangkat',
    lokasi_penelitian: 'Laboratorium QA',
  };
  const version = await createRegularTopicVersion(db, topicId, topicFields);
  const number = 'QA-' + code + '-' + owner.profileId;
  const row = await db.pengajuan.create({ data: {
    ...applicationOptions, pilihan_topik: path,
    mahasiswa_id: owner.profileId, tahap_akademik_id: stage.id, periode_akademik_id: period.id,
    topik_penelitian_id: topicId, versi_topik_id: version.id, pengajuan_prasyarat_id: previous?.id,
    ipk_saat_pengajuan: 3.65, jumlah_sks_saat_pengajuan: code === 'TA' ? 138 : 121, memiliki_nilai_de: false,
    sudah_bayar_spp_variabel: true, status_pengajuan: status,
    ...(submitted && { nomor_pengajuan: number, diajukan_at: timestamp, pernyataan_kebenaran_disetujui_at: timestamp }),
    status_pemeriksaan_berkas: fileStatus, status_pemeriksaan_akademik: academicStatus,
    ...(fileStatus !== 'BELUM_DIPERIKSA' && { diperiksa_berkas_oleh_user_id: admin.id, diperiksa_berkas_at: timestamp,
      catatan_pemeriksaan_berkas: fileStatus === 'BELUM_OK' ? documentRevisionNote : null }),
    ...(academicStatus !== 'BELUM_DIPERIKSA' && { akademik_diperiksa_oleh_user_id: admin.id, akademik_diperiksa_at: timestamp,
      catatan_pemeriksaan_akademik: academicStatus === 'BELUM_OK' ? academicRevisionNote : null }),
    ...((approved || rejected) && { diputuskan_oleh_user_id: decisionActor, diputuskan_at: timestamp, catatan_keputusan: decisionNote }),
    ...(completed && { status_pengerjaan: 'SELESAI' }),
  } });
  const { completion, requirements } = settings.rules.get(period.id + ':' + code);
  let proposal;
  for (const requirement of requirements.filter((rule) => rule.path === path)) {
    if (requirement.code === 'SURAT_PERNYATAAN_SOSIALISASI_KP') continue;
    const doc = await savePdf('pengajuan', owner, requirement.code);
    const isProposal = requirement.code === 'PROPOSAL_' + code;
    const docStatus = fileStatus === 'BELUM_OK' && !isProposal ? 'BELUM_DIPERIKSA' : fileStatus;
    const link = await db.dokumenPengajuan.create({ data: { pengajuan_id: row.id, persyaratan_pengajuan_id: requirement.id,
      dokumen_id: doc.id, status_pemeriksaan: docStatus,
      ...(docStatus !== 'BELUM_DIPERIKSA' && { diperiksa_oleh_user_id: admin.id, diperiksa_at: timestamp,
        catatan_pemeriksaan: docStatus === 'BELUM_OK' ? documentRevisionNote : null }),
    } });
    if (isProposal) proposal = link;
  }
  if (!proposal) throw new Error(`Persyaratan proposal QA ${code} jalur ${path} belum tersedia.`);
  const history = [{ status_sesudah: 'DRAFT', diubah_oleh_user_id: owner.id }];
  if (submitted) history.push({ status_sebelum: 'DRAFT', status_sesudah: 'DIAJUKAN', diubah_oleh_user_id: owner.id });
  if (adminRevision) history.push({
    jenis_status: adminRevision, status_sebelum: 'BELUM_DIPERIKSA', status_sesudah: 'BELUM_OK',
    diubah_oleh_user_id: admin.id, catatan: adminRevision === 'BERKAS' ? documentRevisionNote : academicRevisionNote,
  });
  if (approved || rejected) history.push({ status_sebelum: 'DIAJUKAN', status_sesudah: status,
    diubah_oleh_user_id: decisionActor, catatan: decisionNote });
  await db.riwayatStatusPengajuan.createMany({ data: history.map((entry, index) => ({
    jenis_status: 'PENGAJUAN', ...entry, pengajuan_id: row.id, created_at: new Date(timestamp.getTime() + index * 1000),
  })) });
  if (reviewResult || reviewerPending) {
    const assignment = await db.penugasanDosen.create({ data: {
      pengajuan_id: row.id, dosen_id: reviewer.profileId, jenis_penugasan: 'REVIEWER', sumber_penugasan: 'KAPRODI', mulai_at: timestamp,
    } });
    if (reviewResult) {
      const note = revision ? reviewerRejectionNote : 'Proposal layak dilanjutkan.';
      await db.reviewProposal.create({ data: { penugasan_dosen_id: assignment.id, status_review: reviewResult, hasil_review: reviewResult,
        catatan_akhir: note, mulai_review_at: timestamp, selesai_review_at: timestamp,
        riwayat_review: { create: { putaran_ke: 1, hasil_review: reviewResult,
          dokumen_pengajuan_id: proposal.id, versi_topik_id: version.id, direview_oleh_user_id: reviewer.id,
          catatan_reviewer: note, reviewed_at: timestamp } },
      } });
    }
  }
  if (approved && !reviewerPending && !supervisorPending) {
    const source = previous ? await db.penugasanDosen.findFirstOrThrow({ where: {
      pengajuan_id: previous.id, jenis_penugasan: 'PEMBIMBING', status_penugasan: 'AKTIF',
    } }) : null;
    await db.penugasanDosen.create({ data: {
      pengajuan_id: row.id, dosen_id: supervisor.profileId, jenis_penugasan: 'PEMBIMBING',
      sumber_penugasan: source ? 'WARISAN' : 'KAPRODI', asal_penugasan_id: source?.id, mulai_at: timestamp,
    } });
  }
  if (completed) {
    await db.penyelesaianTahap.create({ data: { pengajuan_id: row.id, aturan_penyelesaian_tahap_id: completion.id,
      jumlah_bimbingan_saat_acc: completion.minimal_bimbingan, minimal_bimbingan_saat_acc: completion.minimal_bimbingan,
      disetujui_oleh_user_id: supervisor.id, disetujui_at: timestamp } });
  }
  return row;
}

async function loadQaSettings(db) {
  const stages = await db.tahapAkademik.findMany({
    where: { kode_tahap: { in: qaStages } }, orderBy: { urutan: 'asc' },
  });
  const periods = [];
  for (const { tahun_ajaran, semester } of qaPeriods) {
    periods.push(await db.periodeAkademik.findUniqueOrThrow({ where: { tahun_ajaran_semester: { tahun_ajaran, semester } } }));
  }
  const scope = { tahap_akademik_id: { in: stages.map(({ id }) => id) }, periode_akademik_id: { in: periods.map(({ id }) => id) } };
  const completions = await db.aturanPenyelesaianTahap.findMany({ where: scope });
  const requirements = await db.persyaratanPengajuan.findMany({ where: { ...scope, jenis_pengajuan: applicationOptions.jenis_pengajuan,
    is_aktif: true, jenis_dokumen: { is_aktif: true } },
    include: { jenis_dokumen: true } });
  const rules = new Map();
  for (const period of periods) {
    for (const stage of stages) {
      const matches = (row) => row.periode_akademik_id === period.id && row.tahap_akademik_id === stage.id;
      rules.set(period.id + ':' + stage.kode_tahap, {
        completion: completions.find(matches),
        requirements: requirements.filter(matches).map((row) => ({
          id: row.id, code: row.jenis_dokumen.kode_jenis, path: row.pilihan_topik,
        })),
      });
    }
  }
  const documentTypes = Object.fromEntries((await db.jenisDokumen.findMany()).map((type) => [type.kode_jenis, type]));
  return { stages, periods, current: periods.at(-1), rules, documentTypes,
    theme: await db.temaPenelitian.findUniqueOrThrow({ where: { kode_tema: 'QA_SI' } }) };
}

async function prepareExtensionSettings(db, settings, stage, admin) {
  const scope = { periode_akademik_id: settings.current.id, tahap_akademik_id: stage.id };
  const schedule = { ...scope, jenis_proses: 'PENGAJUAN_PERPANJANGAN' };
  await db.jadwalProses.createMany({ data: [{ ...schedule, dibuat_oleh_user_id: admin.id,
    tanggal_buka: new Date('2026-11-01T00:00:00+07:00'), tanggal_tutup: new Date('2027-01-31T23:59:59+07:00'),
  }], skipDuplicates: true });
  await db.tahapAkademik.updateMany({ where: { id: stage.id, maks_perpanjangan: null }, data: { maks_perpanjangan: 2 } });
  const type = await db.jenisDokumen.upsert({ where: { kode_jenis: 'QA_PENDUKUNG_PERPANJANGAN' }, update: {},
    create: { kode_jenis: 'QA_PENDUKUNG_PERPANJANGAN', nama_jenis: 'Dokumen Pendukung Perpanjangan QA', kategori_dokumen: 'PENGAJUAN',
      format_diizinkan: ['pdf'], maks_ukuran_mb: 5 } });
  const lanjut = { ...scope, jenis_pengajuan: 'PERPANJANGAN', pilihan_topik: 'LANJUT', jenis_dokumen_id: type.id };
  await db.persyaratanPengajuan.createMany({ data: [
    { ...lanjut, urutan_tampil: 1, is_wajib: false },
    { ...lanjut, pilihan_topik: 'BARU', jenis_dokumen_id: settings.documentTypes['PROPOSAL_' + stage.kode_tahap].id,
      urutan_tampil: 1, is_wajib: true },
  ], skipDuplicates: true });
  return db.persyaratanPengajuan.findUniqueOrThrow({
    where: { periode_akademik_id_tahap_akademik_id_jenis_pengajuan_pilihan_topik_jenis_dokumen_id: lanjut },
  });
}

async function seedRejectedExtension(db, context, stage, previous) {
  const { settings, owner, admin, kaprodi, savePdf } = context;
  const requirement = await prepareExtensionSettings(db, settings, stage, admin);
  const sourcePeriod = settings.periods[1];
  const original = await seedApplication(db, context, { stage, period: sourcePeriod, status: 'ACC', previous,
    submittedAt: new Date(sourcePeriod.tanggal_selesai.getTime() - 86400000) });
  const submittedAt = minusMinutes(80);
  const examinedAt = minusMinutes(50);
  const decidedAt = minusMinutes(35);
  const rejection = await db.pengajuan.create({ data: {
    mahasiswa_id: owner.profileId, tahap_akademik_id: stage.id, periode_akademik_id: settings.current.id,
    nomor_pengajuan: 'QA-EXT-' + stage.kode_tahap + '-' + owner.profileId,
    jenis_pengajuan: 'PERPANJANGAN', pilihan_topik: 'LANJUT', status_pengajuan: 'TIDAK_ACC',
    pengajuan_sebelumnya_id: original.id, pengajuan_prasyarat_id: original.pengajuan_prasyarat_id,
    topik_penelitian_id: original.topik_penelitian_id, versi_topik_id: original.versi_topik_id,
    status_pemeriksaan_berkas: 'BELUM_OK', catatan_pemeriksaan_berkas: kaprodiRejectionNote,
    diajukan_at: submittedAt, pernyataan_kebenaran_disetujui_at: submittedAt,
    diperiksa_berkas_oleh_user_id: kaprodi.id, diperiksa_berkas_at: examinedAt,
    diputuskan_oleh_user_id: kaprodi.id, diputuskan_at: decidedAt, catatan_keputusan: kaprodiRejectionNote,
  } });
  const doc = await savePdf('pengajuan', owner, requirement.id + '-lampiran-perpanjangan');
  await db.dokumenPengajuan.create({ data: { pengajuan_id: rejection.id, persyaratan_pengajuan_id: requirement.id,
    dokumen_id: doc.id, status_pemeriksaan: 'BELUM_OK', catatan_pemeriksaan: kaprodiRejectionNote,
    diperiksa_oleh_user_id: kaprodi.id, diperiksa_at: examinedAt } });
  await db.riwayatStatusPengajuan.createMany({ data: [
    { jenis_status: 'PENGAJUAN', status_sesudah: 'DRAFT', diubah_oleh_user_id: owner.id, created_at: minusMinutes(90) },
    { jenis_status: 'PENGAJUAN', status_sebelum: 'DRAFT', status_sesudah: 'DIAJUKAN',
      diubah_oleh_user_id: owner.id, created_at: submittedAt },
    { jenis_status: 'BERKAS', status_sebelum: 'BELUM_DIPERIKSA', status_sesudah: 'BELUM_OK',
      diubah_oleh_user_id: kaprodi.id, created_at: examinedAt, catatan: kaprodiRejectionNote },
    { jenis_status: 'PENGAJUAN', status_sebelum: 'DIAJUKAN', status_sesudah: 'TIDAK_ACC',
      diubah_oleh_user_id: kaprodi.id, created_at: decidedAt, catatan: kaprodiRejectionNote },
  ].map((entry) => ({ pengajuan_id: rejection.id, ...entry })) });
}

async function seedStageScenario(db, context, order, stage, scenario) {
  const { owner, admin, settings, savePdf } = context;
  await seedIdentity(db, owner, admin, settings, savePdf);
  let previous;
  for (let index = 0; index < order; index++) {
    const completed = !scenario.prerequisitePending || index < order - 1;
    const source = scenario.sourceSupervisor ? { ...context, supervisor: scenario.sourceSupervisor } : context;
    previous = await seedApplication(db, source, { stage: settings.stages[index], period: settings.periods[index],
      status: 'ACC', previous, completed, ...(scenario.path === 'LANJUT' && index > 0 && { path: 'LANJUT' }) });
  }
  if (scenario.noApplication) return;
  if (scenario.extensionRejected) {
    await seedRejectedExtension(db, context, stage, previous);
  } else {
    return seedApplication(db, context, { stage, period: settings.current, previous, ...scenario });
  }
}

const staffRoles = { admin: 'ADMIN_PRODI', kaprodi: 'KAPRODI', reviewer: 'REVIEWER', pembimbing: 'PEMBIMBING' };

async function getQaStaff(db, prodiId) {
  const staff = {};
  for (const [key, role] of Object.entries(staffRoles)) {
    const actor = await db.user.findUniqueOrThrow({ where: { login_id: 'qa.' + key }, include: { dosen: true,
      user_roles_diperoleh: { include: { role: true } } } });
    if (!actor.user_roles_diperoleh.some((membership) => membership.role.kode_peran === role) ||
        (role !== 'ADMIN_PRODI' && actor.dosen?.program_studi_id !== prodiId)) {
      throw new Error('Role atau prodi akun staf QA tidak sesuai: qa.' + key);
    }
    staff[key === 'pembimbing' ? 'supervisor' : key] = { id: actor.id, profileId: actor.dosen?.id };
  }
  return staff;
}

export async function seedQaApplications(db) {
  const files = [];
  const passwordHash = await hashPassword(qaPassword);
  try {
    return await db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(582041)`;
      const existing = await tx.user.findUnique({ where: { login_id: 'qa.admin' } });
      if (!existing && ((await tx.user.count()) || (await tx.programStudi.count()))) {
        throw new Error('Seed dasar hanya dapat dijalankan pada database QA kosong.');
      }
      const prodi = existing ? await tx.programStudi.findUniqueOrThrow({ where: { kode_prodi: 'QA_SI' } })
        : await tx.programStudi.create({ data: { kode_prodi: 'QA_SI', nama_prodi: 'Sistem Informasi QA',
          jenjang: 'S1', nama_fakultas: 'Fakultas QA', nama_perguruan_tinggi: 'Universitas Fiktif QA' } });
      const roles = new Map();
      for (const code of [...Object.values(staffRoles), 'MAHASISWA']) {
        const role = existing ? await tx.role.findUniqueOrThrow({ where: { kode_peran: code } })
          : await tx.role.create({ data: { kode_peran: code, nama_peran: code } });
        roles.set(code, role.id);
      }
      const account = (login, name, role, index) => createAccount(tx, { login: 'qa.' + login, name,
        role, roleId: roles.get(role), prodiId: prodi.id, passwordHash, index });
      if (!existing) {
        let index = 0;
        for (const [key, role] of Object.entries(staffRoles)) {
          const names = { admin: 'Admin Prodi QA', kaprodi: 'Kaprodi QA', reviewer: 'Reviewer QA', pembimbing: 'Pembimbing QA' };
          await account(key, names[key], role, ++index);
        }
        await account('baru', 'Mahasiswa Baru QA', 'MAHASISWA', ++index);
      }
      const staff = await getQaStaff(tx, prodi.id);
      const { admin, kaprodi, supervisor } = staff;
      const settings = existing ? await loadQaSettings(tx) : await createSettings(tx, admin, kaprodi, supervisor);
      async function savePdf(namespace, owner, code) {
        const bytes = samplePdf(code);
        const key = namespace + '/' + randomUUID() + '.pdf';
        await writePrivateDocument(key, bytes);
        files.push(key);
        return tx.dokumen.create({ data: { diunggah_oleh_user_id: owner.id, nama_file_asli: code.toLowerCase() + '.pdf',
          storage_key: key, mime_type: 'application/pdf', ukuran_bytes: BigInt(bytes.length),
          checksum_sha256: createHash('sha256').update(bytes).digest('hex') } });
      }
      const baseline = Object.entries(qaStates).map(([key, status]) => [key, { status, revision: key === 'revisi' }]);
      const additional = [...Object.entries(qaReviewScenarios), [qaExtensionRejection, { extensionRejected: true }]];
      let count = 0;
      let baseIndex = 5;
      async function seed(order, stage, key, scenario, index) {
        const login = stage.kode_tahap.toLowerCase() + '.' + key;
        if (await tx.user.findUnique({ where: { login_id: 'qa.' + login }, select: { id: true } })) return;
        const owner = await account(login, 'QA ' + stage.kode_tahap + ' ' + key.replaceAll('.', ' '), 'MAHASISWA', index);
        const row = await seedStageScenario(tx, { ...staff, owner, settings, savePdf }, order, stage, scenario);
        count++;
        return row;
      }
      for (const [order, stage] of settings.stages.entries()) {
        for (const [key, scenario] of baseline) await seed(order, stage, key, scenario, ++baseIndex);
        for (const [index, [key, scenario]] of additional.entries()) await seed(order, stage, key, scenario, 100 + order * 10 + index);
        if (stage.kode_tahap !== 'KP') {
          for (const [index, [key, scenario]] of Object.entries(qaContinuationScenarios).entries()) {
            await seed(order, stage, 'lanjut.' + key, { ...scenario, path: 'LANJUT' }, 200 + order * 20 + index);
          }
        }
      }
      const candidates = await seedQaKaprodi(tx, { account, seed, settings, kaprodi });
      await seedQaGuidance(tx, { seed, settings, supervisor, savePdf });
      await seedQaReviewer(tx, { seed, settings, reviewer: staff.reviewer });
      const created = count + candidates;
      return created === 0 ? 'Fixture QA sudah tersedia. Data dipertahankan.' : 'Akun QA ditambahkan: ' + created;
    }, { timeout: 60000 });
  } catch (error) {
    await Promise.allSettled(files.map((key) => removePrivateDocument(key)));
    throw error;
  }
}
