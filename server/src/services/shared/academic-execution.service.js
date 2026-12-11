import { Prisma } from '@prisma/client';
import { continuationScope } from '../continuation-policy.service.js';
import { EXTENSION_APPLICATION } from './perpanjangan-rules.service.js';

export const approvedExtensionScope = {
  jenis_pengajuan: EXTENSION_APPLICATION, pilihan_topik: { in: ['BARU', 'LANJUT'] },
  status_pengajuan: 'ACC', diajukan_at: { not: null }, diputuskan_at: { not: null },
  diputuskan_oleh_user_id: { not: null },
};

export function academicApplicationScope(stage) {
  const regular = stage === 'KP' ? { jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU' } : continuationScope(stage);
  return { tahap_akademik: { kode_tahap: stage }, AND: [{ OR: [regular, approvedExtensionScope] }] };
}

export const historicalProposalScopeSelect = { jenis_pengajuan: true, pilihan_topik: true, mahasiswa_id: true,
  pengajuan_sebelumnya_id: true, tahap_akademik_id: true, versi_topik_id: true, topik_penelitian_id: true,
  tahap_akademik: { select: { kode_tahap: true } } };

// Columns p, pd and m are the target, the active supervisor assignment and the student.
export const extensionActivationSql = Prisma.sql`(
  p.status_pengajuan = 'ACC' AND p.diajukan_at IS NOT NULL
  AND p.diputuskan_at IS NOT NULL AND p.diputuskan_oleh_user_id IS NOT NULL
  AND pd.sumber_penugasan = 'WARISAN' AND EXISTS (
    SELECT 1 FROM pengajuan asal
    JOIN penugasan_dosen penugasan_asal ON penugasan_asal.pengajuan_id = asal.id
    JOIN dosen mentor ON mentor.id = pd.dosen_id AND mentor.status_data = 'AKTIF' AND mentor.program_studi_id = m.program_studi_id
    JOIN users akun ON akun.id = mentor.user_id AND akun.status_akun = 'AKTIF'
    JOIN user_roles ur ON ur.user_id = akun.id
    JOIN roles peran ON peran.id = ur.role_id AND peran.kode_peran = 'PEMBIMBING'
    WHERE asal.id = p.pengajuan_sebelumnya_id AND asal.mahasiswa_id = p.mahasiswa_id
      AND asal.tahap_akademik_id = p.tahap_akademik_id AND asal.periode_akademik_id <> p.periode_akademik_id
      AND asal.pengajuan_prasyarat_id IS NOT DISTINCT FROM p.pengajuan_prasyarat_id
      AND asal.status_pengajuan = 'ACC' AND asal.status_pengerjaan = 'DITUTUP'
      AND NOT EXISTS (SELECT 1 FROM penyelesaian_tahap bukti_asal WHERE bukti_asal.pengajuan_id = asal.id)
      AND penugasan_asal.id = pd.asal_penugasan_id AND penugasan_asal.dosen_id = pd.dosen_id
      AND penugasan_asal.jenis_penugasan = 'PEMBIMBING' AND penugasan_asal.status_penugasan = 'NONAKTIF'
      AND penugasan_asal.berakhir_at <= pd.mulai_at
  )
) IS TRUE`;

export async function openExtensionGuidanceIds(db, filter) {
  const rows = await db.$queryRaw(Prisma.sql`
    SELECT p.id FROM pengajuan p
    JOIN mahasiswa m ON m.id = p.mahasiswa_id AND m.status_data = 'AKTIF'
    JOIN tahap_akademik t ON t.id = p.tahap_akademik_id AND t.is_aktif
    JOIN penugasan_dosen pd ON pd.pengajuan_id = p.id AND pd.jenis_penugasan = 'PEMBIMBING' AND pd.status_penugasan = 'AKTIF'
    WHERE p.jenis_pengajuan = ${EXTENSION_APPLICATION} AND (${filter})
      AND p.status_pengerjaan IS DISTINCT FROM 'SELESAI' AND p.status_pengerjaan IS DISTINCT FROM 'DITUTUP'
      AND NOT EXISTS (SELECT 1 FROM penyelesaian_tahap selesai WHERE selesai.pengajuan_id = p.id)
      AND (${extensionActivationSql})
    ORDER BY p.id DESC`);
  return rows.map(({ id }) => id);
}
