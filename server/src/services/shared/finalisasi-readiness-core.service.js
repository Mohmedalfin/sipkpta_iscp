import { Prisma } from '@prisma/client';
import { COMPLETED, validCompletionSnapshot } from './completion-snapshot.service.js';
import { reviewProposalPredicate } from '../reviewer-stage.service.js';
import { supervisorInheritanceSource } from '../supervisor-inheritance-policy.service.js';
export const REGULAR_FINALIZATION_STATUSES = Object.freeze(['BELUM_SIAP', 'SIAP_DIWARISKAN', 'PERLU_PENETAPAN_MANUAL', 'SUDAH_DITETAPKAN']);
export const REGULAR_SUPERVISOR_SOURCE = Object.freeze({
  WARISAN: 'WARISAN',
  KAPRODI: 'KAPRODI'
});
function eligibleSupervisor(lecturerId) {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM dosen eligible
    JOIN users u ON u.id = eligible.user_id AND u.status_akun = 'AKTIF'
    JOIN user_roles ur ON ur.user_id = u.id
    JOIN roles r ON r.id = ur.role_id AND r.kode_peran = 'PEMBIMBING'
    WHERE eligible.id = ${lecturerId} AND eligible.program_studi_id = m.program_studi_id
      AND eligible.status_data = 'AKTIF'
  )`;
}

// One scoped read model for the list, details, and locked write transactions.
export function regularFinalizationRows(filter, stage = 'ISCP') {
  const snapshot = validCompletionSnapshot({
    approved: Prisma.sql`kp.status_pengajuan`,
    sameScope: Prisma.sql`aturan.tahap_akademik_id = kp.tahap_akademik_id
      AND aturan.periode_akademik_id = kp.periode_akademik_id`,
    minimum: Prisma.sql`bukti.minimal_bimbingan_saat_acc`,
    count: Prisma.sql`bukti.jumlah_bimbingan_saat_acc`
  });
  return Prisma.sql`
    WITH continuation_facts AS (
      SELECT p.id, p.nomor_pengajuan, p.pilihan_topik, p.status_pengajuan, p.status_pengerjaan, p.diajukan_at,
        p.status_pemeriksaan_berkas, p.status_pemeriksaan_akademik, p.versi_topik_id, p.pengajuan_prasyarat_id,
        p.periode_akademik_id, t.kode_tahap, vt.judul_penelitian AS judul_terkini,
        pa.status_periode, pa.tanggal_mulai, pa.tanggal_selesai,
        jsonb_build_object('id', m.id, 'nim', m.nim, 'nama_lengkap', m.nama_lengkap) AS mahasiswa,
        jsonb_build_object('id', pa.id, 'tahun_ajaran', pa.tahun_ajaran, 'semester', pa.semester) AS periode_akademik,
        vd.status_verifikasi, (m.status_data = 'AKTIF' AND student.status_akun = 'AKTIF') AS owner_active,
        (p.diputuskan_at IS NOT NULL AND p.diputuskan_oleh_user_id IS NOT NULL) AS admin_recorded,
        (bukti.id IS NOT NULL AND kp.status_pengerjaan = ${COMPLETED} AND ${snapshot}) IS TRUE AS kp_valid,
        (t.is_aktif AND vt.topik_penelitian_id = p.topik_penelitian_id AND topik.mahasiswa_id = m.id
          AND vt.judul_penelitian ~ '[^[:space:]]' AND vt.objek_penelitian ~ '[^[:space:]]'
          AND vt.lokasi_penelitian ~ '[^[:space:]]') IS TRUE AS topik_valid,
        proposal.id AS proposal_terkini_id,
        CASE WHEN proposal.id IS NOT NULL THEN jsonb_build_object(
          'id', proposal.id, 'nomor_versi', proposal.nomor_versi, 'versi_topik_id', p.versi_topik_id
        ) END AS proposal_terkini,
        NOT EXISTS (
          SELECT 1 FROM persyaratan_pengajuan syarat
          JOIN jenis_dokumen jenis ON jenis.id = syarat.jenis_dokumen_id
          LEFT JOIN dokumen_pengajuan dp ON dp.persyaratan_pengajuan_id = syarat.id
            AND dp.pengajuan_id = p.id AND dp.is_terkini
          WHERE syarat.tahap_akademik_id = p.tahap_akademik_id AND syarat.periode_akademik_id = p.periode_akademik_id
            AND syarat.jenis_pengajuan = p.jenis_pengajuan AND syarat.pilihan_topik = p.pilihan_topik
            AND syarat.is_aktif AND jenis.is_aktif AND jenis.kategori_dokumen = 'PENGAJUAN'
            AND (syarat.is_wajib OR dp.id IS NOT NULL)
            AND dp.status_pemeriksaan IS DISTINCT FROM 'OK_LENGKAP'
        ) AS dokumen_valid,
        reviews.aktif AS jumlah_reviewer_aktif, reviews.layak AS jumlah_layak_versi_terkini,
        CASE WHEN mentor.id IS NOT NULL THEN jsonb_build_object(
          'penugasan_id', mentor.id, 'dosen_id', active_dosen.id, 'nama_lengkap', active_dosen.nama_lengkap,
          'sumber_penugasan', mentor.sumber_penugasan, 'asal_penugasan_id', mentor.asal_penugasan_id,
          'tipe', CASE WHEN mentor.sumber_penugasan = 'KAPRODI' AND mentor.asal_penugasan_id IS NOT NULL
            THEN 'DIGANTI' ELSE mentor.sumber_penugasan END
        ) END AS pembimbing,
        (${eligibleSupervisor(Prisma.sql`mentor.dosen_id`)} AND (
          (mentor.sumber_penugasan = 'WARISAN' AND mentor.asal_penugasan_id = sumber.id
            AND mentor.dosen_id = sumber.dosen_id AND asal.jumlah = 1 AND sumber_dosen.user_id = bukti.disetujui_oleh_user_id)
          OR (mentor.sumber_penugasan = 'KAPRODI' AND (mentor.asal_penugasan_id IS NULL
            OR (sebelumnya.pengajuan_id = p.id AND sebelumnya.jenis_penugasan = 'PEMBIMBING'
              AND sebelumnya.status_penugasan = 'NONAKTIF' AND sebelumnya.berakhir_at <= mentor.mulai_at)))
        )) IS TRUE AS pembimbing_valid,
        CASE WHEN asal.jumlah > 1 THEN ${`PEMBIMBING_${supervisorInheritanceSource(stage)}_AMBIGU`}
          WHEN sumber.id IS NULL OR sumber_dosen.user_id IS DISTINCT FROM bukti.disetujui_oleh_user_id
            THEN ${`PEMBIMBING_${supervisorInheritanceSource(stage)}_TIDAK_DITEMUKAN`}
          WHEN NOT ${eligibleSupervisor(Prisma.sql`sumber.dosen_id`)} THEN ${`PEMBIMBING_${supervisorInheritanceSource(stage)}_TIDAK_ELIGIBLE`}
        END AS alasan_warisan,
        sumber.id AS asal_penugasan_kp_id, sumber.dosen_id AS dosen_warisan_id,
        EXISTS (SELECT 1 FROM bimbingan b WHERE b.pengajuan_id = p.id) AS sudah_ada_bimbingan,
        EXISTS (SELECT 1 FROM penyelesaian_tahap selesai WHERE selesai.pengajuan_id = p.id) AS sudah_selesai
      FROM pengajuan p
      JOIN mahasiswa m ON m.id = p.mahasiswa_id
      JOIN users student ON student.id = m.user_id
      JOIN tahap_akademik t ON t.id = p.tahap_akademik_id
      JOIN periode_akademik pa ON pa.id = p.periode_akademik_id
      LEFT JOIN verifikasi_data_diri vd ON vd.mahasiswa_id = m.id
      LEFT JOIN versi_topik vt ON vt.id = p.versi_topik_id
      LEFT JOIN topik_penelitian topik ON topik.id = p.topik_penelitian_id
      LEFT JOIN pengajuan kp ON kp.id = p.pengajuan_prasyarat_id AND kp.mahasiswa_id = m.id
        AND kp.jenis_pengajuan IN ('REGULER', 'PERPANJANGAN') AND kp.pilihan_topik IN ('BARU', 'LANJUT')
        AND EXISTS (SELECT 1 FROM tahap_akademik k WHERE k.id = kp.tahap_akademik_id
          AND k.kode_tahap = ${supervisorInheritanceSource(stage)})
      LEFT JOIN penyelesaian_tahap bukti ON bukti.pengajuan_id = kp.id
      LEFT JOIN aturan_penyelesaian_tahap aturan ON aturan.id = bukti.aturan_penyelesaian_tahap_id
      LEFT JOIN LATERAL (
        SELECT count(*)::int AS jumlah, min(pd.id) AS penugasan_id
        FROM penugasan_dosen pd
        WHERE pd.pengajuan_id = kp.id AND pd.jenis_penugasan = 'PEMBIMBING' AND pd.mulai_at <= bukti.disetujui_at
          AND ((pd.status_penugasan = 'AKTIF' AND pd.berakhir_at IS NULL)
            OR (pd.status_penugasan = 'NONAKTIF' AND pd.berakhir_at > bukti.disetujui_at))
      ) asal ON true
      LEFT JOIN penugasan_dosen sumber ON sumber.id = asal.penugasan_id AND asal.jumlah = 1
      LEFT JOIN dosen sumber_dosen ON sumber_dosen.id = sumber.dosen_id
      LEFT JOIN penugasan_dosen mentor ON mentor.pengajuan_id = p.id
        AND mentor.jenis_penugasan = 'PEMBIMBING' AND mentor.status_penugasan = 'AKTIF'
      LEFT JOIN penugasan_dosen sebelumnya ON sebelumnya.id = mentor.asal_penugasan_id
      LEFT JOIN dosen active_dosen ON active_dosen.id = mentor.dosen_id
      LEFT JOIN LATERAL (
        SELECT dp.id, dp.nomor_versi
        FROM dokumen_pengajuan dp
        JOIN persyaratan_pengajuan pp ON pp.id = dp.persyaratan_pengajuan_id
        JOIN jenis_dokumen jd ON jd.id = pp.jenis_dokumen_id
        WHERE dp.pengajuan_id = p.id AND dp.is_terkini AND ${reviewProposalPredicate(stage)}
        ORDER BY dp.id LIMIT 1
      ) proposal ON true
      LEFT JOIN LATERAL (
        SELECT count(*)::int AS aktif, (count(*) FILTER (WHERE latest.hasil_review = 'LAYAK'))::int AS layak
        FROM penugasan_dosen pd
        LEFT JOIN review_proposal rp ON rp.penugasan_dosen_id = pd.id
        LEFT JOIN LATERAL (
          SELECT rr.hasil_review FROM riwayat_review rr
          WHERE rr.review_proposal_id = rp.id AND rr.dokumen_pengajuan_id = proposal.id
            AND rr.versi_topik_id = p.versi_topik_id
          ORDER BY rr.putaran_ke DESC, rr.id DESC LIMIT 1
        ) latest ON true
        WHERE pd.pengajuan_id = p.id AND pd.jenis_penugasan = 'REVIEWER' AND pd.status_penugasan = 'AKTIF'
      ) reviews ON true
      WHERE t.kode_tahap = ${stage} AND p.jenis_pengajuan = 'REGULER'
        AND p.pilihan_topik IN ('BARU', 'LANJUT') AND (${filter})
    ), continuation_gates AS (
      SELECT f.*, ARRAY_REMOVE(ARRAY[
        CASE WHEN NOT owner_active THEN 'MAHASISWA_TIDAK_AKTIF' END,
        CASE WHEN status_pengajuan <> 'ACC' OR diajukan_at IS NULL OR NOT admin_recorded THEN 'ACC_ADMIN_BELUM_TERSEDIA' END,
        CASE WHEN NOT kp_valid THEN ${`BUKTI_${supervisorInheritanceSource(stage)}_TIDAK_KONSISTEN`} END,
        CASE WHEN kp_valid AND alasan_warisan IN (${`PEMBIMBING_${supervisorInheritanceSource(stage)}_AMBIGU`}, ${`PEMBIMBING_${supervisorInheritanceSource(stage)}_TIDAK_DITEMUKAN`})
          THEN alasan_warisan END,
        CASE WHEN status_verifikasi IS DISTINCT FROM 'TERVERIFIKASI' THEN 'DATA_DIRI_BELUM_TERVERIFIKASI' END,
        CASE WHEN status_pemeriksaan_berkas <> 'OK_LENGKAP' OR NOT dokumen_valid THEN 'BERKAS_BELUM_LENGKAP' END,
        CASE WHEN status_pemeriksaan_akademik <> 'OK_LENGKAP' THEN 'NILAI_BELUM_LENGKAP' END,
        CASE WHEN proposal_terkini_id IS NULL OR NOT topik_valid THEN 'PROPOSAL_TERKINI_TIDAK_TERSEDIA' END,
        CASE WHEN jumlah_reviewer_aktif = 0 THEN 'REVIEWER_AKTIF_BELUM_ADA'
             WHEN jumlah_layak_versi_terkini <> jumlah_reviewer_aktif THEN 'REVIEW_TERKINI_BELUM_LAYAK' END,
        CASE WHEN sudah_selesai OR status_pengerjaan IN ('SELESAI', 'DITUTUP') THEN 'APPLICATION_CLOSED' END
      ]::text[], NULL) AS gate_reasons
      FROM continuation_facts f
    ), classified AS (
      SELECT g.*,
        cardinality(gate_reasons) = 0 AS is_ready,
        ARRAY_REMOVE(gate_reasons || ARRAY[
          CASE WHEN pembimbing IS NOT NULL AND NOT pembimbing_valid THEN 'PEMBIMBING_AKTIF_TIDAK_VALID'
               WHEN pembimbing IS NULL AND cardinality(gate_reasons) = 0 THEN alasan_warisan END
        ]::text[], NULL) AS reasons,
        CASE WHEN pembimbing IS NOT NULL THEN 'SUDAH_DITETAPKAN'
          WHEN cardinality(gate_reasons) > 0 THEN 'BELUM_SIAP'
          WHEN alasan_warisan IS NULL THEN 'SIAP_DIWARISKAN'
          ELSE 'PERLU_PENETAPAN_MANUAL' END AS status_finalisasi,
        CASE WHEN jumlah_reviewer_aktif = 0 THEN 'BELUM_DITUGASKAN'
          WHEN jumlah_layak_versi_terkini = jumlah_reviewer_aktif THEN 'REVIEW_SELESAI'
          ELSE 'DALAM_REVIEW' END AS status_review
      FROM continuation_gates g
    )`;
}
export async function readRegularFinalization(db, id, prodiId, stage = 'ISCP') {
  const scope = prodiId ? Prisma.sql`AND m.program_studi_id = ${prodiId}` : Prisma.empty;
  const [row] = await db.$queryRaw(Prisma.sql`
    ${regularFinalizationRows(Prisma.sql`p.id = ${id} ${scope}`, stage)} SELECT * FROM classified`);
  return row ?? null;
}
export function presentRegularFinalization(row) {
  return {
    is_ready: row.is_ready,
    status_finalisasi: row.status_finalisasi,
    reasons: row.reasons,
    proposal_terkini: row.proposal_terkini,
    jumlah_reviewer_aktif: row.jumlah_reviewer_aktif,
    jumlah_layak_versi_terkini: row.jumlah_layak_versi_terkini,
    pembimbing: row.pembimbing,
    bimbingan_terbuka: row.is_ready && row.pembimbing_valid
  };
}
