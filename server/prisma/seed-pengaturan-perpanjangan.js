import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { parse } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { effectiveScheduleOpening, scheduleStatus } from '../src/services/konfigurasi-akademik.service.js';
import {
  EXTENSION_APPLICATION, EXTENSION_PROCESS, EXTENSION_STAGES, EXTENSION_TOPIC_CHOICES,
  extensionPeriodStart, extensionProposalCode, extensionRequirementAllowed, loadExtensionRequirements, lockExtensionRequirements,
} from '../src/services/shared/perpanjangan-rules.service.js';

const periodKey = { tahun_ajaran: '2026/2027', semester: 'GENAP' };
const periodData = {
  ...periodKey, status_periode: 'AKTIF',
  tanggal_mulai: new Date('2027-02-01'), tanggal_selesai: new Date('2027-07-31'),
};
const registration = {
  jenis_proses: EXTENSION_PROCESS, is_aktif: true,
  tanggal_buka: extensionPeriodStart(periodData),
  tanggal_tutup: new Date('2027-02-28T23:59:59.999+07:00'),
};
const legacyOpening = new Date('2026-12-12T00:00:00+07:00');
const supportDocument = {
  kode_jenis: 'PENDUKUNG_PERPANJANGAN', nama_jenis: 'Dokumen Pendukung Perpanjangan',
  kategori_dokumen: 'PENGAJUAN', format_diizinkan: ['pdf'], maks_ukuran_mb: 5, is_aktif: true,
};

class SeedError extends Error {}

function requireMatch(condition, message) {
  if (!condition) throw new SeedError(message);
}

function matches(row, data) {
  return Object.entries(data).every(([key, value]) => {
    if (value instanceof Date) return row[key]?.getTime() === value.getTime();
    if (Array.isArray(value)) return JSON.stringify(row[key]) === JSON.stringify(value);
    return row[key] === value;
  });
}

async function seed(tx, apply) {
  const changes = [];
  async function ensure(model, where, data, label) {
    const row = where && await model.findUnique({ where });
    if (row) {
      requireMatch(matches(row, data), label + ' sudah ada dengan konfigurasi berbeda.');
      return row;
    }
    changes.push(label);
    return apply ? model.create({ data }) : null;
  }

  requireMatch(await tx.periodeAkademik.findUnique({
    where: { tahun_ajaran_semester: { ...periodKey, semester: 'GANJIL' } },
    select: { id: true, tanggal_selesai: true },
  }).then((period) => period && period.tanggal_selesai < periodData.tanggal_mulai),
  'Periode asal Ganjil tidak ditemukan atau bertumpang tindih dengan Genap.');

  if (apply) await tx.$executeRaw`SELECT pg_advisory_xact_lock(71042026)`;
  const overlap = await tx.periodeAkademik.findFirst({
    where: { status_periode: 'AKTIF', NOT: periodKey, tanggal_mulai: { lte: periodData.tanggal_selesai },
      tanggal_selesai: { gte: periodData.tanggal_mulai } }, select: { id: true },
  });
  requireMatch(!overlap, 'Rentang periode Genap bertumpang tindih dengan periode aktif lain.');
  const period = await ensure(tx.periodeAkademik, { tahun_ajaran_semester: periodKey }, periodData, 'Periode Genap');
  if (apply) await lockExtensionRequirements(tx, period.id);

  const admin = await tx.user.findFirst({
    where: { status_akun: 'AKTIF', user_roles_diperoleh: { some: { role: { kode_peran: 'ADMIN_PRODI' } } } },
    orderBy: { id: 'asc' }, select: { id: true },
  });
  requireMatch(admin, 'Tidak ditemukan akun Admin Prodi aktif untuk pencatatan jadwal.');
  const support = await ensure(tx.jenisDokumen, { kode_jenis: supportDocument.kode_jenis },
    supportDocument, supportDocument.kode_jenis);
  const results = [];
  for (const code of EXTENSION_STAGES) {
    const stage = await tx.tahapAkademik.findUnique({ where: { kode_tahap: code } });
    requireMatch(stage?.is_aktif && stage.maks_perpanjangan > 0, code + ' belum aktif atau batasnya belum positif.');
    const proposalCode = extensionProposalCode(code);
    const proposal = proposalCode && await tx.jenisDokumen.findUnique({ where: { kode_jenis: proposalCode } });
    requireMatch(proposal?.is_aktif && proposal.kategori_dokumen === 'PENGAJUAN', 'Proposal aktif tidak ditemukan untuk ' + code);
    // Representasi PDF lama yang juga diterima oleh pengunggah KP.
    if (code === 'KP' && matches(proposal, { format_diizinkan: ['application/pdf'] })) {
      const format = { format_diizinkan: ['pdf'] };
      changes.push('Normalisasi format PDF PROPOSAL_KP');
      if (apply) await tx.jenisDokumen.update({ where: { id: proposal.id }, data: format });
      Object.assign(proposal, format);
    }
    const proposalRule = { pilihan_topik: 'BARU', is_wajib: true, boleh_gunakan_dokumen_sebelumnya: false, is_aktif: true };
    requireMatch(extensionRequirementAllowed(proposal, proposalRule, code), 'Proposal tidak memenuhi aturan untuk ' + code);
    const scope = { periode_akademik_id: period?.id, tahap_akademik_id: stage.id };
    const scheduleKey = { ...scope, jenis_proses: EXTENSION_PROCESS };
    const existingSchedule = period && await tx.jadwalProses.findUnique({
      where: { periode_akademik_id_tahap_akademik_id_jenis_proses: scheduleKey },
    });
    if (existingSchedule && matches(existingSchedule, { ...registration, tanggal_buka: legacyOpening })) {
      const used = await tx.pengajuan.count({ where: { ...scope, jenis_pengajuan: EXTENSION_APPLICATION,
        OR: [{ created_at: { lt: registration.tanggal_buka } }, { diajukan_at: { lt: registration.tanggal_buka } }],
      } });
      requireMatch(!used, 'Jadwal ' + code + ' sudah memiliki perpanjangan sebelum semester tujuan. Perlu ditinjau.');
      changes.push('Selaraskan tanggal buka ' + code);
      if (apply) await tx.jadwalProses.update({
        where: { id: existingSchedule.id }, data: { tanggal_buka: registration.tanggal_buka },
      });
    } else {
      await ensure(tx.jadwalProses, period && { periode_akademik_id_tahap_akademik_id_jenis_proses: scheduleKey },
        { ...scope, ...registration, dibuat_oleh_user_id: existingSchedule?.dibuat_oleh_user_id ?? admin.id }, 'Jadwal ' + code);
    }
    for (const [required, choice, documentId] of [[false, 'LANJUT', support?.id], [true, 'BARU', proposal.id]]) {
      const key = { ...scope, jenis_pengajuan: EXTENSION_APPLICATION, pilihan_topik: choice, jenis_dokumen_id: documentId };
      const where = period && documentId ? {
        periode_akademik_id_tahap_akademik_id_jenis_pengajuan_pilihan_topik_jenis_dokumen_id: key,
      } : null;
      if (period && !(where && await tx.persyaratanPengajuan.findUnique({ where }))) {
        const used = await tx.pengajuan.count({ where: { ...scope, jenis_pengajuan: EXTENSION_APPLICATION, pilihan_topik: choice } });
        requireMatch(!used, 'Paket ' + code + ' ' + choice + ' sudah digunakan.');
      }
      await ensure(tx.persyaratanPengajuan, where,
        { ...key, is_aktif: true, is_wajib: required, boleh_gunakan_dokumen_sebelumnya: false, urutan_tampil: 1 },
        code + ' ' + choice);
    }
    const configured = period && await loadExtensionRequirements(tx,
      { periodId: period.id, stageId: stage.id, stageCode: code }, EXTENSION_TOPIC_CHOICES);
    if (apply) requireMatch(configured.LANJUT && configured.BARU, 'Validasi paket gagal untuk ' + code);
    const scheduleContext = { ...registration, periode_akademik: periodData, tahap_akademik: stage };
    results.push({ stage: code, limit: stage.maks_perpanjangan,
      schedule: scheduleStatus(scheduleContext), opensAt: effectiveScheduleOpening(scheduleContext).toISOString(),
      packagesReady: configured ? Boolean(configured.LANJUT && configured.BARU) : false });
  }
  return { period: periodKey, changes, results };
}

async function main() {
  const { values } = parseArgs({ options: { 'apply-target': { type: 'string' } } });
  const env = parse(readFileSync(new URL('../.env.supabase', import.meta.url)));
  requireMatch(env.DATABASE_URL, 'Profil Supabase belum dikonfigurasi.');
  const url = new URL(env.DATABASE_URL);
  requireMatch(/(^|\.)supabase\.(com|co)$/.test(url.hostname), 'Host profil bukan Supabase.');
  const database = decodeURIComponent(url.pathname.slice(1));
  const target = createHash('sha256').update([url.hostname, url.port, url.username, database].join('|')).digest('hex').slice(0, 16);
  const apply = values['apply-target'] !== undefined;
  requireMatch(!apply || values['apply-target'] === target, 'Target apply tidak cocok dengan target pratinjau.');
  for (const stage of ['ISCP', 'TA']) {
    const key = 'SIPKITA_' + stage + '_PROPOSAL_CODE';
    process.env[key] = env[key] ?? '';
  }
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) });
  try {
    const result = await prisma.$transaction(async (tx) => {
      if (!apply) await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      const [actual] = await tx.$queryRaw`SELECT current_database() AS name`;
      requireMatch(actual.name === database, 'Nama database tidak cocok dengan profil.');
      return seed(tx, apply);
    }, { isolationLevel: 'Serializable', timeout: 30000 });
    console.log(JSON.stringify({ mode: apply ? 'apply' : 'preview', database, target, ...result }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((error) => {
  console.error(error instanceof SeedError ? error.message : 'Seeder perpanjangan gagal (' + (error.code ?? error.name) + ').');
  process.exitCode = 1;
});
