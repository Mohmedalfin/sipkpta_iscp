import { Prisma } from '@prisma/client';
import { regularFinalizationRows as stageFinalizationRows } from './finalisasi-dispatch.service.js';
import { reviewProposalPredicate } from './reviewer-stage.service.js';

const sorting = {
  baru: Prisma.sql`diajukan_at DESC, id DESC`,
  lama: Prisma.sql`diajukan_at ASC, id ASC`,
  nama_asc: Prisma.sql`lower(mahasiswa->>'nama_lengkap') ASC, id ASC`,
};

function candidateFilters(prodiId, query, workspace) {
  const filters = [
    Prisma.sql`m.program_studi_id = ${prodiId}`,
    Prisma.sql`t.kode_tahap = ${query.tahap}`,
    Prisma.sql`p.jenis_pengajuan = 'REGULER' AND p.status_pengajuan <> 'DRAFT'`,
    query.tahap !== 'KP'
      ? Prisma.sql`p.pilihan_topik IN ('BARU', 'LANJUT') AND p.diajukan_at IS NOT NULL`
      : Prisma.sql`p.pilihan_topik = 'BARU'`,
  ];
  if (query.periode) filters.push(Prisma.sql`p.periode_akademik_id = ${query.periode}`);
  if (query.pengajuan_id) filters.push(Prisma.sql`p.id = ${query.pengajuan_id}`);
  if (query.status_pengajuan) filters.push(Prisma.sql`p.status_pengajuan = ${query.status_pengajuan}`);
  if (query.q) {
    const keyword = '%' + query.q.replace(/[\\%_]/g, '\\$&') + '%';
    filters.push(Prisma.sql`(m.nim ILIKE ${keyword} OR m.nama_lengkap ILIKE ${keyword}
      OR vt.judul_penelitian ILIKE ${keyword})`);
  }
  if (query.dosen_id) {
    const kind = workspace === 'reviewer' ? 'REVIEWER' : 'PEMBIMBING';
    filters.push(Prisma.sql`EXISTS (
      SELECT 1 FROM penugasan_dosen a WHERE a.pengajuan_id = p.id
        AND a.dosen_id = ${query.dosen_id} AND a.jenis_penugasan = ${kind}
        AND a.status_penugasan = 'AKTIF'
    )`);
  }
  return Prisma.join(filters, ' AND ');
}

// Match the KP finalization gates for filtering before pagination. The legacy detail still owns the gate explanations.
function workspaceRows(prodiId, query, workspace) {
  return Prisma.sql`
    WITH candidates AS (
      SELECT p.id, p.nomor_pengajuan, p.status_pengajuan, p.status_pengerjaan, p.diajukan_at,
        p.status_pemeriksaan_berkas, p.status_pemeriksaan_akademik, p.versi_topik_id,
        p.periode_akademik_id, t.kode_tahap, vt.judul_penelitian AS judul_terkini,
        jsonb_build_object('id', m.id, 'nim', m.nim, 'nama_lengkap', m.nama_lengkap) AS mahasiswa,
        jsonb_build_object('id', pa.id, 'tahun_ajaran', pa.tahun_ajaran, 'semester', pa.semester) AS periode_akademik,
        vd.status_verifikasi,
        proposal.id AS proposal_terkini_id,
        CASE WHEN pembimbing.id IS NOT NULL THEN jsonb_build_object(
          'penugasan_id', pembimbing.id, 'dosen_id', d.id, 'nama_lengkap', d.nama_lengkap,
          'sumber_penugasan', pembimbing.sumber_penugasan, 'asal_penugasan_id', pembimbing.asal_penugasan_id
        ) END AS pembimbing,
        EXISTS (SELECT 1 FROM bimbingan b WHERE b.pengajuan_id = p.id) AS sudah_ada_bimbingan,
        EXISTS (SELECT 1 FROM penyelesaian_tahap pt WHERE pt.pengajuan_id = p.id) AS sudah_selesai
      FROM pengajuan p
      JOIN mahasiswa m ON m.id = p.mahasiswa_id
      JOIN tahap_akademik t ON t.id = p.tahap_akademik_id
      JOIN periode_akademik pa ON pa.id = p.periode_akademik_id
      LEFT JOIN versi_topik vt ON vt.id = p.versi_topik_id
      LEFT JOIN verifikasi_data_diri vd ON vd.mahasiswa_id = m.id
      LEFT JOIN penugasan_dosen pembimbing ON pembimbing.pengajuan_id = p.id
        AND pembimbing.jenis_penugasan = 'PEMBIMBING' AND pembimbing.status_penugasan = 'AKTIF'
      LEFT JOIN dosen d ON d.id = pembimbing.dosen_id
      LEFT JOIN LATERAL (
        SELECT dp.id FROM dokumen_pengajuan dp
        JOIN persyaratan_pengajuan pp ON pp.id = dp.persyaratan_pengajuan_id
        JOIN jenis_dokumen jd ON jd.id = pp.jenis_dokumen_id
        WHERE dp.pengajuan_id = p.id AND dp.is_terkini AND ${reviewProposalPredicate(query.tahap)}
        ORDER BY dp.id LIMIT 1
      ) proposal ON true
      WHERE ${candidateFilters(prodiId, query, workspace)}
    ), reviews AS (
      SELECT c.id, count(*)::int AS aktif,
        (count(*) FILTER (WHERE latest.hasil_review = 'LAYAK'))::int AS layak
      FROM candidates c
      JOIN penugasan_dosen pd ON pd.pengajuan_id = c.id
        AND pd.jenis_penugasan = 'REVIEWER' AND pd.status_penugasan = 'AKTIF'
      LEFT JOIN review_proposal rp ON rp.penugasan_dosen_id = pd.id
      LEFT JOIN LATERAL (
        SELECT rr.hasil_review FROM riwayat_review rr
        WHERE rr.review_proposal_id = rp.id AND rr.dokumen_pengajuan_id = c.proposal_terkini_id
          AND rr.versi_topik_id = c.versi_topik_id
        ORDER BY rr.putaran_ke DESC, rr.id DESC LIMIT 1
      ) latest ON true
      GROUP BY c.id
    ), classified AS (
      SELECT c.*, coalesce(r.aktif, 0) AS jumlah_reviewer_aktif,
        coalesce(r.layak, 0) AS jumlah_reviewer_layak_terkini,
        CASE WHEN r.aktif IS NULL THEN 'BELUM_DITUGASKAN'
          WHEN r.layak = r.aktif THEN 'REVIEW_SELESAI'
          ELSE 'DALAM_REVIEW' END AS status_review,
        CASE WHEN c.pembimbing IS NOT NULL THEN 'SUDAH_DITETAPKAN'
          WHEN c.kode_tahap = 'KP' AND c.status_pengajuan = 'ACC' AND c.diajukan_at IS NOT NULL
            AND c.status_pemeriksaan_berkas = 'OK_LENGKAP'
            AND c.status_pemeriksaan_akademik = 'OK_LENGKAP'
            AND c.status_verifikasi = 'TERVERIFIKASI'
            AND c.proposal_terkini_id IS NOT NULL AND c.versi_topik_id IS NOT NULL
            AND r.aktif > 0 AND r.layak = r.aktif THEN 'SIAP_DITETAPKAN'
          ELSE 'BELUM_SIAP' END AS status_finalisasi
      FROM candidates c LEFT JOIN reviews r ON r.id = c.id
    )`;
}

export async function queryKaprodiWorkspace(db, prodiId, query, workspace, windows = null) {
  const statusColumn = workspace === 'reviewer' ? Prisma.sql`status_review` : Prisma.sql`status_finalisasi`;
  const filters = [];
  if (workspace === 'reviewer' && query.status === 'SUDAH_DITUGASKAN') {
    filters.push(Prisma.sql`jumlah_reviewer_aktif > 0`);
  } else if (query.status) filters.push(Prisma.sql`${statusColumn} = ${query.status}`);
  if (query.draf_siap && workspace === 'reviewer') filters.push(Prisma.sql`
    pembimbing IS NULL AND NOT sudah_selesai AND coalesce(status_pengerjaan, '') NOT IN ('SELESAI', 'DITUTUP')
    AND status_pengajuan IN ('DIAJUKAN', 'ACC') AND proposal_terkini_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM draf_penugasan_dosen d
      WHERE d.pengajuan_id = classified.id AND d.jenis_penugasan = 'REVIEWER')`);
  if (query.draf_siap && workspace === 'pembimbing') {
    const periodIds = [...windows].filter(([, status]) => status === 'DIBUKA').map(([id]) => id);
    filters.push(periodIds.length ? Prisma.sql`
    periode_akademik_id IN (${Prisma.join(periodIds)})
    AND
    NOT sudah_selesai AND coalesce(status_pengerjaan, '') NOT IN ('SELESAI', 'DITUTUP')
    AND (
      (pembimbing IS NULL AND status_finalisasi IN ('SIAP_DITETAPKAN', 'PERLU_PENETAPAN_MANUAL', 'SIAP_DIWARISKAN'))
      OR (pembimbing IS NOT NULL AND status_pengajuan = 'ACC' AND NOT sudah_ada_bimbingan
        ${query.tahap !== 'KP' ? Prisma.sql`AND is_ready` : Prisma.empty})
    )
    AND EXISTS (SELECT 1 FROM draf_penugasan_dosen d
      WHERE d.pengajuan_id = classified.id AND d.jenis_penugasan = 'PEMBIMBING'
      AND d.dosen_id IS DISTINCT FROM (classified.pembimbing->>'dosen_id')::int)
    ` : Prisma.sql`FALSE`);
  }
  const matchingFilters = filters.length ? Prisma.sql`WHERE ${Prisma.join(filters, ' AND ')}` : Prisma.empty;
  const administrativeApprovals = workspace === 'reviewer'
    ? Prisma.sql`, (SELECT count(*)::int FROM classified WHERE status_pengajuan = 'ACC') AS approved`
    : Prisma.empty;
  const orderBy = sorting[query.sort];
  const offset = (query.page - 1) * query.limit;
  const source = query.tahap !== 'KP'
    ? stageFinalizationRows(candidateFilters(prodiId, query, workspace), query.tahap) : workspaceRows(prodiId, query, workspace);
  const [result] = await db.$queryRaw(Prisma.sql`
    ${source},
    matching AS (SELECT * FROM classified ${matchingFilters}),
    page AS (SELECT * FROM matching ORDER BY ${orderBy} LIMIT ${query.limit} OFFSET ${offset}), status_counts AS (
      SELECT ${statusColumn} AS status, count(*)::int AS total FROM classified GROUP BY ${statusColumn}
    )
    SELECT (SELECT count(*)::int FROM matching) AS total,
      (SELECT coalesce(jsonb_object_agg(status, total), '{}'::jsonb) FROM status_counts) AS counts,
      coalesce(jsonb_agg(to_jsonb(page) ORDER BY ${orderBy}), '[]'::jsonb) AS items
      ${administrativeApprovals}
    FROM page`);
  return result;
}
