import { continuationPolicy } from '../continuation-policy.service.js';
export const REGULAR_PATHS = Object.freeze(['BARU', 'LANJUT']);
export function regularProposalCode(stage = 'ISCP') {
  const policy = continuationPolicy(stage);
  const code = process.env[policy.proposalEnvironment]?.trim();
  return code && !policy.forbiddenProposalCodes.includes(code) && (!policy.forbiddenProposalEnvironment || code !== process.env[policy.forbiddenProposalEnvironment]?.trim()) && /^[A-Z][A-Z0-9_]{1,49}$/.test(code) ? code : null;
}
export const REGULAR_UPLOAD_LIMIT = 10 * 1024 * 1024;
export const REGULAR_SCOPE = {
  jenis_pengajuan: 'REGULER',
  pilihan_topik: {
    in: REGULAR_PATHS
  },
  tahap_akademik: {
    kode_tahap: 'ISCP'
  }
};
export class RegularApplicationError extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, {
      status,
      code,
      details
    });
  }
}
export function regularRequirementAllowed(type, requirement, stage = 'ISCP') {
  if (type.kode_jenis === 'PROPOSAL_KP') return false;
  if (type.kode_jenis !== regularProposalCode(stage)) return true;
  return type.is_aktif && type.format_diizinkan.some(value => value.toLowerCase() === 'pdf') && Number.isInteger(type.maks_ukuran_mb) && type.maks_ukuran_mb > 0 && type.maks_ukuran_mb * 1024 * 1024 <= REGULAR_UPLOAD_LIMIT && requirement.is_wajib && !requirement.boleh_gunakan_dokumen_sebelumnya && requirement.is_aktif !== false;
}
export async function lockRegularRequirements(tx, periodId) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(20261124, ${periodId}::int) IS NULL AS locked`;
}
export async function regularRequirements(db, periodId, stageId, paths) {
  return db.persyaratanPengajuan.findMany({
    where: {
      periode_akademik_id: periodId,
      tahap_akademik_id: stageId,
      jenis_pengajuan: 'REGULER',
      pilihan_topik: {
        in: paths
      },
      is_aktif: true,
      jenis_dokumen: {
        is_aktif: true,
        kategori_dokumen: 'PENGAJUAN'
      }
    },
    include: {
      jenis_dokumen: true
    },
    orderBy: [{
      urutan_tampil: 'asc'
    }, {
      id: 'asc'
    }]
  });
}
export function regularProposal(requirements, stage = 'ISCP') {
  const code = regularProposalCode(stage);
  return code ? requirements.find(item => item.jenis_dokumen.kode_jenis === code && regularRequirementAllowed(item.jenis_dokumen, item, stage)) : undefined;
}
