# Activity Diagram — Pengajuan Kerja Praktik (KP)

## 1. Identitas dan batas proses

| Aspek | Keterangan |
| --- | --- |
| Proses | Pengajuan reguler Kerja Praktik (KP) |
| Tujuan | Mahasiswa mengajukan KP sampai administrasi dan proposal memenuhi syarat serta Kaprodi menetapkan Pembimbing resmi. |
| Pemicu | Mahasiswa membuka menu Pengajuan KP. |
| Aktor | Mahasiswa, Admin Prodi, Kaprodi, Dosen Reviewer, dan Sistem SIPKITA. |
| Hasil utama | Administrasi disetujui, review proposal terkini memenuhi syarat, dan satu Pembimbing aktif ditetapkan. |
| Hasil alternatif | Persyaratan atau jadwal belum tersedia, pengajuan belum lengkap, administrasi perlu perbaikan atau ditolak, proposal perlu revisi, atau penetapan Pembimbing belum dapat dilakukan. |

Dokumen ini mengikuti implementasi yang ditelusuri pada 21 Desember 2026. Gunakan lima swimlane sesuai aktor di atas. Proses bimbingan dan perpanjangan memiliki diagram tersendiri.

**Perbedaan penting pada implementasi KP:** status `ACC` pada `Pengajuan.status_pengajuan` merupakan keputusan administrasi oleh Admin Prodi. Status itu sendiri belum berarti review selesai atau Pembimbing sudah ditetapkan. Kaprodi menyelesaikan penetapan Pembimbing setelah seluruh syarat finalisasi terpenuhi.

## 2. Aktor dan peran

| Aktor | Tanggung jawab dalam proses |
| --- | --- |
| Mahasiswa | Melihat kelayakan dan jadwal, mengisi draf, mengunggah berkas, menyetujui pernyataan, mengirim pengajuan, dan mengirim perbaikan administrasi atau revisi proposal. |
| Admin Prodi | Memeriksa berkas dan nilai, meminta perbaikan, menyetujui atau menolak administrasi, termasuk ACC lengkap apabila prasyarat terpenuhi. |
| Kaprodi | Menugaskan Reviewer dan menetapkan Pembimbing. Kaprodi dapat menyusun draf penugasan atau melakukan penetapan sesuai fitur yang tersedia. |
| Dosen Reviewer | Memeriksa proposal yang ditugaskan, memberi hasil LAYAK atau TIDAK_LAYAK, dan mencatat hasil review. |
| Sistem SIPKITA | Memvalidasi status, jadwal, konfigurasi, otorisasi, kepemilikan, kelengkapan dan versi. Sistem menyimpan data, riwayat, penugasan, serta notifikasi yang relevan. |

Pemeriksaan administrasi dan review proposal **dapat berjalan paralel** sejak pengajuan dikirim dan Reviewer ditugaskan. Kedua cabang bertemu lagi pada pemeriksaan kesiapan penetapan Pembimbing.

## 3. Kondisi awal dan akhir

### Kondisi awal

- Mahasiswa telah login dengan role MAHASISWA dan profil aktif.
- Tahap KP, periode, jadwal pengajuan reguler, tema dan persyaratan terkait tersedia sesuai konfigurasi.
- Pembuatan dan pengiriman draf memeriksa bahwa jadwal pengajuan yang sesuai sedang terbuka.
- Pengajuan aktif yang bertentangan pada periode yang sama dan batas kesempatan pengajuan diperiksa server.
- Untuk mengirim, mahasiswa harus melengkapi formulir, dokumen pengajuan yang berlaku, enam dokumen data diri, dan pernyataan kebenaran.

### Hasil proses

- **Berhasil:** status administrasi ACC, pemeriksaan Berkas dan Nilai OK_LENGKAP, data diri terverifikasi, semua Reviewer aktif memberi LAYAK pada proposal dan versi topik terkini, dan satu Pembimbing aktif ditetapkan.
- **Berlangsung:** pengajuan masih berupa draf, pemeriksaan atau review belum selesai, perbaikan diperlukan, atau penetapan Pembimbing belum memenuhi syarat.
- **Tidak disetujui:** Admin memberi keputusan TIDAK_ACC. Kesempatan mengajukan lagi diperiksa menurut ketentuan percobaan dan jadwal yang berlaku.

Kelengkapan enam dokumen data diri diperiksa saat pengiriman. Status data diri **TERVERIFIKASI** diperiksa pada persetujuan administrasi dan kesiapan penetapan Pembimbing.

## 4. Alur utama dari draf sampai penetapan Pembimbing

| No. | Swimlane | Aktivitas | Hasil |
| --- | --- | --- | --- |
| 1 | Mahasiswa | Membuka Pengajuan KP dan memeriksa informasi periode, jadwal, kelayakan, dan persyaratan. | Sistem menampilkan konfigurasi dan status yang tersedia. |
| 2 | Sistem | Memeriksa profil, tahap dan jadwal aktif, serta pengajuan yang sudah ada. | Jika syarat pembuatan terpenuhi, mahasiswa dapat membuat draf. |
| 3 | Mahasiswa | Mengisi data usulan dan akademik, memilih tema, serta mengisi usulan Pembimbing bila digunakan. | Sistem memvalidasi data yang dikirim. |
| 4 | Sistem | Membuat draf, topik, dan versi topik awal. | Status pengajuan DRAFT. Mahasiswa dapat mengubah draf selama diizinkan. |
| 5 | Mahasiswa | Mengunggah dokumen persyaratan sesuai konfigurasi dan melengkapi dokumen data diri. | Berkas tersimpan dengan versi dan penanda terkini. |
| 6 | Mahasiswa | Menyetujui pernyataan kebenaran dan mengirim pengajuan. | Sistem memeriksa ulang jadwal, konteks, isian, dokumen, dan duplikasi. |
| 7 | Sistem | Menyimpan pengiriman dalam transaksi. | Status menjadi DIAJUKAN, waktu dari server dan riwayat status dicatat. Notifikasi dibuat bagi penerima yang relevan. |
| 8A | Admin Prodi | Membuka pengajuan, memeriksa berkas dan data akademik atau nilai. | Masing-masing kategori dapat dinyatakan OK_LENGKAP atau BELUM_OK. |
| 8B | Kaprodi | Menugaskan satu atau lebih Reviewer yang memenuhi syarat. | Penugasan Reviewer aktif tersedia. Draf penugasan dapat disusun sebelum ditetapkan. |
| 9B | Reviewer | Membuka proposal terkini, memeriksa substansi, dan menyimpan hasil. | Hasil LAYAK atau TIDAK_LAYAK tercatat untuk versi yang diperiksa. |
| 10A | Mahasiswa dan Admin | Jika kategori administrasi BELUM_OK, mahasiswa memperbaiki dan mengirim perbaikan. Admin memeriksa ulang. | Pemeriksaan kembali berjalan sesuai kategori yang dikirim. |
| 10B | Mahasiswa dan Reviewer | Jika terdapat hasil TIDAK_LAYAK pada proposal terkini, mahasiswa mengirim proposal versi baru. Reviewer aktif memeriksa versi terbaru. | Riwayat review dan versi sebelumnya tetap tersedia. |
| 11A | Admin Prodi | Memberikan keputusan administrasi ACC atau TIDAK_ACC. ACC lengkap dapat digunakan sesuai syarat. | Keputusan administrasi dan riwayat dicatat. |
| 12 | Sistem | Memeriksa kesiapan penetapan Pembimbing dari hasil administrasi, data diri, proposal, dan hasil semua Reviewer aktif. | Jika belum siap, alasan kesiapan ditampilkan. |
| 13 | Kaprodi | Memilih dan menetapkan Pembimbing yang memenuhi ketentuan pada periode dan tahap. | Sistem mencatat penugasan Pembimbing aktif dan riwayat terkait. |
| 14 | Sistem | Menampilkan hasil kepada pihak yang berwenang. | Pengajuan mencapai kondisi siap menjalani bimbingan sesuai aturan modul bimbingan. |

Langkah 8A–11A dan 8B–10B tidak perlu menunggu satu sama lain. Dalam activity diagram, gunakan **fork** setelah pengajuan dikirim dan **join** sebelum penetapan Pembimbing. Cabang review mencakup penugasan Reviewer oleh Kaprodi.

## 5. Data formulir dan persyaratan

Draf KP mencatat data topik seperti tema, judul, objek dan lokasi penelitian, usulan Pembimbing jika ada, serta data kelayakan akademik seperti IPK, jumlah SKS, status nilai D/E, daftar mata kuliah terkait bila diperlukan, dan pernyataan pembayaran SPP variabel.

Persyaratan dokumen dibaca dari konfigurasi periode, tahap, jenis pengajuan, dan pilihan topik. Sistem melakukan pemeriksaan dokumen wajib, proposal KP, bukti sosialisasi yang berlaku, serta konsistensi deklarasi SPP variabel dengan dokumen pendukungnya. Gunakan nama dan ketentuan aktual pada konfigurasi saat menggambar rincian formulir.

## 6. Titik keputusan dan percabangan

### D1 — Jadwal dan konteks pengajuan tersedia?

- **Terbuka dan konfigurasi sesuai** — mahasiswa dapat melanjutkan pembuatan atau pengiriman draf.
- **Belum dibuka, ditutup, tidak aktif, atau konfigurasi tidak tersedia** — sistem menolak langkah yang memerlukan jadwal terbuka dan menampilkan alasan.
- **Sudah ada pengajuan aktif yang bertentangan atau kesempatan mengajukan lagi telah digunakan** — sistem menolak pembuatan baru sesuai kondisi yang berlaku.
- **Konteks periode atau tahap berubah saat draf dikirim** — pengiriman ditolak agar tidak menggunakan konfigurasi yang sudah berbeda.

### D2 — Formulir, data diri, dokumen, dan pernyataan lengkap?

- **Ya** — sistem mengirim draf, menetapkan status DIAJUKAN, mencatat waktu server dan riwayat.
- **Tidak** — pengiriman ditolak. Mahasiswa melengkapi bagian yang kurang dan mencoba lagi.
- **Pengiriman diulang ketika status sudah DIAJUKAN** — layanan dapat mengembalikan hasil idempoten, tanpa membuat pengiriman baru.
- **Berkas atau deklarasi SPP tidak konsisten** — sistem meminta mahasiswa menyesuaikan data dan dokumen.

### D3 — Apa hasil pemeriksaan administrasi?

- **OK_LENGKAP** — kategori dinyatakan memenuhi pemeriksaan.
- **BELUM_OK** — Admin memberikan catatan perbaikan. Mahasiswa memperbaiki kategori terkait dan mengirim perbaikan sebelum Admin memeriksa ulang.
- **Versi atau snapshot berubah saat diperiksa** — server menolak keputusan dan Admin memuat ulang data.
- **ACC lengkap** — Admin dapat menyetujui kategori Berkas, Nilai, dan keputusan administrasi dalam satu transaksi bila prasyarat terpenuhi dan tidak ada perbaikan yang masih tertunda.
- **TIDAK_ACC** — keputusan administrasi dicatat dan proses pengajuan tersebut tidak berlanjut menuju penetapan Pembimbing.

Untuk ACC administrasi, Berkas dan Nilai harus OK_LENGKAP, data diri telah TERVERIFIKASI, serta dokumen dan data akademik memenuhi pemeriksaan server.

### D4 — Apa hasil review proposal?

- **LAYAK** — hasil Reviewer dicatat untuk proposal dan versi topik yang diperiksa.
- **TIDAK_LAYAK** — catatan Reviewer digunakan mahasiswa untuk memperbaiki proposal. Mahasiswa dapat mengirim versi baru bila terdapat hasil TIDAK_LAYAK dari Reviewer aktif pada versi terkini dan pengajuan masih memenuhi kondisi revisi.
- **Reviewer belum memberi hasil** — pengajuan menunggu review.
- **Beberapa Reviewer aktif** — seluruh Reviewer aktif harus memberi LAYAK pada proposal dan versi topik terkini untuk memenuhi syarat penetapan Pembimbing.
- **Versi proposal berubah saat tindakan dilakukan** — server menolak tindakan yang memakai versi lama. Pengguna perlu memuat ulang.
- **Pembimbing aktif sudah ditetapkan** — perubahan review awal dan revisi proposal awal terkunci sesuai pemeriksaan layanan.

Review dapat dimulai sejak pengajuan DIAJUKAN dan tidak menunggu keputusan administrasi.

### D5 — Penetapan Pembimbing siap?

Sistem memeriksa sedikitnya kondisi berikut:

1. Administrasi berstatus ACC dan pengajuan sudah dikirim.
2. Status Berkas dan Nilai adalah OK_LENGKAP.
3. Verifikasi data diri mahasiswa TERVERIFIKASI.
4. Proposal dan versi topik terkini tersedia.
5. Minimal satu Reviewer aktif ditugaskan.
6. Seluruh Reviewer aktif memberi LAYAK pada proposal dan versi topik terkini.
7. Belum ada Pembimbing aktif untuk pengajuan.
8. Penetapan memenuhi pemeriksaan jadwal disposisi, kandidat, kewenangan, serta kuota yang berlaku.

Jika belum memenuhi, sistem menampilkan alasan dan Kaprodi menunggu atau menyelesaikan bagian terkait. Jika memenuhi, Kaprodi dapat memilih dan menetapkan Pembimbing. Penggantian Pembimbing mengikuti pemeriksaan tambahan dan mempertahankan riwayat penugasan.

## 7. Siklus perbaikan administrasi

1. Admin memeriksa kategori Berkas atau Nilai dan menetapkan BELUM_OK disertai catatan sesuai validasi yang berlaku.
2. Sistem mencatat status dan menyampaikan informasi perbaikan kepada mahasiswa.
3. Mahasiswa memperbarui data atau dokumen pada kategori yang diizinkan.
4. Mahasiswa mengirim perbaikan kategori yang relevan. Sistem memeriksa bahwa perubahan terjadi setelah pemeriksaan sebelumnya.
5. Sistem mengembalikan kategori yang dikirim untuk diperiksa kembali dan mencatat riwayat.
6. Admin membuka data terbaru, memeriksa ulang, lalu memberi keputusan.

Perbaikan administrasi memiliki alur tersendiri dari revisi proposal Reviewer. Keduanya dapat muncul dalam proses yang sama.

## 8. Siklus revisi proposal

1. Reviewer aktif membaca proposal terkini dan memberikan hasil TIDAK_LAYAK beserta catatan yang disyaratkan.
2. Mahasiswa membaca hasil dan memilih proposal perbaikan.
3. Sistem memeriksa hak milik, status pengajuan, hasil review, versi proposal yang diharapkan, format PDF, dan penguncian oleh penetapan Pembimbing.
4. Sistem menyimpan proposal versi baru sebagai versi terkini. Versi lama, hasil review, dan audit tetap tercatat.
5. Reviewer aktif memeriksa proposal versi baru. Kesiapan finalisasi dievaluasi berdasarkan hasil untuk versi proposal dan topik terkini.

## 9. Rancangan activity diagram

Diagram berikut adalah peta alur awal. Pada gambar UML final, letakkan aktivitas pada swimlane dan gambarkan bagian paralel dengan fork/join.

```mermaid
flowchart TD
    A([Mulai]) --> B[Mahasiswa membuka Pengajuan KP]
    B --> C{Jadwal dan konteks tersedia?}
    C -->|Tidak| D[Tampilkan alasan dan tunggu]
    D --> E([Berhenti sementara])
    C -->|Ya| F[Mahasiswa mengisi dan menyimpan draf]
    F --> G[Mahasiswa mengunggah dokumen dan menyetujui pernyataan]
    G --> H{Formulir dan dokumen lengkap?}
    H -->|Tidak| F
    H -->|Ya| I[Sistem mengirim pengajuan dan mencatat riwayat]
    I --> J{{Mulai proses paralel}}
    J --> K[Admin memeriksa Berkas dan Nilai]
    J --> L[Kaprodi menugaskan Reviewer]
    K --> M{Administrasi memenuhi syarat?}
    M -->|Perlu perbaikan| N[Mahasiswa memperbaiki dan mengirim ulang]
    N --> K
    M -->|Tidak ACC| O([Pengajuan tidak disetujui])
    M -->|ACC| P[Administrasi disetujui]
    L --> Q[Reviewer memeriksa proposal terkini]
    Q --> R{Semua Reviewer aktif LAYAK?}
    R -->|Perlu revisi| S[Mahasiswa mengirim proposal versi baru]
    S --> Q
    R -->|Belum selesai| Q
    R -->|Ya| T[Review terkini selesai]
    P --> U{{Gabungkan hasil administrasi dan review}}
    T --> U
    U --> V{Seluruh syarat penetapan terpenuhi?}
    V -->|Belum| W[Tampilkan alasan dan tunggu penyelesaian]
    W --> V
    V -->|Ya| X[Kaprodi menetapkan Pembimbing]
    X --> Y[Sistem mencatat Pembimbing aktif]
    Y --> Z([Selesai])
```

Untuk diagram UML final, cabang TIDAK_ACC perlu menghentikan atau menutup cabang review yang masih berjalan sesuai status proses. Fork/join tidak boleh digambar seolah keputusan administrasi harus selesai sebelum Reviewer mulai memeriksa.

## 10. Status dan data yang terlibat

| Data | Peran |
| --- | --- |
| Pengajuan | Menyimpan pemilik, periode, tahap, data akademik, status pengajuan, status Berkas/Nilai, waktu, dan keputusan administrasi. |
| TopikPenelitian dan VersiTopik | Menyimpan topik dan versi judul atau data topik yang dikaitkan dengan pengajuan dan review. |
| PersyaratanPengajuan dan JenisDokumen | Menentukan dokumen yang berlaku untuk konteks pengajuan. |
| DokumenPengajuan dan Dokumen | Menyimpan metadata, versi dan referensi file proposal serta berkas pengajuan. |
| VerifikasiDataDiri | Memberikan status verifikasi data diri sebagai salah satu prasyarat. |
| PenugasanDosen dan DrafPenugasanDosen | Menyimpan Reviewer dan Pembimbing, termasuk pilihan draf dan status penugasan. |
| ReviewProposal dan RiwayatReview | Menyimpan hasil dan riwayat review beserta versi yang diperiksa. |
| RiwayatStatusPengajuan dan AuditLog | Mencatat perubahan status dan tindakan yang relevan. |
| Notifikasi | Menyampaikan peristiwa tertentu kepada penerima yang berwenang. |

Status pengajuan yang terlibat dalam alur ini meliputi **DRAFT**, **DIAJUKAN**, **ACC**, dan **TIDAK_ACC**. Status pemeriksaan administrasi meliputi **BELUM_DIPERIKSA**, **BELUM_OK**, dan **OK_LENGKAP**. Hasil review meliputi **LAYAK** dan **TIDAK_LAYAK**.

## 11. Contoh ilustratif

Contoh ini bukan data mahasiswa sebenarnya.

1. Mahasiswa A mengisi draf KP dan mengunggah proposal serta persyaratan lain. Enam dokumen data dirinya telah tersedia.
2. Mahasiswa mengirim pengajuan. Sistem mencatat status DIAJUKAN.
3. Secara paralel, Admin memeriksa administrasi dan Kaprodi menugaskan dua Reviewer.
4. Admin meminta perbaikan Nilai. Mahasiswa memperbaiki data dan mengirim ulang. Admin memeriksa kembali lalu menyetujui administrasi.
5. Reviewer pertama memberi LAYAK, sementara Reviewer kedua memberi TIDAK_LAYAK. Mahasiswa mengunggah proposal versi baru.
6. Kedua Reviewer aktif memeriksa versi terbaru dan memberi LAYAK untuk versi tersebut.
7. Sistem memeriksa administrasi, data diri, proposal dan kedua hasil review. Setelah syarat jadwal serta kandidat terpenuhi, Kaprodi menetapkan satu Pembimbing aktif.

## 12. Endpoint utama

| Aktor | Endpoint | Aktivitas |
| --- | --- | --- |
| Mahasiswa | `GET /api/pengajuan/opsi-form` | Membaca opsi dan konfigurasi formulir. |
| Mahasiswa | `POST /api/pengajuan`, `PATCH /api/pengajuan/:id` | Membuat dan mengubah draf. |
| Mahasiswa | `POST /api/pengajuan/:id/dokumen`, `POST /api/pengajuan/:id/kirim` | Mengunggah dokumen dan mengirim pengajuan. |
| Mahasiswa | `PATCH /api/pengajuan/:id/perbaikan`, `POST /api/pengajuan/:id/kirim-perbaikan` | Memperbaiki dan mengirim perbaikan administrasi. |
| Mahasiswa | `GET /api/pengajuan/:id/review`, `POST /api/pengajuan/:id/revisi-proposal` | Membaca hasil dan mengirim revisi proposal. |
| Admin Prodi | `/api/admin-prodi/pengajuan` | Daftar/detail, pemeriksaan Berkas dan Nilai, keputusan, ACC lengkap, serta ACC terpilih. |
| Kaprodi | `/api/kaprodi/akademik/penugasan-reviewer` | Daftar, draf, penetapan dan pengelolaan Reviewer. |
| Reviewer | `/api/reviewer/pengajuan` | Antrean, detail, proposal, riwayat, dan hasil review. |
| Kaprodi | `/api/kaprodi/manajemen-pembimbing` | Jadwal, kuota, draf dan penetapan Pembimbing lintas tahap. |

Endpoint di atas adalah kelompok utama untuk membantu memahami alur. Parameter, snapshot versi, dan validasi rinci mengikuti route serta controller yang berlaku.

## 13. Sumber implementasi dan batas pemeriksaan

- `server/src/services/pengajuan-kp.service.js` dan `server/src/routes/pengajuan-kp.routes.js`.
- `server/src/services/admin-pengajuan-kp.service.js` dan `server/src/routes/admin-pengajuan-kp.routes.js`.
- `server/src/services/penugasan-reviewer.service.js` dan `server/src/services/review-proposal.service.js`.
- `server/src/services/finalisasi-kp.service.js` dan `server/src/routes/kaprodi-workspace.routes.js`.
- `server/src/routes/review-proposal.routes.js`, `server/src/routes/finalisasi-kp.routes.js`, dan `server/prisma/schema.prisma`.
- Halaman Mahasiswa Pengajuan KP, Admin Verifikasi KP, Kaprodi Penugasan Reviewer dan Manajemen Pembimbing, serta Reviewer Proposal.

Dokumen disusun melalui penelusuran kode. Seluruh cabang tidak diuji langsung selama penyusunan. Detail keputusan penolakan, jadwal, kuota, dan persyaratan perlu dibaca bersama konfigurasi dan versi implementasi saat activity diagram digunakan.
