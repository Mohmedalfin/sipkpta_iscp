import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { regularProposalCode, lockRegularRequirements } from '../src/services/shared/pengajuan-reguler-rules.service.js';

const stageDefinition = {
  kode_tahap: 'TA', nama_tahap: 'Tugas Akhir', urutan: 3, is_aktif: true,
};
const requirementKey = 'periode_akademik_id_tahap_akademik_id_jenis_pengajuan_pilihan_topik_jenis_dokumen_id';

class SeedConflict extends Error {}

function requireMatch(matches, label) {
  if (!matches) throw new SeedConflict(label);
}

export async function seedTaSettings(tx, { apply, periodId, proposalCode }) {
  requireMatch(proposalCode && /^[A-Z][A-Z0-9_]{1,49}$/.test(proposalCode) &&
    !['PROPOSAL_KP', 'PROPOSAL_ISCP', 'BUKTI_BAYAR_TA'].includes(proposalCode),
  'Kode proposal TA tidak valid.');
  const changes = [];
  async function ensure(model, where, data, validate, entity) {
    const existing = where && await model.findUnique({ where });
    if (existing) {
      requireMatch(validate(existing), entity + ' sudah ada dengan konfigurasi berbeda.');
      changes.push({ entity, status: 'sesuai' });
      return existing;
    }
    changes.push({ entity, status: apply ? 'dibuat' : 'akan dibuat' });
    return apply ? model.create({ data }) : null;
  }

  const periods = await tx.periodeAkademik.findMany({
    where: { status_periode: 'AKTIF', ...(periodId ? { id: periodId } : {}) },
    select: { id: true, tahun_ajaran: true, semester: true },
    take: 2,
  });
  requireMatch(periods.length === 1, 'Pilih satu periode akademik aktif yang jelas.');
  const [period] = periods;
  if (apply) await lockRegularRequirements(tx, period.id);

  const byOrder = await tx.tahapAkademik.findUnique({ where: { urutan: 3 } });
  requireMatch(!byOrder || byOrder.kode_tahap === 'TA', 'Urutan akademik 3 sudah digunakan tahap lain.');
  const stage = await ensure(tx.tahapAkademik, { kode_tahap: 'TA' }, stageDefinition,
    (row) => row.is_aktif && row.urutan === 3, 'Tahap Akademik TA');

  const documents = [
    { code: proposalCode, name: 'Proposal Tugas Akhir', limit: 10, required: true },
    { code: 'BUKTI_BAYAR_TA', name: 'Bukti Pembayaran Pengajuan Tugas Akhir', limit: 5, required: false },
  ];
  for (const [index, item] of documents.entries()) {
    item.document = await ensure(tx.jenisDokumen, { kode_jenis: item.code }, {
      kode_jenis: item.code, nama_jenis: item.name, kategori_dokumen: 'PENGAJUAN',
      format_diizinkan: ['pdf'], maks_ukuran_mb: item.limit, is_aktif: true,
    }, (row) => row.is_aktif && row.kategori_dokumen === 'PENGAJUAN' &&
      row.format_diizinkan.length === 1 && row.format_diizinkan[0].toLowerCase() === 'pdf' &&
      row.maks_ukuran_mb === item.limit, 'Jenis dokumen ' + item.code);
    item.order = index + 1;
  }

  for (const path of ['BARU', 'LANJUT']) {
    const scope = {
      periode_akademik_id: period.id, tahap_akademik_id: stage?.id,
      jenis_pengajuan: 'REGULER', pilihan_topik: path,
    };
    const used = stage ? await tx.pengajuan.count({ where: scope }) : 0;
    for (const item of documents) {
      const key = { ...scope, jenis_dokumen_id: item.document?.id };
      const where = stage && item.document ? { [requirementKey]: key } : null;
      if (used) {
        const existing = where && await tx.persyaratanPengajuan.findUnique({ where });
        requireMatch(existing, 'Persyaratan TA ' + path + ' tidak dapat ditambah karena sudah ada pengajuan.');
      }
      await ensure(tx.persyaratanPengajuan, where, {
        ...key, is_wajib: item.required, is_aktif: true, urutan_tampil: item.order,
        boleh_gunakan_dokumen_sebelumnya: false,
        petunjuk: 'Unggah PDF maksimal ' + item.limit + ' MB.' + (item.required ? ' Proposal wajib diunggah baru.' : ' Berkas opsional.'),
      }, (row) => row.is_wajib === item.required && row.is_aktif && !row.boleh_gunakan_dokumen_sebelumnya,
      [path, item.code].join(' / '));
    }
  }
  return { period, proposalCode, changes };
}

async function main() {
  const { values } = parseArgs({ options: {
    profile: { type: 'string', default: 'local' },
    period: { type: 'string' },
    apply: { type: 'boolean', default: false },
    'expected-target': { type: 'string' },
  } });
  requireMatch(['local', 'supabase'].includes(values.profile), 'Profil harus local atau supabase.');
  const profilePath = values.profile === 'supabase' ? '../.env.supabase' : '../.env';
  const { parsed } = config({ path: fileURLToPath(new URL(profilePath, import.meta.url)) });
  requireMatch(parsed?.DATABASE_URL, 'Koneksi database profil tidak tersedia.');
  const url = new URL(parsed.DATABASE_URL);
  const expectedDatabase = decodeURIComponent(url.pathname.slice(1));
  const fingerprint = createHash('sha256')
    .update([url.hostname, url.port, url.username, expectedDatabase].join('|')).digest('hex').slice(0, 16);
  if (values.apply) requireMatch(values['expected-target'] === fingerprint,
    'Target belum diverifikasi. Jalankan pratinjau lalu cocokkan penanda target.');
  const periodId = values.period === undefined ? null : Number(values.period);
  requireMatch(periodId === null || Number.isSafeInteger(periodId) && periodId > 0, 'ID periode tidak valid.');

  process.env.SIPKITA_ISCP_PROPOSAL_CODE = parsed.SIPKITA_ISCP_PROPOSAL_CODE ?? '';
  const configured = parsed.SIPKITA_TA_PROPOSAL_CODE?.trim();
  process.env.SIPKITA_TA_PROPOSAL_CODE = configured || 'PROPOSAL_TA';
  const proposalCode = regularProposalCode('TA');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) });
  try {
    const result = await prisma.$transaction(async (tx) => {
      if (!values.apply) await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      const [identity] = await tx.$queryRaw`SELECT current_database() AS name`;
      requireMatch(identity.name === expectedDatabase, 'Nama database aktual berbeda dari profil.');
      return seedTaSettings(tx, { apply: values.apply, periodId, proposalCode });
    }, { isolationLevel: 'Serializable', timeout: 20000 });
    console.log(JSON.stringify({
      mode: values.apply ? 'apply' : 'preview', profile: values.profile,
      database: expectedDatabase, target: fingerprint, proposalConfigured: Boolean(configured), ...result,
    }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof SeedConflict ? error.message : 'Seeder TA gagal (' + (error.code ?? 'UNKNOWN') + ').');
    process.exitCode = 1;
  });
}

