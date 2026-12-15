export const regularAttemptSelect = {
  id: true, periode_akademik_id: true, jenis_pengajuan: true, status_pengajuan: true,
  nomor_pengajuan: true, catatan_keputusan: true, diputuskan_at: true,
};

export function regularDraftAttempts(rows) {
  const rejected = rows.filter(({ status_pengajuan }) => status_pengajuan === 'TIDAK_ACC');
  const active = rows.find(({ status_pengajuan }) => status_pengajuan !== 'TIDAK_ACC');
  return {
    active,
    latestRejected: rejected.at(-1),
    reason: active ? 'PENGAJUAN_AKTIF_SUDAH_ADA' : rejected.length >= 2 ? 'BATAS_PENGAJUAN_ULANG' : null,
  };
}
