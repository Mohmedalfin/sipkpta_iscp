import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isSupabase =
  process.argv.includes('--supabase') ||
  process.env.DOTENV_CONFIG_PATH?.includes('supabase');

if (isSupabase) {
  const envPath = path.resolve(__dirname, '../.env.supabase');
  dotenv.config({ path: envPath });
  console.log('📌 Memuat environment dari:', envPath);
} else {
  dotenv.config();
}

import { getPrisma, disconnectPrisma } from '../src/config/prisma.js';

/**
 * Seeder Skema Data Pengaturan Akademik ISCP — SIPKITA
 * Menyiapkan master JenisDokumen, JadwalProses, PersyaratanPengajuan (Jalur BARU & LANJUT),
 * serta AturanPenyelesaianTahap (minimal 10 bimbingan) secara idempotent.
 */
async function seedPengaturanIscp() {
  const prisma = getPrisma();
  if (!prisma) {
    throw new Error('Gagal menginisialisasi Prisma Client.');
  }

  const dbUrl = process.env.DATABASE_URL || '';
  const maskedHost = dbUrl ? dbUrl.replace(/:\/\/[^@]*@/, '://***@').split('?')[0] : 'UNKNOWN';
  console.log('=== MEMULAI SEEDING PENGATURAN AKADEMIK ISCP ===');
  console.log(`📡 Target Database: ${maskedHost}`);

  return prisma.$transaction(async (tx) => {
    // 1. Pastikan Tahap Akademik ISCP
    let iscpStage = await tx.tahapAkademik.findUnique({ where: { kode_tahap: 'ISCP' } });
    if (!iscpStage) {
      iscpStage = await tx.tahapAkademik.create({
        data: {
          kode_tahap: 'ISCP',
          nama_tahap: 'Information Systems Capstone Project',
          urutan: 2,
          maks_perpanjangan: 2,
          is_aktif: true,
        },
      });
      console.log('✔ Tahap Akademik ISCP dibuat baru.');
    } else if (!iscpStage.is_aktif) {
      iscpStage = await tx.tahapAkademik.update({
        where: { id: iscpStage.id },
        data: { is_aktif: true },
      });
      console.log('✔ Tahap Akademik ISCP diaktifkan.');
    } else {
      console.log('✔ Tahap Akademik ISCP sudah aktif.');
    }

    // 2. Cari Periode Akademik Aktif
    let activePeriod = await tx.periodeAkademik.findFirst({
      where: { status_periode: 'AKTIF' },
      orderBy: { id: 'desc' },
    });
    if (!activePeriod) {
      activePeriod = await tx.periodeAkademik.findFirst({
        orderBy: { id: 'desc' },
      });
      if (activePeriod) {
        activePeriod = await tx.periodeAkademik.update({
          where: { id: activePeriod.id },
          data: { status_periode: 'AKTIF' },
        });
        console.log(`✔ Periode Akademik ${activePeriod.tahun_ajaran} ${activePeriod.semester} diubah status menjadi AKTIF.`);
      } else {
        activePeriod = await tx.periodeAkademik.create({
          data: {
            tahun_ajaran: '2026/2027',
            semester: 'GANJIL',
            tanggal_mulai: new Date('2026-09-01'),
            tanggal_selesai: new Date('2027-02-28'),
            status_periode: 'AKTIF',
          },
        });
        console.log('✔ Periode Akademik 2026/2027 GANJIL dibuat baru.');
      }
    } else {
      console.log(`✔ Menggunakan Periode Akademik Aktif: ${activePeriod.tahun_ajaran} ${activePeriod.semester}`);
    }

    // 3. Cari User Admin Prodi / Kaprodi sebagai pencatat / pembuat
    let adminUser = await tx.user.findFirst({
      where: {
        status_akun: 'AKTIF',
        user_roles_diperoleh: {
          some: { role: { kode_peran: { in: ['ADMIN_PRODI', 'KAPRODI', 'ADMIN_SISTEM'] } } },
        },
      },
      select: { id: true, email: true },
    });
    if (!adminUser) {
      adminUser = await tx.user.findFirst({ select: { id: true, email: true } });
    }
    if (!adminUser) {
      throw new Error('Tidak ditemukan user admin di database.');
    }
    console.log(`✔ User penetap konfigurasi: ${adminUser.email} (ID: ${adminUser.id})`);

    // 4. Seeding Master Jenis Dokumen ISCP
    const docTypeDefinitions = [
      {
        kode_jenis: 'PROPOSAL_ISCP',
        nama_jenis: 'Proposal Capstone Project (ISCP)',
        kategori_dokumen: 'PENGAJUAN',
        deskripsi: 'Naskah proposal pengembangan capstone project ISCP lengkap',
        format_diizinkan: ['pdf'],
        maks_ukuran_mb: 10,
        is_aktif: true,
      },
      {
        kode_jenis: 'BUKTI_ACC_KP',
        nama_jenis: 'Lembar Pengesahan / Bukti ACC Lulus KP',
        kategori_dokumen: 'PENGAJUAN',
        deskripsi: 'Lembar pengesahan kelulusan Kerja Praktik resmi dari dosen pembimbing KP',
        format_diizinkan: ['pdf'],
        maks_ukuran_mb: 5,
        is_aktif: true,
      },
      {
        kode_jenis: 'BUKTI_BAYAR_ISCP',
        nama_jenis: 'Bukti Pembayaran SPP / Tagihan ISCP',
        kategori_dokumen: 'PENGAJUAN',
        deskripsi: 'Bukti pembayaran administrasi keuangan pendaftaran ISCP',
        format_diizinkan: ['pdf'],
        maks_ukuran_mb: 5,
        is_aktif: true,
      },
    ];

    const docTypeMap = new Map();
    for (const def of docTypeDefinitions) {
      const docType = await tx.jenisDokumen.upsert({
        where: { kode_jenis: def.kode_jenis },
        update: {
          nama_jenis: def.nama_jenis,
          kategori_dokumen: def.kategori_dokumen,
          deskripsi: def.deskripsi,
          format_diizinkan: def.format_diizinkan,
          maks_ukuran_mb: def.maks_ukuran_mb,
          is_aktif: def.is_aktif,
        },
        create: def,
      });
      docTypeMap.set(def.kode_jenis, docType);
      console.log(`✔ Jenis Dokumen disiapkan: ${docType.kode_jenis} (ID: ${docType.id})`);
    }

    // 5. Seeding JadwalProses Pengajuan ISCP Reguler
    const jadwalIscp = await tx.jadwalProses.upsert({
      where: {
        periode_akademik_id_tahap_akademik_id_jenis_proses: {
          periode_akademik_id: activePeriod.id,
          tahap_akademik_id: iscpStage.id,
          jenis_proses: 'PENGAJUAN_REGULER',
        },
      },
      update: {
        tanggal_buka: new Date('2026-11-01T00:00:00.000Z'),
        tanggal_tutup: new Date('2027-03-31T23:59:59.000Z'),
        is_aktif: true,
        keterangan: 'Jadwal Pendaftaran Pengajuan ISCP Reguler (Jalur Lanjut & Baru)',
      },
      create: {
        periode_akademik_id: activePeriod.id,
        tahap_akademik_id: iscpStage.id,
        jenis_proses: 'PENGAJUAN_REGULER',
        tanggal_buka: new Date('2026-11-01T00:00:00.000Z'),
        tanggal_tutup: new Date('2027-03-31T23:59:59.000Z'),
        is_aktif: true,
        keterangan: 'Jadwal Pendaftaran Pengajuan ISCP Reguler (Jalur Lanjut & Baru)',
        dibuat_oleh_user_id: adminUser.id,
      },
    });
    console.log(`✔ Jadwal Proses ISCP disiapkan: ID ${jadwalIscp.id} (${jadwalIscp.jenis_proses})`);

    // 6. Seeding PersyaratanPengajuan ISCP (Jalur BARU dan LANJUT)
    const requirementsConfig = [
      // Jalur BARU
      {
        pilihan_topik: 'BARU',
        kode_jenis: 'PROPOSAL_ISCP',
        is_wajib: true,
        boleh_gunakan_dokumen_sebelumnya: false,
        urutan_tampil: 1,
        petunjuk: 'Unggah proposal capstone project ISCP baru dalam format PDF (maks. 10 MB).',
      },
      {
        pilihan_topik: 'BARU',
        kode_jenis: 'BUKTI_BAYAR_ISCP',
        is_wajib: false,
        boleh_gunakan_dokumen_sebelumnya: false,
        urutan_tampil: 2,
        petunjuk: 'Unggah bukti pembayaran SPP variabel atau tagihan ISCP (opsional).',
      },
      // Jalur LANJUT
      {
        pilihan_topik: 'LANJUT',
        kode_jenis: 'PROPOSAL_ISCP',
        is_wajib: true,
        boleh_gunakan_dokumen_sebelumnya: false,
        urutan_tampil: 1,
        petunjuk: 'Unggah naskah proposal lanjutan ISCP yang mengembangkan topik KP sebelumnya (maks. 10 MB).',
      },
      {
        pilihan_topik: 'LANJUT',
        kode_jenis: 'BUKTI_ACC_KP',
        is_wajib: false,
        boleh_gunakan_dokumen_sebelumnya: true,
        urutan_tampil: 2,
        petunjuk: 'Unggah lembar bukti ACC penyelesaian KP resmi. Dapat menggunakan dokumen dari pengajuan KP sebelumnya.',
      },
      {
        pilihan_topik: 'LANJUT',
        kode_jenis: 'BUKTI_BAYAR_ISCP',
        is_wajib: false,
        boleh_gunakan_dokumen_sebelumnya: false,
        urutan_tampil: 3,
        petunjuk: 'Unggah bukti pembayaran SPP variabel atau tagihan ISCP (opsional).',
      },
    ];

    for (const req of requirementsConfig) {
      const docType = docTypeMap.get(req.kode_jenis);
      await tx.persyaratanPengajuan.upsert({
        where: {
          periode_akademik_id_tahap_akademik_id_jenis_pengajuan_pilihan_topik_jenis_dokumen_id: {
            periode_akademik_id: activePeriod.id,
            tahap_akademik_id: iscpStage.id,
            jenis_pengajuan: 'REGULER',
            pilihan_topik: req.pilihan_topik,
            jenis_dokumen_id: docType.id,
          },
        },
        update: {
          is_wajib: req.is_wajib,
          boleh_gunakan_dokumen_sebelumnya: req.boleh_gunakan_dokumen_sebelumnya,
          urutan_tampil: req.urutan_tampil,
          petunjuk: req.petunjuk,
          is_aktif: true,
        },
        create: {
          periode_akademik_id: activePeriod.id,
          tahap_akademik_id: iscpStage.id,
          jenis_pengajuan: 'REGULER',
          pilihan_topik: req.pilihan_topik,
          jenis_dokumen_id: docType.id,
          is_wajib: req.is_wajib,
          boleh_gunakan_dokumen_sebelumnya: req.boleh_gunakan_dokumen_sebelumnya,
          urutan_tampil: req.urutan_tampil,
          petunjuk: req.petunjuk,
          is_aktif: true,
        },
      });
      console.log(`✔ Persyaratan ISCP disiapkan: [${req.pilihan_topik}] ${req.kode_jenis} (${req.is_wajib ? 'Wajib' : 'Opsional'})`);
    }

    // 7. Seeding AturanPenyelesaianTahap ISCP (Minimal 10 Bimbingan)
    const aturanPenyelesaian = await tx.aturanPenyelesaianTahap.upsert({
      where: {
        tahap_akademik_id_periode_akademik_id: {
          tahap_akademik_id: iscpStage.id,
          periode_akademik_id: activePeriod.id,
        },
      },
      update: {
        minimal_bimbingan: 10,
        keterangan_syarat_lain: 'Mahasiswa wajib menyelesaikan minimal 10 kali sesi bimbingan tervalidasi sebelum mengajukan ACC penyelesaian ISCP.',
        is_aktif: true,
        ditetapkan_oleh_user_id: adminUser.id,
      },
      create: {
        tahap_akademik_id: iscpStage.id,
        periode_akademik_id: activePeriod.id,
        minimal_bimbingan: 10,
        keterangan_syarat_lain: 'Mahasiswa wajib menyelesaikan minimal 10 kali sesi bimbingan tervalidasi sebelum mengajukan ACC penyelesaian ISCP.',
        is_aktif: true,
        ditetapkan_oleh_user_id: adminUser.id,
      },
    });
    console.log(`✔ Aturan Penyelesaian ISCP disiapkan: Minimal ${aturanPenyelesaian.minimal_bimbingan} bimbingan tervalidasi.`);

    console.log('=== SEEDING PENGATURAN AKADEMIK ISCP SELESAI DENGAN SUKSES ===');
  });
}

async function main() {
  try {
    await seedPengaturanIscp();
  } catch (error) {
    console.error('❌ Terjadi kesalahan saat seeding:', error);
    process.exit(1);
  } finally {
    await disconnectPrisma();
  }
}

main();
