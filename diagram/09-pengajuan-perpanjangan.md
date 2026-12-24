# Activity Diagram — Pengajuan Perpanjangan KP, ISCP, dan TA

## 1. Identitas dan batas proses

| Aspek | Keterangan |
| --- | --- |
| Proses | Pengajuan perpanjangan untuk tahap KP, ISCP, atau TA pada semester berikutnya. |
| Tujuan | Mahasiswa mengajukan perpanjangan tahap yang belum selesai, lalu Kaprodi memeriksa dan memutuskan permohonan. |
| Pemicu | Mahasiswa membuka menu Perpanjangan dan memilih tahap. |
| Aktor | Mahasiswa, Kaprodi, Dosen Reviewer untuk jalur BARU, dan Sistem SIPKITA. |
| Hasil utama | Kaprodi memberi ACC, sistem meneruskan Pembimbing asal ke pengajuan perpanjangan dan menutup konteks pengerjaan asal. |
| Hasil alternatif | Mahasiswa belum eligible, jadwal atau konfigurasi belum siap, draf belum lengkap, perbaikan atau review diperlukan, permohonan ditolak, atau ACC gagal karena prasyarat berubah. |
| Batas | Diagram mencakup perpanjangan pada tahap yang sama. Bimbingan setelah ACC dan pengajuan tahap akademik berikutnya digambarkan sebagai proses terpisah. |

Dokumen disusun berdasarkan kode yang ditelusuri pada 21 Desember 2026. Gunakan swimlane **Mahasiswa**, **Kaprodi**, **Dosen Reviewer**, dan **Sistem SIPKITA**.

Pemeriksaan berkas perpanjangan dilakukan Kaprodi. Jalur **BARU** memerlukan review proposal oleh Reviewer yang ditugaskan. Jalur **LANJUT** memakai proposal historis dan tidak memerlukan review proposal baru.

## 2. Aktor dan tanggung jawab

| Aktor | Aktivitas |
| --- | --- |
| Mahasiswa | Memilih tahap dan jalur yang tersedia, mengisi draf, memenuhi persyaratan, mengirim, memperbaiki berkas, merevisi proposal jika diminta, serta melihat hasil. |
| Kaprodi | Memeriksa permohonan dan berkas, meminta perbaikan, menugaskan Reviewer untuk jalur BARU, serta memberi keputusan ACC atau TIDAK_ACC. |
| Dosen Reviewer | Memeriksa proposal jalur BARU yang ditugaskan dan memberi hasil LAYAK atau TIDAK_LAYAK. |
| Sistem SIPKITA | Memeriksa kelayakan, riwayat, periode, jadwal, batas kesempatan, persyaratan, akses, versi dan hasil review; menyimpan riwayat; serta meneruskan Pembimbing saat ACC. |

## 3. Kondisi awal dan hasil

### Kondisi awal

1. Mahasiswa telah login dengan role MAHASISWA dan profil aktif.
2. Tahap yang dipilih tersedia dan aktif.
3. Ada pengajuan asal pada tahap yang sama yang telah ACC, belum selesai, belum ditutup, dan riwayatnya konsisten.
4. Semester asal telah berakhir. Hari terakhir semester masih termasuk periode asal.
5. Semester berikutnya sebagai periode tujuan tersedia. Untuk membuat, mengubah, atau mengirim draf, semester tujuan harus sudah dimulai.
6. Syarat prasyarat tahap, batas perpanjangan, pilihan topik, konfigurasi persyaratan, dan jadwal perpanjangan diperiksa server.
7. Tidak ada pengajuan aktif yang bertentangan pada tahap dan periode tujuan.

Jadwal perpanjangan menggunakan jenis proses PENGAJUAN_PERPANJANGAN dan diperiksa per tahap serta periode tujuan. Sistem memakai waktu Asia/Jakarta untuk informasi jadwal dan awal semester.

### Hasil akhir

- **ACC** — keputusan dan riwayat tersimpan. Pembimbing aktif asal diwariskan ke pengajuan perpanjangan, penugasan asal dinonaktifkan, dan status pengerjaan pengajuan asal menjadi DITUTUP.
- **TIDAK_ACC** — keputusan dan alasan tersimpan. Mahasiswa dapat mengajukan kembali jika pemeriksaan kelayakan, jadwal, batas kesempatan, dan syarat lain mengizinkan.
- **Masih diproses** — pengajuan berstatus DRAFT atau DIAJUKAN, berkas perlu diperbaiki, review belum selesai, atau syarat keputusan belum terpenuhi.
- **Belum dapat diajukan** — tahap sudah selesai, semester asal masih berjalan, periode tujuan belum dimulai, jadwal belum terbuka, batas kesempatan tercapai, atau terdapat kendala kelayakan dan konfigurasi lain.

## 4. Pilihan jalur dan aturan kesempatan

| Kondisi | Jalur | Konsekuensi |
| --- | --- | --- |
| Perpanjangan pertama | LANJUT atau BARU, jika masing-masing tersedia menurut konfigurasi | Mahasiswa memilih jalur yang diizinkan. |
| Perpanjangan kedua dan seterusnya | BARU | Sistem hanya menyediakan jalur BARU sesuai batas perpanjangan yang dikonfigurasi. |
| LANJUT | Melanjutkan topik dan versi judul asal | Sistem memverifikasi proposal historis yang sesuai. Jalur ini tidak memerlukan review proposal baru. Persyaratan lain tetap mengikuti konfigurasi. |
| BARU | Topik dan judul baru | Mahasiswa melengkapi topik dan mengunggah proposal PDF baru. Proposal memerlukan pemeriksaan Reviewer. |

Sistem memeriksa judul BARU terhadap judul historis yang telah ACC pada tahap tersebut. Sistem juga menolak proposal BARU yang teridentifikasi sama dengan proposal historis yang telah disetujui. Dokumen nonproposal hanya dapat digunakan ulang jika konfigurasi dan pemeriksaan sumber mengizinkan.

## 5. Alur utama dari kelayakan sampai keputusan

| No. | Swimlane | Aktivitas | Hasil |
| --- | --- | --- | --- |
| 1 | Mahasiswa | Membuka menu Perpanjangan dan memilih KP, ISCP, atau TA. | Client meminta informasi kelayakan tahap tersebut. |
| 2 | Sistem | Memeriksa tahap aktif, status penyelesaian, pengajuan asal, riwayat, akhir semester asal, semester tujuan, dan konflik pengajuan. | Jika belum layak, sistem memberikan alasan yang sesuai. |
| 3 | Sistem | Memeriksa prasyarat tahap, batas kesempatan, konfigurasi persyaratan dan pilihan topik. | Sistem menentukan jalur yang tersedia dan apakah informasi jadwal dapat ditampilkan. |
| 4 | Sistem | Memeriksa awal semester tujuan dan jadwal perpanjangan. | Jika semester sudah dimulai dan jadwal terbuka, mahasiswa dapat membuat draf. |
| 5 | Mahasiswa | Memilih LANJUT atau BARU sesuai kesempatan. | Sistem memvalidasi pilihan, pengajuan asal dan konteks periode. |
| 6 | Sistem | Membuat pengajuan perpanjangan DRAFT yang terhubung ke pengajuan sebelumnya. | LANJUT menggunakan topik asal. BARU membuat topik dan versi baru. |
| 7 | Mahasiswa | Melengkapi dokumen yang diwajibkan oleh konfigurasi. Untuk BARU, unggah proposal PDF baru. | Dokumen dan versi disimpan. Dokumen lain dapat digunakan ulang hanya jika aturan dan sumber mengizinkan. |
| 8 | Mahasiswa | Menyetujui pernyataan dan mengirim permohonan. | Sistem memeriksa ulang kelayakan, periode, dokumen, proposal dan konteks. |
| 9 | Sistem | Mencatat status DIAJUKAN, waktu pengiriman, riwayat dan audit dalam transaksi. | Permohonan tersedia untuk Kaprodi. |
| 10 | Kaprodi | Membuka antrean dan detail, lalu memeriksa berkas sesuai konfigurasi. | Berkas dapat dinyatakan OK_LENGKAP atau BELUM_OK dengan catatan sesuai validasi. |
| 11 | Mahasiswa dan Kaprodi | Jika ada berkas yang perlu diperbaiki, mahasiswa mengunggah perbaikan dan mengirim ulang. Kaprodi memeriksa kembali. | Status pemeriksaan kembali ke antrean pemeriksaan setelah perbaikan dikirim. |
| 12 | Kaprodi | Untuk jalur BARU, menetapkan Reviewer yang memenuhi syarat. | Reviewer aktif dapat memeriksa proposal sesuai jadwal dan kewenangan. |
| 13 | Reviewer dan Mahasiswa | Reviewer memeriksa proposal. Jika TIDAK_LAYAK, mahasiswa merevisi dan Reviewer memeriksa versi terbaru. | Semua Reviewer aktif harus menyatakan LAYAK pada proposal dan topik terkini untuk ACC jalur BARU. |
| 14 | Kaprodi | Mengambil keputusan ACC atau TIDAK_ACC setelah memeriksa kondisi yang relevan. | Sistem memvalidasi ulang saat keputusan. |
| 15 | Sistem | Untuk ACC, mencatat keputusan dan meneruskan Pembimbing aktif asal dalam satu transaksi. Untuk TIDAK_ACC, mencatat keputusan dan alasan. | Mahasiswa dapat melihat hasil. Notifikasi keputusan dibuat dalam transaksi. |

Pemeriksaan Kaprodi dan review jalur BARU dapat berproses bersamaan setelah pengiriman dan penugasan Reviewer. Sebelum ACC, sistem memeriksa hasil keduanya untuk versi terkini. LANJUT melewati cabang penugasan dan review proposal baru.

## 6. Percabangan dan kondisi keputusan

### D1 — Tahap yang dipilih masih dapat diperpanjang?

- **Tahap aktif dan pengajuan asal ACC, belum selesai dan konsisten** — lanjut pemeriksaan semester, prasyarat, batas dan jadwal.
- **Tahap sudah memiliki penyelesaian yang sah** — perpanjangan tahap tersebut tidak tersedia.
- **Tidak ada pengajuan asal yang sesuai atau pengajuan asal sudah ditutup** — sistem menolak dan menyampaikan alasan.
- **Riwayat atau bukti penyelesaian tidak konsisten** — sistem menolak agar konteks tidak ditebak.
- **Semester asal masih berlangsung** — sistem menyampaikan bahwa perpanjangan tersedia setelah semester asal berakhir jika tahap belum selesai.

### D2 — Periode tujuan dan kesempatan tersedia?

- **Periode semester berikutnya tersedia** — lanjut memeriksa batas, prasyarat, konfigurasi dan jadwal.
- **Semester tujuan belum dimulai** — informasi kondisi tersedia sesuai hasil kelayakan, tetapi pembuatan atau pengiriman draf belum dapat dilakukan.
- **Batas perpanjangan belum dikonfigurasi, dinonaktifkan, atau telah tercapai** — sistem menolak kesempatan baru dengan alasan terkait.
- **Ada pengajuan aktif yang sesuai dan masih diproses** — mahasiswa diarahkan untuk melihat atau melanjutkan pengajuan yang ada.
- **Ada konflik pengajuan lain** — sistem menolak pembuatan baru.
- **Pengajuan sebelumnya TIDAK_ACC** — pengajuan yang ditolak tidak diperlakukan sebagai pengajuan aktif yang menghalangi, tetapi kelayakan baru tetap diperiksa.

### D3 — Jadwal dan persyaratan jalur siap?

- **Siap dan jadwal dibuka** — pilihan jalur yang memenuhi konfigurasi dapat digunakan.
- **Jadwal belum dibuka, ditutup, atau tidak aktif** — pembuatan dan pengiriman baru ditolak sesuai kondisi.
- **LANJUT tidak memiliki proposal historis sah** — pilihan LANJUT tidak tersedia.
- **Paket persyaratan jalur belum siap** — jalur terkait tidak tersedia.
- **Perbaikan atas permohonan yang sudah DIAJUKAN** — pada kondisi yang diizinkan, pengiriman perbaikan dapat diproses ketika jadwal sudah DITUTUP. Server tetap memeriksa semester tujuan, kelayakan, status dan perubahan yang diwajibkan.

### D4 — LANJUT atau BARU?

- **LANJUT** — hanya tersedia pada perpanjangan pertama jika paket persyaratan dan proposal historis sah. Sistem mempertahankan rujukan topik dan versi asal.
- **BARU** — mahasiswa mengisi topik dan judul baru serta mengunggah proposal baru. Review Reviewer diwajibkan sebelum ACC.
- **Pilihan tidak diizinkan atau sumber berubah** — sistem menolak draf atau pengiriman dan meminta pengguna memuat konteks terbaru.

### D5 — Pengajuan lengkap dan dapat dikirim?

- **Lengkap dan pernyataan disetujui** — sistem menyimpan DIAJUKAN dan riwayat dengan waktu server.
- **Dokumen wajib belum tersedia atau ada dokumen yang harus diperbaiki** — pengiriman ditolak.
- **BARU tanpa proposal baru atau judul baru yang valid** — pengiriman ditolak.
- **LANJUT tanpa proposal historis yang dapat diverifikasi** — pengiriman ditolak.
- **Pernyataan belum disetujui** — pengiriman ditolak.
- **Pengiriman ulang terhadap permohonan yang sudah DIAJUKAN tanpa perbaikan tertunda** — sistem dapat memberikan hasil idempoten.

### D6 — Bagaimana hasil pemeriksaan Kaprodi?

- **Berkas memenuhi** — Kaprodi menyetujui berkas yang relevan. Status agregat menjadi OK_LENGKAP bila seluruh persyaratan wajib tersedia dan seluruh file relevan disetujui.
- **Berkas perlu diperbaiki** — Kaprodi menandai BELUM_OK dan memberikan catatan sesuai validasi. Sistem mencatat keputusan dan notifikasi perbaikan.
- **Mahasiswa mengirim perbaikan** — sistem memeriksa adanya perubahan yang disimpan setelah pemeriksaan dan mengembalikan status Berkas ke BELUM_DIPERIKSA untuk diperiksa ulang.
- **File sudah disetujui** — file tersebut terkunci dari penggantian melalui alur perbaikan berkas.
- **Status, versi atau konfigurasi berubah** — server menolak tindakan dan pengguna memuat ulang.

### D7 — Apakah review diperlukan dan selesai?

- **LANJUT** — proposal historis diverifikasi oleh sistem. Cabang review proposal baru dilewati.
- **BARU** — Kaprodi menugaskan Reviewer. Minimal satu Reviewer aktif diperlukan dan seluruh Reviewer aktif harus memberi LAYAK untuk proposal dan versi topik terkini.
- **TIDAK_LAYAK** — mahasiswa dapat mengirim revisi proposal bila status, versi dan kondisi revisi mengizinkan. Hasil versi lama tetap tercatat.
- **Proposal direvisi setelah Berkas OK_LENGKAP** — status pemeriksaan Berkas kembali BELUM_DIPERIKSA agar Kaprodi memeriksa proposal terbaru.
- **Jadwal review tertutup atau penugasan/role tidak sah** — tindakan Reviewer ditolak.

### D8 — Apa keputusan akhir Kaprodi?

- **ACC** — sistem memeriksa ulang kelayakan, periode tujuan aktif, Berkas OK_LENGKAP dan review yang diwajibkan. Sistem juga memeriksa pengajuan asal dan tepat satu Pembimbing aktif yang masih eligible.
- **TIDAK_ACC** — alasan wajib diisi. Keputusan dan notifikasi dicatat. Riwayat permohonan tetap tersedia.
- **Pembimbing asal tidak tersedia atau tidak eligible** — ACC ditolak dengan alasan. Pembimbing asal perlu ditangani melalui proses yang tersedia sebelum ACC dapat dilanjutkan.
- **Konteks berubah atau status sudah terkunci** — keputusan ditolak. Kaprodi perlu memuat ulang.
- **Keputusan yang sama dikirim ulang setelah tercatat** — layanan dapat mengembalikan hasil idempoten.

Pada ACC, satu transaksi membuat penugasan Pembimbing WARISAN pada pengajuan baru, menonaktifkan penugasan Pembimbing asal, menutup pengerjaan asal, mencatat status dan audit, serta menyimpan keputusan dan notifikasi. Jika satu langkah gagal, perubahan transaksi dibatalkan.

### D9 — ACC beberapa permohonan sekaligus?

Kaprodi dapat memberi ACC pada beberapa permohonan yang siap. Server memeriksa setiap permohonan dalam satu transaksi. Jika salah satu gagal, batch dibatalkan sehingga ACC baru tidak tersimpan sebagian. Batas request yang diperiksa controller adalah 100 pengajuan.

## 7. Siklus perbaikan berkas

1. Kaprodi membuka berkas terkini dan meminta perbaikan dengan catatan.
2. Sistem menyimpan keputusan berkas dan status agregat, serta membuat notifikasi.
3. Mahasiswa membaca catatan dan mengganti berkas yang diizinkan. Berkas yang sudah disetujui tetap terkunci.
4. Mahasiswa menyetujui pernyataan dan mengirim ulang perbaikan.
5. Sistem memeriksa bahwa perbaikan telah disimpan setelah pemeriksaan, lalu menetapkan status pemeriksaan Berkas menjadi BELUM_DIPERIKSA dan mencatat riwayat.
6. Kaprodi memeriksa versi terbaru.

## 8. Siklus revisi proposal jalur BARU

1. Reviewer aktif menilai proposal dan memberi TIDAK_LAYAK beserta catatan sesuai ketentuan.
2. Mahasiswa membuka hasil review dan mengirim proposal PDF yang telah diperbaiki dengan referensi versi proposal dan topik terkini.
3. Sistem memeriksa pengajuan masih DIAJUKAN, pilihan BARU, hasil TIDAK_LAYAK pada versi terkini, dan versi yang dikirim tidak usang.
4. Sistem memeriksa bahwa proposal baru berbeda dari file sebelumnya dan bukan proposal historis yang dilarang. Perubahan topik, jika dikirim, dicatat sebagai versi.
5. Sistem menyimpan versi proposal baru dan audit. Jika Berkas sebelumnya OK_LENGKAP, statusnya dikembalikan menjadi BELUM_DIPERIKSA untuk pemeriksaan Kaprodi.
6. Reviewer memeriksa kembali proposal terkini dan Kaprodi memeriksa kembali berkas yang diperlukan.

## 9. Rancangan activity diagram

Gunakan swimlane **Mahasiswa**, **Kaprodi**, **Dosen Reviewer**, dan **Sistem SIPKITA**. Rancangan berikut memperlihatkan satu proses lintas tahap. Tambahkan fork/join UML pada jalur BARU untuk menunjukkan bahwa pemeriksaan Berkas dan review dapat berjalan paralel setelah Reviewer ditugaskan.

```mermaid
flowchart TD
    A([Mulai]) --> B[Mahasiswa memilih tahap perpanjangan]
    B --> C[Sistem memeriksa kelayakan dan riwayat]
    C --> D{Tahap belum selesai dan semester asal berakhir?}
    D -->|Tidak| E[Tampilkan alasan]
    E --> F([Berhenti sementara])
    D -->|Ya| G{Periode, batas, konfigurasi dan jadwal memenuhi?}
    G -->|Tidak| E
    G -->|Ya| H{Pilih jalur}
    H -->|LANJUT jika tersedia| I[Gunakan topik dan proposal historis]
    H -->|BARU| J[Isi topik baru dan unggah proposal baru]
    I --> K[Simpan draf dan lengkapi persyaratan]
    J --> K
    K --> L{Dokumen dan pernyataan lengkap?}
    L -->|Tidak| K
    L -->|Ya| M[Sistem mencatat pengajuan DIAJUKAN]
    M --> N[Kaprodi memeriksa berkas]
    N --> O{Perlu perbaikan?}
    O -->|Ya| P[Mahasiswa memperbaiki dan mengirim ulang]
    P --> N
    O -->|Tidak| Q{Jalur BARU?}
    Q -->|Ya| R[Kaprodi menugaskan Reviewer]
    R --> S[Reviewer memeriksa proposal]
    S --> T{Seluruh Reviewer aktif LAYAK?}
    T -->|Perlu revisi| U[Mahasiswa mengirim proposal revisi]
    U --> V[Kaprodi memeriksa kembali berkas bila diperlukan]
    V --> S
    T -->|Belum selesai| S
    T -->|Ya| W[Periksa kesiapan keputusan]
    Q -->|LANJUT| W
    W --> X{Keputusan Kaprodi}
    X -->|TIDAK ACC| Y[Simpan penolakan dan alasan]
    Y --> Z([Selesai: tidak disetujui])
    X -->|ACC| AA{Syarat ACC dan Pembimbing asal sah?}
    AA -->|Tidak| AB[Tampilkan alasan dan tunggu penyelesaian]
    AB --> W
    AA -->|Ya| AC[Sistem meneruskan Pembimbing, menutup konteks asal, dan mencatat ACC]
    AC --> AD([Selesai: disetujui])
```

Diagram di atas memakai susunan berurutan agar mudah dibaca. Pada UML final, letakkan cabang pemeriksaan berkas dan review BARU secara paralel serta gabungkan hasilnya sebelum keputusan ACC. Kaprodi dapat memberi TIDAK_ACC pada pengajuan DIAJUKAN tanpa menunggu semua prasyarat ACC terpenuhi, dengan alasan penolakan.

## 10. Penempatan swimlane

| Swimlane | Aktivitas |
| --- | --- |
| Mahasiswa | Memilih tahap/jalur, mengisi draf, mengunggah dokumen, mengirim, memperbaiki, merevisi proposal, dan membaca keputusan. |
| Kaprodi | Memeriksa berkas, memberi catatan, menetapkan Reviewer jalur BARU, dan memberi keputusan individual atau massal. |
| Dosen Reviewer | Membaca proposal BARU, memberi hasil dan memeriksa versi revisi. |
| Sistem SIPKITA | Memeriksa kelayakan, jadwal, batas dan versi; menyimpan riwayat; memeriksa hasil review; serta meneruskan Pembimbing dan mencatat keputusan. |

## 11. Data yang terlibat

| Model | Peran |
| --- | --- |
| Pengajuan | Menyimpan jenis PERPANJANGAN, tahap, periode tujuan, pilihan topik, status dan hubungan ke pengajuan sebelumnya serta prasyarat. |
| PeriodeAkademik, TahapAkademik dan JadwalProses | Menentukan semester, tahap, batas kesempatan dan jadwal PENGAJUAN_PERPANJANGAN. |
| TopikPenelitian dan VersiTopik | Menyimpan topik asal atau topik/versi baru. |
| PersyaratanPengajuan dan JenisDokumen | Menentukan paket berkas berdasarkan tahap, periode dan jalur. |
| DokumenPengajuan dan Dokumen | Menyimpan berkas terkini, versi, hasil pemeriksaan dan sumber dokumen bila digunakan ulang. |
| PenugasanDosen | Menyimpan Reviewer dan Pembimbing, termasuk penugasan Pembimbing WARISAN yang terhubung ke penugasan asal. |
| ReviewProposal dan RiwayatReview | Menyimpan hasil review proposal BARU beserta versi yang diperiksa. |
| RiwayatStatusPengajuan, AuditLog dan Notifikasi | Menyimpan riwayat, audit dan pemberitahuan pada peristiwa yang diterapkan. |

Status pengajuan mencakup DRAFT, DIAJUKAN, ACC dan TIDAK_ACC. Pemeriksaan berkas menggunakan BELUM_DIPERIKSA, BELUM_OK dan OK_LENGKAP sesuai proses. Pengajuan asal yang diteruskan ditandai status pengerjaan DITUTUP, sedangkan riwayatnya tetap tersedia.

## 12. Contoh ilustratif

Contoh ini bukan data mahasiswa sebenarnya.

1. Mahasiswa A memiliki KP yang telah ACC tetapi belum selesai. Semester asal sudah berakhir dan semester tujuan dimulai.
2. Batas dan konfigurasi memungkinkan perpanjangan pertama. Mahasiswa memilih BARU, memasukkan judul baru, mengunggah proposal baru, lalu mengirim pengajuan.
3. Kaprodi memeriksa berkas dan menugaskan Reviewer. Reviewer meminta revisi proposal.
4. Mahasiswa mengirim versi baru. Kaprodi memeriksa ulang berkas dan seluruh Reviewer aktif memberi LAYAK untuk proposal serta topik terkini.
5. Kaprodi memberi ACC. Sistem meneruskan Pembimbing asal ke pengajuan perpanjangan, menutup konteks pengerjaan asal, dan mencatat keputusan.

## 13. Endpoint utama

| Aktor | Kelompok endpoint | Kegunaan |
| --- | --- | --- |
| Mahasiswa | `/api/mahasiswa/perpanjangan/eligibility` dan `/requirements` | Membaca kelayakan, pilihan dan persyaratan. |
| Mahasiswa | `/api/mahasiswa/perpanjangan` | Daftar, detail, draf, dokumen, pengiriman dan revisi proposal. |
| Kaprodi | `/api/kaprodi/perpanjangan` | Daftar/detail, pemeriksaan dokumen, penugasan Reviewer, keputusan dan ACC massal. |
| Reviewer | `/api/reviewer/pengajuan` | Membaca dan menilai proposal jalur BARU dengan tahap yang sesuai. |

Parameter, snapshot versi, format file, dan validasi detail mengikuti route dan controller aktual.

## 14. Sumber dan batas pemeriksaan

- `server/src/routes/perpanjangan.routes.js` dan `server/src/routes/perpanjangan-kaprodi.routes.js`.
- `server/src/services/perpanjangan.service.js`, `perpanjangan-mahasiswa.service.js`, `perpanjangan-dokumen.service.js`, dan `perpanjangan-kaprodi.service.js`.
- `server/src/services/shared/perpanjangan-rules.service.js`, `academic-execution.service.js`, dan `server/src/services/review-proposal.service.js`.
- `server/src/controllers/perpanjangan.controller.js`, `server/prisma/schema.prisma`, serta halaman perpanjangan Mahasiswa dan Kaprodi.

Dokumentasi disusun melalui penelusuran kode. Seluruh cabang tidak diuji langsung selama penyusunan. Konfigurasi dan keadaan data aktual menentukan jalur dan tindakan yang tersedia.
