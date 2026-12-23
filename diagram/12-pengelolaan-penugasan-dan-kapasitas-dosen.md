# Activity Diagram — Pengelolaan Penugasan dan Kapasitas Dosen

## 1. Identitas dan batas proses

| Aspek | Keterangan |
| --- | --- |
| Proses | Pengelolaan penugasan Reviewer dan Pembimbing pada pengajuan KP, ISCP dan TA. |
| Tujuan | Membantu Kaprodi menyiapkan jadwal, memantau beban, menetapkan dosen yang memenuhi syarat, serta menjaga riwayat penugasan. |
| Pemicu | Kaprodi membuka menu **Penugasan Reviewer** atau **Manajemen Pembimbing** dan memilih tahap. |
| Aktor utama | Kaprodi dan Sistem SIPKITA. |
| Aktor terkait | Admin Prodi, Mahasiswa, Dosen Reviewer dan Dosen Pembimbing. |
| Hasil utama | Satu atau lebih Reviewer aktif ditetapkan pada pengajuan yang memenuhi syarat, atau satu Pembimbing aktif tersedia melalui penetapan/penggantian/pewarisan yang sah. |
| Hasil alternatif | Draf belum dipublikasikan, konfigurasi atau jadwal belum siap, kapasitas manual tidak mencukupi, pewarisan tertunda, atau tindakan ditolak karena perubahan kondisi dan aturan proses. |
| Batas | Dokumen berfokus pada penugasan dan kapasitas; pemeriksaan administrasi, pelaksanaan review, bimbingan dan ACC penyelesaian merupakan proses terkait yang didokumentasikan terpisah. |

Dokumen disusun berdasarkan penelusuran kode pada 21 Desember 2026. Diagram utama disarankan memakai swimlane **Kaprodi** dan **Sistem SIPKITA**. Tambahkan swimlane aktor terkait hanya jika hendak menggambarkan aktivitas mereka di luar batas penugasan.

**Perbedaan utama:** kapasitas Reviewer ditampilkan sebagai **beban penugasan**, tanpa pengaturan batas kuota Reviewer. Untuk Pembimbing tersedia pengaturan **kuota per periode** dan cakupan. Ketersediaan role tidak otomatis membuat penugasan pada pengajuan tertentu.

## 2. Aktor dan tanggung jawab

| Aktor | Tanggung jawab dalam atau terkait proses |
| --- | --- |
| Kaprodi | Memilih tahap/periode, memantau antrean dan beban, mengatur jadwal review/disposisi dan kuota Pembimbing, menyusun draf, menetapkan, mengganti, menonaktifkan Reviewer, serta menindaklanjuti pewarisan Pembimbing sesuai opsi yang tersedia. |
| Sistem SIPKITA | Memeriksa role, cakupan, kondisi pengajuan, versi proposal, kandidat, jadwal, kuota dan status penugasan; menjaga transaksi, riwayat, audit, dan kondisi terbaru saat penyimpanan. |
| Admin Prodi | Aktor terkait: mengelola data dasar, role dosen, periode dan pemeriksaan administratif. Bukan pelaku penetapan Reviewer/Pembimbing pada menu Kaprodi. |
| Dosen Reviewer | Aktor terkait: memeriksa proposal setelah memiliki role dan penugasan aktif serta memenuhi syarat review. |
| Dosen Pembimbing | Aktor terkait: membimbing mahasiswa setelah penugasan resmi tersedia. |
| Mahasiswa | Aktor terkait: mengirim pengajuan, memenuhi syarat dan dapat merevisi proposal apabila diperlukan. |

## 3. Kondisi awal dan hasil

### Kondisi awal

1. Kaprodi telah login dengan role **KAPRODI** dan cakupan Prodi dapat ditentukan.
2. Tahap akademik dan konfigurasi yang diperlukan tersedia. Pada workspace ISCP/TA, kesiapan modul juga bergantung pada konfigurasi jenis proposal tahap yang valid.
3. Periode, data pengajuan dan dosen kandidat sudah tersedia sesuai tindakan yang akan dilakukan.
4. Pengajuan reguler telah dikirim sebelum masuk proses penugasan. Pemeriksaan administrasi dan review dapat berjalan paralel; kelayakan Pembimbing diperiksa kembali ketika akan ditetapkan.

### Kemungkinan hasil

- **Reviewer ditetapkan:** penugasan aktif tersimpan; satu pengajuan dapat memiliki lebih dari satu Reviewer.
- **Pembimbing tersedia:** satu Pembimbing aktif yang sah ditetapkan manual atau melalui pewarisan yang memenuhi syarat.
- **Masih menunggu:** pengajuan belum siap, draf belum diterbitkan, jadwal/semester belum memungkinkan, atau pewarisan tertunda.
- **Ditolak:** kandidat, role, status, versi, jadwal, kuota atau pemeriksaan lain tidak memenuhi syarat; perubahan yang gagal tidak diterapkan.
- **Penugasan diubah:** penugasan lama menjadi nonaktif dan riwayat dipertahankan sesuai tindakan yang diizinkan.

## 4. Dua alur dan konteks jadwal

| Aspek | Penugasan Reviewer | Manajemen Pembimbing |
| --- | --- | --- |
| Tujuan | Menugaskan dosen untuk memeriksa proposal. | Menetapkan dosen yang membimbing pengerjaan tahap. |
| Jumlah per pengajuan | Dapat lebih dari satu Reviewer aktif. | Maksimal satu Pembimbing aktif. |
| Kapasitas | Memantau jumlah penugasan Reviewer aktif dan detailnya; tidak menetapkan kuota Reviewer. | Mengelola dan memantau kuota/beban per dosen dan periode. |
| Jadwal yang dikelola Kaprodi | Jadwal review proposal per periode dan tahap. Jadwal ini digunakan pada pelaksanaan review. | Jadwal disposisi Pembimbing per periode dan tahap. Penetapan/publikasi yang memerlukannya diperiksa terhadap jadwal ini. |
| Draf | Pilihan Reviewer dapat disimpan sebagai draf sebelum ditetapkan. | Pilihan Pembimbing dapat disimpan sebagai draf sebelum ditetapkan. |
| Hasil akademik | Reviewer memberi hasil review; itu bukan ACC penyelesaian tahap. | Penetapan Pembimbing bukan ACC penyelesaian; keputusan penyelesaian dilakukan dalam proses bimbingan. |

Jadwal review dan disposisi bersifat terpisah dari jadwal pengajuan reguler/perpanjangan yang dikelola Admin Prodi. Jangan menggambar pembukaan jadwal review sebagai syarat umum penyimpanan draf atau penetapan Reviewer: kode penugasan dan kode pelaksanaan review melakukan pemeriksaan yang berbeda.

## 5. Alur utama dari pengajuan sampai penugasan

| No. | Swimlane | Aktivitas | Hasil atau percabangan |
| --- | --- | --- | --- |
| 1 | Kaprodi | Login, membuka menu penugasan dan memilih KP, ISCP atau TA. | Sistem memuat data sesuai akses dan konfigurasi tahap. |
| 2 | Sistem | Memeriksa role, cakupan, ketersediaan fitur dan menampilkan daftar, status, ringkasan atau detail yang tersedia. | Jika modul/tahap tidak tersedia, sistem menyampaikan kondisi tersebut. |
| 3 | Kaprodi | Meninjau jadwal dan beban Reviewer atau kuota Pembimbing sesuai menu; mengubah konfigurasi yang diperlukan. | Jadwal/kuota tersimpan setelah validasi. |
| 4 | Kaprodi | Memilih pengajuan dan melihat kesiapan, proposal, dosen kandidat dan penugasan yang ada. | Sistem menyediakan opsi sesuai keadaan terkini. |
| 5 | Kaprodi | Menyusun draf atau memilih tindakan penetapan yang didukung. | Draf belum menjadi penugasan resmi; tindakan langsung tetap diperiksa server. |
| 6 | Sistem | Memeriksa status, kandidat, versi/snapshot dan aturan khusus tindakan. | Bila kondisi berubah atau tidak siap, tindakan ditolak dan data perlu ditinjau kembali. |
| 7 | Sistem | Menetapkan penugasan atau memproses pewarisan yang memenuhi syarat. | Status aktif dan riwayat tersimpan; hasil dapat dipakai proses terkait. |
| 8 | Kaprodi | Bila diperlukan dan diperbolehkan, menonaktifkan/mengganti Reviewer atau mengganti Pembimbing. | Sistem memvalidasi ulang dan mempertahankan riwayat lama. |
| 9 | Kaprodi | Melanjutkan pengelolaan pengajuan lain atau selesai. | Proses selesai. |

Tahap 5–7 bukan berarti semua Pembimbing selalu dipilih manual. Untuk ISCP dan TA, sistem dapat mencoba pewarisan otomatis setelah prasyarat dan kondisi terkait terpenuhi.

## 6. Rincian proses dan percabangan

### A. Menyiapkan jadwal review dan disposisi

1. Kaprodi memilih tahap serta periode pada menu terkait.
2. Kaprodi melihat jadwal review proposal atau jadwal disposisi Pembimbing, lalu mengisi tanggal buka, tanggal tutup dan status.
3. Sistem memeriksa periode, tahap aktif, jenis jadwal dan urutan waktu. Waktu ditampilkan menggunakan WIB.
4. **Input atau referensi tidak valid:** sistem menolak. **Valid:** sistem membuat atau memperbarui jadwal pada kombinasi periode, tahap dan proses.
5. Jadwal review digunakan untuk ketersediaan kegiatan review. Untuk penetapan Pembimbing yang memerlukan disposisi, jadwal disposisi harus terbuka. Konteks periode dan syarat lain tetap diperiksa terpisah.

### B. Memantau beban Reviewer

1. Kaprodi membuka informasi beban Reviewer dan memilih periode serta cakupan KP, ISCP, TA atau GABUNGAN.
2. Sistem menampilkan kandidat Reviewer aktif dan jumlah penugasan Reviewer **aktif** pada cakupan tersebut.
3. Kaprodi dapat membuka detail dosen untuk melihat daftar penugasan terkait dan mencari mahasiswa.
4. Informasi ini membantu pemerataan beban; sistem tidak menyediakan penetapan batas kuota Reviewer pada proses ini.

### C. Mengatur dan memantau kuota Pembimbing

1. Kaprodi membuka kuota bimbingan, memilih periode dan cakupan **KP**, **ISCP**, **TA**, atau **GABUNGAN**, kemudian mencari dosen.
2. Sistem memeriksa periode dan, untuk cakupan tahap tertentu, memastikan tahap tersedia dan aktif. Hanya kandidat Pembimbing yang memenuhi syarat yang ditampilkan atau dapat diatur.
3. Sistem menampilkan batas, pemakaian dan sisa serta rincian beban menurut penugasan **manual**, **warisan**, dan **reservasi** yang dihitung layanan. Detail daftar bimbingan menunjukkan penugasan aktif; angka pemakaian semester juga memperhitungkan riwayat dan reservasi sesuai aturan perhitungan sehingga tidak harus sama dengan jumlah baris aktif.
4. Kaprodi menyimpan batas untuk dosen dan periode yang dipilih. Sistem memvalidasi kandidat dan cakupan lalu mencatat perubahan.
5. **Berpindah dari GABUNGAN ke cakupan khusus atau sebaliknya:** konfigurasi cakupan yang bertentangan pada dosen dan periode yang sama diganti oleh layanan. Ketika memilih GABUNGAN, cakupan khusus yang bertentangan dihapus; ketika memilih cakupan khusus, konfigurasi GABUNGAN yang bertentangan dihapus.
6. Pada penetapan manual, sistem menghitung pemakaian yang relevan dan memeriksa apakah kapasitas mencukupi; bila tidak ada kuota yang sesuai, batas efektif penetapan manual diperlakukan nol. Penetapan juga memerlukan periode penerimaan aktif dan sedang berjalan sesuai pemeriksaan layanan.

Beban semester menghitung pengajuan sekali per dosen, termasuk penugasan yang telah selesai atau historis dan reservasi yang memenuhi kriteria. Pewarisan yang sah tetap masuk sebagai pemakaian meskipun pembentukan penugasan warisannya tidak dibatasi kuota manual tahap tujuan.

### D. Menyusun dan menetapkan Reviewer

1. Kaprodi memilih tahap lalu membuka daftar/detail pengajuan yang sudah dikirim; Kaprodi dapat melihat proposal yang tersedia serta Reviewer aktif dan kandidat.
2. Sistem memeriksa cakupan, status pengajuan yang dapat ditugaskan, kesiapan konfigurasi tahap, kandidat dengan role REVIEWER, akun dan profil aktif, serta penguncian setelah finalisasi. Ketersediaan proposal terkini diperiksa pada operasi yang memerlukannya.
3. Kaprodi dapat menyusun pilihan satu atau lebih Reviewer sebagai **draf** untuk sebuah pengajuan. Draf tidak otomatis menjadi penugasan aktif.
4. Saat menyimpan draf, sistem memeriksa kondisi dan snapshot terbaru. Jika tidak cocok karena perubahan bersamaan, sistem menolak dan Kaprodi perlu memuat ulang.
5. Kaprodi menetapkan satu draf atau memilih beberapa draf untuk dipublikasikan. Sistem memeriksa ulang semua item, kandidat, proposal dan snapshot dalam satu transaksi.
6. **Ada satu item gagal:** publikasi pilihan tersebut digagalkan seluruhnya dan alasan terkait dikembalikan. **Semua valid:** perbedaan pilihan draf dan Reviewer aktif diterapkan, draf yang diterbitkan dibersihkan, dan hasil ditampilkan.
7. Jika publikasi mengakhiri atau mengganti Reviewer aktif, alasan perubahan diperlukan. Penugasan lama tidak dihapus; statusnya menjadi nonaktif dan audit disimpan.

Layanan juga mendukung penetapan langsung: satu proposal kepada beberapa Reviewer, atau beberapa proposal kepada satu Reviewer. Pada bulk langsung, validasi dan perubahan dilakukan sebagai satu transaksi. Permintaan yang menemukan pasangan Reviewer–pengajuan sudah aktif mengembalikan hasil `already_assigned`, bukan membuat duplikat.

### E. Menonaktifkan atau mengganti Reviewer

1. Kaprodi memilih Reviewer aktif dan tindakan nonaktif atau ganti, dengan alasan sesuai permintaan operasi.
2. Sistem memeriksa bahwa penugasan dan pengajuan masih dapat diubah. Untuk penggantian, kandidat baru harus memenuhi syarat, berbeda dari dosen sebelumnya, dan belum aktif pada pengajuan yang sama.
3. **Pengajuan telah terkunci atau kandidat tidak valid:** sistem menolak. **Valid:** penugasan lama dinonaktifkan, waktu dan alasan dicatat; jika ganti, penugasan baru dibuat dalam transaksi yang sama.
4. Riwayat penugasan dan hasil review sebelumnya tetap tersimpan. Kelayakan review proposal selanjutnya bergantung pada Reviewer aktif dan versi proposal terkini.

### F. Menetapkan Pembimbing secara manual

1. Kaprodi membuka **Manajemen Pembimbing**, memilih tahap dan pengajuan, lalu memeriksa status kesiapan dan kandidat.
2. Sistem menilai kondisi pengajuan dan pemeriksaan yang relevan, termasuk administrasi, data diri, proposal dan hasil review terkini, serta prasyarat tahap bila berlaku.
3. Jika belum siap, pengajuan sudah selesai/ditutup, atau penetapan manual tidak tersedia, sistem menyampaikan kondisi dan tidak menetapkan dosen.
4. Jika siap, Kaprodi memilih kandidat Pembimbing dan dapat menyimpan pilihan sebagai draf atau menggunakan penetapan perorangan yang tersedia.
5. Pada publikasi draf, sistem memeriksa snapshot, kesiapan terkini, jadwal disposisi dan kandidat; penetapan manual juga melewati pemeriksaan periode serta kuota yang berlaku.
6. **Jadwal tertutup, periode tidak memungkinkan, kuota tidak cukup, atau kandidat berubah:** penetapan ditolak. **Semua valid:** satu Pembimbing aktif ditetapkan dan draf terkait dibersihkan.
7. Saat beberapa draf dipublikasikan bersamaan, semua item diperiksa dalam satu transaksi. Kegagalan satu item membatalkan publikasi seluruh pilihan tersebut.

### G. Pewarisan Pembimbing ISCP dan TA

1. Setelah perubahan yang relevan, sistem mengevaluasi kesiapan finalisasi: administrasi dan review proposal terkini, prasyarat tahap, dan syarat lain sesuai tahap.
2. Untuk ISCP sistem memeriksa sumber Pembimbing dari KP; untuk TA sistem memeriksa sumber dari ISCP. Sumber dan dosen harus sah serta memenuhi syarat sesuai kebijakan.
3. **Semua syarat terpenuhi dan kondisi penetapan mengizinkan:** sistem dapat membuat satu penugasan Pembimbing bersumber `WARISAN`.
4. **Jadwal disposisi tertutup, periode belum memungkinkan, atau terdapat draf yang menunda pewarisan:** proses dapat tertunda. Kaprodi meninjau alasan dan dapat mencoba ulang melalui opsi yang tersedia setelah kondisi terpenuhi.
5. **Sumber tidak memenuhi syarat:** sistem menampilkan kondisi atau opsi penetapan manual sesuai hasil evaluasi. Jika status menyatakan warisan valid tersedia, sistem tidak mengizinkan draf manual menunjuk dosen lain sebagai pengganti warisan tersebut.
6. Pewarisan yang sah tidak membutuhkan atau dibatasi kuota manual tahap tujuan, tetapi tetap memerlukan kandidat/role sah, prasyarat akademik, jadwal, periode, dan tidak boleh menghasilkan lebih dari satu Pembimbing aktif. Hasilnya tetap dihitung sebagai pemakaian.

Untuk perpanjangan, pemeriksaan dan penerusan Pembimbing asal merupakan bagian dari proses keputusan perpanjangan, bukan disamakan begitu saja dengan pewarisan reguler lintas tahap. Lihat dokumen 09.

### H. Mengganti Pembimbing

1. Kaprodi membuka pengajuan yang sudah memiliki Pembimbing aktif dan memilih penggantian jika opsi tersedia.
2. Sistem memeriksa bahwa pengajuan belum selesai/ditutup, Pembimbing baru berbeda dan memenuhi syarat, jadwal disposisi dan kuota manual memungkinkan, serta pemeriksaan lain sesuai tahap terpenuhi.
3. Penggantian pada alur yang ditelusuri ditolak apabila bimbingan sudah dimulai. Alasan penggantian harus diberikan pada operasi yang mensyaratkannya.
4. **Jika pemeriksaan gagal:** penugasan lama tetap aktif. **Jika valid:** sistem menonaktifkan penugasan lama, membuat penugasan baru dan mencatat hubungan/riwayat dalam transaksi.

## 7. Titik keputusan untuk activity diagram

| Keputusan | Cabang ya | Cabang tidak |
| --- | --- | --- |
| Kaprodi dan cakupan berwenang? | Buka workspace. | Tolak akses. |
| Tahap dan konfigurasi fitur tersedia? | Tampilkan data dan opsi. | Tampilkan kondisi tidak tersedia. |
| Mengelola Reviewer atau Pembimbing? | Reviewer: cek beban, kandidat, draf dan penugasan. | Pembimbing: cek kuota, kesiapan, pewarisan dan disposisi. |
| Pengajuan dan kandidat memenuhi syarat tindakan? | Lanjutkan draf atau penetapan. | Tolak dan tampilkan alasan. |
| Snapshot atau versi masih sesuai? | Lanjutkan publikasi. | Tolak dan minta pemuatan ulang. |
| Pembimbing sah dapat diwariskan? | Sistem mencoba pewarisan ketika seluruh kondisi mengizinkan. | Tampilkan alasan atau opsi manual sesuai hasil evaluasi. |
| Penetapan manual Pembimbing memenuhi jadwal, periode dan kuota? | Simpan penugasan. | Tolak atau tunggu kondisi tersedia. |
| Semua item pada publikasi massal valid? | Publikasikan seluruh pilihan dalam transaksi. | Batalkan publikasi seluruh pilihan tersebut. |
| Penugasan boleh diganti/nonaktif? | Ubah status dan catat riwayat. | Pertahankan penugasan dan tampilkan alasan. |

## 8. Rancangan activity diagram utama

Gunakan diagram berikut sebagai peta aktivitas, kemudian pindahkan aktivitas Kaprodi dan Sistem ke swimlane masing-masing. Cabang pewarisan dapat dipicu oleh perubahan proses akademik, bukan hanya oleh klik Kaprodi.

```mermaid
flowchart TD
    A([Mulai]) --> B[Kaprodi membuka menu penugasan dan memilih tahap]
    B --> C{Akses dan konfigurasi tersedia?}
    C -- Tidak --> D[Sistem menolak atau menampilkan kondisi belum tersedia]
    D --> Z([Selesai])
    C -- Ya --> E[Sistem menampilkan pengajuan dan status]
    E --> F{Menu yang dipilih}
    F -- Reviewer --> G[Kaprodi meninjau jadwal review dan beban]
    G --> H[Kaprodi memilih pengajuan dan kandidat Reviewer]
    H --> I[Simpan draf atau pilih penetapan yang tersedia]
    I --> J{Status, kandidat, proposal dan snapshot valid?}
    J -- Tidak --> K[Sistem menolak dan menampilkan alasan]
    J -- Ya --> L[Sistem menetapkan Reviewer dalam transaksi]
    F -- Pembimbing --> M[Kaprodi meninjau jadwal disposisi dan kuota]
    M --> N[Sistem mengevaluasi kesiapan pengajuan]
    N --> O{Pembimbing warisan sah tersedia?}
    O -- Ya --> P{Jadwal, periode dan syarat pewarisan terpenuhi?}
    P -- Ya --> R[Sistem menetapkan Pembimbing warisan]
    P -- Tidak --> S[Sistem menampilkan pewarisan tertunda]
    O -- Tidak --> T{Penetapan manual tersedia?}
    T -- Tidak --> U[Sistem menampilkan alasan belum siap]
    T -- Ya --> V[Kaprodi memilih kandidat atau menyusun draf]
    V --> W{Jadwal, periode, kuota dan kandidat valid?}
    W -- Tidak --> K
    W -- Ya --> X[Sistem menetapkan Pembimbing dalam transaksi]
    L --> Y{Kelola penugasan lain?}
    R --> Y
    S --> Y
    U --> Y
    X --> Y
    K --> Y
    Y -- Ya --> E
    Y -- Tidak --> Z
```

Untuk UML yang lebih rinci, buat diagram turunan **penugasan Reviewer**, **pengaturan kuota dan penetapan Pembimbing**, dan **pewarisan/penggantian**. Sertakan cabang perubahan penugasan dan kegagalan transaksi massal dari bagian 6–7.

## 9. Status, data dan hubungan proses

| Data/status | Makna untuk diagram |
| --- | --- |
| Pengajuan, proposal dan versi topik | Menentukan konteks, status serta versi yang dinilai ketika penugasan/finalisasi dilakukan. |
| Draf penugasan | Pilihan yang belum menjadi penugasan resmi; kondisi dan snapshot diperiksa ulang sebelum publikasi. |
| Penugasan Dosen `AKTIF` / `NONAKTIF` | Menandai penugasan yang sedang berlaku dan riwayat penugasan yang telah diakhiri. |
| Sumber `KAPRODI` / `WARISAN` | Membedakan penetapan oleh Kaprodi dari pewarisan yang dibuat sistem. |
| Jadwal review / disposisi | Mengendalikan proses yang sesuai pada tahap dan periode terkait; keduanya berbeda. |
| Kuota dan beban Pembimbing | Batas manual serta pemakaian berdasarkan periode dan cakupan, termasuk warisan dan reservasi yang memenuhi aturan hitung. |
| Hasil review terkini | Dipakai untuk menilai kesiapan Pembimbing; bukan keputusan penyelesaian akademik. |
| Audit dan riwayat | Menjaga informasi perubahan sesuai operasi; hasil review dan penugasan lama tidak perlu dihapus saat penggantian. |

## 10. Contoh ilustratif

1. Admin Prodi telah menyiapkan periode dan memeriksa administrasi pengajuan KP mahasiswa A. Kaprodi mengatur jadwal review dan disposisi untuk periode tersebut.
2. Kaprodi melihat beban Reviewer, menyusun draf dua Reviewer untuk proposal A, lalu menetapkannya. Review dapat berjalan paralel dengan pemeriksaan administrasi; setiap Reviewer aktif memeriksa proposal sesuai kewenangan dan jadwal.
3. Setelah pemeriksaan dan hasil review memenuhi syarat, Kaprodi melihat kesiapan finalisasi. Kaprodi menyiapkan kuota dosen Pembimbing untuk periode itu dan memilih satu dosen.
4. Jika jadwal disposisi terbuka dan kapasitas serta syarat lain terpenuhi, sistem menetapkan Pembimbing KP. Jika kapasitas tidak cukup, sistem menolak penetapan dan Kaprodi meninjau kandidat/konfigurasi.
5. Pada pengajuan ISCP berikutnya, setelah KP selesai dan syarat ISCP terpenuhi, sistem memeriksa kemungkinan pewarisan Pembimbing KP. Pewarisan dapat tertunda jika jadwal atau periode belum memungkinkan; setelah sah, penugasannya tetap masuk perhitungan beban.

Contoh hanya menggambarkan satu jalur berhasil dan tidak menggantikan semua percabangan atau validasi pada bagian sebelumnya.

## 11. Sumber implementasi dan batas verifikasi

- Workspace dan endpoint: `server/src/routes/kaprodi-workspace.routes.js`, `server/src/services/kaprodi-workspace.service.js`, dan `server/src/services/kaprodi-workspace-query.service.js`.
- Reviewer: `server/src/services/penugasan-reviewer.service.js`, `server/src/services/reviewer-stage.service.js`, `server/src/services/beban-reviewer.service.js`, dan `server/src/services/review-proposal.service.js`.
- Pembimbing dan kuota: `server/src/services/disposisi-pembimbing.service.js`, `server/src/services/kuota-bimbingan.service.js`, `server/src/services/semester-quota.service.js`, dan `server/src/services/finalisasi-kp.service.js`.
- Pewarisan dan kesiapan lintas tahap: `server/src/services/shared/supervisor-inheritance.service.js` dan `server/src/services/shared/finalisasi-readiness-core.service.js`.
- Jadwal: `server/src/services/konfigurasi-akademik.service.js`.
- Antarmuka terkait: `client/src/components/kaprodi/penugasan-reviewer/` dan `client/src/components/kaprodi/manajemen-pembimbing/`.
- Diagram terkait: `diagram/03-pengajuan-kerja-praktik.md`, `04-pengajuan-iscp.md`, `05-pengajuan-tugas-akhir.md`, `09-pengajuan-perpanjangan.md`, dan `10-pengaturan-akademik.md`.

Dokumen menjelaskan alur berdasarkan pembacaan kode dan tidak mengklaim pengujian seluruh kombinasi tahap, data, jadwal, atau kondisi bersamaan. Detail endpoint maupun aturan dapat berubah jika implementasi diperbarui.
