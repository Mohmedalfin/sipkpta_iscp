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
    belumLengkap: summary?.belumLengkap,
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

