import { SUBMITTED_BIMBINGAN_STATUS as BIMBINGAN_STATUS } from './bimbinganStatus.js';

export function isBimbinganInScope(item, applications) {
  return !applications || Boolean(applications.get(item.pengajuan_id)?.boleh_validasi);
}

export function canSelectBimbingan(item) {
  return item.boleh_validasi !== false && item.status_bimbingan === BIMBINGAN_STATUS.MENUNGGU &&
    Number.isSafeInteger(item.versi_pengiriman_terakhir) && item.versi_pengiriman_terakhir > 0;
}

export function toggleBimbinganSelection(selected, items) {
  const candidates = items.filter(canSelectBimbingan);
  if (!candidates.length) return selected;

  const next = new Map(selected);
  const remove = candidates.every(({ id }) => next.has(id));
  for (const item of candidates) {
    if (remove) {
      next.delete(item.id);
    } else if (!next.has(item.id)) {
      const { id, pengajuan_id, versi_pengiriman_terakhir, jenis_bimbingan, tanggal_bimbingan, pengajuan } = item;
      next.set(id, { id, pengajuan_id, versi_pengiriman_terakhir, jenis_bimbingan, tanggal_bimbingan, pengajuan });
    }
  }
  return next;
}

export function bimbinganBulkPayload(sessions) {
  return sessions.map(({ id, versi_pengiriman_terakhir }) => ({
    bimbingan_id: id,
    expected_versi_pengiriman: versi_pengiriman_terakhir,
  }));
}
