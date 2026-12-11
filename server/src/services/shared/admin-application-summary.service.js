export async function readAdminApplicationSummary(db, where) {
  const groups = await db.pengajuan.groupBy({
    by: ['status_pengajuan', 'status_pemeriksaan_berkas', 'status_pemeriksaan_akademik'],
    where,
    _count: { _all: true },
  });
  const summary = { perluDiperiksa: 0, perluPerbaikan: 0, siapPutusan: 0, sudahAcc: 0 };
  for (const group of groups) {
    const count = group._count._all;
    if (group.status_pengajuan === 'ACC') summary.sudahAcc += count;
    if (group.status_pengajuan !== 'DIAJUKAN') continue;
    const statuses = [group.status_pemeriksaan_berkas, group.status_pemeriksaan_akademik];
    if (statuses.includes('BELUM_DIPERIKSA')) summary.perluDiperiksa += count;
    if (statuses.includes('BELUM_OK')) summary.perluPerbaikan += count;
    if (statuses.every((status) => status === 'OK_LENGKAP')) summary.siapPutusan += count;
  }
  return summary;
}
