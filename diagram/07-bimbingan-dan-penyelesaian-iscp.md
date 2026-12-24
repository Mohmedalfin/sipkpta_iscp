# Activity Diagram — Bimbingan dan Penyelesaian Information Systems Capstone Project (ISCP)

## 1. Identitas proses

| Aspek | Keterangan |
| --- | --- |
| Proses | Bimbingan dan ACC penyelesaian ISCP |
| Tujuan | Mahasiswa mencatat dan mengirim sesi bimbingan, Pembimbing memeriksa sesi, lalu memberi ACC penyelesaian setelah ketentuan ISCP terpenuhi. |
| Pemicu | Mahasiswa membuka Bimbingan ISCP atau Pembimbing membuka daftar mahasiswa bimbingan. |
| Aktor | Mahasiswa, Dosen Pembimbing, dan Sistem SIPKITA. |
| Hasil utama | Bukti ACC penyelesaian tersimpan dan status pengerjaan ISCP menjadi SELESAI. |
| Hasil alternatif | Sesi masih draf, menunggu validasi, perlu perbaikan atau ditolak; syarat penyelesaian belum terpenuhi; konfigurasi belum siap; atau akses dan perubahan ditolak. |
| Batas | Proses dimulai setelah pengajuan ISCP disetujui dan Pembimbing resmi tersedia. Pengajuan TA dilakukan melalui proses terpisah oleh mahasiswa. |

Dokumen disusun berdasarkan kode yang diperiksa pada 21 Desember 2026. Gunakan swimlane **Mahasiswa**, **Dosen Pembimbing**, dan **Sistem SIPKITA**.

ACC penyelesaian diberikan oleh Pembimbing dan dicatat terpisah dari ACC administrasi pengajuan ISCP. Sesi bimbingan tidak otomatis dihitung sebagai tervalidasi saat dikirim.

## 2. Aktor dan tanggung jawab

| Aktor | Aktivitas |
| --- | --- |
| Mahasiswa | Membuka bimbingan ISCP, membuat dan mengubah draf, mengirim sesi dan lampiran, membaca hasil Pembimbing, mengirim revisi, serta memantau progres dan bukti penyelesaian. |
| Dosen Pembimbing | Membuka daftar mahasiswa dan sesi yang menjadi kewenangannya, memeriksa materi dan lampiran, memberi keputusan per sesi atau validasi massal, memeriksa kesiapan, dan memberi ACC penyelesaian. |
| Sistem SIPKITA | Memeriksa role, kepemilikan, penugasan dan status; memvalidasi isi dan lampiran; menyimpan versi, riwayat dan keputusan; menghitung progres; serta menyimpan bukti ACC secara konsisten. |

## 3. Kondisi awal dan hasil akhir

### Kondisi awal

1. Mahasiswa dan Pembimbing telah login menggunakan role masing-masing dan profilnya aktif.
2. Pengajuan ISCP berstatus ACC.
3. Pengajuan mempunyai tepat satu penugasan Pembimbing aktif.
4. Pengajuan belum mempunyai bukti penyelesaian dan status pengerjaannya tidak SELESAI atau DITUTUP. Untuk pengajuan reguler ISCP, kesiapan finalisasi dan validitas Pembimbing diperiksa kembali oleh sistem.
5. Untuk ISCP dari perpanjangan yang telah disetujui, sistem juga memeriksa bahwa konteks bimbingan perpanjangan sah dan aktif.

Untuk ACC penyelesaian, tahap ISCP harus aktif dan aturan penyelesaian aktif pada periode dan tahap pengajuan harus tersedia. Jumlah minimum sesi mengikuti aturan tersebut, bukan angka yang diasumsikan tetap dalam diagram.

Pembimbing ISCP dapat berasal dari pewarisan Pembimbing KP yang sah atau penetapan Kaprodi. Sistem memeriksa keabsahan penugasan dan kesiapan finalisasi saat bimbingan reguler dijalankan.

### Hasil akhir

- **Berhasil:** sistem menyimpan bukti ACC, jumlah sesi tervalidasi dan batas minimum saat ACC, identitas Pembimbing, waktu dan catatan yang diberikan. Status pengerjaan menjadi SELESAI dan riwayat dicatat.
- **Berlangsung:** ada draf, sesi menunggu validasi, perbaikan yang belum selesai, sesi ditolak, atau jumlah tervalidasi belum mencapai minimum.
- **Tidak siap:** aturan tidak tersedia, syarat tambahan belum didukung, status atau bukti tidak konsisten, atau Pembimbing dan pengajuan tidak memenuhi pemeriksaan.

## 4. Alur utama dari sesi sampai ACC

| No. | Swimlane | Aktivitas | Hasil |
| --- | --- | --- | --- |
| 1 | Mahasiswa | Membuka menu Bimbingan ISCP. | Sistem mencari pengajuan dan Pembimbing yang menjadi konteks bimbingan. |
| 2 | Sistem | Memeriksa kepemilikan, status pengajuan dan Pembimbing aktif. | Jika bimbingan aktif, mahasiswa dapat membuat sesi. Jika belum, sistem menyampaikan kondisi yang tersedia. |
| 3 | Mahasiswa | Memilih jenis bimbingan OFFLINE atau ONLINE dan membuat draf. | Sistem menyimpan sesi DRAFT. Draf dapat diperbarui selama status dan hak akses mengizinkan. |
| 4 | Mahasiswa | Mengisi ringkasan, tanggal jika OFFLINE, dan lampiran PDF bila digunakan. | Sistem memvalidasi isian saat draf disimpan dan saat dikirim. |
| 5 | Mahasiswa | Mengirim sesi. | Sistem memeriksa ulang izin, status, isi dan file. |
| 6 | Sistem | Menyimpan pengiriman beserta riwayat dan lampiran dalam transaksi. | Status menjadi MENUNGGU_VALIDASI dan versi pengiriman bertambah. |
| 7 | Dosen Pembimbing | Membuka daftar mahasiswa atau antrean, lalu memilih sesi yang sudah dikirim. | Sistem membatasi akses berdasarkan role dan penugasan. Draf mahasiswa tidak masuk antrean pemeriksaan. |
| 8 | Dosen Pembimbing | Membaca ringkasan dan membuka lampiran yang diperlukan. | Pembimbing melihat isi dan versi yang akan diputuskan. |
| 9 | Dosen Pembimbing | Memberikan keputusan individual atau memilih beberapa sesi untuk validasi massal. | Keputusan individual dapat berupa TERVERVALIDASI, PERLU_PERBAIKAN, atau DITOLAK. Validasi massal memberikan TERVERVALIDASI. |
| 10 | Sistem | Memeriksa ulang versi, status dan kewenangan; menyimpan keputusan serta riwayat. | Mahasiswa dapat melihat hasil. Hasil keputusan dapat dibaca mahasiswa melalui menu bimbingan. |
| 11 | Mahasiswa | Jika perlu perbaikan, mengubah isi atau lampiran dan mengirim revisi. Jika sesi ditolak, mahasiswa dapat membuat sesi baru. | Revisi membuat versi pengiriman baru dan kembali MENUNGGU_VALIDASI. |
| 12 | Mahasiswa dan Pembimbing | Mengulangi sesi sampai kebutuhan bimbingan terpenuhi. | Sistem menghitung progres berdasarkan sesi TERVERVALIDASI. |
| 13 | Dosen Pembimbing | Membuka Validasi & ACC Tahap dan memeriksa kesiapan penyelesaian ISCP. | Sistem menampilkan status, minimum sesi dan alasan jika belum siap. |
| 14 | Dosen Pembimbing | Memberi ACC individual atau memilih beberapa pengajuan untuk ACC massal. | Sistem memeriksa kembali seluruh syarat pada saat tindakan. |
| 15 | Sistem | Menyimpan bukti, snapshot jumlah/minimum, status SELESAI dan riwayat dalam transaksi. | Mahasiswa dan Pembimbing dapat membaca hasil penyelesaian. |

## 5. Status sesi dan transisi

| Status | Makna | Transisi yang relevan |
| --- | --- | --- |
| DRAFT | Sesi disusun mahasiswa dan belum dikirim. | Dapat diubah sebagai draf atau dikirim menjadi MENUNGGU_VALIDASI. |
| MENUNGGU_VALIDASI | Sesi telah dikirim dan menunggu pemeriksaan Pembimbing. | Pembimbing dapat memberi TERVERVALIDASI, PERLU_PERBAIKAN, atau DITOLAK. |
| PERLU_PERBAIKAN | Pembimbing meminta koreksi. | Mahasiswa mengirim revisi dan status kembali MENUNGGU_VALIDASI dengan versi baru. |
| TERVERVALIDASI | Sesi diterima Pembimbing. | Dihitung pada progres dan syarat minimum penyelesaian. |
| DITOLAK | Sesi ditolak Pembimbing. | Tidak dihitung dalam jumlah tervalidasi. Mahasiswa dapat membuat sesi baru. |

Riwayat menyimpan aksi KIRIM, KIRIM_REVISI, dan PERIKSA, beserta versi, isi yang dikirim, tanggal jika ada, keputusan, catatan, dan lampiran yang terkait dengan riwayat.

## 6. Percabangan dan kondisi keputusan

### D1 — Bimbingan ISCP dapat digunakan?

- **Ya** — pengajuan berstatus ACC, belum selesai atau ditutup, dan memiliki tepat satu Pembimbing aktif, serta finalisasi reguler ISCP dan penugasan Pembimbing valid. Mahasiswa dapat membuat atau mengirim sesi.
- **Belum** — sistem menolak perubahan dan menampilkan bahwa pengajuan belum siap untuk bimbingan atau sudah selesai.
- **Akses bukan pemilik atau bukan Pembimbing yang berwenang** — data atau tindakan ditolak sesuai pemeriksaan akses.
- **Pengajuan perpanjangan** — server juga memeriksa bahwa konteks bimbingan perpanjangan aktif dan sah.

### D2 — Isi sesi dan lampiran valid?

- **OFFLINE** — saat mengirim, ringkasan dan tanggal pertemuan wajib diisi. Tanggal tidak boleh di masa depan berdasarkan tanggal Asia/Jakarta.
- **ONLINE** — saat mengirim, ringkasan wajib diisi. Sesi online tidak memakai tanggal pertemuan.
- **Lampiran** — bersifat opsional. Maksimal tiga file PDF per pengiriman dengan ukuran maksimal 5 MiB per file dan isi PDF harus valid.
- **Tidak valid** — sistem menolak pengiriman, mahasiswa memperbaiki input atau file.
- **Valid** — sistem menyimpan versi pengiriman, status dan riwayat. Lampiran tersimpan sebagai dokumen privat yang dihubungkan ke riwayat pengiriman.

### D3 — Apa keputusan Pembimbing?

- **TERVALIDASI** — sesi menambah jumlah tervalidasi.
- **PERLU_PERBAIKAN** — catatan perbaikan wajib. Mahasiswa dapat mengirim revisi atas sesi tersebut.
- **DITOLAK** — catatan penolakan wajib. Sesi tidak menambah jumlah tervalidasi dan mahasiswa dapat membuat sesi baru.
- **Versi atau status berubah** — sistem menolak keputusan yang memakai versi lama atau status yang tidak sesuai. Pembimbing memuat ulang data.
- **Keputusan identik diulang oleh pemeriksa yang sama pada versi yang sama** — layanan dapat mengembalikan hasil idempoten.

### D4 — Validasi individual atau massal?

- **Individual** — Pembimbing memeriksa satu sesi lalu memberi salah satu keputusan yang tersedia.
- **Massal** — Pembimbing memilih sesi menunggu validasi dan mengonfirmasi bahwa materi sudah ditinjau. Server memeriksa setiap sesi dan versi yang diharapkan, lalu memvalidasinya dalam satu transaksi.
- **Salah satu sesi gagal pemeriksaan** — transaksi massal dibatalkan sehingga perubahan tidak tersimpan sebagian.
- **Sesi sudah diproses identik pada versi yang sama** — hasil idempoten dihitung terpisah.

Batas implementasi validasi massal adalah 20 sesi per permintaan. Pemeriksaan atau penolakan dengan catatan dilakukan melalui keputusan individual.

### D5 — ACC penyelesaian siap?

Sistem memeriksa kondisi pengajuan, Pembimbing aktif, status tahap dan pengerjaan, finalisasi reguler ISCP dan validitas Pembimbing, aturan penyelesaian aktif untuk periode dan tahap, syarat tambahan, serta jumlah sesi TERVERVALIDASI.

- **SIAP_ACC** — Pembimbing yang berwenang dapat memberi ACC.
- **BELUM_MEMENUHI** — misalnya jumlah sesi tervalidasi belum mencapai minimum atau Pembimbing belum ditetapkan. Proses bimbingan dilanjutkan sesuai alasan.
- **KONFIGURASI_BELUM_SIAP** — aturan aktif belum tersedia atau memuat syarat tambahan yang belum dapat diverifikasi sistem.
- **SUDAH_ACC** — bukti penyelesaian sudah ada. Permintaan ulang oleh pemberi ACC yang sama dapat mengembalikan hasil sudah selesai.
- **Data penyelesaian tidak konsisten atau status berubah** — sistem menolak tindakan dan memerlukan pemeriksaan kondisi data.

Hanya sesi TERVERVALIDASI yang dihitung. DRAFT, MENUNGGU_VALIDASI, PERLU_PERBAIKAN, dan DITOLAK tidak menambah hitungan tersebut.

### D6 — ACC individual atau massal?

- **Individual** — sistem memeriksa satu pengajuan dan menyimpan ACC jika siap.
- **Massal** — sistem memeriksa seluruh pengajuan terpilih dan kewenangan Pembimbing sebelum menyimpan hasil dalam satu transaksi.
- **Salah satu tidak memenuhi syarat** — ACC massal dibatalkan dan perubahan baru tidak disimpan sebagian.
- **Sudah diselesaikan oleh aktor berbeda atau terjadi perubahan bersamaan** — sistem mengembalikan konflik sesuai kondisi yang ditemukan.

## 7. Siklus perbaikan sesi

1. Pembimbing memeriksa sesi MENUNGGU_VALIDASI dan memilih PERLU_PERBAIKAN.
2. Pembimbing mengisi catatan dan mengirim keputusan untuk versi yang dilihat.
3. Sistem menyimpan keputusan dan riwayat serta memperbarui informasi bimbingan.
4. Mahasiswa membaca catatan, memperbaiki ringkasan atau tanggal yang diperbolehkan, dan memilih lampiran baru bila diperlukan.
5. Mahasiswa mengirim revisi. Sistem menambah versi pengiriman, mencatat snapshot dan lampiran versi baru, serta mengubah status menjadi MENUNGGU_VALIDASI.
6. Pembimbing memeriksa versi terbaru. Riwayat pengiriman dan pemeriksaan sebelumnya tetap tersedia.

## 8. Rancangan activity diagram

Gunakan initial node, final node, swimlane dan decision node. Proses pengiriman sesi, pemeriksaan, dan perbaikan berulang sampai Pembimbing memutuskan bahwa mahasiswa siap diajukan untuk ACC penyelesaian.

```mermaid
flowchart TD
    A([Mulai]) --> B[Mahasiswa membuka Bimbingan ISCP]
    B --> C{Pengajuan dan Pembimbing aktif memenuhi syarat?}
    C -->|Tidak| D[Tampilkan status atau alasan]
    D --> E([Berhenti sementara])
    C -->|Ya| F[Mahasiswa membuat draf sesi]
    F --> G[Pilih OFFLINE atau ONLINE dan isi materi]
    G --> H[Mahasiswa mengirim sesi dan lampiran opsional]
    H --> I{Isi, file, status, dan izin valid?}
    I -->|Tidak| J[Tampilkan kesalahan]
    J --> G
    I -->|Ya| K[Sistem menyimpan versi dan status menunggu validasi]
    K --> L[Pembimbing membaca sesi dan lampiran]
    L --> M{Keputusan Pembimbing}
    M -->|Perlu perbaikan| N[Simpan catatan dan beri informasi kepada mahasiswa]
    N --> O[Mahasiswa memperbaiki dan mengirim revisi]
    O --> I
    M -->|Ditolak| P[Simpan penolakan dan catatan]
    P --> F
    M -->|Tervalidasi| Q[Sistem memperbarui progres]
    Q --> R{Sesi dan syarat penyelesaian terpenuhi?}
    R -->|Belum| F
    R -->|Ya| S[Pembimbing memeriksa kesiapan ACC]
    S --> T{ACC diizinkan?}
    T -->|Tidak| U[Tampilkan alasan atau konflik]
    U --> E
    T -->|Ya| V[Pembimbing memberi ACC penyelesaian]
    V --> W[Sistem menyimpan bukti, snapshot, status SELESAI, dan riwayat]
    W --> X([Selesai])
```

Validasi massal sesi dan ACC massal dapat digambarkan sebagai subproses pada aktivitas pemeriksaan Pembimbing dan pemberian ACC. Setiap subproses mempunyai cabang **semua valid** dan **salah satu gagal sehingga transaksi dibatalkan**.

## 9. Penempatan swimlane

| Swimlane | Aktivitas |
| --- | --- |
| Mahasiswa | Membuka bimbingan, membuat draf, mengisi dan mengirim sesi, membaca hasil, memperbaiki dan mengirim revisi, serta memantau progres. |
| Dosen Pembimbing | Memilih mahasiswa dan sesi, membaca materi, memberi keputusan, menjalankan validasi massal, memeriksa kesiapan, dan memberi ACC penyelesaian. |
| Sistem SIPKITA | Memeriksa akses, status, isi dan versi; menyimpan lampiran dan riwayat; menghitung progres; memeriksa aturan; serta menyimpan bukti dan perubahan status secara transaksi. |

## 10. Data dan relasi yang terlibat

| Model | Peran |
| --- | --- |
| Pengajuan | Menghubungkan mahasiswa, tahap dan periode ISCP, status administrasi, serta status pengerjaan. |
| PenugasanDosen | Menentukan Pembimbing aktif yang berwenang untuk pengajuan. |
| Bimbingan | Menyimpan jenis sesi, ringkasan, tanggal, status, versi pengiriman dan keputusan terakhir. |
| RiwayatBimbingan | Mencatat pengiriman, revisi dan pemeriksaan beserta snapshot dan catatan. |
| LampiranBimbingan dan Dokumen | Menyimpan hubungan lampiran privat dengan versi riwayat dan metadata file. |
| AturanPenyelesaianTahap | Menyimpan aturan aktif penyelesaian ISCP pada tahap dan periode, termasuk minimum bimbingan. |
| PenyelesaianTahap | Menyimpan bukti ACC, jumlah sesi dan minimum saat ACC, pemeriksa, waktu dan catatan. |
| RiwayatStatusPengajuan | Mencatat transisi status pengerjaan saat tahap diselesaikan. |
| Notifikasi | Pada alur perpanjangan ISCP, menyimpan pemberitahuan hasil keputusan sesi kepada mahasiswa. |

Pada layanan keputusan bimbingan yang diperiksa, notifikasi keputusan dibuat untuk KP atau pengajuan perpanjangan. Untuk pengajuan reguler ISCP, hasil keputusan tetap tersedia melalui data bimbingan dan pembaruan realtime. Jangan menggambar notifikasi persisten sebagai langkah wajib untuk seluruh keputusan ISCP.

## 11. Contoh ilustratif

Contoh berikut tidak memakai data mahasiswa sebenarnya.

1. Mahasiswa A mempunyai pengajuan ISCP ACC dan Pembimbing aktif. Aturan ISCP pada periode pengajuannya menetapkan minimal dua sesi tervalidasi.
2. Mahasiswa membuat satu sesi OFFLINE, mengisi ringkasan dan tanggal pertemuan, lalu mengirim PDF opsional.
3. Pembimbing meminta perbaikan. Mahasiswa membaca catatan dan mengirim versi revisi. Pembimbing memvalidasi versi terbaru.
4. Mahasiswa mengirim sesi kedua secara ONLINE. Pembimbing memvalidasi sesi tersebut.
5. Sistem menghitung dua sesi TERVERVALIDASI dan menampilkan status SIAP_ACC bila syarat lain terpenuhi.
6. Pembimbing memberi ACC. Sistem menyimpan bukti dengan snapshot dua sesi dan minimum dua, lalu menetapkan status pengerjaan SELESAI.
7. Sistem dapat menggunakan bukti penyelesaian tersebut dalam pemeriksaan kelayakan TA. Mahasiswa tetap melakukan pengajuan TA sendiri apabila semua syarat yang berlaku terpenuhi.

## 12. Endpoint utama

| Aktor | Endpoint | Aktivitas |
| --- | --- | --- |
| Mahasiswa | `GET /api/mahasiswa/pengajuan-iscp/bimbingan/konteks` | Membaca konteks pengajuan dan Pembimbing ISCP. |
| Mahasiswa | `/api/mahasiswa/pengajuan-iscp/:pengajuanId/bimbingan` | Membaca daftar, membuat draf, membaca atau mengubah detail. |
| Mahasiswa | `POST /api/mahasiswa/pengajuan-iscp/:pengajuanId/bimbingan/:id/kirim` dan `/revisi` | Mengirim sesi atau revisi. |
| Mahasiswa | `GET /api/mahasiswa/pengajuan-iscp/:pengajuanId/bimbingan/progres` dan `/:id/riwayat` | Membaca progres dan riwayat. |
| Pembimbing | `/api/pembimbing/bimbingan-iscp` | Daftar mahasiswa, antrean, detail, lampiran, keputusan individual dan bulk-validasi. |
| Pembimbing | `/api/pembimbing/penyelesaian-iscp` | Membaca daftar/detail kesiapan dan memberi ACC individual atau massal. |
| Mahasiswa | `GET /api/mahasiswa/penyelesaian-iscp/:pengajuanId` | Membaca status atau bukti penyelesaian milik sendiri. |
| Mahasiswa | `GET /api/mahasiswa/kelayakan-ta` | Memeriksa kelayakan menuju pengajuan TA. |

Endpoint memerlukan autentikasi dan role terkait. Parameter versi, konfirmasi dan validasi rinci mengikuti controller yang berlaku.

## 13. Sumber dan batas pemeriksaan

- `server/src/services/bimbingan-iscp.service.js`, `server/src/services/bimbingan.service.js` dan `server/src/controllers/shared/bimbingan-factory.controller.js`.
- `server/src/routes/shared/bimbingan-mahasiswa-factory.routes.js` dan `server/src/routes/shared/bimbingan-pembimbing-factory.routes.js`.
- `server/src/services/penyelesaian-iscp.service.js`, `server/src/services/shared/penyelesaian-tahap-core.service.js`, dan `server/src/services/shared/penyelesaian-readiness-core.service.js`.
- `server/src/routes/penyelesaian-iscp.routes.js`, `server/src/routes/shared/penyelesaian-tahap-factory.routes.js`, dan `server/prisma/schema.prisma`.
- Halaman bimbingan mahasiswa, daftar dan detail bimbingan Pembimbing, serta halaman Validasi & ACC Tahap.

Dokumen disusun melalui penelusuran kode. Seluruh cabang tidak diuji langsung selama penyusunannya. Minimum sesi ISCP dan ketersediaan aturan mengikuti konfigurasi periode yang berlaku.
