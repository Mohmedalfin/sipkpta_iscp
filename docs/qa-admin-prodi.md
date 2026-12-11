# QA Admin Prodi SIPKITA

8 Desember 2026, WIB. Cabang `main`, commit dasar `741ae18`, dengan perubahan lokal yang sudah ada. Acuan pengujian adalah checklist lokal `promting.md`, implementasi repository, dan keputusan Manajemen Akun terbaru. Audit ini tidak mengubah kode produksi.

## 1. Cakupan implementasi

| Menu | Status | Implementasi dan batas cakupan |
|---|---|---|
| Dashboard | Implemented | Navigasi cepat dan panduan alur. Halaman mengambil identitas dari sesi, tanpa endpoint dashboard khusus. |
| Data Mahasiswa | Implemented | Daftar, detail, input, edit, status, hapus dengan proteksi relasi, dan impor CSV. Unggah `.xlsx` langsung tidak tersedia. |
| Data Dosen | Implemented | Daftar, detail, input, edit, status, hapus dengan proteksi relasi, dan impor CSV. Akun baru mendapat `PEMBIMBING` dalam transaksi yang sama. |
| Manajemen Akun | Implemented | Daftar, detail, pencarian dan filter, pemberian dan pencabutan `REVIEWER`, `PEMBIMBING`, dan `KAPRODI`. Kaprodi dapat kosong sementara. Histori audit tersedia di API. Form alasan dan tampilan histori telah dihilangkan sesuai keputusan terakhir. |
| Persyaratan dan Fitur | Implemented | Periode Akademik, Jadwal Proses, Master Kurikulum, Tahap Akademik, Jenis Dokumen, Persyaratan KP, ISCP, dan TA. Tahap akademik tersedia untuk baca di route ini. API aturan penyelesaian ada, sedangkan tab khususnya tidak tersedia di UI saat ini. |
| Verifikasi Data Diri | Implemented | Daftar, detail, pratinjau berkas, keputusan per dokumen, verifikasi semua dokumen satu mahasiswa dan verifikasi mahasiswa terpilih. |
| Verifikasi Pengajuan KP | Implemented | Daftar, detail, berkas privat, pemeriksaan berkas dan nilai, keputusan administratif, ACC lengkap dan ACC terpilih. |
| Verifikasi Pengajuan ISCP | Implemented | Daftar, detail, berkas privat, pemeriksaan berkas dan nilai, keputusan administratif dan ACC terpilih. |
| Verifikasi Pengajuan TA | Implemented | Daftar, detail, berkas privat, pemeriksaan berkas dan nilai, keputusan administratif dan ACC terpilih. |
| SEKPRODI | Missing | Role belum ada dalam allowlist Manajemen Akun. Skenario bersifat opsional menurut checklist. |
| Perubahan Judul, Perpanjangan, Pengajuan Ulang | Out of Scope | Evaluasi fitur tersebut dikecualikan. Perpanjangan tidak masuk antrean pemeriksaan Admin Prodi. |

Bukti menu dan tab ada di `client/src/config/navigation.js`, `client/src/App.jsx`, dan `client/src/pages/admin-prodi/AcademicSettingsPage.jsx`.

## 2. Endpoint dan RBAC

Seluruh kelompok administratif di bawah memakai `authenticate` dan `authorizeRoles('ADMIN_PRODI')`. Akses publik atas informasi konfigurasi tertentu berada di `/api/konfigurasi/akademik`, terpisah dari mutasi Admin Prodi. Endpoint privat tambahan di kolom terakhir diuji pada kelompok terkait sesuai matriks.

| Prefix | Method dan path relatif | Router, handler, dan validasi |
|---|---|---|
| `/api/master/mahasiswa` | `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `PATCH /:id/status`, `DELETE /:id` | `mahasiswa.routes.js` → `listMahasiswaController`, `getMahasiswaController`, `createMahasiswaController`, `updateMahasiswaController`, `changeMahasiswaStatusController`, `deleteMahasiswaController`. Validasi identitas, status, ID, konflik unik dan proteksi data terkait. |
| `/api/master/dosen` | `GET /`, `GET /:id`, `POST /`, `PATCH /:id`, `PATCH /:id/status`, `DELETE /:id` | `dosen.routes.js` → handler `listDosenController` hingga `deleteDosenController`. Validasi kode, NIDN, email, tanggal lahir, status, serta konsistensi akun dan role. |
| Kedua prefix master | `POST /import/preview`, `POST /import`, `GET /import/:previewId/errors.xlsx` | `master-import.controller.js` → `previewImportController`, `confirmImportController`, `downloadImportErrorsController`. CSV, batas file, kepemilikan preview, konfirmasi dan validasi baris. `.xlsx` merupakan format laporan error yang diunduh. |
| `/api/admin-prodi` | `GET /accounts`, `GET /accounts/:userId`, `GET /manageable-roles`, `POST /accounts/:userId/roles`, `POST /accounts/:userId/roles/:roleCode/revoke`, `GET /accounts/:userId/role-history` | `manajemen-akun.routes.js` → handler daftar, detail, allowlist, mutasi dan audit di `manajemen-akun.controller.js`. Cakupan Prodi, referensi akun dosen, larangan mutasi diri, allowlist, penugasan aktif, dan penguncian jabatan. |
| `/api/admin-prodi/konfigurasi` | `GET/POST /periode-akademik`, `GET/PATCH /periode-akademik/:id`, `POST /periode-akademik/:id/{aktivasi,nonaktivasi}`. Method dan pola sama untuk `jadwal-proses`. | `konfigurasi-akademik.routes.js` → handler periode dan jadwal. ID, periode dan rentang waktu, aktivasi, konflik serta filter. |
| Prefix konfigurasi yang sama | `GET /tahap-akademik`, `GET /tahap-akademik/:id`; `GET/POST /jenis-dokumen`, `PATCH /jenis-dokumen/:id`; `GET/POST /persyaratan-pengajuan`, `PATCH /persyaratan-pengajuan/:id`; `GET/POST /kurikulum`, `GET/PATCH /kurikulum/:id`; `GET/POST /aturan-penyelesaian`, `GET/PATCH /aturan-penyelesaian/:id` | Handler konfigurasi, kurikulum, serta penyelesaian. Pemeriksaan referensi, keunikan, status, filter, metadata file, dan penggunaan syarat oleh pengajuan. |
| `/api/admin-prodi/verifikasi-data-diri` | `GET /`, `GET /:mahasiswaId`, `GET /:mahasiswaId/dokumen/:kodeJenis/file`, `PATCH /:mahasiswaId/dokumen/:kodeJenis`, `POST /:mahasiswaId/verifikasi-semua`, `POST /verifikasi-terpilih` | `admin-data-diri.routes.js` → handler daftar, detail, akses berkas, keputusan, dan verifikasi massal. Validasi versi, catatan revisi, kelengkapan enam berkas, cakupan mahasiswa dan status. |
| `/api/admin-prodi/{pengajuan,pengajuan-iscp,pengajuan-ta}` | `GET /`, `GET /:id`, `GET /:id/dokumen/:dokumenId/file`, `PATCH /:id/pemeriksaan-berkas`, `PATCH /:id/pemeriksaan-nilai`, `POST /:id/keputusan`, `POST /acc-terpilih`; khusus KP `POST /:id/acc-lengkap`. | `admin-pengajuan-{kp,iscp,ta}.routes.js` → `listAdmin*ApplicationsController`, `getAdmin*ApplicationController`, `downloadAdmin*DocumentController`, `examineAdmin*CategoryController`, `decideAdmin*ApplicationController`, dan `approveSelectedAdmin*Controller`. Otorisasi, status, revisi, akses dokumen, snapshot perubahan, dan prasyarat per tahap. |

Daftar mount ada di `server/src/app.js`. Named handlers dan method membuktikan ketersediaan route. Matriks di bawah menunjukkan kasus yang benar-benar dieksekusi secara terarah, bukan hasil uji semua method secara terpisah.

## 3. Matriks pengujian

| ID | Modul dan prasyarat | Langkah dan hasil yang diharapkan | Hasil aktual | Status | Bukti |
|---|---|---|---|---|---|
| ADM-01 | Dashboard, akun Admin Prodi TEST | Login, buka dashboard dan setiap menu utama. Heading dan daftar API tampil. | Dashboard dan delapan menu tujuan terbuka. Delapan request daftar utama berstatus 200. | PASS | Chrome headless, log `sipkita-qa-20261208-browser.log` |
| ADM-02 | Master mahasiswa, Prodi tunggal dan role tersedia | Tambah, cari, buka detail, edit, ubah status. Tolak input invalid, duplikat dan role lain. | Profil, akun dan role diverifikasi melalui API/PostgreSQL. Batas pagination, duplikat dan otorisasi diuji. | PASS | `server/test/mahasiswa.postgres.test.js`, `server/test/mahasiswa.test.js` |
| ADM-03 | Master mahasiswa/dosen, file CSV dengan baris valid dan invalid | Preview, konfirmasi baris valid, ulangi request, unduh laporan. Histori/data existing aman. | Hasil valid tersimpan, duplikat dan input invalid tidak ditulis. Penyebab per baris dan laporan `.xlsx` tersedia. | PASS | `server/test/master-import.postgres.test.js`, `server/test/master-import.csv.test.js` |
| ADM-04 | Master dosen, Admin Prodi TEST | Buat dosen lewat input dan impor, cek akun dan profil, login sebagai Pembimbing. Uji rollback kegagalan relasi role. | `User`, `Dosen`, dan `UserRole` diverifikasi di database, login berhasil, duplikat ditolak, dan data parsial tidak tersisa. | PASS | `server/test/dosen.postgres.test.js`, `server/test/master-import.postgres.test.js` |
| ADM-05 | Manajemen Akun, dosen aktif | Cari dosen, tambah Reviewer tanpa alasan, login ulang, pilih/ganti role, cabut role. | Suite integrasi membuktikan grant/revoke, pilihan role, pergantian peran, refresh, rollback audit, serta penolakan akses dan refresh sesi yang dicabut. | PASS | `server/test/manajemen-akun.postgres.test.js`, `client/test/apiServices.test.js` |
| ADM-06 | Manajemen Akun, dua kandidat Kaprodi dan penugasan akademik fixture | Kirim pengangkatan serentak, cabut pemegang, isi jabatan kembali. Tolak pencabutan Reviewer/Pembimbing saat masih aktif. | Satu pengangkatan berhasil, satu konflik. Jabatan kosong lalu dapat diisi kembali. Kedua proteksi penugasan aktif berjalan dan histori tetap ada. | PASS | `server/test/manajemen-akun.postgres.test.js` |
| ADM-07 | Manajemen Akun, mahasiswa/dosen dan target lintas cakupan | Kirim permintaan tanpa sesi, role salah, mutasi diri, role teknis, akun nonaktif, atau target bukan dosen. | Respons penolakan sesuai kasus, tanpa role atau audit yang seharusnya ditolak. Mode multi-Prodi menolak akses ketika cakupan tidak dapat ditentukan. | PASS | `server/test/manajemen-akun.postgres.test.js` |
| ADM-08 | Konfigurasi, periode dan tahap TEST | Buat atau ubah periode, jadwal, jenis/persyaratan dokumen dan kurikulum. Cek konflik, filter, batas akses dan histori ketika syarat sudah dipakai. | Integrasi K1/K2/K5 dan Kurikulum lulus. Jadwal reguler/perpanjangan diperiksa terpisah, persyaratan terpakai terlindungi dari perubahan yang diuji. | PASS | `server/test/konfigurasi-akademik.postgres.test.js`, `server/test/kurikulum.postgres.test.js` |
| ADM-09 | Data diri, mahasiswa dengan enam dokumen serta dua Admin | Unggah, tandai revisi, unggah versi baru, periksa ulang, ACC satuan/massal dan kirim pemeriksaan paralel. | Versi terkini, histori, otorisasi, catatan revisi, berkas privat dan konflik versi diperiksa di PostgreSQL. | PASS | `server/test/data-diri.test.js`, `server/test/admin-data-diri.test.js` |
| ADM-10 | KP, pengajuan reguler dan PDF fixture | Mahasiswa kirim, Admin buka berkas, periksa berkas/nilai, minta revisi/ACC. Verifikasi jejak perubahan dan alur Reviewer/Kaprodi. | Suite KP D2–H lulus, termasuk keputusan administratif, revisi, penugasan serta pemeriksaan status dan rollback. | PASS | `server/test/pengajuan-kp.postgres.test.js` |
| ADM-11 | ISCP, prasyarat KP, jalur `BARU` dan `LANJUT` | Uji kelayakan, dokumen privat, visibilitas Admin, pemeriksaan, ACC pilihan dan lanjutan reviewer/pewarisan. | Suite ISCP lulus, termasuk snapshot kedaluwarsa yang menolak perubahan massal secara atomik. | PASS | `server/test/pengajuan-iscp.postgres.test.js` |
| ADM-12 | TA, kelayakan dari ISCP dan proposal TA | Uji status administrasi, pengajuan baru/lanjutan, reviewer dan pewarisan, keamanan cakupan. | Subkasus terkait lulus pada eksekusi gabungan, kecuali ACC terpilih pada ADM-13 yang berhenti saat setup. | PASS untuk subkasus yang dieksekusi | `server/test/pengajuan-ta.postgres.test.js` |
| ADM-13 | TA, dua proposal siap untuk ACC terpilih | Kirim snapshot stale dan valid. Cek rollback, berkas/nilai, serta pewarisan yang dipicu. | Eksekusi pertama berhenti sebelum request karena benturan unique key periode fixture. Pada eksekusi ulang, snapshot stale ditolak, ACC valid berhasil, dan pewarisan diverifikasi. | PASS setelah retest | `server/test/pengajuan-ta.postgres.test.js:154`, `:843`, log `sipkita-qa-20261208-ta-retest.log` |
| ADM-14 | Menu administrasi, browser dan PostgreSQL TEST | Input dosen, impor CSV mahasiswa, ubah petunjuk persyaratan KP, kirim catatan revisi, dan ACC administratif KP. | Kelima aksi berhasil melalui UI. PostgreSQL mengonfirmasi akun dosen dengan role `PEMBIMBING`, akun mahasiswa impor dengan role `MAHASISWA`, petunjuk baru, status berkas `BELUM_OK` beserta catatan revisi, dan pengajuan lain berstatus `ACC` dengan berkas serta nilai `OK_LENGKAP`. | PASS | Log `sipkita-qa-20261208-browser-write.log`, `sipkita-qa-20261208-browser-revision.log`, pemeriksaan Prisma sebelum cleanup |
| ADM-15 | Impor langsung `.xlsx`, role `SEKPRODI` | Jalankan hanya jika fitur tersedia. | UI dan backend menerima CSV. `SEKPRODI` belum tersedia. | OUT OF SCOPE | `client/src/components/admin-prodi/master-mahasiswa/MahasiswaImportModal.jsx`, `server/src/controllers/master-import.controller.js`, `server/src/services/manajemen-akun.service.js` |
| ADM-16 | Browser, dosen awalnya hanya Pembimbing | Admin cari dan beri Reviewer. Dosen login ulang, lihat pilihan dan pilih Pembimbing saat jadwal review tertutup. Admin cabut Reviewer, dosen login lagi. | Dropdown membedakan role terpakai, grant/revoke berhasil lewat UI, daftar role ikut berubah, Reviewer terlihat namun nonaktif saat jadwal tertutup, login terakhir masuk langsung sebagai Pembimbing. Database sebelum cleanup berisi `PEMBIMBING` dan audit `ROLE_ASSIGNED` / `ROLE_REVOKED` berpasangan. | PASS | Chrome headless, log `sipkita-qa-20261208-browser.log`, Prisma snapshot fixture |
| ADM-17 | Browser, delapan tab konfigurasi | Buka semua tab, periksa heading dan request data. | Enam tab pertama memanggil endpoint daftar masing-masing. Tab persyaratan ISCP dan TA menampilkan heading dan berhasil membaca master tahap. | PASS untuk pembukaan dan request yang terlihat | Chrome headless, log `sipkita-qa-20261208-browser-config*.log` |

## 4. Temuan dan perbedaan dokumen

| ID | Severity | Reproduksi dan bukti | Dampak | Rekomendasi |
|---|---|---|---|---|
| QA-01 | Medium, reliabilitas QA | Jalankan suite TA pada PostgreSQL TEST berisi baseline yang ada. Pada eksekusi pertama, subtes ACC terpilih gagal membuat periode karena `periode_akademik_tahun_ajaran_semester_key`. Generator periode di `server/test/pengajuan-ta.postgres.test.js:154` mengambil tiga karakter tag untuk pasangan tahun/semester. | Satu subkasus terhalang saat setup. Subtes lulus ketika dijalankan ulang tanpa perubahan pada endpoint atau data dasar. | Gunakan identitas fixture periode yang diverifikasi bebas benturan sebelum tes. |
| QA-02 | Low, konsistensi dokumentasi | PRD Manajemen Akun masih menyebut Pembimbing tidak dapat dicabut, formulir alasan, UI riwayat dan transfer Kaprodi atomik. Implementasi sesuai keputusan terakhir mengizinkan pencabutan Pembimbing tanpa bimbingan aktif, audit otomatis, histori API, dan jabatan Kaprodi kosong sementara. | Evaluator yang hanya membaca PRD dapat memakai skenario atau ekspektasi lama. | Tandai keputusan terbaru di PRD sebelum evaluasi. `SEKPRODI` tetap dilaporkan sebagai opsi yang belum tersedia. |
| QA-03 | Low, konsistensi dokumentasi | `docs/roles-permissions.md` masih mencatat pelaku pemeriksaan kelayakan akademik sebagai TBD. Router Admin untuk KP/ISCP/TA sudah menyediakan pemeriksaan kategori `NILAI` dan keputusan administratif. | Penguji dapat mencampur pemeriksaan nilai atau ACC administratif dengan finalisasi. | Dokumentasikan kewenangan yang sudah diimplementasikan per tahap, termasuk finalisasi/pewarisan otomatis TA saat syarat terpenuhi dan batas akses perpanjangan. |

### Tindak lanjut 8 Desember 2026

- **QA-01 selesai.** Pembuat periode di fixture TA menggunakan kandidat acak sepanjang kapasitas kolom, menyisipkan kandidat dengan proteksi unique key, dan mencoba kandidat baru jika terjadi benturan. Suite penuh lulus pada dua eksekusi berturut-turut, masing-masing 16 tes.
- **QA-02 dan QA-03 selesai.** PRD Manajemen Akun sekarang memuat keputusan terbaru sebagai kontrak operasional dan mempertahankan rancangan awal sebagai arsip historis. Matriks peran mencatat pemeriksaan nilai, ACC administratif, dan batas finalisasi serta mutasi role sesuai implementasi.
- **Batas konfigurasi tetap tercatat.** Uji formulir master berjalan pada Prodi dengan ID `1`. Kedua formulir input master mengirim ID tersebut secara tetap. Skenario instalasi satu Prodi dengan ID berbeda belum mencakup uji UI ini. Referensi ada di `DosenFormModal.jsx:211` dan `MahasiswaFormModal.jsx:215`.

## 5. Integrasi dan database

- Tes memakai target PostgreSQL lokal yang diperiksa melalui `current_database()` di suite masing-masing. Target akademik `sipkita_test_kp_d1_spp_20261105070147_1066f27b` dipakai serial. Master dan data diri berjalan di `sipkita_master_mahasiswa_test`, `sipkita_master_dosen_test`, dan `sipkita_master_import_test`, sesuai guard masing-masing.
- Assertion ke database memeriksa relasi akun/profil, keanggotaan role, status dan histori. Audit role dan pencabutan sesi berada dalam transaksi yang sama dengan mutasi, dan pengangkatan Kaprodi berjalan dengan penguncian per Prodi. Penghapusan master yang mempunyai dependensi diproteksi pada jalur yang diuji.
- Suite menguji pemberian role tanpa otomatis membuat penugasan. Kandidat dan penugasan Reviewer diuji dalam suite pengajuan dengan fixture terpisah, sehingga seluruh rantai grant → login → penugasan untuk dosen yang sama belum diuji sebagai satu skenario browser.
- Tidak ada operasi database development atau produksi, reset, migrasi, atau seed global dalam audit ini.
- Fixture browser memakai dua akun uji terpisah. Pemeriksaan setelah browser mengonfirmasi role akhir `PEMBIMBING` dan event grant/revoke Reviewer. Akun, profil, sesi, refresh token dan audit uji dibersihkan berdasarkan ID fixture, lalu jumlah akun fixture diverifikasi nol.

## 6. Hasil regresi

| Pengujian | Hasil |
|---|---|
| `node --test client/test server/test` | 363 lulus, 0 gagal, 14 dilewati karena flag database/integrasi tidak diaktifkan pada perintah ini. Suite relevan dijalankan tersendiri di bawah. |
| `npm run build -w client` | Berhasil. Vite memperingatkan ukuran chunk utama. |
| PostgreSQL Data Mahasiswa | 1 lulus. |
| PostgreSQL Data Dosen dan Manajemen Akun | 2 lulus. |
| PostgreSQL Impor master | 1 lulus. |
| PostgreSQL dan unit Data Diri serta Verifikasi Admin | 8 lulus. |
| PostgreSQL konfigurasi, kurikulum, pengajuan KP, ISCP dan TA | Eksekusi gabungan pertama mencatat 40 lulus dan 2 gagal. Dua kegagalan berasal dari satu subtes TA dan suite induknya akibat setup fixture ADM-13. |
| Retest penuh PostgreSQL TA | 16 lulus, 0 gagal, 0 dilewati. ACC administratif terpilih lulus pada eksekusi ini. |
| Retest setelah perbaikan fixture TA | Dua eksekusi serial, masing-masing 16 lulus, 0 gagal, 0 dilewati. Subtes ACC administratif terpilih lulus pada keduanya. |
| Chrome headless | Login, semua menu utama, delapan tab pengaturan, tambah/cabut Reviewer dan login ulang. Pergantian Reviewer dalam jadwal terbuka dibuktikan lewat API PostgreSQL, sedangkan browser memeriksa kondisi jadwal tertutup. |
| Tindak lanjut Chrome headless | Input dosen, impor mahasiswa, perubahan petunjuk persyaratan KP, permintaan revisi KP, dan ACC administratif KP. Hasil persisten diperiksa di PostgreSQL. Fixture dibersihkan berdasarkan identitas yang tepat. |

Log lokal disimpan sebagai `sipkita-qa-20261208-*.log` di direktori sementara OS. Laporan ini tidak memasukkan kredensial, access token, atau data mahasiswa nyata.

## 7. Verdict QA

**READY untuk evaluasi kampus pada konfigurasi Prodi SI yang diuji.** Suite integrasi prioritas lulus, fixture TA stabil dalam dua eksekusi setelah perbaikan, dan skenario tulis browser yang menjadi tindak lanjut telah diverifikasi di database. Revisi dan ACC diuji melalui browser pada KP. Cakupan ISCP dan TA untuk operasi tersebut dibuktikan oleh suite API/PostgreSQL.
