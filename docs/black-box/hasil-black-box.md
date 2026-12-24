# 5.2.3 Pengujian Black Box SIPKITA

Pelaksanaan pada 24 Desember 2026 (WIB) menggunakan Playwright dengan Chromium melalui Google Chrome, client `http://127.0.0.1:5173` dan API `http://localhost:5000`. PostgreSQL 17 berjalan pada klaster uji tersendiri di `127.0.0.1:55439`. Database browser adalah `sipkita_test_black_box_ui`. Identitas database diperiksa sebelum 10 migrasi dijalankan. Akun dan data berasal dari seed repo serta fixture sintetis lokal. Unggahan memakai penyimpanan privat lokal SIPKITA dan pemulihan kata sandi memakai SMTP loopback.

Status ditentukan dari tindakan Playwright, tampilan, dan respons yang dihasilkan oleh interaksi browser. Kasus penolakan dinilai **Berhasil** apabila penolakan sesuai ekspektasi. Hasil QA sebelumnya hanya dipakai untuk merancang skenario. Pengujian ini mencakup kasus A–G yang disetujui, dengan KP sebagai tahap sampel untuk alur akademik. Perubahan Judul dan Jadwal Seminar berada di luar cakupan.

**Uji ulang 24 Desember 2026 (WIB).** Skenario dengan penanda **Uji ulang** dijalankan di Chrome melalui Playwright setelah dua perbaikan, memakai client lokal di port 5175 dan API lokal di port 5005. Database PostgreSQL lokal terisolasi bernama sipkita_test_black_box_retest menerima 10 migrasi dan seed sintetis. Baris lain mempertahankan hasil baseline dan tidak dihitung sebagai uji ulang.

## A. Umum

| ID | Fitur | Skenario | Masukan/Langkah | Hasil yang Diharapkan | Hasil Aktual | Status | Bukti |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A-01 | Autentikasi | Login valid | Login dengan akun seed aktif dan kata sandi yang benar. | Pengguna masuk ke dashboard sesuai peran. | Login HTTP 200; halaman /mahasiswa/dashboard. | Berhasil | [A-01.png](bukti/A-01.png) |
| A-02 | Autentikasi | Kata sandi salah | Gunakan akun aktif dan masukkan kata sandi uji yang salah. | Login ditolak dan sesi tidak terbentuk. | Login HTTP 401; formulir login tetap tampil. | Berhasil | [A-02.png](bukti/A-02.png) |
| A-03 | Autentikasi | Akun nonaktif | Masukkan kredensial benar untuk akun seed yang dinonaktifkan di fixture. | Akun nonaktif tidak dapat masuk. | Login HTTP 401; halaman /login. | Berhasil | [A-03.png](bukti/A-03.png) |
| A-04 | Lupa kata sandi | Email terdaftar | Ajukan reset untuk email seed dan periksa kotak masuk SMTP lokal. | Konfirmasi generik tampil dan kotak masuk uji menerima tautan reset. | HTTP 200; tautan reset diterima di SMTP lokal. | Berhasil | [A-04.png](bukti/A-04.png) |
| A-05 | Lupa kata sandi | Email tidak terdaftar | Ajukan reset dengan email sintetis yang tidak terdaftar. | Konfirmasi tetap generik dan tidak ada email baru. | HTTP 200; konfirmasi generik tampil; jumlah email baru 0. | Berhasil | [A-05.png](bukti/A-05.png) |
| A-06 | Lupa kata sandi | Format email invalid | Isi alamat tanpa tanda @ dan coba kirim. | Formulir menolak format email. | Browser menandai format email invalid. | Berhasil | [A-06.png](bukti/A-06.png) |
| A-07 | Atur ulang kata sandi | Tautan sah | Minta tautan baru melalui formulir lupa kata sandi, buka tautan dari SMTP lokal, atur kata sandi uji baru, lalu coba login dengan sandi lama dan baru. | Reset berhasil, kata sandi lama ditolak, dan kata sandi baru diterima. | **Uji ulang.** Reset HTTP 200 dan konfirmasi perubahan tampil. Login dengan sandi lama ditolak (HTTP 401) dan sandi baru membuka Dashboard Mahasiswa (HTTP 200). | Berhasil | [A-07.png](bukti/A-07.png) |
| A-08 | Atur ulang kata sandi | Token tidak valid | Buka halaman reset dengan token sintetis yang tidak diterbitkan, isi kata sandi valid dan coba kirim. | Reset ditolak dan pesan tautan tidak dapat digunakan tampil. | Token uji tidak pernah diterbitkan. Reset ditolak HTTP 400 dan pesan tautan tidak dapat digunakan tampil. | Berhasil | [A-08.png](bukti/A-08.png) |
| A-09 | Atur ulang kata sandi | Token digunakan ulang | Kirim formulir reset dengan tautan yang sudah digunakan pada A-07. | Reset kedua memakai token yang sama ditolak. | Reset HTTP 400; autentikasi baru tidak terbentuk. | Berhasil | [A-09.png](bukti/A-09.png) |
| A-10 | Peran aktif | Pergantian peran sah | Masuk sebagai Reviewer dengan akun multirole. Buka menu profil dan pilih Pembimbing. | Dashboard dan akses berubah ke peran Pembimbing. | **Uji ulang.** Setelah berganti dari Reviewer, Dashboard Pembimbing selesai dimuat. Menu profil menandai Dosen Pembimbing sebagai peran aktif. | Berhasil | [A-10.png](bukti/A-10.png) |
| A-11 | Peran aktif | Peran tidak dimiliki | Buka menu pergantian peran dosen multirole yang tidak memiliki role Kaprodi. | Kaprodi tidak tersedia sebagai pilihan. | Menu akun menampilkan peran dosen; pilihan Kaprodi tidak tersedia. | Berhasil | [A-11.png](bukti/A-11.png) |
| A-12 | Logout | Konfirmasi keluar | Buka menu profil, pilih Keluar dari Akun, lalu Ya, Keluar. | Pengguna diarahkan ke halaman login. | Setelah konfirmasi keluar, halaman /login. | Berhasil | [A-12.png](bukti/A-12.png) |
| A-13 | Logout | Akses ulang setelah keluar | Buka kembali URL dashboard sesudah A-12. | Halaman meminta login kembali. | Akses kembali setelah logout diarahkan ke /login. | Berhasil | [A-13.png](bukti/A-13.png) |
| A-14 | Akses peran | Halaman berbeda peran | Saat aktif sebagai Mahasiswa, buka URL dashboard Admin Prodi. | Akses ke halaman Admin Prodi ditolak. | Navigasi sebagai mahasiswa berakhir pada /mahasiswa/dashboard. | Berhasil | [A-14.png](bukti/A-14.png) |

## B. Mahasiswa

| ID | Fitur | Skenario | Masukan/Langkah | Hasil yang Diharapkan | Hasil Aktual | Status | Bukti |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B-01 | Kontak profil | Data valid | Ubah nomor telepon dan alamat dengan nilai sintetis valid, simpan, lalu buka ulang Profil Saya. | Kedua nilai tetap tersimpan dan verifikasi dokumen tidak ikut berubah. | PATCH HTTP 200; kontak tampil kembali setelah halaman dimuat ulang. | Berhasil | [B-01.png](bukti/B-01.png) |
| B-02 | Kontak profil | Nomor invalid | Isi nomor WhatsApp dengan dua digit, lalu klik Simpan Perubahan. | Form menolak nomor invalid. | Form menandai nomor 12 sebagai invalid. | Berhasil | [B-02.png](bukti/B-02.png) |
| B-03 | Dokumen data diri | PDF valid | Unggah PDF Ijazah sintetis berukuran di bawah 5 MiB. | Dokumen diterima dan versi atau progres unggahan berubah. | Unggah dokumen Ijazah HTTP 201; progres atau versi dokumen diperbarui. | Berhasil | [B-03.png](bukti/B-03.png) |
| B-04 | Dokumen data diri | Bukan PDF | Pilih berkas TXT pada kontrol unggah dokumen. | Berkas ditolak. | UI menampilkan penolakan format PDF. | Berhasil | [B-04.png](bukti/B-04.png) |
| B-05 | Dokumen data diri | PDF di atas 5 MiB | Unggah PDF 6 MiB ke jenis dokumen dengan batas 5 MiB. | Berkas ditolak dengan pesan batas ukuran. | UI menampilkan batas maksimal 5 MB. | Berhasil | [B-05.png](bukti/B-05.png) |
| B-06 | Pengajuan KP | Simpan draf | Ubah judul KP di draf yang sudah disiapkan, simpan dan buka ulang. | Judul baru tetap tersimpan pada draf. | Simpan draf HTTP 200; judul masih tampil setelah muat ulang. | Berhasil | [B-06.png](bukti/B-06.png) |
| B-07 | Pengajuan KP | IPK di luar batas | Lengkapi usulan Pembimbing pada draf, masukkan IPK 5, coba simpan, lalu buka draf dari sesi browser baru. | Nilai invalid tidak tersimpan. | **Uji ulang.** Form menampilkan batas IPK 0–4. IPK 5 tidak tersimpan dan nilai sebelumnya 3,65 tetap terbaca di sesi baru. Notifikasi umum Simpan Draf masih menyebut tema/judul (BB-03). | Berhasil | [B-07.png](bukti/B-07.png) |
| B-08 | Pengajuan KP | Kirim lengkap | Lengkapi data, berkas wajib dan kondisional, centang pernyataan, lalu konfirmasi pengiriman. | Pengajuan dikirim dan muncul di antrean Admin Prodi. | Pengajuan HTTP 200; tracker mahasiswa tampil dan antrean Admin memuat pengajuan. | Berhasil | [B-08.png](bukti/B-08.png) |
| B-09 | Pengajuan KP | Kirim belum lengkap | Simpan draf KP tanpa berkas wajib, centang pernyataan, lalu periksa tombol kirim. | Pengajuan tidak dapat dikirim dan masih berupa draf. | **Uji ulang.** Draf HTTP 201. Checklist 4/5 dan berkas wajib 0/4. Setelah pernyataan dicentang, Kirim Pengajuan KP tetap nonaktif. | Berhasil | [B-09.png](bukti/B-09.png) |
| B-10 | Perpanjangan | Jalur judul lama | Buka draf jalur judul lama pada kondisi semester yang memenuhi syarat, centang pernyataan, lalu konfirmasi kirim. | Permohonan terkirim tanpa mengunggah ulang proposal historis. | Draf perpanjangan jalur lama tersedia; kirim HTTP 200; status pengiriman terlihat. | Berhasil | [B-10.png](bukti/B-10.png) |
| B-11 | Perpanjangan | Semester asal masih berjalan | Buka perpanjangan KP dengan akun yang masih menjalani KP pada periode asal. | Perpanjangan belum tersedia dan aksi kirim tidak muncul. | UI menampilkan kondisi belum tersedia dan tidak memberikan aksi kirim. | Berhasil | [B-11.png](bukti/B-11.png) |
| B-12 | Bimbingan | Kirim sesi valid | Catat bimbingan dengan tanggal dan ringkasan valid, lalu klik Kirim ke Pembimbing. | Sesi masuk daftar dengan status menunggu validasi. | Pengiriman bimbingan HTTP 200; sesi tampil dalam daftar. | Berhasil | [B-12.png](bukti/B-12.png) |
| B-13 | Bimbingan | Ringkasan kosong | Buka formulir bimbingan dan coba kirim tanpa ringkasan. | Form mencegah pengiriman dan meminta ringkasan. | Form mengharuskan ringkasan sebelum pengiriman. | Berhasil | [B-13.png](bukti/B-13.png) |
| B-14 | Riwayat akademik | Akun dengan histori | Buka Riwayat Akademik dengan akun yang memiliki pengajuan KP. | Riwayat menampilkan aktivitas akademik akun tersebut. | Riwayat menampilkan rekaman pengajuan dan aktivitas akademik. | Berhasil | [B-14.png](bukti/B-14.png) |
| B-15 | Riwayat akademik | Akun tanpa histori | Buka Riwayat Akademik sebelum akun mahasiswa baru mengirim pengajuan. | Tampilan kosong disajikan tanpa riwayat akun lain. | Halaman menampilkan Riwayat Akademik Belum Tersedia. | Berhasil | [B-15.png](bukti/B-15.png) |

## C. Admin Prodi

| ID | Fitur | Skenario | Masukan/Langkah | Hasil yang Diharapkan | Hasil Aktual | Status | Bukti |
| --- | --- | --- | --- | --- | --- | --- | --- |
| C-01 | Master mahasiswa | Tambah valid | Daftarkan mahasiswa sintetis dengan NIM dan email baru. | Mahasiswa baru muncul di daftar. | Tambah mahasiswa HTTP 201; NIM baru tampil dalam daftar. | Berhasil | [C-01.png](bukti/C-01.png) |
| C-02 | Master mahasiswa | NIM ganda | Buat mahasiswa lain dengan NIM yang baru saja digunakan. | Sistem menolak duplikasi. | Tambah dengan NIM ganda HTTP 409. | Berhasil | [C-02.png](bukti/C-02.png) |
| C-03 | Master mahasiswa | Edit valid | Ganti nama pada mahasiswa uji dan cari kembali berdasarkan NIM. | Nama baru tersedia setelah muat ulang. | Edit HTTP 200; nama baru tampil setelah muat ulang. | Berhasil | [C-03.png](bukti/C-03.png) |
| C-04 | Master mahasiswa | Email duplikat | Coba simpan perubahan email memakai alamat akun uji lain. | Perubahan ditolak. | Edit dengan email yang telah dipakai HTTP 409. | Berhasil | [C-04.png](bukti/C-04.png) |
| C-05 | Impor CSV | Semua valid | Preview CSV dengan satu baris valid lalu konfirmasi. | Satu baris valid tersimpan setelah konfirmasi. | Preview 1 valid, 0 invalid; impor 1 berhasil dan 0 gagal, HTTP 200. | Berhasil | [C-05.png](bukti/C-05.png) |
| C-06 | Impor CSV | Baris valid dan invalid | Preview CSV satu baris valid dan satu email invalid, lalu konfirmasi. | Satu baris tersimpan dan satu baris dilaporkan gagal. | Preview 1 valid, 1 invalid; impor 1 berhasil dan 1 gagal, HTTP 200. | Berhasil | [C-06.png](bukti/C-06.png) |
| C-07 | Impor CSV | Header tidak lengkap | Preview CSV tanpa beberapa header wajib. | Preview ditolak. | Preview CSV tanpa header wajib HTTP 400. | Berhasil | [C-07.png](bukti/C-07.png) |
| C-08 | Role dosen | Tambah role Reviewer | Pilih Reviewer pada akun dosen tanpa role tersebut, simpan dan login ulang sebagai dosen. | Role Reviewer muncul dan dapat dipilih saat login. | Tambah Reviewer HTTP 201; pilihan peran saat login muncul. | Berhasil | [C-08.png](bukti/C-08.png) |
| C-09 | Role dosen | Cabut role tanpa penugasan | Cabut Reviewer dari dosen tanpa penugasan aktif, lalu login ulang. | Role hilang dari pilihan. Peran Pembimbing tetap berfungsi. | Cabut Reviewer HTTP 200; login ulang masuk sebagai Pembimbing dan daftar role tidak memuat Reviewer. | Berhasil | [C-09.png](bukti/C-09.png) |
| C-10 | Role dosen | Cabut role dengan penugasan | Buka modal dosen Reviewer yang masih memiliki tugas aktif. | Tindakan cabut dinonaktifkan atau ditolak. | Tombol cabut ditahan karena akun mempunyai penugasan aktif. | Berhasil | [C-10.png](bukti/C-10.png) |
| C-11 | Verifikasi data diri | Semua dokumen tersedia | Unggah enam berkas sintetis, buka detail sebagai Admin, lalu konfirmasi Verifikasi Semua. | Status terverifikasi terlihat di akun mahasiswa. | Verifikasi semua HTTP 200; status terverifikasi tampil pada mahasiswa. | Berhasil | [C-11.png](bukti/C-11.png) |
| C-12 | Verifikasi data diri | Dokumen belum lengkap | Buka detail mahasiswa dengan dokumen kurang dari enam. | Verifikasi keseluruhan dicegah. | Verifikasi Semua dinonaktifkan karena dokumen belum lengkap. | Berhasil | [C-12.png](bukti/C-12.png) |
| C-13 | Verifikasi data diri | Catatan revisi kosong | Buka Minta Revisi pada dokumen dan biarkan catatan kosong. | Pengiriman keputusan revisi tanpa catatan dicegah. | Form permintaan perbaikan menahan kirim ketika catatan kosong. | Berhasil | [C-13.png](bukti/C-13.png) |
| C-14 | Verifikasi pengajuan | ACC administratif valid | Periksa pengajuan KP lengkap dan konfirmasi Setujui (ACC Pengajuan). | ACC administratif tersimpan dan ditampilkan. | ACC administratif HTTP 200; keputusan terlihat pada UI. | Berhasil | [C-14.png](bukti/C-14.png) |
| C-15 | Verifikasi pengajuan | ACC saat syarat berkas belum terpenuhi | Coba setujui pengajuan KP dengan status berkas perlu perbaikan. | Sistem menolak ACC. | Percobaan ACC dengan berkas belum memenuhi syarat HTTP 409. | Berhasil | [C-15.png](bukti/C-15.png) |
| C-16 | Periode akademik | Buat dan aktifkan periode valid | Daftarkan 2028/2029 Genap dengan rentang yang tidak beririsan lalu aktifkan. | Periode tersimpan dan status aktif tampil. | Periode uji dibuat sebagai draf lalu aktivasi HTTP 200. Status aktif tampil. | Berhasil | [C-16.png](bukti/C-16.png) |
| C-17 | Periode akademik | Aktivasi periode beririsan | Daftarkan draf dengan rentang beririsan dengan semester yang sudah aktif lalu coba aktifkan. | Aktivasi ditolak. | Aktivasi periode yang beririsan ditolak dengan HTTP 409. | Berhasil | [C-17.png](bukti/C-17.png) |

## D. Kaprodi

| ID | Fitur | Skenario | Masukan/Langkah | Hasil yang Diharapkan | Hasil Aktual | Status | Bukti |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D-01 | Jadwal review | Rentang valid | Atur jadwal review KP dengan tanggal buka sebelum tanggal tutup. | Perubahan tersimpan dan jadwal baru tampil. | Simpan jadwal HTTP 200; waktu baru ditampilkan. | Berhasil | [D-01.png](bukti/D-01.png) |
| D-02 | Jadwal review | Rentang terbalik | Isi waktu tutup sebelum waktu buka pada modal jadwal. | Form mencegah penyimpanan. | Tombol Simpan nonaktif setelah waktu tutup diisi sebelum waktu buka. | Berhasil | [D-02.png](bukti/D-02.png) |
| D-03 | Penugasan Reviewer | Draf dan penetapan | Pilih Reviewer cadangan, simpan pilihan sebagai draf dan tetapkan. Periksa antrean Reviewer tujuan. | Penugasan aktif muncul setelah penetapan. | Draf HTTP 200; publikasi HTTP 200; tugas terlihat pada akun Reviewer tujuan. | Berhasil | [D-03.png](bukti/D-03.png) |
| D-04 | Penugasan Reviewer | Pengajuan terkunci | Buka detail pengajuan dengan Pembimbing resmi yang sudah ditetapkan. | Perubahan Reviewer tidak tersedia. | Detail pengajuan aktif menampilkan keterangan penguncian. | Berhasil | [D-04.png](bukti/D-04.png) |
| D-05 | Penetapan Pembimbing | Kesiapan dan kuota valid | Pilih calon Pembimbing pada pengajuan siap dan jadwal terbuka, lalu tetapkan. | Gerbang Verifikasi Data Diri berlabel Lolos dan Pembimbing aktif tercatat. | **Uji ulang.** Verifikasi Data Diri berlabel Lolos sebelum dan sesudah penetapan. Simpan draf dan penetapan masing-masing HTTP 200. Pembimbing resmi serta 7/7 gerbang tampil. | Berhasil | [D-05.png](bukti/D-05.png) |
| D-06 | Penetapan Pembimbing | Review belum lengkap | Buka pengajuan KP yang belum memenuhi kesiapan review. | Sistem menahan penetapan. | Detail menampilkan kendala dan tidak menawarkan penetapan. | Berhasil | [D-06.png](bukti/D-06.png) |
| D-07 | Kuota Pembimbing | Batas valid | Simpan batas 3 untuk Pembimbing uji dan cakupan KP. | Batas tersimpan dan sisa mengikuti pemakaian. | Simpan batas 3, HTTP 200; nilai tampil sebagai tersimpan. | Berhasil | [D-07.png](bukti/D-07.png) |
| D-08 | Kuota Pembimbing | Batas negatif | Masukkan batas manual -1. | Nilai ditolak. | Kuota -1 diblokir pada form. | Berhasil | [D-08.png](bukti/D-08.png) |
| D-09 | Kuota Pembimbing | Sisa nol saat penetapan | Siapkan batas nol dan coba tetapkan dosen secara manual pada pengajuan yang siap. | Penetapan ditolak. | **Uji ulang.** Penetapan mengembalikan HTTP 409. Modal menampilkan pesan kuota tidak mencukupi dan pengajuan tetap belum memiliki Pembimbing resmi. | Berhasil | [D-09.png](bukti/D-09.png) |

## E. Reviewer

| ID | Fitur | Skenario | Masukan/Langkah | Hasil yang Diharapkan | Hasil Aktual | Status | Bukti |
| --- | --- | --- | --- | --- | --- | --- | --- |
| E-01 | Antrean proposal | Tugas sendiri | Cari pengajuan yang menugaskan Reviewer aktif dan buka Periksa Proposal. | Reviewer dapat melihat detail dan tindakan review. | Proposal yang ditugaskan terbuka dan tombol keputusan tersedia. | Berhasil | [E-01.png](bukti/E-01.png) |
| E-02 | Antrean proposal | Tugas Reviewer lain | Cari pengajuan yang sama dari akun Reviewer cadangan tanpa penugasan pada pengajuan itu. | Proposal tidak tampil dalam hasil pencarian akun cadangan. | Pencarian pada akun Reviewer cadangan menampilkan keadaan tanpa hasil. | Berhasil | [E-02.png](bukti/E-02.png) |
| E-03 | Review proposal | Layak tanpa lembar review | Pada proposal terbaru, pilih Layak dan kirim tanpa melampirkan lembar review. | Hasil Layak tersimpan. | Kirim Layak tanpa lembar HTTP 200; hasil tercatat pada tampilan. | Berhasil | [E-03.png](bukti/E-03.png) |
| E-04 | Review proposal | Di luar jadwal | Buka menu Reviewer setelah waktu buka review dipindah ke masa mendatang. | Tindakan pemeriksaan tidak tersedia. | Jadwal belum dibuka dan aksi pemeriksaan tidak tersedia. | Berhasil | [E-04.png](bukti/E-04.png) |
| E-05 | Review proposal | Perbaikan tanpa catatan | Pilih Tidak layak pada proposal yang menunggu dan biarkan catatan kosong. | Form mengharuskan catatan untuk mengirim keputusan. | Tombol hasil Tidak layak dinonaktifkan ketika catatan kosong. | Berhasil | [E-05.png](bukti/E-05.png) |
| E-06 | Review proposal | Perbaikan dengan catatan | Pilih Tidak layak, masukkan instruksi koreksi, lalu periksa akun mahasiswa. | Hasil disimpan dan catatan terlihat oleh mahasiswa. | **Uji ulang.** Pengiriman Tidak layak HTTP 200. Catatan yang dikirim Reviewer tampil utuh di kartu Revisi proposal pada akun mahasiswa. | Berhasil | [E-06.png](bukti/E-06.png) |

## F. Pembimbing

| ID | Fitur | Skenario | Masukan/Langkah | Hasil yang Diharapkan | Hasil Aktual | Status | Bukti |
| --- | --- | --- | --- | --- | --- | --- | --- |
| F-01 | Validasi bimbingan | Validasi sesi menunggu | Telaah satu sesi menunggu dari mahasiswa bimbingan lalu pilih Setujui. | Sesi menjadi tervalidasi dan dapat dihitung satu kali. | Validasi HTTP 200; status Tervalidasi tampil. | Berhasil | [F-01.png](bukti/F-01.png) |
| F-02 | Validasi bimbingan | Validasi ulang sesi selesai | Buka kembali sesi yang telah disetujui dan bandingkan hitungan sebelum dan sesudah. | Tidak tersedia validasi ulang yang menambah hitungan. | Sesi tervalidasi tidak menyediakan validasi ulang; jumlah pada ACC tetap sama. | Berhasil | [F-02.png](bukti/F-02.png) |
| F-03 | Perbaikan bimbingan | Catatan lengkap | Pilih Perbaikan, isi instruksi dan kirim. Periksa akun mahasiswa. | Status dan catatan perbaikan terlihat. | Keputusan HTTP 200; catatan tampak di halaman mahasiswa. | Berhasil | [F-03.png](bukti/F-03.png) |
| F-04 | Perbaikan bimbingan | Catatan kosong | Pilih Perbaikan dan kosongkan catatan. | Pengiriman dicegah. | Keputusan tanpa catatan diblokir pada form. | Berhasil | [F-04.png](bukti/F-04.png) |
| F-05 | Tolak bimbingan | Catatan lengkap | Pilih Tolak sesi, isi alasan dan kirim. Periksa akun mahasiswa. | Status ditolak dan catatan terlihat. | Keputusan HTTP 200; catatan tampak di halaman mahasiswa. | Berhasil | [F-05.png](bukti/F-05.png) |
| F-06 | Tolak bimbingan | Catatan kosong | Pilih Tolak sesi dan kosongkan alasan. | Pengiriman dicegah. | Keputusan tanpa catatan diblokir pada form. | Berhasil | [F-06.png](bukti/F-06.png) |
| F-07 | ACC penyelesaian | Sesi sah masih kurang | Buka detail mahasiswa dengan 0 dari 1 sesi wajib tervalidasi. | Aksi ACC tidak tersedia. | Detail menunjukkan target belum tercapai dan aksi ACC tidak tersedia. | Berhasil | [F-07.png](bukti/F-07.png) |
| F-08 | ACC penyelesaian | Target sesi terpenuhi | ACC pengajuan yang memiliki sesi sah sesuai minimum, lalu periksa Riwayat Akademik mahasiswa. | ACC tersimpan dan status selesai terlihat. | ACC dikirim dalam percobaan sebelumnya dengan HTTP 201. Riwayat mahasiswa menampilkan penyelesaian KP. | Berhasil | [F-08.png](bukti/F-08.png) |
| F-09 | Bimbingan setelah ACC tahap | KP sudah selesai (BB-01) | Sebagai Pembimbing, ACC mahasiswa dengan sesi tervalidasi yang cukup. Masuk sebagai mahasiswa itu, buka Bimbingan KP, lalu pilih Lihat Riwayat Akademik. | Halaman Bimbingan menyatakan KP selesai, sesi baru tidak tersedia, dan riwayat menampilkan penyelesaian. | **Uji ulang.** ACC penyelesaian HTTP 201. Bimbingan KP Selesai tampil tanpa aksi Catat Bimbingan. Tautan membuka riwayat yang memuat status Selesai dan kejadian penyelesaian disetujui. | Berhasil | [Halaman Bimbingan](bukti/F-09.png), [Riwayat Akademik](bukti/F-09-riwayat.png) |

## G. Alur penuh KP

| ID | Fitur | Skenario | Masukan/Langkah | Hasil yang Diharapkan | Hasil Aktual | Status | Bukti |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G-01 | Alur penuh KP | Penetapan terlalu awal | Pada pengajuan mahasiswa alur penuh, selesaikan verifikasi identitas dan ACC administratif. Coba tetapkan Pembimbing sebelum hasil review Layak tersedia. | Penetapan ditahan tanpa Pembimbing aktif baru. | **Uji ulang.** Kirim pengajuan dan ACC administratif masing-masing HTTP 200. Gerbang data diri Lolos, review Tertunda, dan aksi Tetapkan Pembimbing tidak tersedia. | Berhasil | [G-01.png](bukti/G-01.png) |
| G-02 | Alur penuh KP | Dari unggah hingga selesai | Gunakan akun mahasiswa dan pengajuan yang sama. Unggah dan verifikasi enam PDF, kirim KP, ACC administrasi, tetapkan Reviewer, kirim Layak, tetapkan Pembimbing, kirim serta validasi satu sesi, kemudian ACC penyelesaian. | Riwayat mahasiswa menunjukkan KP selesai dan urutan keputusan pada pengajuan yang sama. | Satu pengajuan melalui unggah, verifikasi, pengiriman, administrasi, review, penetapan, serta validasi. ACC akhir HTTP 201; status selesai tampil di riwayat. | Berhasil | [G-02.png](bukti/G-02.png) |

## Dasar ekspektasi

- [Indeks aturan bisnis](../business-rules/index.md), [pengajuan](../business-rules/pengajuan.md), [review proposal](../business-rules/review-proposal.md), [bimbingan](../business-rules/bimbingan.md), dan [penyelesaian](../business-rules/penyelesaian-tahap.md).
- [Pemulihan kata sandi](../business-rules/Auth-forgot-password-sipkita.md) dan [perpanjangan](../business-rules/Backend_Pengajuan_Perpanjangan_SIPKITA.md).
- Keputusan spesifik untuk [dokumen data diri](../../PRD-mahasiswa-pelengkapan-data-diri-sipkita.md), [verifikasi data diri](../../PRD-verifikasi-data-diri-admin-prodi-sipkita.md), [review KP](../../PRD-backend-review-proposal-kp-reviewer-sipkita.md), [bimbingan KP](../../PRD-Fase-I-Backend-Bimbingan-KP-SIPKITA.md), dan [kuota Pembimbing](../../PRD-03A-Penyelarasan-Kuota-dan-Pewarisan-Pembimbing-SIPKITA.md).

Lihat [ringkasan](ringkasan.md) dan [output pengujian otomatis server](npm-test.txt).
