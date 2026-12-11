import { COMPLETED, COMPLETION_HISTORY, validCompletionSnapshot } from './completion-snapshot.service.js';
export { COMPLETED, COMPLETION_HISTORY, validCompletionSnapshot };
import { Prisma } from '@prisma/client';
import { TA_POLICY } from '../ta-policy.service.js';
import { regularFinalizationRows as stageFinalizationRows } from './finalisasi-readiness-core.service.js';
import { extensionActivationSql } from './academic-execution.service.js';
import { EXTENSION_APPLICATION } from './perpanjangan-rules.service.js';
export const COMPLETION_STATUSES = Object.freeze(['BELUM_MEMENUHI', 'SIAP_ACC', 'SUDAH_ACC', 'KONFIGURASI_BELUM_LENGKAP']);
const messages = {
  BELUM_ACC_ADMINISTRATIF: 'Pengajuan belum memperoleh ACC administratif.',
  PEMBIMBING_BELUM_DITETAPKAN: 'Pengajuan belum memiliki pembimbing aktif.',
  ATURAN_TIDAK_TERSEDIA: 'Aturan aktif untuk tahap dan periode pengajuan belum tersedia.',
  MINIMAL_BIMBINGAN_BELUM_TERPENUHI: 'Jumlah bimbingan tervalidasi belum mencapai minimum.',
  SYARAT_TAMBAHAN_BELUM_DIDUKUNG: 'Aturan memuat syarat tambahan yang belum dapat diverifikasi.',
  STATUS_PENGERJAAN_TIDAK_VALID: 'Pengajuan tidak dapat diselesaikan pada status sekarang.',
  DATA_PENYELESAIAN_TIDAK_KONSISTEN: 'Bukti penyelesaian dan status pengerjaan tidak konsisten.',
  FINALISASI_TA_BELUM_SAH: 'Pengajuan TA belum memiliki finalisasi dan Pembimbing yang sah.',
  FINALISASI_ISCP_BELUM_SAH: 'Pengajuan ISCP belum memiliki finalisasi dan Pembimbing yang sah.',
  FINALISASI_PERPANJANGAN_BELUM_SAH: 'Penerusan Pembimbing pada pengajuan perpanjangan belum dapat diverifikasi.',
  JUMLAH_BIMBINGAN_DI_LUAR_BATAS: 'Jumlah bimbingan melampaui kapasitas snapshot ACC.'
};
function searchCompletion(search, name, nim, number) {
  const escaped = search?.replace(/[\\%_]/g, '\\$&');
  if (!escaped) return Prisma.empty;
  const pattern = '%' + escaped + '%';
  return Prisma.sql`AND (${name} ILIKE ${pattern} OR ${nim} ILIKE ${pattern} OR ${number} ILIKE ${pattern})`;
}

function candidateQuery(actor, {
  ids,
  search,
  stage = 'KP',
  completedOnly = false
} = {}) {
  const scope = actor.role === 'PEMBIMBING' ? Prisma.sql`d.user_id = ${actor.id} AND d.status_data = 'AKTIF' AND d.program_studi_id = m.program_studi_id` : actor.role === 'MAHASISWA' ? Prisma.sql`m.user_id = ${actor.id} AND m.status_data = 'AKTIF'` : Prisma.sql`FALSE`;
  const byId = ids ? Prisma.sql`AND p.id IN (${Prisma.join(ids)})` : Prisma.empty;
  const fixedMinimum = stage === TA_POLICY.stage;
  const bySearch = searchCompletion(search, Prisma.sql`m.nama_lengkap`, Prisma.sql`m.nim`, Prisma.sql`p.nomor_pengajuan`);
  return Prisma.sql`
      SELECT p.id, p.tahap_akademik_id, p.periode_akademik_id, p.nomor_pengajuan, p.status_pengajuan, p.status_pengerjaan,
        p.jenis_pengajuan, CASE WHEN p.jenis_pengajuan = ${EXTENSION_APPLICATION} THEN ${extensionActivationSql} END AS extension_active,
        t.is_aktif AS tahap_aktif, t.kode_tahap AS tahap,
        jsonb_build_object('id', m.id, 'nim', m.nim, 'nama_lengkap', m.nama_lengkap) AS mahasiswa,
        jsonb_build_object('id', pa.id, 'tahun_ajaran', pa.tahun_ajaran, 'semester', pa.semester) AS periode,
        CASE WHEN d.status_data = 'AKTIF' AND d.program_studi_id = m.program_studi_id THEN jsonb_build_object('id', pd.id, 'dosen_id', d.id,
          'nama_lengkap', d.nama_lengkap) END AS pembimbing,
        a.id AS aturan_id,
        ${fixedMinimum ? Prisma.sql`${TA_POLICY.minimumGuidanceSessions}::int` : Prisma.sql`a.minimal_bimbingan`} AS minimal_bimbingan,
        ${fixedMinimum ? Prisma.sql`TRUE` : Prisma.sql`a.is_aktif`} AS aturan_aktif,
        ${fixedMinimum ? Prisma.sql`NULL::text` : Prisma.sql`a.keterangan_syarat_lain`} AS keterangan_syarat_lain,
        pt.id AS penyelesaian_id, pt.disetujui_oleh_user_id AS pemberi_acc_id,
        pt.disetujui_at, pt.jumlah_bimbingan_saat_acc, pt.minimal_bimbingan_saat_acc,
        pt.catatan_penyelesaian,
        ar.tahap_akademik_id = p.tahap_akademik_id
          AND ar.periode_akademik_id = p.periode_akademik_id AS snapshot_scope_valid
      FROM pengajuan p
      JOIN tahap_akademik t ON t.id = p.tahap_akademik_id
      JOIN periode_akademik pa ON pa.id = p.periode_akademik_id
      JOIN mahasiswa m ON m.id = p.mahasiswa_id
      LEFT JOIN penugasan_dosen pd ON pd.pengajuan_id = p.id
        AND pd.jenis_penugasan = 'PEMBIMBING' AND pd.status_penugasan = 'AKTIF'
      LEFT JOIN dosen d ON d.id = pd.dosen_id
      LEFT JOIN aturan_penyelesaian_tahap a ON a.tahap_akademik_id = p.tahap_akademik_id
        AND a.periode_akademik_id = p.periode_akademik_id
      LEFT JOIN penyelesaian_tahap pt ON pt.pengajuan_id = p.id
      LEFT JOIN aturan_penyelesaian_tahap ar ON ar.id = pt.aturan_penyelesaian_tahap_id
      WHERE t.kode_tahap = ${stage} AND ((p.jenis_pengajuan = 'REGULER'
        AND p.pilihan_topik IN (${Prisma.join(stage !== 'KP' ? ['BARU', 'LANJUT'] : ['BARU'])}))
        OR (p.jenis_pengajuan = ${EXTENSION_APPLICATION} AND p.pilihan_topik IN ('BARU', 'LANJUT')
          AND p.status_pengajuan = 'ACC' AND p.diajukan_at IS NOT NULL AND p.diputuskan_at IS NOT NULL
          AND p.diputuskan_oleh_user_id IS NOT NULL))
        AND ${scope} ${byId} ${bySearch} ${completedOnly ? Prisma.sql`AND pt.id IS NOT NULL` : Prisma.empty}
`;
}
export async function lockStageCompletionRules(db, actor, ids, stage = 'KP') {
  const rows = await db.$queryRaw(Prisma.sql`
    SELECT id FROM aturan_penyelesaian_tahap
    WHERE id IN (
      SELECT aturan_id FROM (${candidateQuery(actor, {
    ids,
    stage
  })}) AS candidate
      WHERE penyelesaian_id IS NULL
    ) ORDER BY id FOR SHARE`);
  return new Set(rows.map(({
    id
  }) => id));
}
function readinessQuery(actor, filters) {
  const scope = filters.includePeriods
    ? Prisma.sql`accessible AS (${candidateQuery(actor, { ...filters, search: undefined })}),
      candidates AS (
        SELECT * FROM accessible WHERE TRUE
        ${filters.periodeId ? Prisma.sql`AND periode_akademik_id = ${filters.periodeId}` : Prisma.empty}
        ${searchCompletion(filters.search, Prisma.sql`mahasiswa->>'nama_lengkap'`,
          Prisma.sql`mahasiswa->>'nim'`, Prisma.sql`nomor_pengajuan`)}
      )`
    : Prisma.sql`candidates AS (${candidateQuery(actor, filters)})`;
  const checkIscp = ['ISCP', 'TA'].includes(filters.stage) && !filters.completedOnly;
  const finalization = checkIscp ? Prisma.sql`, finalization AS (
    ${stageFinalizationRows(Prisma.sql`p.id IN (SELECT id FROM candidates WHERE penyelesaian_id IS NULL AND jenis_pengajuan = 'REGULER')`, filters.stage)}
    SELECT id, (is_ready AND pembimbing_valid) AS valid FROM classified
  )` : Prisma.empty;
  return Prisma.sql`
    WITH ${scope} ${finalization}, counts AS (
      SELECT b.pengajuan_id, COUNT(*)::int AS total
      FROM bimbingan b JOIN candidates c ON c.id = b.pengajuan_id
      WHERE b.status_bimbingan = 'TERVALIDASI' AND c.penyelesaian_id IS NULL
      GROUP BY b.pengajuan_id
    ), facts AS (
      SELECT c.*, COALESCE(b.total, 0) AS tervalidasi,
        CASE WHEN c.jenis_pengajuan = ${EXTENSION_APPLICATION} THEN c.extension_active
             ELSE ${checkIscp ? Prisma.sql`f.valid` : Prisma.sql`TRUE`} END AS finalization_valid
      FROM candidates c LEFT JOIN counts b ON b.pengajuan_id = c.id
      ${checkIscp ? Prisma.sql`LEFT JOIN finalization f ON f.id = c.id` : Prisma.empty}
    ), checked AS (
      SELECT f.*, CASE
        WHEN (penyelesaian_id IS NOT NULL) IS DISTINCT FROM (status_pengerjaan IS NOT DISTINCT FROM ${COMPLETED})
          OR (penyelesaian_id IS NOT NULL AND NOT ${validCompletionSnapshot({
    approved: Prisma.sql`status_pengajuan`,
    sameScope: Prisma.sql`snapshot_scope_valid`,
    minimum: Prisma.sql`minimal_bimbingan_saat_acc`,
    count: Prisma.sql`jumlah_bimbingan_saat_acc`
  })})
          THEN 'DATA_PENYELESAIAN_TIDAK_KONSISTEN'
        WHEN penyelesaian_id IS NOT NULL THEN 'SUDAH_ACC'
        WHEN status_pengajuan <> 'ACC' THEN 'BELUM_ACC_ADMINISTRATIF'
        WHEN status_pengerjaan = 'DITUTUP' THEN 'STATUS_PENGERJAAN_TIDAK_VALID'
        WHEN pembimbing IS NULL THEN 'PEMBIMBING_BELUM_DITETAPKAN'
        WHEN NOT tahap_aktif THEN 'STATUS_PENGERJAAN_TIDAK_VALID'
        WHEN finalization_valid IS NOT TRUE THEN CASE WHEN jenis_pengajuan = ${EXTENSION_APPLICATION} THEN 'FINALISASI_PERPANJANGAN_BELUM_SAH'
          WHEN tahap = 'TA' THEN 'FINALISASI_TA_BELUM_SAH' ELSE 'FINALISASI_ISCP_BELUM_SAH' END
        WHEN aturan_aktif IS NOT TRUE OR minimal_bimbingan < 1 THEN 'ATURAN_TIDAK_TERSEDIA'
        WHEN keterangan_syarat_lain ~ '[^[:space:]]' THEN 'SYARAT_TAMBAHAN_BELUM_DIDUKUNG'
        WHEN tervalidasi < minimal_bimbingan THEN 'MINIMAL_BIMBINGAN_BELUM_TERPENUHI'
        WHEN tervalidasi > 32767 THEN 'JUMLAH_BIMBINGAN_DI_LUAR_BATAS'
      END AS reason
      FROM facts f
    ), readiness AS (
      SELECT checked.*, CASE
        WHEN reason IS NULL THEN 'SIAP_ACC'
        WHEN reason = 'SUDAH_ACC' THEN 'SUDAH_ACC'
        WHEN reason IN ('ATURAN_TIDAK_TERSEDIA', 'SYARAT_TAMBAHAN_BELUM_DIDUKUNG')
          THEN CASE WHEN tahap IN ('ISCP', 'TA') THEN 'KONFIGURASI_BELUM_SIAP' ELSE 'KONFIGURASI_BELUM_LENGKAP' END
        ELSE 'BELUM_MEMENUHI'
      END AS status
      FROM checked
    )`;
}
export function readStageReadiness(db, actor, ids, stage = 'KP') {
  return db.$queryRaw(Prisma.sql`${readinessQuery(actor, {
    ids,
    stage
  })} SELECT * FROM readiness`);
}
export async function listStageReadiness(db, actor, query, stage = 'KP') {
  const configurationStatus = stage === 'KP' ? 'KONFIGURASI_BELUM_LENGKAP' : 'KONFIGURASI_BELUM_SIAP';
  const status = query.status ? Prisma.sql`WHERE status = ${query.status}` : Prisma.empty;
  const offset = (query.page - 1) * query.limit;
  const [result] = await db.$queryRaw(Prisma.sql`
    ${readinessQuery(actor, {
    search: query.search,
    periodeId: query.periodeId,
    includePeriods: true,
    stage
  })}, matching AS (SELECT * FROM readiness ${status}),
    page AS (SELECT * FROM matching ORDER BY id DESC LIMIT ${query.limit} OFFSET ${offset})
    SELECT (SELECT COUNT(*)::int FROM matching) AS total,
      (SELECT jsonb_build_object(
          'SIAP_ACC', COUNT(*) FILTER (WHERE status = 'SIAP_ACC'),
          'BELUM_MEMENUHI', COUNT(*) FILTER (WHERE status = 'BELUM_MEMENUHI'),
          'SUDAH_ACC', COUNT(*) FILTER (WHERE status = 'SUDAH_ACC'),
          ${configurationStatus}::text, COUNT(*) FILTER (WHERE status = ${configurationStatus})
        ) FROM readiness) AS summary,
        (SELECT COALESCE(jsonb_agg(periode ORDER BY periode_akademik_id DESC), '[]'::jsonb)
          FROM (SELECT DISTINCT periode_akademik_id, periode FROM accessible) AS periods) AS periods,
      COALESCE(jsonb_agg(to_jsonb(page) ORDER BY page.id DESC), '[]'::jsonb) AS items
    FROM page`);
  return {
    items: result.items.map(presentReadiness),
    summary: result.summary,
    periods: result.periods,
    pagination: {
      page: query.page,
      limit: query.limit,
      total: result.total,
      total_pages: Math.ceil(result.total / query.limit)
    }
  };
}
export async function findCompletedApplication(db, actor, stage) {
  const [row] = await db.$queryRaw(Prisma.sql`${readinessQuery(actor, {
    stage,
    completedOnly: true
  })}
    SELECT id, penyelesaian_id FROM readiness WHERE status = 'SUDAH_ACC'
    ORDER BY disetujui_at DESC, id DESC LIMIT 1`);
  return row ?? null;
}
export function presentReadiness(row) {
  const completed = row.status === 'SUDAH_ACC';
  const minimal = completed ? row.minimal_bimbingan_saat_acc : row.aturan_aktif ? row.minimal_bimbingan : null;
  const valid = completed ? row.jumlah_bimbingan_saat_acc : row.tervalidasi;
  return {
    pengajuan_id: row.id,
    nomor_pengajuan: row.nomor_pengajuan,
    tahap: row.tahap,
    ...(row.jenis_pengajuan === EXTENSION_APPLICATION && { jenis_pengajuan: EXTENSION_APPLICATION }),
    mahasiswa: row.mahasiswa,
    periode: row.periode,
    pembimbing: row.pembimbing,
    status_pengajuan: row.status_pengajuan,
    status_pengerjaan: row.status_pengerjaan,
    status: row.status,
    reason_code: row.reason,
    is_eligible: row.status === 'SIAP_ACC',
    sudah_acc: completed,
    aturan: row.aturan_id ? {
      id: row.aturan_id,
      is_aktif: row.aturan_aktif
    } : null,
    requirements: {
      bimbingan: {
        minimal,
        tervalidasi: valid,
        kekurangan: minimal === null ? null : Math.max(0, minimal - valid),
        terpenuhi: minimal === null ? null : valid >= minimal
      }
    },
    reasons: row.reason && !completed ? [{
      code: row.reason,
      message: messages[row.reason]
    }] : [],
    penyelesaian: completed ? {
      id: row.penyelesaian_id,
      disetujui_oleh_user_id: row.pemberi_acc_id,
      disetujui_at: new Date(row.disetujui_at),
      jumlah_bimbingan_saat_acc: row.jumlah_bimbingan_saat_acc,
      minimal_bimbingan_saat_acc: row.minimal_bimbingan_saat_acc,
      catatan_penyelesaian: row.catatan_penyelesaian
    } : null
  };
}
export function completionReasonMessage(code) {
  return messages[code];
}
