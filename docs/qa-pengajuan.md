# Uji Manual Pengajuan SIPKITA

Gunakan frontend QA di http://127.0.0.1:5174 dan API QA di http://127.0.0.1:5002. Keduanya memakai PostgreSQL lokal **sipkita_test_qa_pengajuan** dan direktori lampiran privat terpisah di folder sementara sistem.

## Menjalankan

Simulasi sesi, progres, dan ACC penyelesaian tersedia di [panduan QA Bimbingan](qa-bimbingan.md).

Dari root repository, siapkan database dan jalankan API pada terminal pertama.

~~~powershell
cd server
node prisma/qa-pengajuan.js setup
node prisma/qa-pengajuan.js serve
~~~

Jalankan frontend pada terminal kedua dari root repository.

~~~powershell
$env:VITE_API_URL = 'http://127.0.0.1:5002'
npm run dev -w client -- --port 5174 --strictPort
~~~

Jika memakai Git Bash (MINGW64), jalankan frontend dari root repository dengan perintah berikut.

~~~bash
VITE_API_URL='http://127.0.0.1:5002' npm run dev -w client -- --port 5174 --strictPort
~~~

Jika frontend QA sudah terbuka di http://127.0.0.1:5174, gunakan alamat tersebut. Pesan port 5174 sudah dipakai muncul jika mencoba menyalakannya untuk kedua kali.

Setup menggunakan kredensial PostgreSQL lokal dari konfigurasi server. Database tujuan dikunci pada nama TEST di atas. Setup dapat dijalankan ulang dan mempertahankan perubahan yang sudah dibuat saat uji manual.

## Akun dan skenario

Password awal dummy mengikuti tanggal lahir fiktif **15 Februari 2002** dalam format DDMMYYYY. Pakai jendela atau profil browser terpisah untuk mencoba dua role bersamaan.

| Login | Menu | Kondisi yang dapat diperiksa |
| --- | --- | --- |
| qa.baru | Data Diri dan Pengajuan KP | Dokumen belum diunggah |
| qa.kp.draf, qa.iscp.draf, qa.ta.draf | Pengajuan sesuai tahap | Draf berisi data dan PDF. Centang pernyataan sebelum menguji kirim. |
| qa.kp.kirim, qa.iscp.kirim, qa.ta.kirim | Pengajuan dan Verifikasi Pengajuan | Pengajuan sudah masuk dan menunggu pemeriksaan Admin Prodi |
| qa.kp.revisi, qa.iscp.revisi, qa.ta.revisi | Pengajuan dan Review Proposal | Reviewer sudah memberi hasil TIDAK LAYAK dan catatan. Mahasiswa dapat memeriksa revisi. |
| qa.kp.acc, qa.iscp.acc, qa.ta.acc | Pengajuan dan Bimbingan | Pengajuan sudah ACC dan Pembimbing resmi tersedia |
| qa.admin | Verifikasi Data Diri dan Pengajuan | Periksa data dan PDF dummy |
| qa.kaprodi | Penugasan Reviewer dan Manajemen Pembimbing | Pilih tahap aktif dan periksa antrean |
| qa.reviewer | Review Proposal | Baca PDF dan riwayat review tiap tahap |
| qa.pembimbing | Bimbingan KP, ISCP, dan TA | Lihat penugasan dari akun berakhiran acc |

### Simulasi perbaikan dan penolakan

Pola login adalah **qa.<tahap>.<skenario>**. Ganti tahap dengan **kp**, **iscp**, atau **ta**. Semua akun skenario memakai password awal dummy yang sama.

| Skenario | Contoh akun KP | Menu dan kondisi awal |
| --- | --- | --- |
| admin.berkas | qa.kp.admin.berkas | Pengajuan. Admin Prodi meminta perbaikan berkas. Proposal ditandai perlu revisi dan pengajuan masih DIAJUKAN. |
| admin.nilai | qa.kp.admin.nilai | Pengajuan. Admin Prodi meminta perbaikan IPK atau SKS. Form koreksi akademik dapat dicoba. |
| admin.tolak | qa.kp.admin.tolak | Pengajuan. Admin Prodi memberi keputusan Tidak ACC. Catatan keputusan dapat diperiksa dari detail Admin Prodi. |
| review.menunggu | qa.kp.review.menunggu | Pengajuan. Administrasi sudah ACC dan proposal sudah ditugaskan. Login qa.reviewer untuk memberi hasil review. |
| review.tidak-layak | qa.kp.review.tidak-layak | Pengajuan. Reviewer memberi hasil Tidak Layak dengan catatan. Mahasiswa dapat menguji unggah revisi. |
| kaprodi.tolak | qa.kp.kaprodi.tolak | Perpanjangan. Pilih tab tahap terkait dan cek Riwayat Perpanjangan. Kaprodi menolak permohonan jalur Lanjut. Detail dan alasan tersedia dari menu Perpanjangan Kaprodi. |

Penolakan Kaprodi memakai pengajuan Perpanjangan. Bimbingan pengajuan asal tetap aktif dan mahasiswa dapat mengajukan lagi jika jadwal serta syarat masih berlaku.

### Simulasi pengajuan reguler jalur Lanjut

Gunakan Pengajuan ISCP atau Pengajuan TA. ISCP melanjutkan topik KP, dan TA melanjutkan topik ISCP. Gunakan kata sandi dummy yang sama seperti akun di atas.

| Kondisi awal | ISCP | TA |
| --- | --- | --- |
| Tahap asal selesai dan belum punya draf. Coba isian otomatis dan buat pengajuan. | `qa.iscp.lanjut.siap` | `qa.ta.lanjut.siap` |
| Tahap asal masih dalam pelaksanaan. Formulir belum dapat dibuka. | `qa.iscp.lanjut.terkunci` | `qa.ta.lanjut.terkunci` |
| Draf sudah lengkap dan memiliki proposal baru untuk tahap tujuan. | `qa.iscp.lanjut.draf` | `qa.ta.lanjut.draf` |
| Pengajuan sudah masuk antrean pemeriksaan Admin Prodi. | `qa.iscp.lanjut.kirim` | `qa.ta.lanjut.kirim` |
| Admin meminta perbaikan proposal. | `qa.iscp.lanjut.admin.berkas` | `qa.ta.lanjut.admin.berkas` |
| Admin meminta koreksi IPK atau SKS. | `qa.iscp.lanjut.admin.nilai` | `qa.ta.lanjut.admin.nilai` |
| Admin menolak pengajuan. Coba **Buat pengajuan baru** selama jadwal terbuka. | `qa.iscp.lanjut.admin.tolak` | `qa.ta.lanjut.admin.tolak` |
| Administrasi sudah ACC dan hasil Reviewer belum masuk. | `qa.iscp.lanjut.review.menunggu` | `qa.ta.lanjut.review.menunggu` |
| Reviewer memberi hasil Tidak Layak beserta catatan revisi. | `qa.iscp.lanjut.review.tidak-layak` | `qa.ta.lanjut.review.tidak-layak` |
| Pengajuan sudah ACC dan Pembimbing resmi diwariskan dari tahap sebelumnya. | `qa.iscp.lanjut.acc` | `qa.ta.lanjut.acc` |

Untuk pengujian dari awal, gunakan akun `.siap`, periksa tema yang mengikuti tahap asal, simpan draf, unggah PDF baru, lalu kirim. Lanjutkan pemeriksaan dari akun `qa.admin` dan telaah proposal dari akun `qa.reviewer` setelah Reviewer ditugaskan. Akun `.admin.tolak` dapat dipakai untuk menguji draf baru pada periode yang sama sambil mempertahankan keputusan sebelumnya.

Jadwal pengajuan reguler dan review berlaku **1 November 2026 hingga 31 Januari 2027 WIB**. Folder QA memakai konfigurasi tanggal tetap agar skenario dapat diulang. Setelah jadwal lewat, sesuaikan tanggal pada database TEST melalui menu konfigurasi sesuai role.

Untuk verifikasi API sebelum melakukan uji manual, jalankan dari folder server.

~~~powershell
node prisma/qa-pengajuan.js verify
~~~

Verifikasi memeriksa login dan akses pengajuan dasar serta kondisi awal akun perbaikan dan penolakan. Setelah mengubah akun skenario lewat UI, statusnya dapat berbeda. Setup ulang tetap mempertahankan data uji tersebut.

Untuk memeriksa hanya akun reguler jalur Lanjut, jalankan `node prisma/qa-pengajuan.js verify lanjut`.

Untuk simulasi Penugasan Reviewer dan Manajemen Bimbingan, gunakan [panduan QA Kaprodi](qa-kaprodi.md). Perintah `node prisma/qa-pengajuan.js verify kaprodi` memeriksa kondisi awal skenario Kaprodi.
