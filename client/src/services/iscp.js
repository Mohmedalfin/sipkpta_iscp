import api from './api.js';

export const ISCP = Object.freeze({
  student: '/api/mahasiswa/pengajuan-iscp',
  eligibility: '/api/mahasiswa/kelayakan-iscp',
  ta: '/api/mahasiswa/kelayakan-ta',
  admin: '/api/admin-prodi/pengajuan-iscp',
  assignment: '/api/kaprodi/akademik/penugasan-reviewer',
  supervisor: '/api/kaprodi/manajemen-pembimbing',
  completion: '/api/pembimbing/penyelesaian-iscp',
  studentCompletion: '/api/mahasiswa/penyelesaian-iscp',
});

export async function iscpRead(path, params, signal) {
  return (await api.get(path, { params, signal })).data.data;
}

export async function fetchIscpFinalization(id, signal) {
  const { item } = await iscpRead(ISCP.supervisor + '/' + id, { tahap: 'ISCP' }, signal);
  if (!item) return null;
  const active = item.riwayat_pembimbing.find((row) => row.id === item.pembimbing?.penugasan_id);
  return { ...item, alasan: item.reasons, pembimbing: active ? { ...active, ...item.pembimbing } : null,
    mahasiswa: { ...item.mahasiswa, verifikasi_data_diri: {
      status_verifikasi: item.reasons.includes('DATA_DIRI_BELUM_TERVERIFIKASI') ? null : 'TERVERIFIKASI',
    } },
    versi_topik: item.versi_topik_id ? { id: item.versi_topik_id, judul_penelitian: item.judul_terkini } : null,
  };
}
