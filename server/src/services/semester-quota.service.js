export class SemesterQuotaError extends Error {
  constructor(code, message) {
    super(message);
    this.status = 409;
    this.code = code;
  }
}

const namespaces = { REVIEWER: 20261127, PEMBIMBING: 20261126 };

export async function lockSemesterQuota(db, kind, lecturerId) {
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

// Count each application once, including completed and historical assignments.
export async function semesterUsage(db, kind, periodId, lecturerIds, stage = null) {
  if (!lecturerIds.length) return new Map();
  if (kind === 'PEMBIMBING') {
    const load = await supervisorSemesterLoad(db, periodId, lecturerIds, stage);
    return new Map([...load].map(([id, entries]) => [id, new Set(entries.keys())]));
  }
  const scope = applicationScope(periodId, stage);
  const assignments = await db.penugasanDosen.findMany({
    where: { jenis_penugasan: kind, dosen_id: { in: lecturerIds }, pengajuan: scope },
    distinct: ['dosen_id', 'pengajuan_id'], select: { dosen_id: true, pengajuan_id: true },
  });
  const usage = new Map(lecturerIds.map((id) => [id, new Set()]));
  for (const row of assignments) usage.get(row.dosen_id).add(row.pengajuan_id);
  return usage;
}

function quotaRows(db, kind, periodId, lecturerIds, stage) {
  const where = { periode_akademik_id: periodId, dosen_id: { in: lecturerIds } };
  return kind === 'REVIEWER'
    ? db.kuotaReviewer.findMany({ where: { ...where, cakupan: { in: [stage, 'GABUNGAN'] } } })
    : db.kuotaBimbingan.findMany({ where: { ...where,
      OR: [{ tahap_akademik_id: null }, { tahap_akademik: { kode_tahap: stage } }] } });
}

function combinedQuota(kind, quota) {
  return kind === 'REVIEWER' ? quota?.cakupan === 'GABUNGAN' : quota?.tahap_akademik_id === null;
}

export async function supervisorQuotaOptions(db, periodId, lecturers, stage) {
  const ids = lecturers.map((row) => row.id);
  const [quotas, separate, combined] = await Promise.all([
    quotaRows(db, 'PEMBIMBING', periodId, ids, stage),
    semesterUsage(db, 'PEMBIMBING', periodId, ids, stage),
    semesterUsage(db, 'PEMBIMBING', periodId, ids),
  ]);
  const byLecturer = new Map(quotas.map((row) => [row.dosen_id, row]));
  return lecturers.map((lecturer) => {
    const quota = byLecturer.get(lecturer.id);
    const used = (combinedQuota('PEMBIMBING', quota) ? combined : separate).get(lecturer.id)?.size ?? 0;
    return { ...lecturer, batas_kuota: quota?.batas_kuota ?? 0,
      sisa_kuota: Math.max(0, (quota?.batas_kuota ?? 0) - used) };
  });
}

export async function semesterQuota(db, kind, periodId, lecturerId, stage) {
  const [quota] = await quotaRows(db, kind, periodId, [lecturerId], stage);
  const combined = combinedQuota(kind, quota);
  const usage = await semesterUsage(db, kind, periodId, [lecturerId], combined ? null : stage);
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

export async function requireSemesterQuota(db, kind, periodId, lecturerId, stage, applicationId = null) {
  await lockSemesterQuota(db, kind, lecturerId);
  await requireAssignmentPeriod(db, periodId);
  const quota = await semesterQuota(db, kind, periodId, lecturerId, stage);
  const projected = quota.terpakai + (quota.applications.has(applicationId) ? 0 : 1);
  if (projected > quota.batas_kuota) {
    throw new SemesterQuotaError(kind === 'REVIEWER' ? 'REVIEWER_QUOTA_EXCEEDED' : 'SUPERVISOR_QUOTA_EXCEEDED',
      'Kuota dosen pada semester ini tidak mencukupi.');
  }
}

export async function requireAssignmentQuota(db, kind, applicationId, lecturerId) {
  const application = await db.pengajuan.findUniqueOrThrow({ where: { id: applicationId },
    select: { periode_akademik_id: true, tahap_akademik: { select: { kode_tahap: true } } } });
  return requireSemesterQuota(db, kind, application.periode_akademik_id, lecturerId,
    application.tahap_akademik.kode_tahap, applicationId);
}
