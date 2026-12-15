import { REGULAR_UPLOAD_LIMIT, regularProposalCode } from './pengajuan-reguler-rules.service.js';

export const EXTENSION_APPLICATION = 'PERPANJANGAN';
export const EXTENSION_PROCESS = 'PENGAJUAN_PERPANJANGAN';
export const EXTENSION_STAGES = Object.freeze(['KP', 'ISCP', 'TA']);
export const EXTENSION_TOPIC_CHOICES = Object.freeze(['LANJUT', 'BARU']);
export const ACTIVE_EXTENSION_SCOPE = { jenis_pengajuan: EXTENSION_APPLICATION, status_pengajuan: { not: 'TIDAK_ACC' } };

export const EXTENSION_SOURCE_PERIOD_ONGOING = {
  code: 'SOURCE_PERIOD_ONGOING',
  message: 'Anda masih dalam masa bimbingan. Perpanjangan tersedia setelah semester berjalan berakhir jika tahap belum selesai.',
};

export const EXTENSION_PERIOD_NOT_STARTED = {
  code: 'TARGET_PERIOD_NOT_STARTED',
  message: 'Semester tujuan belum dimulai. Pengajuan perpanjangan dapat dilakukan setelah semester tujuan dimulai.',
};

const hourMs = 60 * 60 * 1000;

function academicDateMidnightWib(date) {
  // Kolom DATE Prisma berupa tanggal pada tengah malam UTC.
  return date.getTime() - 7 * hourMs;
}

export function extensionPeriodStart(period) {
  return new Date(academicDateMidnightWib(period.tanggal_mulai));
}

export function extensionSourcePeriodEnded(period, now) {
  // Tanggal selesai masih termasuk hari terakhir semester berjalan.
  return now.getTime() >= academicDateMidnightWib(period.tanggal_selesai) + 24 * hourMs;
}

export function extensionProposalCode(stage) {
  return stage === 'KP' ? 'PROPOSAL_KP' : regularProposalCode(stage);
}

export function extensionRequirementAllowed(type, requirement, stage) {
  if (!type.format_diizinkan.some((format) => format.toLowerCase() === 'pdf') ||
    !Number.isInteger(type.maks_ukuran_mb) || type.maks_ukuran_mb < 1) return false;
  const proposalCode = extensionProposalCode(stage);
  const isProposal = EXTENSION_STAGES.some((item) => extensionProposalCode(item) === type.kode_jenis);
  if (!isProposal) return true;
  return requirement.pilihan_topik === 'BARU' && type.kode_jenis === proposalCode &&
    requirement.is_wajib && !requirement.boleh_gunakan_dokumen_sebelumnya &&
    requirement.is_aktif !== false && type.is_aktif &&
    type.format_diizinkan.length === 1 &&
    type.maks_ukuran_mb * 1024 * 1024 <= REGULAR_UPLOAD_LIMIT;
}

export async function lockExtensionRequirements(tx, periodId) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(20261211, ${periodId}::int) IS NULL AS locked`;
}

export async function loadExtensionRequirements(db, { periodId, stageId, stageCode }, choices) {
  const rows = await db.persyaratanPengajuan.findMany({
    where: { periode_akademik_id: periodId, tahap_akademik_id: stageId,
      jenis_pengajuan: EXTENSION_APPLICATION, pilihan_topik: { in: choices }, is_aktif: true },
    select: {
      id: true, pilihan_topik: true, is_wajib: true, boleh_gunakan_dokumen_sebelumnya: true,
      urutan_tampil: true, petunjuk: true,
      jenis_dokumen: { select: {
        id: true, kode_jenis: true, nama_jenis: true, kategori_dokumen: true,
        format_diizinkan: true, maks_ukuran_mb: true, is_aktif: true,
      } },
    },
    orderBy: [{ urutan_tampil: 'asc' }, { id: 'asc' }],
  });
  return Object.fromEntries(choices.map((choice) => {
    const rules = rows.filter((row) => row.pilihan_topik === choice);
    const isAvailable = ({ jenis_dokumen: type }) => type.is_aktif && type.kategori_dokumen === 'PENGAJUAN';
    const available = rules.filter(isAvailable);
    const valid = available.length > 0 &&
      rules.every((row) => !row.is_wajib || isAvailable(row)) &&
      available.every((row) => extensionRequirementAllowed(row.jenis_dokumen, row, stageCode)) &&
      (choice !== 'BARU' || available.some((row) => row.jenis_dokumen.kode_jenis === extensionProposalCode(stageCode)));
    return [choice, valid ? available : null];
  }));
}

export async function findHistoricalProposal(db, row, fileSelect = { nama_file_asli: true, mime_type: true }) {
  if (row.pilihan_topik !== 'LANJUT' || !row.pengajuan_sebelumnya_id || !row.versi_topik_id) return null;
  const code = extensionProposalCode(row.tahap_akademik.kode_tahap);
  if (!code) return null;
  return db.dokumenPengajuan.findFirst({ where: { pengajuan_id: row.pengajuan_sebelumnya_id, is_terkini: true,
    pengajuan: { mahasiswa_id: row.mahasiswa_id, tahap_akademik_id: row.tahap_akademik_id,
      status_pengajuan: 'ACC', topik_penelitian_id: row.topik_penelitian_id, versi_topik_id: row.versi_topik_id },
    persyaratan_pengajuan: { tahap_akademik_id: row.tahap_akademik_id, jenis_dokumen: { kode_jenis: code } },
    dokumen: { mime_type: 'application/pdf' } },
  orderBy: { id: 'desc' }, select: { id: true, pengajuan_id: true, dokumen: { select: fileSelect } } });
}
