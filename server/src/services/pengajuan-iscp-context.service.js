import { findKpPrerequisite, readKpReadiness } from './penyelesaian-kp-readiness.service.js';
import {
  ISCP_PATHS, ISCP_SCOPE, IscpApplicationError, iscpRequirements, iscpProposal,
} from './pengajuan-iscp-rules.service.js';

const scheduleSelect = {
  id: true, tahap_akademik_id: true, periode_akademik_id: true, is_aktif: true,
  tanggal_buka: true, tanggal_tutup: true,
  tahap_akademik: { select: { is_aktif: true } },
  periode_akademik: { select: { id: true, tahun_ajaran: true, semester: true, status_periode: true } },
};

function scheduleReason(schedule, now) {
  if (!schedule?.is_aktif || !schedule.tahap_akademik.is_aktif ||
    schedule.periode_akademik.status_periode !== 'AKTIF') return 'PERIODE_TIDAK_VALID';
  if (now < schedule.tanggal_buka) return 'JADWAL_BELUM_DIBUKA';
  if (now > schedule.tanggal_tutup) return 'JADWAL_DITUTUP';
  return null;
}

const scheduleScope = { tahap_akademik: { kode_tahap: 'ISCP' }, jenis_proses: 'PENGAJUAN_REGULER' };

export async function loadIscpContext(db, periodId, path, { requireOpen = true } = {}) {
  const schedule = await db.jadwalProses.findFirst({
    where: { ...scheduleScope, periode_akademik_id: periodId }, select: scheduleSelect,
  });
  if (requireOpen) {
    const reason = scheduleReason(schedule, new Date());
    if (reason) throw new IscpApplicationError(409, reason, 'Jadwal pengajuan ISCP pada periode ini belum tersedia atau tutup.');
  } else if (!schedule) {
    throw new IscpApplicationError(409, 'PERIODE_TIDAK_VALID', 'Jadwal pengajuan ISCP tidak tersedia.');
  }
  const requirements = await iscpRequirements(db, periodId, schedule.tahap_akademik_id, [path]);
  const proposal = iscpProposal(requirements);
  if (!proposal) {
    throw new IscpApplicationError(409, 'KONFIGURASI_ISCP_BELUM_SIAP', 'Proposal wajib ISCP belum dikonfigurasi.');
  }
  return { stageId: schedule.tahap_akademik_id, requirements, proposal };
}

export async function assertIscpPrerequisite(db, userId, studentId, requestedId) {
  if (requestedId === null) {
    throw new IscpApplicationError(409, 'BUKTI_KP_TIDAK_KONSISTEN', 'Referensi KP prasyarat pengajuan tidak tersedia.');
  }
  const actor = { id: userId, role: 'MAHASISWA' };
  const id = requestedId ?? await findKpPrerequisite(db, actor);
  const [row] = id ? await readKpReadiness(db, actor, [id]) : [];
  if (row?.status !== 'SUDAH_ACC') {
    if (requestedId && !row) throw new IscpApplicationError(404, 'KP_PRASYARAT_TIDAK_DITEMUKAN', 'Pengajuan KP prasyarat tidak ditemukan.');
    throw new IscpApplicationError(409, row?.reason === 'DATA_PENYELESAIAN_TIDAK_KONSISTEN'
      ? 'BUKTI_KP_TIDAK_KONSISTEN' : 'KP_BELUM_SELESAI', 'Bukti penyelesaian KP belum sah.');
  }

  const source = await db.pengajuan.findFirst({ where: { id, mahasiswa_id: studentId }, select: {
    id: true, topik_penelitian_id: true, status_pemeriksaan_berkas: true,
    topik_penelitian: { select: { mahasiswa_id: true, tema_penelitian_id: true } },
    versi_topik: { select: { topik_penelitian_id: true, judul_penelitian: true,
      objek_penelitian: true, lokasi_penelitian: true } },
  } });
  if (!source) throw new IscpApplicationError(404, 'KP_PRASYARAT_TIDAK_DITEMUKAN', 'Pengajuan KP prasyarat tidak ditemukan.');
  return source;
}

export async function getIscpEligibilityDetails(db, actor, base) {
  const student = await db.mahasiswa.findUnique({ where: { user_id: actor.id }, select: { id: true, status_data: true } });
  const sourceId = base.prasyarat?.pengajuan_id ?? null;
  const source = sourceId && student ? await db.pengajuan.findFirst({ where: { id: sourceId, mahasiswa_id: student.id },
    select: { topik_penelitian_id: true, topik_penelitian: { select: { mahasiswa_id: true, tema_penelitian_id: true } },
      versi_topik: { select: { topik_penelitian_id: true, judul_penelitian: true, objek_penelitian: true, lokasi_penelitian: true } } },
  }) : null;
  const prefill = source?.topik_penelitian?.mahasiswa_id === student?.id &&
    source?.versi_topik?.topik_penelitian_id === source?.topik_penelitian_id && source?.versi_topik?.judul_penelitian
    ? { tema_penelitian_id: source.topik_penelitian.tema_penelitian_id, judul_penelitian: source.versi_topik.judul_penelitian,
      objek_penelitian: source.versi_topik.objek_penelitian, lokasi_penelitian: source.versi_topik.lokasi_penelitian } : null;
  const schedules = await db.jadwalProses.findMany({ where: scheduleScope,
    orderBy: [{ tanggal_buka: 'desc' }, { id: 'desc' }], select: scheduleSelect });
  const stageId = schedules[0]?.tahap_akademik_id;
  const rules = stageId ? await db.persyaratanPengajuan.findMany({ where: {
    tahap_akademik_id: stageId, periode_akademik_id: { in: schedules.map((row) => row.periode_akademik_id) },
    jenis_pengajuan: 'REGULER', pilihan_topik: { in: ISCP_PATHS }, is_aktif: true,
    jenis_dokumen: { is_aktif: true, kategori_dokumen: 'PENGAJUAN' },
  }, include: { jenis_dokumen: true } }) : [];
  const applications = student ? await db.pengajuan.findMany({ where: { ...ISCP_SCOPE,
    mahasiswa_id: student.id }, select: { id: true, periode_akademik_id: true } }) : [];
  const existing = new Map(applications.map((row) => [row.periode_akademik_id, row.id]));
  const now = new Date();
  const options = schedules.map((schedule) => {
    const id = schedule.periode_akademik_id;
    const blockedSchedule = scheduleReason(schedule, now);
    const paths = Object.fromEntries(ISCP_PATHS.map((path) => [path,
      Boolean(iscpProposal(rules.filter((row) => row.periode_akademik_id === id && row.pilihan_topik === path)))]));
    const reason = blockedSchedule ??
      (existing.has(id) ? 'PENGAJUAN_AKTIF_SUDAH_ADA' : null) ??
      (student?.status_data !== 'AKTIF' || !base.is_prasyarat_kp_terpenuhi ? 'KP_BELUM_SELESAI' : null) ??
      (!Object.values(paths).some(Boolean) ? 'KONFIGURASI_ISCP_BELUM_SIAP' : null) ??
      (!prefill && !paths.BARU ? 'KP_TOPIC_UNAVAILABLE' : null);
    return { periode: schedule.periode_akademik, tanggal_buka: schedule.tanggal_buka,
      tanggal_tutup: schedule.tanggal_tutup, reason_code: reason, konfigurasi_jalur: paths,
      is_open: blockedSchedule === null,
      pengajuan_id: existing.get(id) ?? null, can_create: reason === null,
      can_create_jalur: { BARU: !reason && paths.BARU, LANJUT: !reason && paths.LANJUT && Boolean(prefill) } };
  });
  const tema_penelitian = await db.temaPenelitian.findMany({ where: { is_aktif: true },
    orderBy: { nama_tema: 'asc' }, select: { id: true, nama_tema: true } });
  return { can_create: options.some((row) => row.can_create),
    eligible_kp_pengajuan_id: sourceId, prefill_lanjut: prefill, periode_iscp: options, tema_penelitian };
}
