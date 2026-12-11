import { continuationScope } from './continuation-policy.service.js';
import { Prisma } from '@prisma/client';
import { REGULAR_UPLOAD_LIMIT as ISCP_UPLOAD_LIMIT, regularProposalCode as iscpProposalCode, regularRequirementAllowed as iscpRequirementAllowed } from './shared/pengajuan-reguler-rules.service.js';
import { assertPrivateStorage as assertProposalPrivateStorage } from './shared/proposal-storage.service.js';
import { EXTENSION_APPLICATION } from './shared/perpanjangan-rules.service.js';

export const REVIEW_STAGES = Object.freeze(['KP', 'ISCP', 'TA']);
const KP_SCOPE = { jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU', tahap_akademik: { kode_tahap: 'KP' } };

export function reviewerCandidateWhere(prodiId) {
  return { program_studi_id: prodiId, status_data: 'AKTIF',
    user: { status_akun: 'AKTIF', user_roles_diperoleh: { some: { role: { kode_peran: 'REVIEWER' } } } },
  };
}

export function reviewerApplicationScope(stage) {
  if (['ISCP', 'TA'].includes(stage)) return continuationScope(stage);
  if (stage === 'KP') return KP_SCOPE;
  throw new TypeError('Unsupported reviewer stage.');
}

export function extensionReviewerScope(stage) {
  return { jenis_pengajuan: EXTENSION_APPLICATION, pilihan_topik: 'BARU',
    tahap_akademik: { kode_tahap: stage }, diajukan_at: { not: null } };
}

export function reviewerTaskScope(stage) {
  return { OR: [reviewerApplicationScope(stage), extensionReviewerScope(stage)] };
}

export async function reviewerStageEnabled(db, stage) {
  if (stage === 'KP') return true;
  const code = iscpProposalCode(stage);
  if (!['ISCP', 'TA'].includes(stage) || !code) return false;
  const type = await db.jenisDokumen.findFirst({ where: { kode_jenis: code, kategori_dokumen: 'PENGAJUAN' },
    select: { kode_jenis: true, is_aktif: true, format_diizinkan: true, maks_ukuran_mb: true } });
  return Boolean(type && iscpRequirementAllowed(type, { is_wajib: true, boleh_gunakan_dokumen_sebelumnya: false }, stage));
}

// Shared predicate for the workspace read model and the review engine.
export function reviewProposalPredicate(stage) {
  const code = stage === 'KP' ? 'PROPOSAL_KP' : iscpProposalCode(stage);
  if (!code) return Prisma.sql`FALSE`;
  const strict = Prisma.sql`jd.kode_jenis = ${code} AND jd.is_aktif AND jd.kategori_dokumen = 'PENGAJUAN'
    AND EXISTS (SELECT 1 FROM unnest(jd.format_diizinkan) AS format WHERE lower(format) = 'pdf')
    AND jd.maks_ukuran_mb BETWEEN 1 AND ${ISCP_UPLOAD_LIMIT / (1024 * 1024)}
    AND pp.is_aktif AND pp.is_wajib AND NOT pp.boleh_gunakan_dokumen_sebelumnya
    AND pp.periode_akademik_id = p.periode_akademik_id AND pp.tahap_akademik_id = p.tahap_akademik_id
    AND pp.jenis_pengajuan = p.jenis_pengajuan AND pp.pilihan_topik = p.pilihan_topik
    AND dp.sumber_dokumen = 'UNGGAH_BARU' AND dp.sumber_dokumen_pengajuan_id IS NULL
    AND EXISTS (SELECT 1 FROM dokumen f WHERE f.id = dp.dokumen_id AND f.mime_type = 'application/pdf')`;
  return stage === 'KP' ? Prisma.sql`(CASE WHEN p.jenis_pengajuan = ${EXTENSION_APPLICATION}
    THEN (${strict}) ELSE jd.kode_jenis = 'PROPOSAL_KP' END)` : strict;
}

export async function reviewProposalIds(db, applicationIds, stage) {
  if (!applicationIds.length) return [];
  const rows = await db.$queryRaw(Prisma.sql`
    SELECT DISTINCT ON (p.id) dp.id
    FROM pengajuan p
    JOIN dokumen_pengajuan dp ON dp.pengajuan_id = p.id AND dp.is_terkini
    JOIN persyaratan_pengajuan pp ON pp.id = dp.persyaratan_pengajuan_id
    JOIN jenis_dokumen jd ON jd.id = pp.jenis_dokumen_id
    WHERE p.id IN (${Prisma.join(applicationIds)}) AND ${reviewProposalPredicate(stage)}
    ORDER BY p.id, dp.id`);
  return rows.map(({ id }) => id);
}

export async function ensureReviewerPrivateStorage(stage) {
  if (stage !== 'KP') await assertProposalPrivateStorage();
}
