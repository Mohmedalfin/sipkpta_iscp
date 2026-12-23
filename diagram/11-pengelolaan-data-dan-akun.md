# Activity Diagram — Pengelolaan Data dan Akun

## 1. Identitas dan batas proses

| Aspek | Keterangan |
| --- | --- |
| Proses | Pengelolaan data master mahasiswa dan dosen serta role akun dosen oleh Admin Prodi. |
| Tujuan | Menyediakan data dan akun yang valid, menjaga akses pengguna, serta mempertahankan riwayat akademik dan penugasan. |
| Pemicu | Admin Prodi membuka Master Data Mahasiswa, Master Data Dosen, atau Manajemen Akun. |
| Aktor utama | Admin Prodi dan Sistem SIPKITA. |
| Aktor terkait | Mahasiswa dan Dosen sebagai pemilik akun; peran dosen dapat berupa Pembimbing, Reviewer atau Kaprodi. |
| Hasil utama | Data master dan akun dibuat atau diperbarui, status akun diubah, atau role dosen ditambahkan atau dicabut sesuai pemeriksaan sistem. |
| Hasil alternatif | Data tidak valid atau duplikat, impor sebagian gagal, akses ditolak, perubahan role ditolak, atau data tidak dapat dihapus karena dilindungi. |
| Batas | Tidak merinci login dan pergantian role, verifikasi data diri, penugasan akademik, atau review proposal; proses tersebut memiliki alur terpisah. |

Dokumen disusun berdasarkan kode yang ditelusuri pada 21 Desember 2026. Untuk activity diagram utama gunakan swimlane **Admin Prodi** dan **Sistem SIPKITA**. Diagram autentikasi dan pengelolaan data diri telah dibahas dalam dokumen 01 dan 02 di folder ini.

## 2. Aktor dan tanggung jawab

| Aktor | Tanggung jawab |
| --- | --- |
| Admin Prodi | Mengelola master mahasiswa dan dosen, meninjau dan mengonfirmasi impor, mengubah status akun, serta mengelola role dosen yang diizinkan. |
| Sistem SIPKITA | Memeriksa sesi, role, cakupan Prodi, input, duplikasi, riwayat, penugasan dan relasi; menyimpan perubahan serta mencatat audit pada tindakan yang mendukungnya. |
| Mahasiswa | Pemilik akun dan data master; menggunakan akun pada proses mahasiswa setelah akun dibuat dan aksesnya tersedia. |
| Dosen | Pemilik akun dosen; dapat menggunakan role yang dimiliki sesuai ketentuan akses dan penugasan. |

Role **REVIEWER** atau **PEMBIMBING** memberikan kewenangan sesuai role, tetapi tidak otomatis menugaskan dosen pada mahasiswa atau proposal tertentu. Penugasan tetap melalui proses akademik yang terkait.

## 3. Kondisi awal dan hasil

**Kondisi awal:**

1. Admin telah login sebagai **ADMIN_PRODI**.
2. Sistem dapat menentukan cakupan Program Studi dengan aman. Implementasi saat ini mensyaratkan tepat satu Program Studi tersedia; jika cakupan tidak dapat ditentukan, permintaan ditolak.
3. Untuk membuat akun baru, role awal yang dibutuhkan telah tersedia dalam konfigurasi server. Untuk perubahan role, profil dosen sasaran berada dalam cakupan Prodi.

**Kemungkinan hasil:**

- Data master dan akun baru tersimpan, atau data yang ada diperbarui.
- Impor selesai dengan jumlah baris berhasil dan gagal; tidak harus seluruh baris berhasil.
- Status akun atau role berubah, dengan dampak pada sesi sesuai tindakan.
- Permintaan ditolak karena validasi, duplikasi, hak akses, penugasan aktif, atau riwayat yang dilindungi.
- Admin hanya melihat data atau membatalkan tindakan tanpa perubahan.

## 4. Lingkup pengelolaan

| Bagian | Tindakan yang tersedia | Objek yang dikelola |
| --- | --- | --- |
| Master Data Mahasiswa | Daftar, cari, filter, detail, tambah manual, ubah, impor CSV, ubah status akun, hapus dengan syarat. | Profil mahasiswa dan akun terkait. |
| Master Data Dosen | Daftar, cari, detail, tambah manual, ubah, impor CSV, ubah status akun, hapus dengan syarat. | Profil dosen dan akun terkait. |
| Manajemen Akun | Cari dan lihat akun dosen, lihat role, tambah dan cabut role yang didukung. | Keanggotaan role REVIEWER, PEMBIMBING dan KAPRODI pada akun dosen. |

Manajemen Akun yang diperiksa khusus akun dosen; jangan menggambarkannya sebagai editor semua role atau semua jenis akun. Pengubahan status akun dan penghapusan data master memiliki perlindungan tersendiri.

## 5. Alur utama

| No. | Swimlane | Aktivitas | Hasil atau percabangan |
| --- | --- | --- | --- |
| 1 | Admin Prodi | Login dan membuka menu data atau akun. | Client meminta data kepada server. |
| 2 | Sistem | Memeriksa autentikasi, role ADMIN_PRODI, dan cakupan Prodi. | Jika gagal, permintaan ditolak. |
| 3 | Admin Prodi | Memilih mahasiswa, dosen atau manajemen akun dan melihat daftar atau detail. | Sistem menyajikan data sesuai cakupan. |
| 4 | Admin Prodi | Memilih tindakan: tambah manual, impor, ubah data, ubah status, hapus, atau kelola role dosen. | Alur berlanjut sesuai tindakan. |
| 5 | Sistem | Memvalidasi input dan referensi serta memeriksa duplikasi, kepemilikan, penugasan atau riwayat yang relevan. | Jika tidak memenuhi syarat, tindakan ditolak dengan alasan. |
| 6 | Sistem | Menyimpan perubahan yang diizinkan dan mencatat audit jika tersedia untuk tindakan tersebut. | Hasil ditampilkan kepada Admin. |
| 7 | Admin Prodi | Melanjutkan pengelolaan atau mengakhiri proses. | Kembali ke daftar atau selesai. |

## 6. Rincian subalur dan percabangan

### A. Menambahkan data secara manual

1. Admin memilih **Master Data Mahasiswa** atau **Master Data Dosen**, lalu memilih tambah data.
2. Admin mengisi identitas dan data yang diwajibkan untuk jenis profil tersebut. Sistem memvalidasi format, nilai, cakupan Prodi, dan keunikan identitas maupun email yang relevan.
3. **Jika data tidak valid atau bertabrakan:** sistem menolak dan Admin dapat memperbaiki input. **Jika role awal belum tersedia:** pembuatan juga ditolak.
4. **Jika valid:** sistem membuat akun, profil dan role awal dalam satu transaksi. Jika salah satu gagal, transaksi pembuatan tersebut tidak disimpan sebagian.
5. Untuk mahasiswa, login ID menggunakan NIM dan role awal **MAHASISWA**. Untuk dosen, login ID menggunakan **kode dosen** dan role awal **PEMBIMBING**. NIDN tetap disimpan sebagai identitas dosen, tetapi bukan login ID yang dibentuk oleh layanan pembuatan ini.
6. Kata sandi awal mengikuti ketentuan tanggal lahir yang sudah digunakan sistem dan disimpan dalam bentuk hash. Dokumentasi diagram tidak perlu memuat kata sandi pribadi.

Pembentukan role PEMBIMBING pada akun dosen baru tidak membuat penugasan bimbingan. Role REVIEWER atau KAPRODI dikelola terpisah.

### B. Impor data mahasiswa atau dosen melalui CSV

1. Admin memilih impor pada menu master yang sesuai dan mengunggah CSV.
2. Sistem memeriksa ekstensi, ukuran, isi, encoding UTF-8, header, jumlah baris dan struktur kolom. CSV dapat menggunakan pemisah koma atau titik koma, termasuk petunjuk `sep=` yang didukung.
3. **Jika berkas atau struktur tidak valid:** preview ditolak. Admin memperbaiki berkas dan mengunggah kembali.
4. **Jika struktur valid:** sistem memvalidasi isi setiap baris dan menampilkan jumlah valid, tidak valid serta alasan kesalahan. Data master belum dibuat pada tahap preview.
5. Admin dapat mengunduh laporan kesalahan, membatalkan, atau mengonfirmasi impor **hanya baris valid**.
6. Saat dikonfirmasi, sistem memeriksa kembali data terhadap kondisi terkini. Baris yang menjadi duplikat atau tidak valid tidak disimpan.
7. Sistem memproses setiap baris valid melalui layanan pembuatan mahasiswa atau dosen. Setiap pembuatan akun/profil/role awal bersifat transaksional **per baris**, tetapi keseluruhan impor bukan satu transaksi all-or-nothing: sebagian baris dapat berhasil meskipun baris lain gagal.
8. Sistem menampilkan jumlah berhasil dan gagal beserta laporan kesalahan. Pengulangan konfirmasi pada preview yang sama dan sudah selesai mengembalikan hasil job yang tersimpan. Preview terikat pada Admin, jenis data dan cakupan, serta memiliki masa berlaku terbatas; jika kedaluwarsa, lakukan preview ulang.

Layanan berupaya mencatat audit ringkasan impor. Jika pencatatan audit gagal setelah baris terlanjur tersimpan, hasil impor menandai kegagalan audit; data yang sudah berhasil tidak otomatis dibatalkan.

### C. Melihat dan mengubah data master

1. Admin membuka daftar mahasiswa atau dosen, menggunakan pencarian/filter yang tersedia, dan memilih data.
2. Admin melihat detail lalu mengubah field yang diizinkan.
3. Sistem memastikan data berada dalam cakupan Prodi, memvalidasi perubahan dan memeriksa konflik seperti identitas atau email yang telah digunakan.
4. **Data tidak ditemukan, tidak valid, atau bentrok:** sistem menolak perubahan. **Valid:** profil dan email akun, jika diubah, disimpan sesuai transaksi layanan.

Pengeditan profil tidak digambarkan sebagai pembuatan akun baru atau pengaturan penugasan. Verifikasi data diri mahasiswa merupakan proses terpisah.

### D. Mengubah status akun

1. Admin memilih akun mahasiswa atau dosen pada data master dan menentukan status **AKTIF** atau **NONAKTIF**.
2. Sistem memeriksa data dan perlindungan akun administratif. Akun dengan role administratif yang dilindungi, termasuk KAPRODI, tidak dapat diubah statusnya melalui operasi master ini.
3. **Dilindungi atau tidak ditemukan:** tindakan ditolak. **Diizinkan:** sistem memperbarui status akun, mencabut sesi yang masih aktif, dan mencatat audit dalam transaksi.
4. Pencabutan sesi dilakukan baik ketika akun dinonaktifkan maupun diaktifkan kembali. Pengguna harus membentuk sesi baru sesuai aturan login. Status profil (`status_data`) dan status akun (`status_akun`) adalah informasi berbeda; operasi ini mengubah status akun.

### E. Menghapus data master

1. Admin memilih menghapus profil mahasiswa atau dosen.
2. Sistem memeriksa cakupan, perlindungan role administratif, riwayat dan relasi profil maupun akun.
3. **Ada role administratif yang dilindungi, verifikasi data diri, riwayat akademik/penugasan, sesi, audit atau relasi penting lain:** penghapusan ditolak sesuai pemeriksaan yang berlaku.
4. **Tidak ada relasi yang melindungi dan tindakan diizinkan:** sistem menghapus keanggotaan role, profil dan akun terkait dalam transaksi serta mencatat audit penghapusan.

Jangan menggambarkan hapus sebagai tindakan yang selalu tersedia atau sebagai cara menghapus riwayat akademik. Bila penghapusan ditolak, data dan riwayat tidak dihapus oleh operasi tersebut.

### F. Menambahkan role pada akun dosen

1. Admin membuka **Manajemen Akun**, mencari dosen, membuka pengelolaan role dan memilih REVIEWER, PEMBIMBING atau KAPRODI yang tersedia.
2. Sistem memastikan Admin tidak sedang mengubah role akun sendiri; akun dan profil dosen sasaran aktif; dosen berada dalam cakupan; dan role tersedia.
3. **Role sudah dimiliki:** penambahan ditolak. **Role KAPRODI sudah dimiliki dosen lain di Prodi:** penambahan ditolak; role lama harus dicabut terlebih dahulu. Sistem tidak menukar kedua akun secara otomatis.
4. **Jika valid:** sistem menambahkan keanggotaan role dan mencatat audit dalam transaksi. Akun dapat memiliki lebih dari satu role.
5. Perubahan role dapat digunakan dalam mekanisme pilihan role dan sesi yang berlaku; login/pergantian role dijelaskan pada dokumen 01. Kewenangan atas proposal atau bimbingan tetap memerlukan penugasan yang sesuai.

### G. Mencabut role pada akun dosen

1. Admin memilih role yang telah dimiliki dosen untuk dicabut. Sistem memeriksa kewenangan, cakupan, role yang dimiliki dan larangan mengubah akun sendiri.
2. **REVIEWER:** sistem menolak pencabutan jika masih terdapat penugasan Reviewer berstatus aktif. Selesaikan atau alihkan penugasan sesuai proses terkait terlebih dahulu.
3. **PEMBIMBING:** sistem menolak pencabutan jika masih ada penugasan Pembimbing aktif yang termasuk pekerjaan belum selesai atau belum ditutup menurut pemeriksaan server.
4. **KAPRODI:** dapat dicabut tanpa mewajibkan pengganti langsung; Prodi dapat sementara tidak memiliki role Kaprodi yang ditetapkan.
5. **Jika pencabutan valid:** sistem menghapus keanggotaan role, mencabut sesi yang memakai role tersebut, dan mencatat audit dalam satu transaksi. Keanggotaan role lain tetap ada.
6. Sistem dapat meninggalkan akun tanpa role yang dikelola apabila semuanya dicabut; akses setelah itu mengikuti aturan autentikasi dan role yang tersisa. Penugasan dan riwayat akademik tidak dihapus oleh pencabutan role.

Antarmuka tidak mewajibkan Admin mengisi alasan perubahan; controller menyediakan keterangan standar bila alasan tidak dikirim. Riwayat audit tersedia pada backend, meskipun tidak perlu ditampilkan sebagai fitur UI dalam diagram utama.

## 7. Titik keputusan utama

| Keputusan | Jika ya | Jika tidak |
| --- | --- | --- |
| Sesi, role Admin Prodi dan cakupan valid? | Buka data sesuai cakupan. | Tolak akses. |
| Tambah data melalui impor? | Preview dan validasi berkas/baris, lalu tunggu konfirmasi. | Gunakan formulir manual. |
| Baris impor valid pada saat konfirmasi? | Coba simpan baris dalam transaksi tersendiri. | Catat baris gagal dan lanjutkan baris lain. |
| Identitas atau email bertabrakan? | Tolak data terkait dan tampilkan alasan. | Lanjutkan pemeriksaan lain. |
| Akun administratif dilindungi atau ada relasi penting saat hapus? | Tolak penghapusan. | Hapus hanya jika seluruh pemeriksaan lulus. |
| Menambah role KAPRODI ketika sudah ada Kaprodi lain? | Tolak; role lama harus dicabut dahulu. | Dapat melanjutkan jika syarat lain terpenuhi. |
| Mencabut Reviewer/Pembimbing dengan penugasan yang dilindungi? | Tolak pencabutan sampai penugasan ditangani. | Cabut jika syarat lain terpenuhi. |
| Admin ingin melanjutkan pekerjaan lain? | Kembali ke daftar atau pilihan menu. | Selesai. |

## 8. Rancangan activity diagram utama

Diagram ini menggambarkan satu kesatuan pengelolaan. Saat diterjemahkan ke UML, pisahkan aktivitas Admin dan Sistem ke swimlane masing-masing; subalur impor dan pengelolaan role dapat digambar terpisah agar tetap terbaca.

```mermaid
flowchart TD
    A([Mulai]) --> B[Admin membuka menu data atau akun]
    B --> C{Sesi, role dan cakupan valid?}
    C -- Tidak --> D[Sistem menolak akses]
    D --> Z([Selesai])
    C -- Ya --> E[Sistem menampilkan daftar]
    E --> F[Admin memilih menu dan tindakan]
    F --> G{Tindakan}
    G -- Lihat atau cari --> H[Sistem menampilkan data]
    G -- Tambah manual atau ubah --> I[Admin mengisi data]
    G -- Impor CSV --> J[Admin unggah CSV untuk preview]
    J --> K{Struktur berkas valid?}
    K -- Tidak --> L[Sistem menampilkan kesalahan berkas]
    K -- Ya --> M[Sistem menampilkan baris valid dan kesalahan]
    M --> N{Admin konfirmasi?}
    N -- Tidak --> Q{Lanjut tindakan lain?}
    N -- Ya --> O[Sistem validasi ulang dan memproses per baris]
    O --> P[Sistem menampilkan hasil berhasil dan gagal]
    G -- Ubah status atau hapus --> R[Sistem memeriksa perlindungan dan riwayat]
    G -- Kelola role dosen --> S[Sistem memeriksa role dan penugasan]
    I --> T{Valid dan diperbolehkan?}
    R --> T
    S --> T
    T -- Tidak --> U[Sistem menolak dan menjelaskan alasan]
    T -- Ya --> V[Sistem menyimpan perubahan sesuai transaksi]
    H --> Q
    L --> Q
    P --> Q
    U --> Q
    V --> Q
    Q -- Ya --> F
    Q -- Tidak --> Z
```

## 9. Dampak ke proses lain dan batas informasi

| Perubahan | Dampak yang perlu digambarkan |
| --- | --- |
| Akun dan role awal dibuat | Pengguna dapat mengikuti proses login bila memenuhi syarat autentikasi; role dosen bukan penugasan akademik. |
| Status akun berubah | Sesi aktif dicabut; login dan akses berikutnya mengikuti status akun. |
| Role ditambahkan | Role baru tercatat; pengguna menggunakan mekanisme sesi dan pemilihan role yang berlaku. |
| Role dicabut | Sesi yang memakai role itu dicabut; role lain serta riwayat tetap dipertahankan. |
| Data master dihapus | Hanya diperbolehkan jika perlindungan dan pemeriksaan relasi lulus; akun dan profil terkait ikut dihapus. |
| Impor sebagian berhasil | Baris berhasil tetap tersimpan, baris gagal dilaporkan dan dapat diperbaiki pada berkas/preview berikutnya. |

## 10. Sumber implementasi dan batas verifikasi

- Endpoint: `server/src/routes/mahasiswa.routes.js`, `server/src/routes/dosen.routes.js`, dan `server/src/routes/manajemen-akun.routes.js`.
- Master dan pembuatan akun: `server/src/services/mahasiswa.service.js`, `server/src/services/dosen.service.js`, dan `server/src/services/master-account.service.js`.
- Impor: `server/src/services/master-import.service.js` dan `server/src/controllers/master-import.controller.js`.
- Role dosen: `server/src/services/manajemen-akun.service.js` dan `server/src/controllers/manajemen-akun.controller.js`.
- Antarmuka: `client/src/pages/admin-prodi/MasterMahasiswaPage.jsx`, `MasterDosenPage.jsx`, `ManajemenAkunPage.jsx`, serta `client/src/components/admin-prodi/manajemen-akun/`.
- Dokumen terkait: `diagram/01-autentikasi-dan-akses-sistem.md` dan `diagram/02-pengelolaan-verifikasi-data-diri.md`.

Dokumentasi ini disusun dari pembacaan implementasi. Seluruh kombinasi akun, data impor, penugasan dan kondisi database tidak dijalankan sebagai pengujian pada penyusunan dokumen ini.
