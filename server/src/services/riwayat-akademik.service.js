import { BIMBINGAN } from './bimbingan.service.js';
import { getRunningPeriod } from './konfigurasi-akademik.service.js';
import { ownStudent } from './pengajuan-kp.service.js';
import { COMPLETED } from './shared/completion-snapshot.service.js';
import { EXTENSION_APPLICATION, EXTENSION_STAGES, extensionProposalCode } from './shared/perpanjangan-rules.service.js';
import { TA_POLICY } from './ta-policy.service.js';

const applicationSelect = {
  id: true,
  jenis_pengajuan: true,
  pilihan_topik: true,
  periode_akademik_id: true,
  tahap_akademik_id: true,
  pengajuan_sebelumnya_id: true,
  status_pengajuan: true,
  status_pengerjaan: true,
  tahap_akademik: { select: { kode_tahap: true } },
  versi_topik: { select: { judul_penelitian: true } },
  penyelesaian_tahap: { select: {
    disetujui_at: true,
    minimal_bimbingan_saat_acc: true,
  } },
  penugasan_dosen: {
    orderBy: [{ mulai_at: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      jenis_penugasan: true,
      status_penugasan: true,
      sumber_penugasan: true,
      asal_penugasan_id: true,
      ditetapkan_oleh_user_id: true,
      mulai_at: true,
      dosen: { select: { nama_lengkap: true } },
    },
  },
  riwayat_status: {
    select: {
      id: true,
      jenis_status: true,
      status_sebelum: true,
      status_sesudah: true,
      diubah_oleh_user_id: true,
      created_at: true,
    },
  },
};

/** Status ringkas satu pengajuan untuk halaman riwayat; diturunkan dari status yang tersimpan. */
export function historyStatus(row, continuedIds) {
  if (row.status_pengajuan === 'TIDAK_ACC') return 'DITOLAK';
  if (row.status_pengajuan !== 'ACC') return 'DIPROSES';
  if (row.penyelesaian_tahap || row.status_pengerjaan === COMPLETED) return 'SELESAI';
  if (row.status_pengerjaan === 'DITUTUP') return continuedIds.has(row.id) ? 'DILANJUTKAN' : 'DITUTUP';
  return 'BERJALAN';
}

const DECISION_CODES = { DIAJUKAN: 'DIKIRIM', ACC: 'DISETUJUI', TIDAK_ACC: 'TIDAK_DISETUJUI' };
const FILE_CATEGORIES = ['BERKAS', 'NILAI'];

/** Kode kejadian dari satu baris riwayat status; null untuk perubahan internal yang tidak ditampilkan. */
export function statusEventCode({ jenis_status: kind, status_sebelum: before, status_sesudah: after }) {
  if (kind === 'PENGAJUAN') return DECISION_CODES[after] ?? null;
  if (kind === 'PENGERJAAN') return after === COMPLETED ? 'PENYELESAIAN_DISETUJUI' : null;
  if (!FILE_CATEGORIES.includes(kind)) return null;
  if (after === 'BELUM_OK') return `${kind}_PERLU_PERBAIKAN`;
  return before === 'BELUM_OK' && after === 'BELUM_DIPERIKSA' ? `${kind}_PERBAIKAN_DIKIRIM` : null;
}

function supervisorEventCode(assignment) {
  if (assignment.sumber_penugasan === 'WARISAN') return 'PEMBIMBING_DITERUSKAN';
  return assignment.asal_penugasan_id ? 'PEMBIMBING_DIGANTI' : 'PEMBIMBING_DITETAPKAN';
}

/** Peran yang ditampilkan bila satu akun memegang beberapa peran sekaligus. */
function officialRole(user, preferred) {
  const roles = user?.user_roles_diperoleh.map(({ role }) => role.kode_peran) ?? [];
  return preferred.find((role) => roles.includes(role)) ?? null;
}

function actorOf(event, application, users, studentUserId) {
  if (event.userId == null) return { peran: 'SISTEM', nama: null };
  if (event.userId === studentUserId) return { peran: 'MAHASISWA', nama: null };
  const user = users.get(event.userId);
  if (event.byLecturer) return { peran: 'PEMBIMBING', nama: user?.dosen?.nama_lengkap ?? null };
  const kaprodiFirst = event.supervisor || application.jenis_pengajuan === EXTENSION_APPLICATION;
  return { peran: officialRole(user, kaprodiFirst ? ['KAPRODI', 'ADMIN_PRODI'] : ['ADMIN_PRODI', 'KAPRODI']), nama: null };
}

function collectEvents(application, guidance) {
  const statusEvents = application.riwayat_status.map((row) => ({
    id: `status-${row.id}`,
    waktu: row.created_at,
    kode: statusEventCode(row),
    userId: row.diubah_oleh_user_id,
    byLecturer: row.jenis_status === 'PENGERJAAN',
  })).filter(({ kode }) => kode);
  const supervisorEvents = application.penugasan_dosen
    .filter(({ jenis_penugasan }) => jenis_penugasan === 'PEMBIMBING')
    .map((row) => ({
      id: `pembimbing-${row.id}`,
      waktu: row.mulai_at,
      kode: supervisorEventCode(row),
      userId: row.ditetapkan_oleh_user_id,
      supervisor: true,
      keterangan: row.dosen.nama_lengkap,
    }));
  const guidanceEvents = guidance.map((row, index) => ({
    id: `bimbingan-${row.id}`,
    waktu: row.created_at,
    kode: 'BIMBINGAN_DIVALIDASI',
    userId: row.dilakukan_oleh_user_id,
    byLecturer: true,
    urutan: index + 1,
  }));
  return [...statusEvents, ...supervisorEvents, ...guidanceEvents];
}

function minimumGuidance(application, rules) {
  if (application.penyelesaian_tahap) return application.penyelesaian_tahap.minimal_bimbingan_saat_acc;
  if (application.tahap_akademik.kode_tahap === TA_POLICY.stage) return TA_POLICY.minimumGuidanceSessions;
  const rule = rules.find((item) => item.tahap_akademik_id === application.tahap_akademik_id &&
    item.periode_akademik_id === application.periode_akademik_id);
  return rule?.minimal_bimbingan > 0 ? rule.minimal_bimbingan : null;
}

function groupBy(rows, keyOf) {
  const groups = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  return groups;
}

/** Semester dari pengajuan pertama sampai semester berjalan (atau pengajuan terbaru), termasuk semester kosong. */
async function historyPeriods(db, applications, now) {
  if (!applications.length) return [];
  const used = [...new Set(applications.map((row) => row.periode_akademik_id))];
  const [running, usedPeriods] = await Promise.all([
    getRunningPeriod(db, now),
    db.periodeAkademik.findMany({ where: { id: { in: used } }, select: { tanggal_mulai: true } }),
  ]);
  const starts = usedPeriods.map((period) => period.tanggal_mulai);
  if (running) starts.push(new Date(running.tanggal_mulai));
  const rows = await db.periodeAkademik.findMany({
    where: { OR: [
      { id: { in: used } },
      { status_periode: { not: 'DRAFT' }, tanggal_mulai: {
        gte: new Date(Math.min(...usedPeriods.map((period) => period.tanggal_mulai))),
        lte: new Date(Math.max(...starts)),
      } },
    ] },
    select: { id: true, tahun_ajaran: true, semester: true },
    orderBy: [{ tanggal_mulai: 'asc' }, { id: 'asc' }],
  });
  return rows.map((period) => ({ ...period, is_berjalan: period.id === running?.id }));
}

/**
 * Riwayat akademik milik mahasiswa yang login: semester, pengajuan (tanpa draf), dan kejadiannya.
 * Hanya membaca; tidak mengubah status apa pun.
 */
export async function getAcademicHistory(db, userId, now = new Date()) {
  const student = await ownStudent(db, userId);
  const applications = await db.pengajuan.findMany({
    where: {
      mahasiswa_id: student.id,
      status_pengajuan: { not: 'DRAFT' },
      tahap_akademik: { kode_tahap: { in: [...EXTENSION_STAGES] } },
    },
    select: applicationSelect,
    orderBy: [{ periode_akademik: { tanggal_mulai: 'desc' } }, { id: 'desc' }],
  });
  const ids = applications.map((row) => row.id);
  const proposalCodes = EXTENSION_STAGES.map(extensionProposalCode).filter(Boolean);
  const [periode, counts, validations, proposals, rules] = await Promise.all([
    historyPeriods(db, applications, now),
    ids.length ? db.bimbingan.groupBy({
      by: ['pengajuan_id'], where: { pengajuan_id: { in: ids }, status_bimbingan: BIMBINGAN.VALID },
      _count: { _all: true },
    }) : [],
    ids.length ? db.riwayatBimbingan.findMany({
      where: { aksi: BIMBINGAN.PERIKSA, status_sesudah: BIMBINGAN.VALID, bimbingan: { pengajuan_id: { in: ids } } },
      select: { id: true, created_at: true, dilakukan_oleh_user_id: true,
        bimbingan: { select: { pengajuan_id: true } } },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    }) : [],
    ids.length ? db.dokumenPengajuan.findMany({
      where: { pengajuan_id: { in: ids }, is_terkini: true,
        persyaratan_pengajuan: { jenis_dokumen: { kode_jenis: { in: proposalCodes } } } },
      select: { id: true, pengajuan_id: true,
        persyaratan_pengajuan: { select: { jenis_dokumen: { select: { kode_jenis: true } } } } },
      orderBy: { id: 'desc' },
    }) : [],
    ids.length ? db.aturanPenyelesaianTahap.findMany({
      where: { is_aktif: true, periode_akademik_id: { in: applications.map((row) => row.periode_akademik_id) } },
      select: { tahap_akademik_id: true, periode_akademik_id: true, minimal_bimbingan: true },
    }) : [],
  ]);

  const validationsByApplication = groupBy(validations, (row) => row.bimbingan.pengajuan_id);
  const validCount = new Map(counts.map((row) => [row.pengajuan_id, row._count._all]));
  const byId = new Map(applications.map((row) => [row.id, row]));
  const continuedIds = new Set(applications
    .filter((row) => row.jenis_pengajuan === EXTENSION_APPLICATION && row.status_pengajuan === 'ACC')
    .map((row) => row.pengajuan_sebelumnya_id));

  const events = applications.flatMap((application) =>
    collectEvents(application, validationsByApplication.get(application.id) ?? [])
      .map((event) => ({ ...event, application })));
  const actorIds = [...new Set(events.map((event) => event.userId).filter((id) => id != null && id !== userId))];
  const users = new Map((actorIds.length ? await db.user.findMany({
    where: { id: { in: actorIds } },
    select: { id: true, dosen: { select: { nama_lengkap: true } },
      user_roles_diperoleh: { select: { role: { select: { kode_peran: true } } } } },
  }) : []).map((user) => [user.id, user]));

  const pengajuan = applications.map((row) => {
    const stage = row.tahap_akademik.kode_tahap;
    const status = historyStatus(row, continuedIds);
    const supervisors = row.penugasan_dosen.filter(({ jenis_penugasan }) => jenis_penugasan === 'PEMBIMBING');
    const supervisor = supervisors.find(({ status_penugasan }) => status_penugasan === 'AKTIF') ?? supervisors.at(-1);
    const title = row.versi_topik?.judul_penelitian ?? null;
    const previousTitle = byId.get(row.pengajuan_sebelumnya_id)?.versi_topik?.judul_penelitian ?? null;
    const proposalCode = extensionProposalCode(stage);
    const proposal = proposals.find((item) => item.pengajuan_id === row.id &&
      item.persyaratan_pengajuan.jenis_dokumen.kode_jenis === proposalCode);
    return {
      id: row.id,
      tahap: stage,
      jenis: row.jenis_pengajuan,
      periode_id: row.periode_akademik_id,
      status,
      judul: title,
      judul_sebelumnya: previousTitle && previousTitle !== title ? previousTitle : null,
      pembimbing: supervisor?.dosen.nama_lengkap ?? null,
      reviewer: row.penugasan_dosen
        .filter((item) => item.jenis_penugasan === 'REVIEWER' && item.status_penugasan === 'AKTIF')
        .map((item) => item.dosen.nama_lengkap),
      tanpa_review: row.jenis_pengajuan === EXTENSION_APPLICATION && row.pilihan_topik === 'LANJUT',
      bimbingan: row.status_pengajuan === 'ACC' ? {
        tervalidasi: validCount.get(row.id) ?? 0,
        minimal: minimumGuidance(row, rules),
      } : null,
      proposal_dokumen_id: proposal?.id ?? null,
      selesai_at: row.penyelesaian_tahap?.disetujui_at ?? null,
    };
  });

  const kejadian = events
    // Terbaru di atas; pada waktu yang sama, penetapan pembimbing (akibat) tampil di atas keputusan (sebab).
    .sort((a, b) => b.waktu - a.waktu || Number(Boolean(b.supervisor)) - Number(Boolean(a.supervisor)) ||
      b.id.localeCompare(a.id, 'en', { numeric: true }))
    .map(({ application, userId: actorId, byLecturer, supervisor, ...event }) => ({
      ...event,
      pengajuan_id: application.id,
      tahap: application.tahap_akademik.kode_tahap,
      jenis_pengajuan: application.jenis_pengajuan,
      oleh: actorOf({ userId: actorId, byLecturer, supervisor }, application, users, userId),
    }));

  return { periode, pengajuan, kejadian };
}
