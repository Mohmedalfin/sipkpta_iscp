export function selectAdminDashboardPeriod(periods, selectedId) {
  return periods.find(({ id }) => String(id) === selectedId) ??
    periods.find(({ is_berjalan }) => is_berjalan) ??
    periods.find(({ status_periode, is_mendatang }) => status_periode === 'AKTIF' && is_mendatang !== true) ??
    null;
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

