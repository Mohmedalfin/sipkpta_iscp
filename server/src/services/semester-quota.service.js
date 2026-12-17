export class SemesterQuotaError extends Error {
  constructor(code, message) {
    super(message);
    this.status = 409;
    this.code = code;
  }
}

const namespaces = { REVIEWER: 20261127, PEMBIMBING: 20261126 };

export async function lockLecturerAssignment(db, kind, lecturerId) {
  await db.$queryRaw`SELECT pg_advisory_xact_lock(${namespaces[kind]}::int, ${lecturerId}::int) IS NULL AS locked`;
}

function applicationScope(periodId, stage) {
  return { periode_akademik_id: periodId,
    ...(stage ? { tahap_akademik: { kode_tahap: stage } } : {}) };
}

// An application that was ever inherited stays classified as inherited.
export async function supervisorSemesterLoad(db, periodId, lecturerIds, stage = null) {
  const load = new Map(lecturerIds.map((id) => [id, new Map()]));
  if (!lecturerIds.length) return load;
  const scope = applicationScope(periodId, stage);
  const [assignments, reservations] = await Promise.all([
    db.penugasanDosen.findMany({
      where: { jenis_penugasan: 'PEMBIMBING', dosen_id: { in: lecturerIds }, pengajuan: scope },
      distinct: ['dosen_id', 'pengajuan_id', 'sumber_penugasan'],
      select: { dosen_id: true, pengajuan_id: true, sumber_penugasan: true,
        pengajuan: { select: { tahap_akademik: { select: { kode_tahap: true } } } } },
    }),
    db.pengajuan.findMany({
      where: { ...scope, usulan_pembimbing_id: { in: lecturerIds },
        status_pengajuan: { not: 'TIDAK_ACC' },
        penugasan_dosen: { none: { jenis_penugasan: 'PEMBIMBING' } } },
      select: { id: true, usulan_pembimbing_id: true, tahap_akademik: { select: { kode_tahap: true } } },
    }),
  ]);
  for (const row of assignments) {
    const entries = load.get(row.dosen_id);
    if (entries.get(row.pengajuan_id)?.kind === 'warisan') continue;
    entries.set(row.pengajuan_id, { stage: row.pengajuan.tahap_akademik.kode_tahap,
      kind: row.sumber_penugasan === 'WARISAN' ? 'warisan' : 'manual' });
  }
  for (const row of reservations) {
    const entries = load.get(row.usulan_pembimbing_id);
    if (!entries.has(row.id)) entries.set(row.id, { stage: row.tahap_akademik.kode_tahap, kind: 'reservasi' });
  }
  return load;
}

// Count completed and historical supervision once per application.
async function semesterUsage(db, periodId, lecturerIds, stage = null) {
  const load = await supervisorSemesterLoad(db, periodId, lecturerIds, stage);
  return new Map([...load].map(([id, entries]) => [id, new Set(entries.keys())]));
}

function quotaRows(db, periodId, lecturerIds, stage) {
  return db.kuotaBimbingan.findMany({ where: { periode_akademik_id: periodId, dosen_id: { in: lecturerIds },
    OR: [{ tahap_akademik_id: null }, { tahap_akademik: { kode_tahap: stage } }] } });
}

export async function supervisorQuotaOptions(db, periodId, lecturers, stage) {
  const ids = lecturers.map((row) => row.id);
  const [quotas, separate, combined] = await Promise.all([
    quotaRows(db, periodId, ids, stage),
    semesterUsage(db, periodId, ids, stage),
    semesterUsage(db, periodId, ids),
  ]);
  const byLecturer = new Map(quotas.map((row) => [row.dosen_id, row]));
  return lecturers.map((lecturer) => {
    const quota = byLecturer.get(lecturer.id);
    const used = (quota?.tahap_akademik_id === null ? combined : separate).get(lecturer.id)?.size ?? 0;
    return { ...lecturer, batas_kuota: quota?.batas_kuota ?? 0,
      sisa_kuota: Math.max(0, (quota?.batas_kuota ?? 0) - used) };
  });
}

export async function semesterQuota(db, periodId, lecturerId, stage) {
  const [quota] = await quotaRows(db, periodId, [lecturerId], stage);
  const combined = quota?.tahap_akademik_id === null;
  const usage = await semesterUsage(db, periodId, [lecturerId], combined ? null : stage);
  const used = usage.get(lecturerId);
  return { batas_kuota: quota?.batas_kuota ?? 0, terpakai: used.size, applications: used,
    sisa: Math.max(0, (quota?.batas_kuota ?? 0) - used.size) };
}

export function assignmentPeriodOpen(period) {
  if (period?.status_periode !== 'AKTIF') return false;
  const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  const dateKey = (date) => (date instanceof Date ? date.toISOString() : date).slice(0, 10);
  return today >= dateKey(period.tanggal_mulai) && today <= dateKey(period.tanggal_selesai);
}

export async function requireAssignmentPeriod(db, periodId) {
  const period = await db.periodeAkademik.findUnique({ where: { id: periodId } });
  if (!assignmentPeriodOpen(period)) {
    throw new SemesterQuotaError('QUOTA_PERIOD_CLOSED', 'Periode penerimaan sudah tutup atau belum dimulai.');
  }
}

export async function requireSemesterQuota(db, periodId, lecturerId, stage, applicationId = null) {
  await lockLecturerAssignment(db, 'PEMBIMBING', lecturerId);
  await requireAssignmentPeriod(db, periodId);
  const quota = await semesterQuota(db, periodId, lecturerId, stage);
  const projected = quota.terpakai + (quota.applications.has(applicationId) ? 0 : 1);
  if (projected > quota.batas_kuota) {
    throw new SemesterQuotaError('SUPERVISOR_QUOTA_EXCEEDED',
      'Kuota dosen pada semester ini tidak mencukupi.');
  }
}

export async function requireAssignmentQuota(db, applicationId, lecturerId) {
  const application = await db.pengajuan.findUniqueOrThrow({ where: { id: applicationId },
    select: { periode_akademik_id: true, tahap_akademik: { select: { kode_tahap: true } } } });
  return requireSemesterQuota(db, application.periode_akademik_id, lecturerId,
    application.tahap_akademik.kode_tahap, applicationId);
}
