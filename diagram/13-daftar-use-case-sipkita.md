# Daftar Aktor dan Use Case SIPKITA

## 1. Tujuan dan batas dokumen

Dokumen ini merupakan daftar awal use case untuk membantu penyusunan visual **Use Case Diagram SIPKITA**. Daftar disusun berdasarkan penelusuran menu, route dan dokumentasi proses yang tersedia pada 23 Desember 2026.

Use case menggambarkan tujuan yang ingin dicapai aktor melalui sistem. Satu use case dapat mencakup beberapa aktivitas, misalnya memeriksa data, mengisi formulir, menyimpan dan memperoleh hasil. Langkah terperinci dan percabangannya dijelaskan lebih lanjut dalam activity diagram pada folder ini.

Dokumen ini membedakan fitur yang ditelusuri dari halaman yang masih berupa placeholder. Ketersediaan sebuah endpoint tidak dengan sendirinya membuktikan semua tampilan, kombinasi kondisi dan integrasinya telah diuji.

## 2. Aktor sistem

| Kode | Aktor | Peran dalam sistem |
| --- | --- | --- |
| AK-01 | Mahasiswa | Mengelola data diri, mengajukan tahap akademik, melakukan perbaikan dan menjalani bimbingan. |
| AK-02 | Admin Prodi | Mengelola data master, akun dosen, pengaturan akademik, verifikasi data diri dan pemeriksaan administratif pengajuan. |
| AK-03 | Kaprodi | Mengelola penugasan Reviewer dan Pembimbing, jadwal terkait, kuota Pembimbing serta pemeriksaan dan keputusan perpanjangan. |
| AK-04 | Dosen Reviewer | Memeriksa proposal yang ditugaskan dan mencatat hasil review. |
| AK-05 | Dosen Pembimbing | Memeriksa bimbingan mahasiswa dan memberikan ACC penyelesaian tahap sesuai syarat. |

Satu orang dosen dapat memiliki beberapa role. Pada diagram, Kaprodi, Reviewer dan Pembimbing dapat ditampilkan sebagai aktor berbeda karena masing-masing mewakili kewenangan yang berbeda. Role yang dimiliki tidak otomatis berarti dosen ditugaskan pada mahasiswa atau proposal tertentu.

Sistem SIPKITA digambarkan sebagai **system boundary**, bukan aktor di dalam use case diagram. Layanan eksternal tidak ditambahkan sebagai aktor tanpa integrasi yang benar-benar tersedia.

## 3. Use case bersama

| Kode | Use case | Aktor | Keterangan |
| --- | --- | --- | --- |
| U-01 | Login | Semua role | Pengguna masuk menggunakan identitas dan kata sandi yang berlaku. |
| U-02 | Logout | Semua role | Pengguna mengakhiri sesi. |
| U-03 | Memulihkan kata sandi | Pengguna yang memerlukan pemulihan | Menggunakan proses pemulihan yang tersedia. |
| U-04 | Memilih atau berganti role | Pengguna dengan beberapa role | Role yang dipilih harus tersedia pada akun dan memenuhi aturan akses. |
| U-05 | Melihat dashboard sesuai role | Semua role | Informasi dan akses mengikuti role aktif. |
| U-06 | Mengelola notifikasi | Pengguna yang menerima notifikasi | Melihat notifikasi serta menandai satu atau seluruhnya sebagai dibaca. |

Rincian autentikasi dan sesi dapat dilihat pada [01-autentikasi-dan-akses-sistem.md](01-autentikasi-dan-akses-sistem.md).

## 4. Use case Mahasiswa

| Kode | Use case | Cakupan |
| --- | --- | --- |
| M-01 | Mengelola profil mahasiswa | Melihat dan memperbarui data profil yang diizinkan. |
| M-02 | Mengelola dokumen data diri | Mengunggah, mengganti dan melihat status dokumen data diri. |
| M-03 | Melihat status verifikasi data diri | Melihat hasil pemeriksaan dan catatan Admin Prodi. |
| M-04 | Mengajukan KP | Mengisi dan menyimpan draf, memenuhi persyaratan dan mengirim pengajuan KP. |
| M-05 | Mengajukan ISCP | Memilih jalur yang tersedia, mengisi draf, memenuhi persyaratan dan mengirim pengajuan ISCP. |
| M-06 | Mengajukan TA | Memilih jalur yang tersedia, mengisi draf, memenuhi persyaratan dan mengirim pengajuan TA. |
| M-07 | Memantau status pengajuan | Melihat perkembangan administrasi, review dan penetapan Pembimbing. |
| M-08 | Memperbaiki administrasi pengajuan | Memperbarui berkas atau data akademik sesuai kondisi dan catatan pemeriksaan. |
| M-09 | Merevisi proposal | Mengunggah dan mengirim proposal versi terbaru sesuai kondisi review. |
| M-10 | Mengajukan perpanjangan | Mengajukan perpanjangan KP, ISCP atau TA sesuai kelayakan, periode dan jalur yang tersedia. |
| M-11 | Mengelola bimbingan | Membuat draf, mengirim sesi, melampirkan dokumen dan mengirim perbaikan bimbingan sesuai tahap. |
| M-12 | Memantau progres dan penyelesaian tahap | Melihat validasi sesi dan status penyelesaian KP, ISCP atau TA. |
| M-13 | Melihat riwayat akademik | Melihat riwayat akademik yang tersedia bagi mahasiswa. |

Pada diagram utama, KP, ISCP dan TA dapat ditampilkan terpisah seperti M-04–M-06 agar mudah dipahami. Untuk bimbingan, M-11 dapat tetap menjadi satu use case dengan keterangan berlaku untuk ketiga tahap, atau dipecah pada diagram khusus bimbingan.

## 5. Use case Admin Prodi

| Kode | Use case | Cakupan |
| --- | --- | --- |
| A-01 | Mengelola data mahasiswa | Melihat, menambah, memperbarui, mengubah status akun dan menghapus data sesuai batas perlindungan. |
| A-02 | Mengimpor data mahasiswa | Membuat preview CSV, memeriksa kesalahan dan mengonfirmasi baris valid. |
| A-03 | Mengelola data dosen | Melihat, menambah, memperbarui, mengubah status akun dan menghapus data sesuai batas perlindungan. |
| A-04 | Mengimpor data dosen | Membuat preview CSV, memeriksa kesalahan dan mengonfirmasi baris valid. |
| A-05 | Mengelola role akun dosen | Menambah atau mencabut role Reviewer, Pembimbing dan Kaprodi sesuai ketentuan. |
| A-06 | Mengelola periode akademik | Menambah, mengubah, mengaktifkan atau menonaktifkan periode. |
| A-07 | Mengelola jadwal pengajuan | Mengatur jadwal reguler dan perpanjangan berdasarkan tahap dan periode. |
| A-08 | Mengelola master kurikulum | Menambah, mengubah dan mengatur status kurikulum. |
| A-09 | Mengelola tahap dan batas perpanjangan | Melihat tahap dan mengatur batas perpanjangan yang didukung. |
| A-10 | Mengelola jenis dokumen | Mengatur jenis, format, ukuran dan status dokumen pengajuan. |
| A-11 | Mengelola persyaratan pengajuan | Mengatur persyaratan dokumen KP, ISCP, TA dan perpanjangan sesuai konteks. |
| A-12 | Memverifikasi data diri mahasiswa | Memeriksa dokumen, memberikan catatan dan menetapkan hasil verifikasi. |
| A-13 | Memeriksa pengajuan KP | Memeriksa berkas, nilai dan memberikan keputusan administratif. |
| A-14 | Memeriksa pengajuan ISCP | Memeriksa berkas, nilai dan memberikan keputusan administratif. |
| A-15 | Memeriksa pengajuan TA | Memeriksa berkas, nilai dan memberikan keputusan administratif. |
| A-16 | Memproses ACC administratif terpilih | Memproses pengajuan terpilih sesuai ketentuan fitur dan tahap terkait. |

Pemeriksaan dan keputusan **perpanjangan** berada pada Kaprodi; jangan menghubungkan Admin Prodi sebagai pemeriksa perpanjangan melalui alur administrasi reguler.

## 6. Use case Kaprodi

| Kode | Use case | Cakupan |
| --- | --- | --- |
| K-01 | Mengelola jadwal review proposal | Mengatur jadwal review berdasarkan periode dan tahap. |
| K-02 | Melihat beban Reviewer | Memantau jumlah dan detail penugasan Reviewer aktif. |
| K-03 | Menugaskan Reviewer | Memilih Reviewer untuk pengajuan yang memenuhi syarat. |
| K-04 | Mengelola draf penugasan Reviewer | Menyusun dan menetapkan draf secara individual atau terpilih. |
| K-05 | Mengganti atau menonaktifkan Reviewer | Mengakhiri penugasan atau menetapkan pengganti sesuai aturan. |
| K-06 | Mengelola jadwal disposisi Pembimbing | Mengatur jadwal disposisi berdasarkan periode dan tahap. |
| K-07 | Mengelola kuota Pembimbing | Mengatur kuota per dosen, periode dan cakupan yang didukung. |
| K-08 | Melihat beban bimbingan dosen | Memantau pemakaian dan detail penugasan Pembimbing. |
| K-09 | Menetapkan Pembimbing | Menetapkan Pembimbing pada pengajuan yang memenuhi syarat. |
| K-10 | Mengelola draf penugasan Pembimbing | Menyusun dan menetapkan pilihan Pembimbing. |
| K-11 | Mengganti Pembimbing | Mengganti Pembimbing sesuai status, jadwal, kapasitas dan pembatasan sistem. |
| K-12 | Memantau dan menindaklanjuti pewarisan Pembimbing | Melihat kondisi warisan dan mencoba ulang jika opsi tersedia. |
| K-13 | Memeriksa pengajuan perpanjangan | Memeriksa permohonan dan dokumen perpanjangan. |
| K-14 | Menugaskan Reviewer perpanjangan jalur BARU | Menetapkan Reviewer jika proposal baru memerlukan review. |
| K-15 | Memutuskan pengajuan perpanjangan | Memberikan ACC atau TIDAK ACC sesuai syarat. |

Kapasitas Reviewer pada implementasi yang ditelusuri berupa **pemantauan beban**, bukan pengaturan batas kuota Reviewer. Kuota yang dapat diatur pada alur ini adalah kuota **Pembimbing**.

## 7. Use case Dosen Reviewer

| Kode | Use case | Cakupan |
| --- | --- | --- |
| R-01 | Melihat daftar proposal yang ditugaskan | Melihat antrean proposal sesuai role dan penugasan aktif. |
| R-02 | Melihat detail pengajuan dan proposal | Membaca informasi pengajuan dan membuka proposal sesuai kewenangan. |
| R-03 | Mengunduh proposal | Mengunduh proposal yang tersedia, termasuk pilihan massal yang didukung. |
| R-04 | Memeriksa proposal KP | Memberikan hasil review dan catatan. |
| R-05 | Memeriksa proposal ISCP | Memberikan hasil review dan catatan. |
| R-06 | Memeriksa proposal TA | Memberikan hasil review dan catatan. |
| R-07 | Memeriksa proposal revisi | Memeriksa kembali versi proposal terbaru yang dikirim mahasiswa. |
| R-08 | Menyatakan beberapa proposal layak | Memproses proposal terpilih sesuai ketentuan fitur. |
| R-09 | Melihat riwayat review pengajuan | Melihat riwayat review pada detail pengajuan yang tersedia. |

Reviewer memberikan hasil review seperti **LAYAK** atau **TIDAK_LAYAK**. Reviewer tidak memberikan ACC penyelesaian tahap.

## 8. Use case Dosen Pembimbing

| Kode | Use case | Cakupan |
| --- | --- | --- |
| P-01 | Melihat daftar mahasiswa bimbingan | Melihat mahasiswa yang ditugaskan berdasarkan tahap. |
| P-02 | Melihat detail bimbingan mahasiswa | Melihat sesi, riwayat dan lampiran sesuai kewenangan. |
| P-03 | Memeriksa bimbingan KP | Memeriksa sesi serta memberikan hasil atau catatan. |
| P-04 | Memeriksa bimbingan ISCP | Memeriksa sesi serta memberikan hasil atau catatan. |
| P-05 | Memeriksa bimbingan TA | Memeriksa sesi serta memberikan hasil atau catatan. |
| P-06 | Memvalidasi bimbingan terpilih | Memproses beberapa sesi sesuai syarat fitur. |
| P-07 | Melihat kelayakan penyelesaian tahap | Melihat progres dan persyaratan penyelesaian. |
| P-08 | Memberikan ACC penyelesaian KP | Menyetujui penyelesaian KP jika syarat terpenuhi. |
| P-09 | Memberikan ACC penyelesaian ISCP | Menyetujui penyelesaian ISCP jika syarat terpenuhi. |
| P-10 | Memberikan ACC penyelesaian TA | Menyetujui penyelesaian TA jika syarat terpenuhi. |
| P-11 | Memberikan ACC penyelesaian terpilih | Memproses beberapa pengajuan yang memenuhi syarat sesuai fitur. |

**ACC administratif pengajuan**, **penetapan Pembimbing** dan **ACC penyelesaian tahap** adalah proses yang berbeda. ACC penyelesaian dilakukan oleh Pembimbing sesuai kewenangan dan syarat yang berlaku.

## 9. Hubungan dan batas pemodelan

| Hubungan proses | Panduan menggambar |
| --- | --- |
| Pengajuan dan pemeriksaan administrasi | Mahasiswa mengajukan; Admin Prodi memeriksa administrasi reguler. Keduanya dapat ditampilkan sebagai use case terpisah yang terhubung pada aktornya. |
| Penugasan dan review proposal | Kaprodi menugaskan Reviewer; Reviewer memeriksa proposal yang menjadi kewenangannya. Penugasan bukan hasil review. |
| Revisi proposal | Bersifat kondisional menurut hasil review dan status proses; tidak selalu terjadi pada setiap pengajuan. |
| Penetapan dan pewarisan Pembimbing | Kaprodi meninjau dan melakukan tindakan yang tersedia; pada kondisi tertentu sistem dapat memproses pewarisan secara otomatis. Jangan menggambar Kaprodi selalu memilih Pembimbing secara manual. |
| Perpanjangan | Mahasiswa mengajukan dan Kaprodi memeriksa/memutuskan. Reviewer terlibat untuk jalur BARU yang memerlukan review; jalur LANJUT menggunakan proposal historis sesuai aturan. |
| Bimbingan dan penyelesaian | Mahasiswa mengirim bimbingan, Pembimbing memeriksa dan dapat memberi ACC penyelesaian ketika syarat terpenuhi. |
| Role dan penugasan | Admin mengelola role akun dosen; Kaprodi mengelola penugasan akademik. Keduanya bukan proses yang sama. |

Gunakan relasi `<<include>>` hanya bila use case yang disertakan memang selalu menjadi bagian dari use case induknya dalam batas diagram. Gunakan `<<extend>>` bila perilaku tambahan terjadi pada kondisi tertentu dan sesuai titik perluasan yang ingin dimodelkan. Hubungan seperti penugasan dan review tidak otomatis harus menjadi `include` hanya karena saling berkaitan secara bisnis.

## 10. Rekomendasi pembagian diagram visual

| Diagram | Aktor | Fokus |
| --- | --- | --- |
| Use Case Diagram Utama SIPKITA | Mahasiswa, Admin Prodi, Kaprodi, Reviewer, Pembimbing | Fungsi besar setiap role tanpa rincian tombol. |
| Data Diri dan Administrasi | Mahasiswa, Admin Prodi | Profil, dokumen, verifikasi dan pengelolaan data master. |
| Pengajuan KP–ISCP–TA | Mahasiswa, Admin Prodi, Kaprodi, Reviewer | Pengajuan, pemeriksaan, penugasan, review dan revisi. |
| Penugasan dan Bimbingan | Kaprodi, Pembimbing, Mahasiswa | Kuota, penetapan, pewarisan, bimbingan dan penyelesaian. |
| Perpanjangan | Mahasiswa, Kaprodi, Reviewer | Pengajuan, pemeriksaan, review jalur BARU dan keputusan. |
| Pengaturan dan Akun | Admin Prodi, Kaprodi | Master, role, pengaturan akademik, jadwal dan kapasitas. |

Diagram utama sebaiknya menggunakan nama berorientasi tujuan, misalnya **Mengajukan KP** atau **Memeriksa Proposal**, bukan memisahkan setiap tombol seperti Cari, Simpan atau Unduh menjadi oval tersendiri. Diagram turunan dapat menjelaskan fitur yang lebih rinci jika dibutuhkan.

## 11. Menu placeholder dan batas fitur

Route frontend berikut masih diarahkan ke `PlaceholderPage` pada kode yang diperiksa, sehingga sebaiknya tidak digambar sebagai fitur operasional tanpa penanda:

- Mahasiswa: **Perubahan Judul** dan **Jadwal Seminar**.
- Kaprodi: **Monitoring Mahasiswa** dan **Jadwal Seminar**.
- Reviewer: halaman khusus **Riwayat Review**. Riwayat yang tersedia pada detail pengajuan adalah konteks yang berbeda.
- Pembimbing: **Jadwal Seminar**.

Menu atau rancangan database yang terlihat tidak otomatis membuktikan alur ujung-ke-ujung sudah tersedia. Bila visual mencakup fitur rencana, beri penanda **direncanakan/belum diimplementasikan** dan pisahkan dari use case operasional.

## 12. Sumber penelusuran

- Navigasi dan route client: `client/src/config/navigation.js`, `client/src/config/academicSettingsNavigation.js`, dan `client/src/App.jsx`.
- Route backend: `server/src/routes/` untuk autentikasi, data diri, master, pengajuan, perpanjangan, penugasan, review, bimbingan, penyelesaian dan notifikasi.
- Dokumen proses: [diagram 01–12](./), khususnya [pengaturan akademik](10-pengaturan-akademik.md), [pengelolaan data dan akun](11-pengelolaan-data-dan-akun.md), serta [penugasan dan kapasitas dosen](12-pengelolaan-penugasan-dan-kapasitas-dosen.md).

Daftar ini adalah bahan perancangan berdasarkan kode dan dokumen yang ditelusuri; belum merupakan pengujian menyeluruh seluruh use case, kondisi data, otorisasi maupun integrasi browser.
