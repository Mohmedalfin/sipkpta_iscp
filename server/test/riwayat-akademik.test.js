import assert from 'node:assert/strict';
import test from 'node:test';
import { getAcademicHistory, historyStatus, statusEventCode } from '../src/services/riwayat-akademik.service.js';

const at = (value) => new Date(value);
const period = (id, mulai, selesai, semester) => ({ id, tahun_ajaran: '2026/2027', semester, status_periode: 'AKTIF',
  tanggal_mulai: at(mulai), tanggal_selesai: at(selesai), _count: { jadwal_proses: 0, pengajuan: 0 } });
const periods = [period(1, '2025-09-01', '2026-02-28', 'GANJIL'), period(2, '2026-03-01', '2026-08-31', 'GENAP'),
  period(3, '2026-09-01', '2027-02-28', 'GANJIL')];
const supervisor = (id, extra = {}) => ({ id, jenis_penugasan: 'PEMBIMBING', status_penugasan: 'AKTIF',
  sumber_penugasan: 'KAPRODI', asal_penugasan_id: null, ditetapkan_oleh_user_id: 90,
  mulai_at: at('2025-09-20'), dosen: { nama_lengkap: 'Budi' }, ...extra });
const application = (id, extra) => ({ id, jenis_pengajuan: 'REGULER', pilihan_topik: 'BARU', periode_akademik_id: 1,
  tahap_akademik_id: 11, pengajuan_sebelumnya_id: null, status_pengajuan: 'ACC', status_pengerjaan: null,
  tahap_akademik: { kode_tahap: 'KP' }, versi_topik: { judul_penelitian: 'Judul lama' }, penyelesaian_tahap: null,
  penugasan_dosen: [], riwayat_status: [], ...extra });
const history = (id, jenis_status, status_sebelum, status_sesudah, userId, waktu) =>
  ({ id: BigInt(id), jenis_status, status_sebelum, status_sesudah, diubah_oleh_user_id: userId, created_at: at(waktu) });

function fakeDb(applications) {
  const calls = {};
  return { calls,
    mahasiswa: { findUnique: async () => ({ id: 7, status_data: 'AKTIF', user: { status_akun: 'AKTIF' } }) },
    pengajuan: { findMany: async ({ where }) => { calls.where = where; return applications; } },
    periodeAkademik: { findMany: async () => periods },
    bimbingan: { groupBy: async () => [{ pengajuan_id: 102, _count: { _all: 10 } }] },
    riwayatBimbingan: { findMany: async () => [{ id: 5n, created_at: at('2026-04-01'), dilakukan_oleh_user_id: 80,
      bimbingan: { pengajuan_id: 102 } }] },
    dokumenPengajuan: { findMany: async () => [{ id: 33, pengajuan_id: 102,
      persyaratan_pengajuan: { jenis_dokumen: { kode_jenis: 'PROPOSAL_KP' } } }] },
    aturanPenyelesaianTahap: { findMany: async () => [{ tahap_akademik_id: 11, periode_akademik_id: 1, minimal_bimbingan: 8 }] },
    user: { findMany: async () => [
      { id: 80, dosen: { nama_lengkap: 'Budi' }, user_roles_diperoleh: [{ role: { kode_peran: 'PEMBIMBING' } }] },
      { id: 90, dosen: null, user_roles_diperoleh: [{ role: { kode_peran: 'ADMIN_PRODI' } }, { role: { kode_peran: 'KAPRODI' } }] },
    ] } };
}

const applications = () => [
  application(102, { jenis_pengajuan: 'PERPANJANGAN', pilihan_topik: 'LANJUT', periode_akademik_id: 2,
    pengajuan_sebelumnya_id: 101, status_pengerjaan: 'SELESAI', versi_topik: { judul_penelitian: 'Judul baru' },
    penyelesaian_tahap: { disetujui_at: at('2026-06-24'), minimal_bimbingan_saat_acc: 8 },
    penugasan_dosen: [supervisor(2, { sumber_penugasan: 'WARISAN', asal_penugasan_id: 1,
      ditetapkan_oleh_user_id: null, mulai_at: at('2026-02-16') })],
    riwayat_status: [history(2, 'PENGAJUAN', 'DIAJUKAN', 'ACC', 90, '2026-02-16'),
      history(3, 'PENGERJAAN', null, 'SELESAI', 80, '2026-06-24'),
      history(4, 'BERKAS', 'BELUM_DIPERIKSA', 'OK_LENGKAP', 90, '2026-02-10')] }),
  application(101, { status_pengerjaan: 'DITUTUP', penugasan_dosen: [supervisor(1, { status_penugasan: 'NONAKTIF' }),
    { id: 9, jenis_penugasan: 'REVIEWER', status_penugasan: 'AKTIF', dosen: { nama_lengkap: 'Ratna' } }],
  riwayat_status: [history(1, 'PENGAJUAN', 'DRAFT', 'DIAJUKAN', 70, '2025-09-02')] }),
];

test('riwayat hanya memuat pengajuan milik sendiri dan tanpa draf', async () => {
  const db = fakeDb(applications());
  await getAcademicHistory(db, 70, at('2026-12-18'));
  assert.equal(db.calls.where.mahasiswa_id, 7);
  assert.deepEqual(db.calls.where.status_pengajuan, { not: 'DRAFT' });
});

test('riwayat merangkum status, judul, dosen, bimbingan, dan semester', async () => {
  const { periode, pengajuan } = await getAcademicHistory(fakeDb(applications()), 70, at('2026-12-18'));
  assert.deepEqual(periode.map((item) => [item.id, item.is_berjalan]), [[1, false], [2, false], [3, true]]);
  const [extension, regular] = pengajuan;
  assert.equal(extension.status, 'SELESAI');
  assert.equal(extension.judul_sebelumnya, 'Judul lama');
  assert.equal(extension.tanpa_review, true);
  assert.deepEqual(extension.bimbingan, { tervalidasi: 10, minimal: 8 });
  assert.equal(extension.proposal_dokumen_id, 33);
  assert.equal(regular.status, 'DILANJUTKAN');
  assert.equal(regular.pembimbing, 'Budi');
  assert.deepEqual(regular.reviewer, ['Ratna']);
  assert.deepEqual(regular.bimbingan, { tervalidasi: 0, minimal: 8 });
});

test('kejadian diurutkan terbaru, menyebut pelaku sesuai peran, dan melewati perubahan internal', async () => {
  const { kejadian } = await getAcademicHistory(fakeDb(applications()), 70, at('2026-12-18'));
  assert.deepEqual(kejadian.map(({ kode, oleh }) => [kode, oleh.peran]), [
    ['PENYELESAIAN_DISETUJUI', 'PEMBIMBING'], ['BIMBINGAN_DIVALIDASI', 'PEMBIMBING'],
    ['PEMBIMBING_DITERUSKAN', 'SISTEM'], ['DISETUJUI', 'KAPRODI'],
    ['PEMBIMBING_DITETAPKAN', 'KAPRODI'], ['DIKIRIM', 'MAHASISWA'],
  ]);
  assert.doesNotThrow(() => JSON.stringify(kejadian));
});

test('riwayat kosong tidak membaca tabel turunan', async () => {
  const result = await getAcademicHistory(fakeDb([]), 70);
  assert.deepEqual(result, { periode: [], pengajuan: [], kejadian: [] });
});

test('status dan kode kejadian mengikuti data tersimpan', () => {
  const none = new Set();
  assert.equal(historyStatus({ status_pengajuan: 'DIAJUKAN' }, none), 'DIPROSES');
  assert.equal(historyStatus({ status_pengajuan: 'TIDAK_ACC' }, none), 'DITOLAK');
  assert.equal(historyStatus({ status_pengajuan: 'ACC' }, none), 'BERJALAN');
  assert.equal(historyStatus({ id: 1, status_pengajuan: 'ACC', status_pengerjaan: 'DITUTUP' }, none), 'DITUTUP');
  assert.equal(statusEventCode({ jenis_status: 'NILAI', status_sebelum: 'BELUM_DIPERIKSA', status_sesudah: 'BELUM_OK' }),
    'NILAI_PERLU_PERBAIKAN');
  assert.equal(statusEventCode({ jenis_status: 'BERKAS', status_sebelum: 'BELUM_OK', status_sesudah: 'BELUM_DIPERIKSA' }),
    'BERKAS_PERBAIKAN_DIKIRIM');
  assert.equal(statusEventCode({ jenis_status: 'PENGERJAAN', status_sebelum: null, status_sesudah: 'DITUTUP' }), null);
});
