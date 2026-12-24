const APPLICATION_STATUS = {
  ACC: { label: 'Disetujui', dot: 'bg-emerald-500' },
  TIDAK_ACC: { label: 'Tidak disetujui', dot: 'bg-rose-500' },
};

export const applicationStatus = (status) =>
  APPLICATION_STATUS[status] ?? { label: 'Diproses', dot: 'bg-amber-500' };

export const stageAndType = (item) =>
  `${item.tahap}, ${item.jenis_pengajuan === 'PERPANJANGAN' ? 'perpanjangan' : 'reguler'}`;

/** Keterangan di bawah hasil: yang masih ditunggu, atau versi dan jumlah putaran. */
export function followUpText(item) {
  if (item.tindak_lanjut === 'MENUNGGU_REVISI') return 'Menunggu revisi mahasiswa';
  if (item.tindak_lanjut === 'VERSI_BARU') return 'Ada revisi yang belum Anda nilai';
  if (!item.penugasan_aktif) return 'Penugasan sudah berakhir';
  return `Proposal v${item.nomor_versi}, ${item.jumlah_putaran} putaran`;
}

/** Parameter permintaan tanpa filter yang kosong. */
export const historyParams = (filters) =>
  Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ''));
