const programStudi = { select: { nama_prodi: true, jenjang: true } };

/** Profil ringkas milik akun yang sedang login, untuk menu profil. */
export async function getOwnProfile(prisma, userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      mahasiswa: { select: { nama_lengkap: true, tahun_angkatan: true, program_studi: programStudi } },
      dosen: { select: { nama_lengkap: true, nidn: true, program_studi: programStudi } },
    },
  });
  const person = user?.mahasiswa ?? user?.dosen;
  const prodi = person?.program_studi;
  return {
    email: user?.email ?? null,
    nama_lengkap: person?.nama_lengkap ?? null,
    program_studi: prodi ? `${prodi.jenjang} ${prodi.nama_prodi}` : null,
    tahun_angkatan: user?.mahasiswa?.tahun_angkatan ?? null,
    nidn: user?.dosen?.nidn ?? null,
  };
}
