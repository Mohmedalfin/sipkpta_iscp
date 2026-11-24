export const ISCP_PATHS = Object.freeze(['BARU', 'LANJUT']);
export function iscpProposalCode() {
  const code = process.env.SIPKITA_ISCP_PROPOSAL_CODE?.trim();
  return code && code !== 'PROPOSAL_KP' && /^[A-Z][A-Z0-9_]{1,49}$/.test(code) ? code : null;
}
export const ISCP_UPLOAD_LIMIT = 10 * 1024 * 1024;
export const ISCP_SCOPE = { jenis_pengajuan: 'REGULER', pilihan_topik: { in: ISCP_PATHS },
  tahap_akademik: { kode_tahap: 'ISCP' } };

export class IscpApplicationError extends Error {
  constructor(status, code, message, details) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}

export function iscpRequirementAllowed(type, requirement) {
  if (type.kode_jenis === 'PROPOSAL_KP') return false;
  if (type.kode_jenis !== iscpProposalCode()) return true;
  return type.is_aktif && type.format_diizinkan.some((value) => value.toLowerCase() === 'pdf') &&
    Number.isInteger(type.maks_ukuran_mb) && type.maks_ukuran_mb > 0 &&
    type.maks_ukuran_mb * 1024 * 1024 <= ISCP_UPLOAD_LIMIT &&
    requirement.is_wajib && !requirement.boleh_gunakan_dokumen_sebelumnya && requirement.is_aktif !== false;
}

export async function lockIscpRequirements(tx, periodId) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(20261124, ${periodId}::int) IS NULL AS locked`;
}

export async function iscpRequirements(db, periodId, stageId, paths) {
  return db.persyaratanPengajuan.findMany({ where: {
    periode_akademik_id: periodId, tahap_akademik_id: stageId, jenis_pengajuan: 'REGULER',
    pilihan_topik: { in: paths }, is_aktif: true,
    jenis_dokumen: { is_aktif: true, kategori_dokumen: 'PENGAJUAN' },
  }, include: { jenis_dokumen: true }, orderBy: [{ urutan_tampil: 'asc' }, { id: 'asc' }] });
}

export function iscpProposal(requirements) {
  const code = iscpProposalCode();
  return code ? requirements.find((item) => item.jenis_dokumen.kode_jenis === code &&
    iscpRequirementAllowed(item.jenis_dokumen, item)) : undefined;
}
