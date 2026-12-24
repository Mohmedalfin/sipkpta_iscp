# Activity Diagram — Pengaturan Akademik

## 1. Identitas dan batas proses

| Aspek | Keterangan |
| --- | --- |
| Proses | Pengelolaan konfigurasi akademik untuk KP, ISCP, dan TA. |
| Tujuan | Menyiapkan periode, jadwal pengajuan, master dan persyaratan agar proses akademik menggunakan konfigurasi yang tepat. |
| Pemicu | Admin Prodi membuka menu **Persyaratan dan Fitur** dan memilih bagian yang ingin dikelola. |
| Aktor utama | Admin Prodi dan Sistem SIPKITA. |
| Aktor terkait | Mahasiswa, Dosen Pembimbing dan Kaprodi menggunakan hasil konfigurasi pada proses masing-masing. |
| Hasil utama | Konfigurasi yang valid tersimpan dan dipakai oleh proses yang memerlukannya sesuai tahap, periode, jenis dan status konfigurasi. |
| Hasil alternatif | Akses ditolak, data tidak valid atau tidak ditemukan, konfigurasi berbenturan, atau perubahan tidak diizinkan karena konfigurasi sudah digunakan. |
| Batas | Proses ini tidak mencakup pemeriksaan pengajuan, review proposal, penetapan Pembimbing, atau ACC penyelesaian sebagai tindakan Admin Prodi. |

Dokumen ini disusun berdasarkan penelusuran implementasi pada 21 Desember 2026. Untuk diagram utama gunakan swimlane **Admin Prodi** dan **Sistem SIPKITA**. Mahasiswa dan Pembimbing dapat ditunjukkan sebagai penerima dampak pada diagram lanjutan, bukan sebagai pelaku penyimpanan konfigurasi.

**Pemisahan kewenangan:** Admin Prodi mengatur jadwal pengajuan reguler dan perpanjangan. Jadwal review proposal dan jadwal disposisi Pembimbing diatur Kaprodi pada alur tersendiri. Konfigurasi jadwal tidak dengan sendirinya membuat pengajuan, menetapkan Reviewer atau Pembimbing, maupun menyelesaikan suatu tahap.

## 2. Aktor dan tanggung jawab

| Aktor | Tanggung jawab |
| --- | --- |
| Admin Prodi | Memilih menu, melihat konfigurasi, mengisi atau mengubah data, mengaktifkan atau menonaktifkan konfigurasi yang didukung, serta memeriksa hasil penyimpanan. |
| Sistem SIPKITA | Memeriksa autentikasi, role, cakupan Prodi, validitas input, referensi, konflik, aturan khusus, dan pemakaian data; menyimpan perubahan yang diizinkan serta menyediakan informasi status. |
| Kaprodi | Aktor terkait: mengatur jadwal review dan disposisi pada menu Kaprodi; bukan pelaksana pengaturan Admin Prodi dalam diagram utama. |
| Mahasiswa | Aktor terkait: menggunakan ketersediaan jadwal dan persyaratan pada proses pengajuan. |
| Dosen Pembimbing | Aktor terkait: menggunakan aturan penyelesaian dalam proses ACC tahap yang menjadi kewenangannya. |

## 3. Kondisi awal dan hasil

### Kondisi awal

1. Pengguna telah login dan memiliki role **ADMIN_PRODI**.
2. Sistem harus dapat menentukan cakupan Prodi secara aman. Implementasi saat ini hanya melanjutkan bila tepat satu Program Studi ditemukan; jika tidak, permintaan yang memerlukan cakupan tersebut ditolak. Ini adalah batas implementasi saat ini, bukan aturan umum bahwa sistem multi-Prodi selalu dilarang.
3. Data referensi yang dibutuhkan oleh pilihan Admin, seperti periode, tahap dan jenis dokumen, telah tersedia. Urutan pengisian dapat disesuaikan dengan kebutuhan; tidak semua bagian harus diubah pada satu kunjungan.

### Hasil akhir

- **Berhasil:** data baru atau perubahan yang valid tersimpan dan ditampilkan kembali.
- **Ditolak:** perubahan tidak disimpan apabila data tidak valid, terjadi konflik, referensi tidak ditemukan, kewenangan tidak tersedia, atau data terlindungi karena sudah digunakan.
- **Tidak ada perubahan:** Admin hanya melihat informasi, membatalkan pengisian, atau mengirim status yang sudah sama.

## 4. Bagian yang dikelola

| Bagian pada menu | Kegiatan dan data utama | Perhatian |
| --- | --- | --- |
| Periode Akademik | Membuat dan mengubah tahun ajaran, semester dan rentang tanggal; aktivasi atau nonaktivasi. | Periode mendatang dapat disiapkan. Periode aktif tidak boleh bertumpang tindih; periode yang sudah memiliki pengajuan tidak boleh diubah data periodenya. |
| Jadwal Proses | Membuat, mengubah, mengaktifkan atau menonaktifkan jadwal pengajuan reguler dan perpanjangan untuk tahap dan periode tertentu. | Kedua jenis jadwal independen. Waktu ditampilkan dalam WIB. |
| Master Kurikulum | Membuat, melihat, mencari, mengubah dan mengatur status kurikulum. | Kode unik per Prodi; kurikulum adalah master informasi, bukan keputusan atau persyaratan pengajuan. |
| Tahap Akademik | Melihat data tahap dan mengubah batas maksimum perpanjangan KP, ISCP atau TA. | Endpoint perubahan yang ada khusus untuk batas perpanjangan; jangan menggambarkannya sebagai formulir bebas untuk membuat, menghapus atau mengaktifkan tahap. |
| Jenis Dokumen | Membuat dan mengubah jenis dokumen pengajuan, format, ukuran, keterangan dan status sesuai aturan. | Aturan dokumen resmi KP serta data yang telah digunakan mendapat perlindungan. |
| Persyaratan KP, ISCP dan TA | Mengelola pemetaan dokumen berdasarkan periode, tahap, jenis pengajuan dan pilihan topik. | Ketentuan proposal dan perubahan konfigurasi diperiksa sesuai tahap dan konteks. |
| Perpanjangan | Mengatur batas perpanjangan per tahap dan persyaratan dokumen perpanjangan berdasarkan konfigurasi. | Jadwal perpanjangan diatur pada Jadwal Proses; pilihan jalur dan penggunaan dokumen mengikuti aturan server. |

Layanan backend juga menyediakan pengelolaan **aturan penyelesaian** KP dan ISCP per tahap/periode. Aturan yang telah dipakai untuk ACC penyelesaian tidak dapat diubah. Khusus TA, minimum 10 sesi ditetapkan dalam kebijakan sistem; layanan menolak pembuatan atau perubahan aturan penyelesaian TA melalui konfigurasi tersebut. Jangan menggambarkan adanya form pengaturan minimum TA pada menu saat ini.

## 5. Alur utama

| No. | Swimlane | Aktivitas | Hasil atau percabangan |
| --- | --- | --- | --- |
| 1 | Admin Prodi | Login lalu membuka **Persyaratan dan Fitur**. | Permintaan data konfigurasi dikirim ke server. |
| 2 | Sistem | Memeriksa sesi, role ADMIN_PRODI dan cakupan Prodi. | Jika tidak berwenang atau cakupan tidak dapat ditentukan, akses ditolak. |
| 3 | Admin Prodi | Memilih bagian melalui navigasi menu dan meninjau daftar, filter, atau detail yang tersedia. | Sistem memuat data bagian terpilih. |
| 4 | Admin Prodi | Memilih melihat saja, menambah, mengubah, atau mengubah status sesuai kemampuan bagian tersebut. | Melihat saja selesai tanpa perubahan. |
| 5 | Admin Prodi | Mengisi data atau memilih konfigurasi yang akan diubah, lalu menyimpan. | Data dan referensi yang relevan dikirim ke server. |
| 6 | Sistem | Memvalidasi input, referensi, hak akses, aturan khusus dan pemakaian yang relevan terhadap tindakan. | Jika gagal, server menolak dan mengembalikan alasan; Admin dapat memperbaiki input atau membatalkan. |
| 7 | Sistem | Menyimpan perubahan yang valid; operasi yang memerlukan konsistensi dijalankan dalam transaksi. | Hasil konfigurasi tersedia sesuai statusnya. |
| 8 | Admin Prodi | Memeriksa hasil, melanjutkan pengaturan bagian lain, atau mengakhiri proses. | Proses selesai atau kembali ke pemilihan bagian. |
| 9 | Sistem | Pada proses lain, mengevaluasi konfigurasi yang berlaku saat dibutuhkan. | Ketersediaan pengajuan tetap diperiksa bersama kelayakan dan syarat mahasiswa; status aktif saja bukan jaminan boleh mengirim. |

Langkah 9 menggambarkan **pemakaian hasil** oleh proses lain, bukan tindakan Admin yang otomatis memicu pengajuan atau keputusan akademik.

## 6. Rincian alur dan percabangan

### A. Menyiapkan dan mengaktifkan periode akademik

1. Admin memilih **Periode Akademik**, kemudian melihat daftar atau menambahkan periode.
2. Admin mengisi tahun ajaran, semester GANJIL/GENAP serta tanggal mulai dan selesai. Tahun ajaran harus berupa dua tahun berurutan dan tanggal mulai tidak boleh setelah tanggal selesai.
3. Sistem memvalidasi input dan konflik identitas periode sebelum menyimpan. Periode baru dapat disiapkan terlebih dahulu dan statusnya dapat dikelola kemudian.
4. Admin dapat mengaktifkan periode. Sistem memeriksa rentang terhadap periode aktif lain dan konflik jadwal KP reguler aktif.
5. **Jika bertumpang tindih atau jadwal KP reguler menjadi ambigu:** aktivasi ditolak; Admin menyelesaikan konflik yang ditunjukkan sistem.
6. **Jika valid:** sistem mengaktifkan periode tanpa otomatis menonaktifkan periode lain. Periode mendatang dan periode berjalan dapat sama-sama aktif jika aturan konflik terpenuhi.
7. Saat mengubah data periode, sistem menolak perubahan apabila sudah ada pengajuan pada periode tersebut. Nonaktivasi adalah tindakan status tersendiri.

`AKTIF` adalah status konfigurasi, sedangkan periode **berjalan** ditentukan dari status aktif dan tanggal hari ini dalam WIB. Periode aktif yang tanggal mulainya masih mendatang belum merupakan periode berjalan.

### B. Mengatur jadwal proses

1. Admin memilih **Jadwal Proses**, lalu memilih periode, tahap dan jenis proses: pengajuan reguler atau perpanjangan.
2. Admin mengisi waktu buka, waktu tutup, status aktif dan keterangan jika diperlukan. Waktu buka harus lebih awal daripada waktu tutup.
3. Sistem memastikan periode dan tahap ada. Jadwal perpanjangan tidak boleh dimulai sebelum awal semester tujuan dalam WIB.
4. Sistem memeriksa konflik khusus jadwal reguler KP yang aktif, agar tidak ada lebih dari satu konfigurasi yang membuat pemilihan jadwal KP reguler ambigu pada periode aktif.
5. Jika valid, sistem menyimpan jadwal. Admin dapat mengubah atau mengaktifkan/nonaktifkan jadwal sesuai pemeriksaan yang berlaku.
6. Saat ketersediaan digunakan, sistem mempertimbangkan status jadwal, periode dan tahap serta waktu server. Jadwal terbuka tidak mengesampingkan pemeriksaan kelayakan individu mahasiswa.

Jadwal **reguler** dan **perpanjangan** dikelola terpisah untuk kombinasi tahap dan periode; mengubah salah satunya tidak berarti mengubah jadwal lainnya.

### C. Mengelola master kurikulum dan tahap

**Kurikulum:**

1. Admin membuka **Master Kurikulum** dan dapat mencari atau memfilter daftar.
2. Admin menambah atau mengubah kode, nama, tahun mulai berlaku, keterangan dan status aktif.
3. Sistem menentukan Prodi yang berwenang, memvalidasi data dan memeriksa keunikan kode per Prodi.
4. **Kode sudah digunakan, data invalid atau cakupan tidak tersedia:** sistem menolak. **Valid:** sistem menyimpan data.
5. Aktivasi atau nonaktivasi dilakukan melalui perubahan status. Tidak ada hard delete pada endpoint modul ini. Kurikulum berfungsi sebagai informasi dan tidak secara otomatis mengubah pengajuan, mahasiswa, angkatan atau syarat akademik.

**Tahap dan perpanjangan:**

1. Admin melihat daftar tahap KP, ISCP dan TA beserta informasi batas perpanjangan.
2. Admin dapat mengubah batas maksimum pada tahap yang didukung. Sistem menerima bilangan bulat nonnegatif sesuai batas validasi atau nilai kosong (`null`).
3. Batas `0` menonaktifkan kesempatan perpanjangan, sedangkan `null` berarti batas belum ditetapkan. Kelayakan dan kesempatan mahasiswa tetap diperiksa pada proses perpanjangan.

### D. Mengelola jenis dokumen

1. Admin membuka **Jenis Dokumen**, melihat daftar dan memilih tambah atau ubah.
2. Admin mengisi kode, nama, format yang diizinkan, ukuran maksimum, keterangan dan status.
3. Sistem memvalidasi format dan nilai; sistem juga menerapkan kebijakan khusus untuk kode dokumen KP resmi.
4. Untuk perubahan substansial seperti kode, nama, format, ukuran atau status, sistem memeriksa apakah jenis dokumen dipakai oleh pengajuan atau dokumen pada konfigurasi terkait.
5. **Sudah digunakan:** perubahan substansial ditolak. **Belum digunakan dan valid:** perubahan disimpan. Keterangan yang tidak termasuk perubahan substansial tetap mengikuti validasi yang berlaku.

Dokumen KP resmi dipertahankan sesuai kebijakan server: proposal KP PDF maksimal 10 MB; empat jenis lain yang tercantum dalam kebijakan KP maksimal 5 MB dan PDF. Kewajiban tiap dokumen tetap mengikuti aturan persyaratan, bukan diasumsikan semua wajib.

### E. Mengelola persyaratan pengajuan

1. Admin memilih bagian persyaratan KP, ISCP, TA atau perpanjangan dan melihat konfigurasi yang relevan.
2. Untuk menambah, Admin memilih periode, tahap, jenis pengajuan, pilihan topik BARU/LANJUT dan jenis dokumen; Admin menentukan kewajiban, penggunaan dokumen sebelumnya, urutan, petunjuk dan status sesuai opsi yang didukung.
3. Sistem memeriksa referensi dan keunikan kombinasi, serta aturan dokumen tahap, jenis pengajuan dan jalur.
4. **Sudah ada pengajuan pada kombinasi periode/tahap/jenis/jalur:** penambahan persyaratan baru untuk kombinasi tersebut ditolak agar aturan yang sudah dipakai tidak berubah.
5. Saat mengubah persyaratan, sistem membatasi field yang boleh diubah dan memeriksa pemakaian pengajuan atau dokumen untuk perubahan yang dilindungi. Untuk perpanjangan, petunjuk juga termasuk perubahan yang dilindungi; untuk reguler, petunjuk diperlakukan terpisah dari perubahan substansial.
6. **Konflik kebijakan atau sudah dipakai:** perubahan terkait ditolak. **Valid dan tidak terkunci:** sistem menyimpan perubahan.

Untuk reguler ISCP dan TA, proposal tahap tersebut wajib berupa PDF baru, termasuk jalur LANJUT. Untuk perpanjangan jalur BARU, proposal baru wajib mengikuti tahap dan kebijakan yang berlaku. Jangan menyimpulkan bahwa semua jalur perpanjangan memerlukan proposal baru atau bahwa semua dokumen lain otomatis boleh digunakan ulang.

### F. Aturan penyelesaian yang tersedia di backend

1. Pada antarmuka atau integrasi yang memakai layanan aturan penyelesaian, Admin memilih tahap KP/ISCP dan periode, lalu mengisi aturan sesuai validasi layanan.
2. Sistem menolak konfigurasi ganda untuk tahap dan periode serta referensi yang tidak valid.
3. Sebelum mengubah aturan, sistem memeriksa apakah aturan telah dipakai dalam ACC penyelesaian. Jika sudah, perubahan ditolak; jika belum dan valid, perubahan disimpan dan perubahan aturan dicatat dalam audit.
4. Untuk TA, minimum 10 sesi berasal dari kebijakan sistem. Tidak ada langkah Admin mengatur angka tersebut sebagai aturan yang dapat diubah.

Bagian ini menerangkan kemampuan backend; jangan menganggap menu/form khusus aturan penyelesaian selalu muncul pada navigasi **Persyaratan dan Fitur** saat ini.

## 7. Titik keputusan untuk activity diagram

| Keputusan | Ya | Tidak |
| --- | --- | --- |
| Pengguna terautentikasi dan berwenang, cakupan tersedia? | Tampilkan data konfigurasi. | Tolak akses dan tampilkan alasan yang sesuai. |
| Admin memilih perubahan? | Tampilkan input atau pilihan tindakan sesuai bagian. | Lihat informasi saja atau selesai. |
| Input dan referensi valid? | Lanjut memeriksa konflik dan pemakaian. | Tolak; Admin memperbaiki input atau membatalkan. |
| Ada konflik periode/jadwal/kode atau aturan khusus? | Tolak; Admin menyelesaikan konflik. | Lanjut memeriksa perlindungan data. |
| Perubahan yang diminta terkunci karena sudah digunakan? | Tolak perubahan yang dilindungi. | Simpan perubahan yang diperbolehkan. |
| Admin ingin mengelola bagian lain? | Kembali ke pilihan bagian. | Akhiri proses. |

Pemeriksaan berbeda menurut tindakan: misalnya, perlindungan periode yang memiliki pengajuan menyangkut perubahan data periode; jangan digeneralisasikan sebagai larangan semua tindakan status. Validasi dilaksanakan kembali di server, bukan hanya di form.

## 8. Rancangan activity diagram utama

Diagram berikut adalah peta aktivitas untuk diterjemahkan menjadi UML dengan dua swimlane. Node bercabang pada pilihan konfigurasi mewakili subalur pada bagian 6, bukan urutan wajib mengisi seluruh menu.

```mermaid
flowchart TD
    A([Mulai]) --> B[Admin membuka Persyaratan dan Fitur]
    B --> C{Sesi, role dan cakupan Prodi valid?}
    C -- Tidak --> D[Sistem menolak akses dan memberi alasan]
    D --> Z([Selesai])
    C -- Ya --> E[Sistem menampilkan konfigurasi]
    E --> F[Admin memilih bagian dan tindakan]
    F --> G{Jenis tindakan}
    G -- Lihat --> H[Sistem menampilkan daftar atau detail]
    G -- Tambah, ubah atau status --> I{Bagian yang dipilih}
    I -- Periode --> J[Isi atau ubah periode dan status]
    I -- Jadwal --> K[Atur jadwal reguler atau perpanjangan]
    I -- Kurikulum atau tahap --> L[Atur master atau batas perpanjangan]
    I -- Dokumen atau persyaratan --> M[Atur dokumen dan pemetaannya]
    J --> N[Sistem memeriksa input, referensi dan kewenangan]
    K --> N
    L --> N
    M --> N
    N --> O{Valid dan tidak ada konflik atau kunci?}
    O -- Tidak --> P[Sistem menolak dan menampilkan alasan]
    P --> Q{Perbaiki?}
    Q -- Ya --> F
    Q -- Tidak --> R{Kelola bagian lain?}
    O -- Ya --> S[Sistem menyimpan dan menampilkan hasil]
    H --> R
    S --> R
    R -- Ya --> F
    R -- Tidak --> Z
```

Untuk diagram yang lebih mudah dibaca, pecah cabang **periode dan jadwal**, **dokumen dan persyaratan**, serta **kurikulum dan batas perpanjangan** menjadi diagram turunan. Gunakan tabel pada bagian 7 sebagai panduan guard condition pada setiap cabang; jangan menggabungkan semua kemungkinan menjadi satu keputusan bisnis yang sama.

## 9. Data, status dan dampak ke proses lain

| Data | Digunakan untuk | Keterangan |
| --- | --- | --- |
| Periode akademik | Konteks semester untuk jadwal dan pengajuan. | Status periode dan rentang tanggal harus dibedakan. |
| Jadwal proses | Menentukan ketersediaan pengajuan reguler/perpanjangan. | Tahap, periode, jenis proses, status dan waktu relevan. |
| Tahap dan batas perpanjangan | Menyediakan referensi tahap dan batas kesempatan. | Bukan penetapan otomatis bahwa seorang mahasiswa eligible. |
| Jenis dan persyaratan dokumen | Menentukan format, ukuran dan dokumen yang berlaku pada konteks pengajuan. | Pemetaan berbeda menurut periode, tahap, jenis dan pilihan topik. |
| Kurikulum | Informasi master Prodi. | Tidak otomatis mengubah alur pengajuan atau rekam akademik yang sudah ada. |
| Aturan penyelesaian | Pemeriksaan penyelesaian pada layanan terkait. | KP/ISCP dapat dikonfigurasi sesuai dukungan layanan; minimum TA ditetapkan sistem. |

Penyimpanan konfigurasi tidak secara otomatis memverifikasi berkas, memberikan ACC, membuat pengajuan, mengirim revisi, atau menetapkan dosen. Proses-proses tersebut tetap dilakukan aktor dan layanan masing-masing.

## 10. Sumber implementasi dan batas verifikasi

- Menu dan navigasi: `client/src/pages/admin-prodi/AcademicSettingsPage.jsx`, `client/src/config/academicSettingsNavigation.js` dan `client/src/components/admin-prodi/academic-settings/`.
- Otorisasi dan endpoint konfigurasi: `server/src/routes/konfigurasi-akademik.routes.js`, dipasang di `/api/admin-prodi/konfigurasi`.
- Periode, jadwal, tahap, dokumen dan persyaratan: `server/src/services/konfigurasi-akademik.service.js`.
- Kurikulum: `server/src/services/kurikulum.service.js`.
- Aturan penyelesaian dan kebijakan TA: `server/src/services/aturan-penyelesaian.service.js`, `server/src/services/ta-policy.service.js`.
- Penentuan cakupan Prodi: `server/src/services/mahasiswa.service.js` (`authorizedProdiId`).
- Ketersediaan akademik dan informasi jadwal terkait: `server/src/routes/ketersediaan-akademik.routes.js`.

Dokumen ini menjelaskan perilaku yang ditelusuri dari kode, bukan hasil pengujian seluruh kombinasi konfigurasi atau kondisi data database. Activity diagram tidak perlu memasukkan rincian endpoint; sumber di atas dapat dipakai untuk memeriksa ulang jika implementasi berubah.
