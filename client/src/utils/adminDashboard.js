export function selectAdminDashboardPeriod(periods, selectedId) {
  return periods.find(({ id }) => String(id) === selectedId) ??
    periods.find(({ is_berjalan }) => is_berjalan) ??
    periods.find(({ status_periode, is_mendatang }) => status_periode === 'AKTIF' && is_mendatang !== true) ??
    null;
}

const IDENTITY_PROGRESS = Object.freeze({
  unit: 'mahasiswa', doneLabel: 'terverifikasi', emptyText: 'Belum ada data mahasiswa.' });
const APPLICATION_PROGRESS = Object.freeze({
  unit: 'pengajuan', doneLabel: 'sudah ACC', emptyText: 'Belum ada pengajuan pada periode ini.' });

/** Menyeragamkan ringkasan verifikasi Data Diri dengan bentuk antrean pengajuan. */
export function toIdentityQueue(result, to) {
  const summary = result?.summary;
  return {
    code: 'Data Diri', to,
    perluDiperiksa: summary?.belumDiverifikasi,
    perluPerbaikan: summary?.perluPerbaikan,
    selesai: summary?.terverifikasi,
    total: result?.pagination?.total_items,
    progress: IDENTITY_PROGRESS,
  };
}

/** Menyeragamkan ringkasan pengajuan per tahap; `selesai` berarti pengajuan berstatus ACC. */
export function toApplicationQueue(code, result, to) {
  const { sudahAcc, ...summary } = result?.summary ?? {};
  return { code, to, ...summary, selesai: sudahAcc, total: result?.pagination?.total, progress: APPLICATION_PROGRESS };
}

/** Angka antrean; `—` menandakan data belum tersedia atau tidak berlaku untuk antrean tersebut. */
export const formatQueueCount = (value) => value ?? '—';

/** Rasio selesai 0–1, atau null bila data belum tersedia/tidak ada yang dihitung. */
export function adminQueueProgress({ selesai, total }) {
  if (!Number.isInteger(selesai) || !Number.isInteger(total) || total <= 0) return null;
  return Math.min(selesai / total, 1);
}

export function adminQueueTotal(queues, field) {
  if (!queues.every((queue) => Number.isInteger(queue[field]))) return null;
  return queues.reduce((total, queue) => total + queue[field], 0);
}

export function priorityAdminQueue(queues) {
  return queues.reduce((best, queue) => {
    const work = (queue.perluDiperiksa ?? 0) + (queue.siapPutusan ?? 0);
    return work > (best?.work ?? 0) ? { ...queue, work } : best;
  }, null);
}
export function readAdminQueuePeriod(params) {
  const value = params.get('periode') ?? '';
  return /^[1-9]\d*$/.test(value) && Number(value) <= 2147483647 ? value : '';
}


/** Ringkasan Data induk (mahasiswa/dosen) dari `summary` daftar master; undefined bila belum tersedia. */
export function toDirectorySummary(result) {
  const summary = result?.summary;
  if (!summary || !Number.isInteger(summary.total)) return undefined;
  return { total: summary.total, aktif: summary.aktif, nonaktif: summary.nonaktif, homebase: summary.homebase };
}

/** Segmen bar antrean: perlu diperiksa, perlu perbaikan, dan selesai; basis lebar tidak pernah lebih kecil dari jumlah segmen. */
export function adminQueueSegments({ perluDiperiksa, perluPerbaikan, selesai, total }) {
  const parts = [perluDiperiksa, perluPerbaikan, selesai];
  if (!parts.every(Number.isInteger) || !Number.isInteger(total)) return null;
  const base = Math.max(total, parts.reduce((sum, value) => sum + value, 0));
  return base > 0 ? { perluDiperiksa, perluPerbaikan, selesai, base } : null;
}

const REGULAR_STAGES = Object.freeze(['KP', 'ISCP', 'TA']);

/**
 * Pemeriksaan kesiapan konfigurasi akademik dari data pengaturan. `ok: null` berarti sumber datanya belum tersedia.
 * Hanya fakta yang dapat dihitung: tidak ada aturan kelengkapan yang belum dikunci.
 */
export function adminConfigurationChecks({ periodLabel, curricula, stages, scheduledStages, requirementCount }) {
  const activeCurriculum = curricula?.find((item) => item.is_aktif);
  const activeStages = stages?.filter((item) => item.is_aktif && REGULAR_STAGES.includes(item.kode_tahap));
  const missingSchedules = scheduledStages ? REGULAR_STAGES.filter((code) => !scheduledStages.includes(code)) : null;
  return [
    { key: 'period', label: 'Periode akademik', ok: periodLabel ? true : false,
      detail: periodLabel || 'Belum ada periode akademik yang dipilih' },
    { key: 'curriculum', label: 'Kurikulum aktif', ok: curricula ? Boolean(activeCurriculum) : null,
      detail: !curricula ? null : activeCurriculum ? activeCurriculum.nama_kurikulum : 'Belum ada kurikulum aktif' },
    { key: 'stages', label: 'Tahap KP, ISCP, TA aktif', ok: stages ? activeStages.length === REGULAR_STAGES.length : null,
      detail: stages ? `${activeStages.length} dari ${REGULAR_STAGES.length} tahap aktif` : null },
    { key: 'schedules', label: 'Jadwal pengajuan reguler', ok: missingSchedules ? missingSchedules.length === 0 : null,
      detail: !missingSchedules ? null : missingSchedules.length ? `Belum diatur: ${missingSchedules.join(', ')}` : 'Terjadwal untuk 3 tahap' },
    { key: 'requirements', label: 'Persyaratan dokumen', ok: Number.isInteger(requirementCount) ? requirementCount > 0 : null,
      detail: !Number.isInteger(requirementCount) ? null : requirementCount > 0
        ? `${requirementCount} persyaratan pada periode ini` : 'Belum ada persyaratan pada periode ini' },
  ];
}
