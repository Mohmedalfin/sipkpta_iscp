# Activity Diagram — Pengelolaan dan Verifikasi Data Diri Mahasiswa

## 1. Identitas proses

| Aspek | Keterangan |
| --- | --- |
| Proses | Pengelolaan dan verifikasi data diri mahasiswa |
| Tujuan | Mahasiswa melengkapi profil dan dokumen identitas, lalu Admin Prodi memeriksa dokumen sampai status data diri terverifikasi. |
| Pemicu | Mahasiswa membuka menu Profil Saya atau Dokumen Data Diri, atau Admin Prodi membuka menu Verifikasi Data Diri. |
| Aktor utama | Mahasiswa dan Admin Prodi. |
| Sistem pendukung | Client SIPKITA, server SIPKITA, database, dan penyimpanan dokumen privat. |
| Hasil akhir | Keenam jenis dokumen terkini berstatus TERVERIFIKASI dan status verifikasi data diri mahasiswa menjadi TERVERIFIKASI. |
| Hasil alternatif | Dokumen belum lengkap, masih menunggu pemeriksaan, perlu diperbaiki, atau permintaan gagal karena validasi, akses, versi, maupun kendala teknis. |

Dokumen ini menggambarkan proses berdasarkan kode yang diperiksa pada 21 Desember 2026. Untuk activity diagram UML, gunakan swimlane **Mahasiswa**, **Admin Prodi**, dan **Sistem SIPKITA**. Aktivitas client, server, database, dan penyimpanan dapat ditempatkan pada swimlane sistem agar diagram tetap terbaca.

## 2. Aktor dan tanggung jawab

| Aktor | Tindakan |
| --- | --- |
| Mahasiswa | Melihat profil sendiri, memperbarui nomor telepon atau alamat, mengunggah dokumen, membaca catatan pemeriksaan, dan mengunggah ulang dokumen yang perlu diperbaiki. |
| Admin Prodi | Melihat daftar dan detail mahasiswa pada cakupan Prodi, memeriksa dokumen terkini, menyetujui atau meminta perbaikan per dokumen, serta menjalankan verifikasi semua atau verifikasi mahasiswa terpilih sesuai syarat. |
| Sistem SIPKITA | Memeriksa hak akses, profil, konfigurasi dan file. Sistem menyimpan versi dokumen, menghitung kelengkapan dan status, mencatat pemeriksaan, serta menyajikan hasil kepada pengguna. |

## 3. Kondisi awal dan hasil

### Kondisi awal

1. Mahasiswa mempunyai akun dan profil mahasiswa aktif.
2. Mahasiswa telah login dengan role aktif MAHASISWA.
3. Enam jenis dokumen data diri tersedia dan aktif pada konfigurasi master.
4. Untuk pemeriksaan, Admin Prodi telah login dengan role ADMIN_PRODI. Mahasiswa yang diperiksa berada dalam cakupan Prodi yang ditentukan oleh otorisasi sistem.
5. Profil dan dokumen yang sebelumnya sudah ada dapat ditampilkan kembali. Record verifikasi dapat belum ada saat mahasiswa pertama membuka halaman.

### Hasil akhir

- Keenam dokumen wajib versi terkini sudah diperiksa dan berstatus TERVERIFIKASI.
- Status verifikasi data diri tersimpan sebagai TERVERIFIKASI, disertai informasi pemeriksa dan waktu verifikasi.
- Mahasiswa dapat melihat status tersebut pada menu dokumen.

Proses dapat berhenti sementara dalam keadaan belum lengkap, belum diverifikasi, atau perlu perbaikan. Mahasiswa dan Admin Prodi dapat melanjutkan pada waktu berbeda.

## 4. Jenis dokumen yang diperiksa

Implementasi saat ini memakai enam kode dokumen wajib berikut.

| Kode | Dokumen |
| --- | --- |
| IJAZAH | Ijazah |
| KK | Kartu Keluarga |
| KTP | Kartu Tanda Penduduk |
| AKTA | Akta |
| KTM | Kartu Tanda Mahasiswa |
| FORM_DATA_DIRI | Formulir data diri |

Nama yang ditampilkan mengikuti master jenis dokumen. Setiap jenis mempunyai satu versi terkini dan dapat mempunyai riwayat versi sebelumnya.

## 5. Alur utama dari awal sampai terverifikasi

| No. | Swimlane | Aktivitas | Hasil |
| --- | --- | --- | --- |
| 1 | Mahasiswa | Masuk ke SIPKITA dan membuka Profil Saya atau Dokumen Data Diri. | Sistem memuat profil dan daftar dokumen milik mahasiswa. |
| 2 | Sistem | Memeriksa sesi, role, profil aktif, dan konfigurasi enam jenis dokumen. | Jika valid, tampilkan data profil, kelengkapan, status dokumen terkini, dan catatan yang tersedia. |
| 3 | Mahasiswa | Memeriksa profil dan memperbarui nomor telepon atau alamat jika diperlukan. | Sistem memvalidasi input dan menyimpan perubahan yang sah. |
| 4 | Mahasiswa | Memilih jenis dokumen dan berkas PDF, lalu melakukan unggah. | Satu permintaan mengunggah satu jenis dokumen. |
| 5 | Sistem | Memeriksa jenis dokumen, format, ukuran, isi PDF, kepemilikan, dan apakah dokumen boleh diganti. | Bila valid, sistem menyimpan dokumen baru sebagai versi terkini. Jika ada versi sebelumnya, versi tersebut tetap tercatat. |
| 6 | Mahasiswa | Mengulangi unggahan untuk jenis dokumen lain yang belum tersedia. | Sistem menampilkan jumlah dokumen terunggah dan status terkini. |
| 7 | Admin Prodi | Membuka Verifikasi Data Diri, mencari atau memilih mahasiswa, lalu membuka detail. | Sistem menampilkan profil, daftar dokumen, status, catatan, dan riwayat versi. |
| 8 | Admin Prodi | Membaca atau mengunduh dokumen yang tersedia. | Sistem memeriksa izin dan menyajikan dokumen privat. |
| 9 | Admin Prodi | Memilih keputusan per dokumen, atau memilih verifikasi semua jika syaratnya terpenuhi. | Keputusan yang tersedia per dokumen adalah TERVERIFIKASI atau PERLU_PERBAIKAN. |
| 10 | Sistem | Memeriksa versi yang diperiksa dan menyimpan keputusan yang sah. | Sistem menghitung ulang status verifikasi dari seluruh dokumen terkini dan mencatat audit. |
| 11 | Mahasiswa | Jika ada permintaan perbaikan, membaca catatan dan mengunggah PDF baru untuk dokumen terkait. | Versi baru menjadi terkini dengan status BELUM_DIPERIKSA. Admin dapat memeriksanya kembali. |
| 12 | Admin Prodi | Memeriksa kembali versi baru dan melanjutkan pemeriksaan dokumen lain. | Langkah 8–11 berulang sampai seluruh dokumen memenuhi ketentuan. |
| 13 | Sistem | Menemukan enam dokumen terkini berstatus TERVERIFIKASI. | Status verifikasi menjadi TERVERIFIKASI dan mahasiswa dapat melihat hasilnya. |

**Titik penting untuk diagram:** tidak ada langkah terpisah “kirim seluruh data diri” setelah unggah enam berkas pada alur yang diperiksa. Setiap unggahan tersimpan langsung. Admin dapat memeriksa dokumen yang telah tersedia, sedangkan status terverifikasi keseluruhan membutuhkan keenam dokumen.

## 6. Percabangan dan kondisi keputusan

### D1 — Sesi, role, profil, dan konfigurasi tersedia?

- **Ya** — sistem menampilkan data diri atau antrean Admin sesuai role.
- **Sesi tidak valid** — permintaan memerlukan autentikasi kembali.
- **Role tidak sesuai** — akses ditolak.
- **Profil mahasiswa tidak tersedia atau tidak aktif** — sistem menampilkan kegagalan memuat profil.
- **Jenis dokumen wajib belum lengkap atau tidak aktif pada master** — sistem mengembalikan konflik konfigurasi. Pengguna tidak dapat melanjutkan proses yang membutuhkan konfigurasi lengkap.
- **Mahasiswa di luar cakupan Prodi Admin** — data tidak tersedia untuk pemeriksaan Admin tersebut.

### D2 — Mahasiswa memperbarui profil?

- **Ya** — mahasiswa mengirim nomor telepon dan/atau alamat. Sistem menolak field lain pada endpoint profil ini.
- **Input tidak valid** — perubahan ditolak dan mahasiswa memperbaiki isian.
- **Tidak** — lanjut ke unggah atau pemeriksaan dokumen.

Perubahan kontak profil merupakan aktivitas yang dapat dilakukan pada halaman profil. Kode yang diperiksa tidak menjadikan penyimpanan kontak sebagai tombol pengiriman verifikasi dokumen.

### D3 — Dokumen dapat diunggah atau diganti?

- **Jenis dan file valid, dokumen belum terkunci** — unggahan diproses.
- **PDF tidak valid atau melebihi batas** — unggahan ditolak. Mahasiswa memilih ulang file.
- **Dokumen terkini masih BELUM_DIPERIKSA atau PERLU_PERBAIKAN** — mahasiswa dapat mengganti dokumen tersebut dan sistem membuat versi berikutnya.
- **Dokumen terkini TERVERIFIKASI atau status verifikasi keseluruhan sudah TERVERIFIKASI** — penggantian ditolak karena dokumen terkunci.
- **Terjadi konflik unggah bersamaan** — permintaan ditolak dan pengguna diminta mencoba kembali.
- **Terlalu banyak unggahan** — server dapat membatasi permintaan dengan respons HTTP 429.

Batas absolut unggahan adalah 5 MiB per PDF. Sistem juga memeriksa konfigurasi format dan batas ukuran pada jenis dokumen apabila ditetapkan.

### D4 — Apa hasil pemeriksaan dokumen?

- **TERVERIFIKASI** — keputusan dan pemeriksa dicatat, lalu status keseluruhan dihitung kembali.
- **PERLU_PERBAIKAN** — Admin wajib memberikan catatan. Mahasiswa membaca catatan lalu mengganti file terkait.
- **Versi yang diperiksa sudah berubah** — sistem menolak keputusan dan Admin perlu memuat ulang detail sebelum memeriksa kembali.
- **Keputusan dan catatan sama dengan yang sudah tersimpan** — operasi diperlakukan idempoten dan tidak membuat audit perubahan baru.

Keputusan per dokumen dapat dilakukan saat masih ada dokumen lain yang belum diunggah. Hasil keseluruhan tetap belum lengkap sampai seluruh jenis dokumen tersedia.

### D5 — Semua dokumen dapat diverifikasi sekaligus?

Verifikasi semua untuk satu mahasiswa memerlukan:

1. Keenam jenis dokumen mempunyai versi terkini.
2. Nomor versi setiap dokumen sama dengan versi yang dikirim saat konfirmasi.
3. Tidak ada dokumen terkini berstatus PERLU_PERBAIKAN.
4. Status dokumen valid untuk diproses.

Jika semua syarat terpenuhi, dokumen yang masih BELUM_DIPERIKSA diubah menjadi TERVERIFASI dalam satu transaksi. Dokumen yang sudah TERVERIFIKASI dipertahankan. Jika salah satu syarat atau pembaruan gagal, transaksi dibatalkan. Jika semuanya sudah terverifikasi, permintaan yang sama dapat menghasilkan respons idempoten.

### D6 — Admin memverifikasi beberapa mahasiswa terpilih?

- **Ya** — sistem memeriksa setiap mahasiswa dan enam versi dokumennya, lalu menjalankan verifikasi dalam satu transaksi untuk seluruh pilihan.
- **Salah satu mahasiswa gagal memenuhi syarat atau terjadi konflik** — transaksi dibatalkan sehingga pilihan lain dalam permintaan itu tidak disimpan sebagian.
- **Tidak** — Admin dapat melanjutkan pemeriksaan per dokumen atau verifikasi semua untuk satu mahasiswa.

### D7 — Bagaimana status keseluruhan ditentukan?

| Kondisi dokumen terkini | Status yang ditampilkan pada daftar/detail Admin |
| --- | --- |
| Kurang dari enam jenis dokumen tersedia | BELUM_LENGKAP |
| Enam dokumen tersedia dan minimal satu PERLU_PERBAIKAN | PERLU_PERBAIKAN |
| Enam dokumen tersedia dan seluruhnya TERVERIFIKASI | TERVERIFIKASI |
| Enam dokumen tersedia, tidak ada yang perlu perbaikan, dan masih ada yang belum diverifikasi | BELUM_DIVERIFIKASI |

BELUM_LENGKAP adalah status turunan pada tampilan Admin. Saat status agregat tersimpan diperbarui dalam pemeriksaan, kondisi belum lengkap dipetakan menjadi BELUM_DIVERIFIKASI. Setelah unggah baru, sistem menyimpan PERLU_PERBAIKAN bila masih ada dokumen terkini lain yang perlu diperbaiki. Jika tidak ada, sistem menyimpan BELUM_DIVERIFIKASI sampai seluruh dokumen disetujui.

## 7. Siklus perbaikan dokumen

1. Admin membuka salah satu dokumen terkini dan memilih **Perlu Perbaikan**.
2. Admin mengisi catatan yang menjelaskan perbaikan, lalu menyimpan keputusan.
3. Sistem memeriksa versi dokumen yang dilihat Admin, menyimpan keputusan dan catatan, serta memperbarui status agregat.
4. Mahasiswa membuka menu Dokumen Data Diri dan membaca catatan pada dokumen terkait.
5. Mahasiswa memilih file pengganti yang sah dan mengunggahnya.
6. Sistem menyimpan versi baru sebagai dokumen terkini dengan status BELUM_DIPERIKSA. Versi lama beserta hasil pemeriksaannya tetap tercatat.
7. Admin membuka detail terkini dan memeriksa kembali versi baru.
8. Jika disetujui, status dokumen menjadi TERVERIFIKASI. Proses berulang untuk dokumen lain sampai keenamnya terverifikasi.

Dokumen lain yang sudah terverifikasi tidak otomatis diulang hanya karena satu dokumen perlu diperbaiki.

## 8. Rancangan alur untuk activity diagram

Gunakan initial node, final node, swimlane, aktivitas, decision node, dan panah berlabel kondisi. Pemeriksaan Admin bisa terjadi ketika sebagian dokumen sudah diunggah. Untuk menjaga diagram utama tetap mudah dibaca, alur berikut menunjukkan kondisi umum ketika mahasiswa terlebih dahulu melengkapi berkas, sementara percabangan pemeriksaan sebagian dijelaskan di bagian 6.

```mermaid
flowchart TD
    A([Mulai]) --> B[Mahasiswa membuka data diri]
    B --> C[Sistem memeriksa sesi, profil, dan master dokumen]
    C --> D{Akses dan konfigurasi tersedia?}
    D -->|Tidak| E[Tampilkan alasan kegagalan]
    E --> F([Proses berhenti sementara])
    D -->|Ya| G[Mahasiswa memeriksa atau memperbarui kontak]
    G --> H[Mahasiswa memilih jenis dan mengunggah PDF]
    H --> I{File valid dan dokumen boleh diganti?}
    I -->|Tidak| J[Tampilkan kesalahan unggah]
    J --> H
    I -->|Ya| K[Sistem menyimpan versi dokumen terkini]
    K --> L{Enam jenis dokumen tersedia?}
    L -->|Belum| H
    L -->|Sudah| M[Admin Prodi membuka detail dan memeriksa dokumen]
    M --> N{Keputusan pemeriksaan}
    N -->|Perlu perbaikan| O[Admin mengisi catatan perbaikan]
    O --> P[Sistem menyimpan keputusan dan catatan]
    P --> Q[Mahasiswa membaca catatan dan mengunggah versi baru]
    Q --> K
    N -->|Terima per dokumen| R[Sistem menyimpan keputusan dokumen]
    N -->|Verifikasi semua| S{Dokumen lengkap dan versi sesuai?}
    S -->|Tidak| T[Tolak dan tampilkan alasan]
    T --> M
    S -->|Ya| U[Sistem memverifikasi semua dalam satu transaksi]
    R --> V{Enam dokumen terverifikasi?}
    U --> V
    V -->|Belum| M
    V -->|Sudah| W[Sistem menetapkan status TERVERIFIKASI]
    W --> X([Selesai])
```

### Penempatan swimlane

| Swimlane | Aktivitas yang ditempatkan |
| --- | --- |
| Mahasiswa | Membuka data diri, memperbarui kontak, memilih dan mengunggah PDF, membaca catatan, serta mengunggah versi perbaikan. |
| Admin Prodi | Membuka daftar/detail, memeriksa dokumen, memilih keputusan, mengisi catatan, dan mengonfirmasi verifikasi semua atau mahasiswa terpilih. |
| Sistem SIPKITA | Memeriksa hak akses dan validasi, menyimpan versi serta keputusan, menghitung status, menangani konflik, dan mencatat audit. |

Verifikasi beberapa mahasiswa terpilih dapat digambarkan sebagai subproses dari aktivitas Admin **Verifikasi mahasiswa terpilih**, dengan cabang berhasil untuk semua dan rollback bila salah satu gagal.

## 9. Data yang terlibat

| Model | Peran dalam proses |
| --- | --- |
| User | Akun mahasiswa dan Admin Prodi yang melakukan aktivitas. |
| Mahasiswa | Profil, termasuk nomor telepon, alamat, status data, dan relasi Prodi. |
| ProgramStudi | Cakupan pemeriksaan mahasiswa oleh Admin. |
| JenisDokumen | Konfigurasi jenis, status aktif, format, dan batas ukuran. |
| VerifikasiDataDiri | Status verifikasi mahasiswa serta informasi dan waktu pemeriksaan. |
| DokumenDataDiri | Hubungan dokumen dengan jenis, nomor versi, penanda terkini, status, catatan, dan pemeriksa. |
| Dokumen | Metadata file dan referensi penyimpanan privat. |
| AuditLog | Catatan keputusan pemeriksaan dan verifikasi. |

Satu mahasiswa mempunyai satu record VerifikasiDataDiri. Satu jenis dokumen dapat memiliki beberapa versi, dan maksimal satu versi ditandai sebagai terkini.

## 10. Contoh alur ilustratif

Contoh berikut adalah ilustrasi, bukan data mahasiswa sebenarnya.

1. Mahasiswa mengunggah enam jenis PDF. Dokumen KTP versi 1 tersimpan dengan status BELUM_DIPERIKSA.
2. Admin memeriksa KTP versi 1 dan meminta perbaikan karena gambar kurang terbaca. Admin mengisi catatan dan sistem mencatat status PERLU_PERBAIKAN.
3. Mahasiswa membaca catatan lalu mengunggah KTP baru. Sistem menyimpan KTP versi 2 sebagai terkini dan mempertahankan versi 1 dalam riwayat.
4. Admin membuka detail yang diperbarui dan memeriksa KTP versi 2. Admin menyetujuinya.
5. Jika kelima dokumen terkini lainnya juga telah TERVERIFIKASI, sistem menetapkan verifikasi data diri mahasiswa sebagai TERVERIFIKASI.

## 11. Endpoint yang mendukung

| Aktor | Metode dan endpoint | Tujuan |
| --- | --- | --- |
| Mahasiswa | `GET /api/mahasiswa/me/data-diri` | Membaca profil, dokumen, dan kelengkapan. |
| Mahasiswa | `PATCH /api/mahasiswa/me/profil` | Memperbarui kontak profil. |
| Mahasiswa | `PUT /api/mahasiswa/me/data-diri/dokumen/:kodeJenis` | Mengunggah dokumen per jenis. |
| Mahasiswa | `GET /api/mahasiswa/me/data-diri/dokumen/:kodeJenis/file` | Membuka dokumen milik sendiri. |
| Admin Prodi | `GET /api/admin-prodi/verifikasi-data-diri` | Melihat daftar, pencarian, filter, dan paginasi. |
| Admin Prodi | `GET /api/admin-prodi/verifikasi-data-diri/:mahasiswaId` | Membaca detail dan riwayat versi. |
| Admin Prodi | `GET /api/admin-prodi/verifikasi-data-diri/:mahasiswaId/dokumen/:kodeJenis/file` | Membuka dokumen mahasiswa yang berwenang diperiksa. |
| Admin Prodi | `PATCH /api/admin-prodi/verifikasi-data-diri/:mahasiswaId/dokumen/:kodeJenis` | Menyimpan keputusan per dokumen. |
| Admin Prodi | `POST /api/admin-prodi/verifikasi-data-diri/:mahasiswaId/verifikasi-semua` | Memverifikasi semua dokumen satu mahasiswa. |
| Admin Prodi | `POST /api/admin-prodi/verifikasi-data-diri/verifikasi-terpilih` | Memverifikasi dokumen mahasiswa terpilih dalam satu transaksi. |

## 12. Hubungan dengan pengajuan akademik

Hasil verifikasi data diri merupakan salah satu informasi yang digunakan dalam proses kelayakan pengajuan. Activity diagram ini berakhir saat status verifikasi data diri tercatat. Pemeriksaan persyaratan tambahan, jadwal, serta pengiriman pengajuan KP, ISCP, atau TA dijelaskan dalam diagram proses pengajuan masing-masing.

## 13. Sumber yang diperiksa

- `client/src/pages/mahasiswa/ProfilMahasiswaPage.jsx` dan `client/src/pages/mahasiswa/DokumenMahasiswaPage.jsx`.
- `client/src/pages/admin-prodi/VerifikasiDataDiriPage.jsx` dan komponen pada `client/src/components/admin-prodi/verifikasi-data-diri/`.
- `client/src/services/dataDiri.js` dan `client/src/services/adminDataDiri.js`.
- `server/src/routes/data-diri.routes.js` dan `server/src/routes/admin-data-diri.routes.js`.
- `server/src/controllers/data-diri.controller.js` dan `server/src/controllers/admin-data-diri.controller.js`.
- `server/src/services/data-diri.service.js` dan `server/src/services/admin-data-diri.service.js`.
- `server/prisma/schema.prisma`.

Dokumen disusun melalui penelusuran kode. Pengujian langsung seluruh cabang tidak dilakukan dalam penyusunan dokumen ini.
