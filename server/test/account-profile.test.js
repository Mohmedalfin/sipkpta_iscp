import test from 'node:test';
import assert from 'node:assert/strict';
import { getOwnProfile } from '../src/services/account-profile.service.js';

const fake = (user) => ({ user: { findUnique: async (args) => { fake.args = args; return user; } } });
const program_studi = { nama_prodi: 'Sistem Informasi', jenjang: 'S1' };

test('profil mahasiswa dibaca hanya untuk akun yang diminta, tanpa data sensitif', async () => {
  const profile = await getOwnProfile(fake({
    email: 'a@example.test', dosen: null,
    mahasiswa: { nama_lengkap: 'Budi Demo', tahun_angkatan: 2022, program_studi },
  }), 7);
  assert.deepEqual(fake.args.where, { id: 7 });
  assert.doesNotMatch(JSON.stringify(fake.args.select), /password|nik|tanggal_lahir|alamat|telepon/);
  assert.deepEqual(profile, {
    email: 'a@example.test', nama_lengkap: 'Budi Demo', program_studi: 'S1 Sistem Informasi',
    tahun_angkatan: 2022, nidn: null,
  });
});

test('akun tanpa data mahasiswa atau dosen hanya memiliki email', async () => {
  const profile = await getOwnProfile(fake({ email: 'admin@example.test', mahasiswa: null, dosen: null }), 1);
  assert.deepEqual(profile, {
    email: 'admin@example.test', nama_lengkap: null, program_studi: null, tahun_angkatan: null, nidn: null,
  });
});
