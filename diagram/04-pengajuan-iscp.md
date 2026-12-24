# Activity Diagram — Pengajuan Information Systems Capstone Project (ISCP)

## 1. Identitas dan batas proses

| Aspek | Keterangan |
| --- | --- |
| Proses | Pengajuan reguler ISCP dari pemeriksaan kelayakan sampai Pembimbing resmi tersedia. |
| Pemicu | Mahasiswa membuka Pengajuan ISCP. |
| Aktor | Mahasiswa, Admin Prodi, Kaprodi, Dosen Reviewer, dan Sistem SIPKITA. |
| Hasil utama | Pengajuan memenuhi prasyarat, administrasi disetujui, proposal terkini dinyatakan layak oleh seluruh Reviewer aktif, dan satu Pembimbing aktif yang valid tersedia. |
| Hasil alternatif | Prasyarat, jadwal atau konfigurasi belum siap; draf belum lengkap; administrasi perlu perbaikan atau tidak disetujui; proposal perlu revisi; pewarisan tertunda atau perlu penetapan manual. |
| Cakupan | Pengajuan reguler ISCP jalur BARU dan LANJUT. Bimbingan dan perpanjangan dijelaskan dalam proses terpisah. |

Dokumen ini disusun dari kode yang ditelusuri pada 21 Desember 2026. Untuk activity diagram UML, gunakan swimlane **Mahasiswa**, **Admin Prodi**, **Kaprodi**, **Dosen Reviewer**, dan **Sistem SIPKITA**.

Dalam implementasi saat ini, **ACC pada status pengajuan adalah keputusan administrasi Admin Prodi**. Kesiapan bimbingan juga bergantung pada review proposal terkini, prasyarat KP, serta Pembimbing yang sah. Sistem mengevaluasi dan dapat melakukan pewarisan Pembimbing otomatis ketika pemicu dan seluruh syaratnya terpenuhi.

## 2. Aktor dan tanggung jawab

| Aktor | Aktivitas |
| --- | --- |
| Mahasiswa | Memeriksa kelayakan ISCP, memilih periode dan jalur topik, menyimpan draf, mengunggah proposal dan dokumen, mengirim pengajuan, serta melakukan perbaikan atau revisi yang diminta. |
| Admin Prodi | Memeriksa dokumen dan nilai, meminta perbaikan, menyetujui atau menolak administrasi, serta menggunakan ACC terpilih bila syaratnya terpenuhi. |
| Kaprodi | Menugaskan dan mengelola Reviewer, memantau kesiapan finalisasi, mengulang pewarisan jika tersedia, serta menetapkan atau mengganti Pembimbing sesuai opsi dan syarat server. |
| Dosen Reviewer | Memeriksa proposal yang ditugaskan dan memberi hasil LAYAK atau TIDAK_LAYAK beserta catatan sesuai ketentuan. |
| Sistem SIPKITA | Memeriksa kepemilikan, prasyarat, jadwal, persyaratan, versi dan hasil pemeriksaan; menyimpan riwayat; menghitung kesiapan; serta mencoba pewarisan Pembimbing. |

Administrasi dan review proposal dapat berjalan paralel setelah pengajuan dikirim dan Reviewer ditugaskan. Gunakan **fork** setelah pengiriman dan **join** pada evaluasi kesiapan, dengan memperhatikan bahwa pemeriksaan kesiapan dapat terjadi setiap kali ada perubahan yang relevan.

## 3. Kondisi awal dan hasil akhir

### Kondisi awal

1. Mahasiswa telah login dan mempunyai profil aktif.
2. Penyelesaian KP memenuhi pemeriksaan prasyarat sistem, termasuk bukti ACC penyelesaian yang valid pada pengajuan sumber.
3. Periode, tahap ISCP, jadwal pengajuan reguler dan persyaratan untuk jalur yang dipilih tersedia sesuai konfigurasi.
4. Sistem memeriksa kesempatan pengajuan dan pengajuan lain yang bertentangan pada konteks periode dan tahap.
5. Untuk LANJUT, topik dan versi topik resmi KP yang akan dijadikan sumber harus tersedia dan sah.

### Hasil akhir

- **Berhasil** — administrasi ACC, Berkas dan Nilai memenuhi syarat, data diri terverifikasi, dokumen dan topik valid, review Reviewer aktif selesai dengan LAYAK pada versi terkini, dan satu Pembimbing aktif valid telah diwariskan atau ditetapkan.
- **Tertunda** — draf, administrasi, review, jadwal disposisi, atau penetapan Pembimbing masih belum memenuhi syarat.
- **Tidak disetujui** — keputusan administrasi TIDAK_ACC dicatat. Kesempatan pengajuan baru tetap diperiksa oleh aturan percobaan dan jadwal yang berlaku.

Pembimbing aktif yang valid dan kesiapan akademik menjadi dasar akses bimbingan ISCP. ACC penyelesaian ISCP dilakukan kemudian oleh Pembimbing pada proses bimbingan dan penyelesaian.

## 4. Pilihan jalur topik

| Jalur | Aktivitas pada pembuatan pengajuan |
| --- | --- |
| BARU | Mahasiswa mengajukan topik baru. Sistem membuat topik dan versi topik untuk pengajuan ISCP. |
| LANJUT | Sistem menggunakan topik resmi KP sebagai sumber. Data dapat menjadi isian awal, tema mengikuti sumber, dan sistem membuat versi topik baru untuk pengajuan ISCP. |

Kedua jalur reguler membutuhkan proposal ISCP baru dalam format PDF dan menjalani review. Persyaratan lain mengikuti konfigurasi periode dan pilihan topik, termasuk pemakaian ulang dokumen bila aturan dan sumber yang sah tersedia.

## 5. Alur utama pengajuan sampai Pembimbing tersedia

| No. | Swimlane | Aktivitas | Hasil |
| --- | --- | --- | --- |
| 1 | Mahasiswa | Membuka Pengajuan ISCP dan memeriksa kelayakan, periode, jadwal, serta persyaratan. | Sistem menampilkan pilihan yang tersedia dan alasan bila belum memenuhi syarat. |
| 2 | Sistem | Memeriksa profil, penyelesaian KP, periode, jadwal, konfigurasi dan kesempatan pengajuan. | Mahasiswa dapat melanjutkan jika konteksnya memenuhi syarat. |
| 3 | Mahasiswa | Memilih jalur BARU atau LANJUT, mengisi topik dan data akademik, lalu menyimpan draf. | Sistem memvalidasi konteks dan membuat pengajuan DRAFT, hubungan prasyarat KP, topik, dan versi topik. |
| 4 | Mahasiswa | Mengunggah proposal ISCP dan melengkapi persyaratan lain sesuai konfigurasi. | Dokumen disimpan dan versi terkini dicatat. |
| 5 | Mahasiswa | Mengirim pengajuan setelah melengkapi formulir dan persyaratan. | Sistem memeriksa ulang prasyarat dan konteks. |
| 6 | Sistem | Mengubah DRAFT menjadi DIAJUKAN. | Waktu server dan riwayat status dicatat dalam transaksi. |
| 7A | Admin Prodi | Membuka pengajuan dan memeriksa dokumen Berkas serta Nilai. | Kategori dan dokumen dapat dinyatakan lengkap atau perlu perbaikan. |
| 7B | Kaprodi | Memilih dan menetapkan satu atau lebih Reviewer. | Reviewer aktif dapat memeriksa proposal sesuai jadwal dan kewenangan. |
| 8B | Reviewer | Memeriksa proposal dan menyimpan hasil untuk versi terkini. | Hasil LAYAK atau TIDAK_LAYAK dan riwayat tercatat. |
| 9A | Mahasiswa dan Admin | Jika administrasi memerlukan perbaikan, mahasiswa mengirim koreksi lalu Admin memeriksa kembali. | Kategori kembali dalam proses pemeriksaan. |
| 9B | Mahasiswa dan Reviewer | Jika proposal perlu revisi, mahasiswa mengirim versi terbaru dan Reviewer memeriksa kembali. | Hasil review untuk versi terkini menjadi dasar kesiapan. |
| 10A | Admin Prodi | Mengambil keputusan administrasi ACC atau TIDAK_ACC setelah pemeriksaan yang diperlukan. | Keputusan dan riwayat dicatat. |
| 11 | Sistem | Menghitung ulang kesiapan finalisasi saat perubahan yang relevan diproses. | Sistem memeriksa administrasi, data diri, KP, dokumen, review, dan kondisi pengajuan. |
| 12 | Sistem | Jika siap, memeriksa kelayakan Pembimbing sumber dari KP dan kondisi disposisi. | Jika warisan sah dan semua syarat terpenuhi, sistem dapat menetapkan Pembimbing WARISAN. |
| 13 | Kaprodi | Meninjau alasan tertunda, mengulang pewarisan, atau menetapkan Pembimbing secara manual jika sistem menyatakan opsi tersebut tersedia. | Satu penugasan Pembimbing aktif valid tersedia. |
| 14 | Sistem | Menyajikan status finalisasi dan Pembimbing. | Proses pengajuan mencapai hasil utama dan bimbingan dapat dibuka sesuai ketentuan. |

## 6. Percabangan dan keputusan

### D1 — Prasyarat KP terpenuhi?

- **Ya** — mahasiswa dapat melanjutkan ke pemilihan periode dan jalur, dengan pemeriksaan konfigurasi dan jadwal.
- **Belum** — pengajuan ISCP belum dapat dibuat atau dikirim melalui alur reguler.
- **Referensi atau bukti penyelesaian tidak konsisten** — server menolak proses dan mengembalikan alasan. Jangan menggambar ACC pengajuan KP sebagai satu-satunya syarat penyelesaian KP.

### D2 — Pilihan jalur BARU atau LANJUT?

- **BARU** — sistem membuat topik baru.
- **LANJUT** — sistem menggunakan topik KP yang sah, mempertahankan hubungan ke pengajuan prasyarat, dan membuat versi topik baru. Tema mengikuti sumber KP.
- **Sumber topik LANJUT tidak tersedia atau tidak sesuai** — pembuatan draf ditolak.
- **Konfigurasi proposal untuk jalur belum tersedia** — jalur terkait belum siap digunakan.

### D3 — Draf dan persyaratan siap dikirim?

- **Ya** — sistem memeriksa ulang prasyarat KP, konteks periode/jadwal, data topik, proposal baru dan dokumen wajib, lalu mengirim.
- **Tidak** — pengiriman ditolak dan mahasiswa melengkapi bagian yang kurang.
- **Sudah DIAJUKAN dengan catatan pengiriman yang sah** — permintaan ulang dapat memberikan hasil idempoten.
- **Ada konflik pengajuan aktif atau konteks berubah** — sistem menolak permintaan dan memberikan alasan.

### D4 — Apa hasil pemeriksaan Admin?

- **Berkas atau Nilai belum memenuhi** — Admin menetapkan BELUM_OK dan memberi arahan perbaikan sesuai validasi. Mahasiswa memperbaiki dan mengirim kategori terkait.
- **Kategori memenuhi** — Admin menetapkan OK_LENGKAP. Dokumen yang diwajibkan harus diperiksa sesuai aturan Berkas.
- **Kedua kategori dan prasyarat administrasi memenuhi** — Admin dapat memberi keputusan ACC.
- **Ditolak** — Admin memberi keputusan TIDAK_ACC beserta alasan yang diwajibkan. Pengajuan tersebut tidak siap untuk penetapan Pembimbing.
- **Snapshot atau dokumen berubah** — server menolak keputusan dengan konflik. Admin memuat ulang sebelum memeriksa lagi.
- **ACC terpilih** — aksi untuk beberapa pengajuan mengikuti validasi dan transaksi layanan yang berlaku.

Setelah ACC, pemeriksaan ulang Berkas pada dokumen yang berubah dimungkinkan pada kondisi tertentu selama pengajuan masih dapat diedit menurut aturan server. Gambarkan sebagai cabang pemeriksaan ulang jika diperlukan pada diagram rinci.

### D5 — Apa hasil review?

- **LAYAK** — hasil dicatat untuk proposal dan versi topik yang diperiksa.
- **TIDAK_LAYAK** — mahasiswa dapat mengirim proposal revisi apabila syarat revisi terpenuhi.
- **Belum selesai** — finalisasi menunggu hasil.
- **Beberapa Reviewer aktif** — seluruh Reviewer aktif harus memberi LAYAK pada proposal dan versi topik terkini.
- **Proposal atau topik berubah** — hasil versi lama tetap berada dalam riwayat. Sistem mengevaluasi hasil yang sesuai dengan versi terkini.
- **Jadwal review tidak terbuka, penugasan tidak aktif, atau role tidak berwenang** — tindakan Reviewer ditolak.
- **Pembimbing aktif sudah ditetapkan atau pengajuan telah terkunci** — review dan revisi awal dibatasi sesuai aturan layanan.

### D6 — Finalisasi dan penetapan Pembimbing siap?

Sistem mengevaluasi antara lain:

1. Mahasiswa dan akun aktif, tahap dan topik valid.
2. Pengajuan telah DIAJUKAN dan memiliki keputusan administrasi ACC yang tercatat.
3. Bukti penyelesaian KP konsisten.
4. Data diri TERVERIFIKASI dan pemeriksaan Berkas serta Nilai OK_LENGKAP.
5. Dokumen yang diwajibkan dan dokumen yang dipakai memenuhi pemeriksaan, serta proposal/topik terkini tersedia.
6. Minimal satu Reviewer aktif dan seluruh Reviewer aktif LAYAK untuk versi terkini.
7. Pengajuan belum ditutup atau diselesaikan.

Jika syarat belum terpenuhi, status kesiapan adalah **BELUM_SIAP** beserta alasan. Kesiapan ini terpisah dari status ACC administrasi.

### D7 — Pembimbing KP dapat diwariskan?

- **Sumber sah dan dosen masih memenuhi syarat** — status dapat menjadi **SIAP_DIWARISKAN**. Sistem dapat membuat penugasan WARISAN saat evaluasi dipicu dan jadwal disposisi serta periode memungkinkan.
- **Jadwal disposisi belum terbuka atau periode belum memungkinkan** — pewarisan tertunda. Kaprodi dapat meninjau status dan menggunakan ulang pewarisan ketika kondisi mengizinkan.
- **Ada draf Pembimbing Kaprodi yang belum dipublikasikan** — pewarisan otomatis dapat tertunda untuk menjaga pilihan yang sedang disusun.
- **Pembimbing sumber tidak eligible** — sistem dapat menampilkan **PERLU_PENETAPAN_MANUAL** setelah syarat akademik lain terpenuhi. Kaprodi memilih kandidat sesuai opsi yang disediakan.
- **Sumber tidak ditemukan atau ambigu dan mengakibatkan prasyarat tidak konsisten** — kesiapan dapat tetap **BELUM_SIAP**. Gunakan alasan dari server dan selesaikan sumber masalah sebelum penetapan.
- **Sudah ada Pembimbing aktif** — status **SUDAH_DITETAPKAN**. Validitas penugasan tetap diperiksa.

Pewarisan yang sah tidak memerlukan atau dibatasi kuota manual tahap tujuan, tetapi tetap tercatat sebagai pemakaian. Penetapan manual mengikuti pemeriksaan kuota, kandidat, jadwal, periode, dan kewenangan yang berlaku.

## 7. Perbaikan administrasi dan revisi proposal

### Perbaikan administrasi

1. Admin memeriksa dokumen atau nilai dan mencatat kategori BELUM_OK serta catatan.
2. Mahasiswa membaca arahan, memperbaiki data atau berkas yang diizinkan, lalu mengirim kategori perbaikan.
3. Sistem memeriksa status, versi, dan kelengkapan yang relevan, lalu mencatat perubahan.
4. Admin membuka data terbaru dan memeriksa kembali. Hasil administrasi dan kesiapan dievaluasi ulang sesuai pemicu layanan.

### Revisi proposal Reviewer

1. Reviewer aktif memberi TIDAK_LAYAK pada proposal terkini dengan catatan yang diwajibkan.
2. Mahasiswa mengunggah dan mengirim proposal revisi melalui alur ISCP.
3. Sistem memeriksa kepemilikan, versi, status, persyaratan, dan penguncian. Proposal baru menjadi versi terkini dan riwayat lama dipertahankan.
4. Reviewer aktif memeriksa versi terbaru. Seluruh hasil yang dibutuhkan untuk versi terkini harus LAYAK sebelum finalisasi siap.

## 8. Rancangan activity diagram

Diagram ini menunjukkan pemisahan dua cabang kerja. Saat menggambar UML, gunakan fork/join dan swimlane agar pekerjaan Admin dan Reviewer tidak terlihat harus berurutan.

```mermaid
flowchart TD
    A([Mulai]) --> B[Mahasiswa membuka Pengajuan ISCP]
    B --> C{Penyelesaian KP dan konteks memenuhi?}
    C -->|Tidak| D[Tampilkan alasan kelayakan]
    D --> E([Berhenti sementara])
    C -->|Ya| F{Pilih jalur topik}
    F -->|BARU| G[Buat topik baru]
    F -->|LANJUT| H[Gunakan sumber topik KP dan buat versi baru]
    G --> I[Isi dan simpan draf]
    H --> I
    I --> J[Unggah proposal dan persyaratan]
    J --> K{Lengkap dan boleh dikirim?}
    K -->|Tidak| I
    K -->|Ya| L[Sistem mencatat DIAJUKAN]
    L --> M{{Mulai proses paralel}}
    M --> N[Admin memeriksa Berkas dan Nilai]
    M --> O[Kaprodi menugaskan Reviewer]
    N --> P{Keputusan administrasi}
    P -->|Perbaikan| Q[Mahasiswa memperbaiki dan mengirim ulang]
    Q --> N
    P -->|TIDAK ACC| R([Pengajuan tidak disetujui])
    P -->|ACC| S[Administrasi disetujui]
    O --> T[Reviewer memeriksa proposal terkini]
    T --> U{Seluruh Reviewer LAYAK?}
    U -->|Perlu revisi| V[Mahasiswa mengirim proposal versi baru]
    V --> T
    U -->|Belum selesai| T
    U -->|Ya| W[Review terkini selesai]
    S --> X{{Evaluasi kesiapan finalisasi}}
    W --> X
    X --> Y{Syarat finalisasi terpenuhi?}
    Y -->|Belum| Z[Tampilkan alasan dan tunggu pemenuhan]
    Z --> Y
    Y -->|Ya| AA{Pembimbing KP layak diwariskan?}
    AA -->|Ya dan disposisi terbuka| AB[Sistem menetapkan Pembimbing warisan]
    AA -->|Ya tetapi tertunda| AC[Tunggu jadwal atau penyelesaian draf]
    AC --> AA
    AA -->|Perlu penetapan manual| AD[Kaprodi menetapkan kandidat yang memenuhi syarat]
    AB --> AE[Sistem mencatat Pembimbing aktif]
    AD --> AE
    AE --> AF([Selesai])
```

Untuk UML final, jelaskan bahwa evaluasi ulang terjadi pada pemicu perubahan terkait dan melalui aksi Kaprodi yang tersedia. Cabang penolakan harus menangani penghentian aktivitas paralel sesuai status pengajuan. Diagram ini tidak menyatakan bahwa Kaprodi membuat keputusan ACC administrasi terpisah.

## 9. Penempatan swimlane

| Swimlane | Aktivitas |
| --- | --- |
| Mahasiswa | Memeriksa kelayakan, memilih jalur, mengisi draf, mengunggah, mengirim, memperbaiki administrasi, dan merevisi proposal. |
| Admin Prodi | Memeriksa Berkas dan Nilai, memberi catatan, memeriksa ulang, serta memutuskan administrasi. |
| Kaprodi | Menugaskan Reviewer, mengatur atau memantau disposisi, mengulang pewarisan, dan menetapkan atau mengganti Pembimbing sesuai opsi. |
| Dosen Reviewer | Membaca proposal dan menyimpan hasil review pada versi terkini. |
| Sistem SIPKITA | Memeriksa prasyarat, status, izin, jadwal dan versi; menyimpan riwayat; menghitung kesiapan; serta melakukan pewarisan yang memenuhi syarat. |

## 10. Status dan data yang terlibat

| Data | Peran |
| --- | --- |
| Pengajuan | Menyimpan tahap, periode, jalur BARU/LANJUT, status, hasil administrasi dan hubungan ke pengajuan prasyarat KP. |
| PenyelesaianTahap dan AturanPenyelesaianTahap | Menjadi bagian pemeriksaan bukti penyelesaian KP. |
| TopikPenelitian dan VersiTopik | Menyimpan topik baru atau sumber LANJUT dan versi topik ISCP. |
| JenisDokumen, PersyaratanPengajuan, DokumenPengajuan dan Dokumen | Menentukan dan menyimpan persyaratan serta versi berkas yang digunakan. |
| VerifikasiDataDiri | Menyediakan status verifikasi data diri untuk kesiapan administrasi dan finalisasi. |
| PenugasanDosen dan DrafPenugasanDosen | Menyimpan Reviewer, Pembimbing, sumber WARISAN atau KAPRODI, serta draf penugasan. |
| ReviewProposal dan RiwayatReview | Menyimpan keputusan Reviewer yang terkait proposal dan versi topik. |
| RiwayatStatusPengajuan dan AuditLog | Menyimpan riwayat status serta tindakan yang relevan. |

Status pengajuan meliputi **DRAFT**, **DIAJUKAN**, **ACC**, dan **TIDAK_ACC**. Kategori administrasi menggunakan **BELUM_DIPERIKSA**, **BELUM_OK**, dan **OK_LENGKAP**. Hasil review menggunakan **LAYAK** dan **TIDAK_LAYAK**. Status kesiapan Pembimbing meliputi **BELUM_SIAP**, **SIAP_DIWARISKAN**, **PERLU_PENETAPAN_MANUAL**, dan **SUDAH_DITETAPKAN**.

## 11. Contoh ilustratif

Contoh berikut bukan data mahasiswa sebenarnya.

1. Mahasiswa A telah memiliki bukti penyelesaian KP yang valid dan memilih jalur LANJUT ISCP.
2. Sistem mengambil topik KP sebagai sumber dan membuat versi topik ISCP. Mahasiswa mengunggah proposal ISCP baru dan mengirim draf.
3. Admin memeriksa Berkas dan Nilai. Secara paralel Kaprodi menugaskan dua Reviewer.
4. Salah satu Reviewer meminta revisi. Mahasiswa mengunggah proposal versi baru dan kedua Reviewer aktif memberi LAYAK pada versi terkini.
5. Admin memberi ACC administrasi setelah dokumen, data akademik dan prasyaratnya memenuhi syarat.
6. Sistem mengevaluasi kesiapan. Jika Pembimbing KP yang sah masih eligible dan jadwal disposisi terbuka, sistem membuat penugasan WARISAN. Jika kondisi pewarisan tertunda, status dan alasannya tetap dapat ditinjau Kaprodi.

## 12. Endpoint utama

| Aktor | Kelompok endpoint | Aktivitas |
| --- | --- | --- |
| Mahasiswa | `/api/mahasiswa/kelayakan-iscp` | Membaca kelayakan dan opsi konteks pengajuan. |
| Mahasiswa | `/api/mahasiswa/pengajuan-iscp` | Membuat dan mengubah draf, mengunggah dokumen, mengirim, membaca riwayat, dan mengirim revisi. |
| Admin Prodi | `/api/admin-prodi/pengajuan-iscp` | Daftar, detail, pemeriksaan Berkas/Nilai dan keputusan administrasi. |
| Kaprodi | `/api/kaprodi/akademik/penugasan-reviewer` | Penugasan dan pengelolaan Reviewer lintas tahap. |
| Reviewer | `/api/reviewer/pengajuan` | Antrean, detail, file proposal, riwayat dan review dengan parameter tahap ISCP. |
| Kaprodi | `/api/kaprodi/manajemen-pembimbing` | Kesiapan, jadwal, kandidat, draf, penetapan, penggantian dan ulang pewarisan Pembimbing. |

Endpoint dan parameter rinci mengikuti route serta controller yang berlaku.

## 13. Sumber dan batas pemeriksaan

- `server/src/routes/pengajuan-iscp.routes.js`, `server/src/routes/admin-pengajuan-iscp.routes.js`, `server/src/routes/review-proposal.routes.js`, dan `server/src/routes/kaprodi-workspace.routes.js`.
- `server/src/services/iscp-policy.service.js`, `pengajuan-iscp.service.js`, `admin-pengajuan-iscp.service.js`, dan `finalisasi-iscp.service.js`.
- `server/src/services/shared/pengajuan-reguler-context.service.js`, `pengajuan-reguler-core.service.js`, `pengajuan-reguler-documents.service.js`, `admin-pengajuan-core.service.js`, `finalisasi-readiness-core.service.js`, dan `supervisor-inheritance.service.js`.
- `server/src/services/review-proposal.service.js`, `penugasan-reviewer.service.js`, `konfigurasi-akademik.service.js`, serta `server/prisma/schema.prisma`.

Dokumen disusun melalui penelusuran kode. Seluruh cabang tidak diuji langsung selama penyusunannya. Konfigurasi jadwal dan persyaratan aktual tetap menentukan pilihan yang tersedia pada saat proses dijalankan.
