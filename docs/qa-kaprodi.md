# Simulasi QA Kaprodi

Gunakan frontend QA di `http://127.0.0.1:5174` dengan API `http://127.0.0.1:5002`. Data berada di PostgreSQL lokal `sipkita_test_qa_pengajuan`. Pengaturan server dan langkah menjalankan frontend ada di [panduan QA Pengajuan](qa-pengajuan.md).

Dari folder `server`, jalankan `node prisma/qa-pengajuan.js setup` untuk menambahkan akun baru. Jalankan `node prisma/qa-pengajuan.js verify kaprodi` untuk memeriksa kondisi awal lewat HTTP. Verifikasi ini membaca penugasan dan membuat sesi login QA. Jalankan sebelum menyimpan perubahan manual karena hasil simulasi tersimpan, termasuk setelah `setup` dijalankan ulang.

## Akun dan filter

Masuk sebagai `qa.kaprodi` dan pilih periode **2026/2027 GANJIL** serta tab **KP**, **ISCP**, atau **TA**. Gunakan sandi dummy `15022002`. Untuk mengikuti perubahan lintas peran, buka profil browser terpisah per akun.

| Akun dosen | Peran dan kondisi awal |
| --- | --- |
| `qa.reviewer` | Reviewer dengan kuota gabungan yang sudah dipakai oleh skenario sebelumnya. |
| `qa.reviewer.cadangan` | Reviewer cadangan dengan kuota gabungan 30. Bisa dipilih sebagai Reviewer tambahan atau pengganti. |
| `qa.reviewer.slot` | Reviewer dengan kuota satu pengajuan per tahap. Dua draf massal memperebutkan satu slot pada tiap tahap. |
| `qa.pembimbing` | Pembimbing resmi awal pada skenario penggantian dan penguncian. |
| `qa.pembimbing.cadangan` | Kandidat pengganti atau penetapan manual dengan kuota gabungan 30. |
| `qa.pembimbing.waris` | Pembimbing sumber untuk ISCP dan TA tanpa batas kuota manual yang dikonfigurasi. |
| `qa.pembimbing.purna` | Dosen sumber yang sudah nonaktif untuk menguji penetapan manual tahap tujuan. |
| `qa.admin` | Admin Prodi untuk melengkapi pemeriksaan dalam uji lintas peran. |

Pola login mahasiswa adalah `qa.<tahap>.kaprodi.<skenario>`, misalnya `qa.iscp.kaprodi.reviewer.massal.a`. Cari dengan bagian nama yang dicantumkan dalam tabel berikut. Untuk skenario dasar, akun `qa.<tahap>.draf`, `qa.<tahap>.admin.tolak`, dan `qa.<tahap>.acc` juga tersedia.

## Penugasan Reviewer

Jalankan pada KP, ISCP, dan TA. Mulai dari tab dan periode yang sesuai, lalu buka detail proposal melalui aksi di tabel.

| Nama yang dicari | Langkah uji | Hasil yang diharapkan |
| --- | --- | --- |
| `kaprodi reviewer satuan` | Buka PDF, pilih `Reviewer Cadangan QA`, lalu tutup dan buka detail. Klik **Tetapkan Reviewer** di footer modal. Untuk uji beberapa Reviewer, tambahkan dosen yang masih punya sisa kuota. Simpan slot `Reviewer Satu Slot QA` pada tahap yang akan dipakai untuk uji massal. | Draf tersimpan sebelum penetapan. Setelah ditetapkan, Reviewer terpilih melihat proposal dari akun masing-masing. Pemeriksaan Admin tetap menunggu. Header dan tombol tetap terlihat saat isi modal digulir. |
| `kaprodi reviewer massal` | Pilih baris A dan B, lalu tetapkan keduanya. Setelah batch ditolak, pilih A saja dan tetapkan. Lalu coba B. | Batch pertama batal utuh, dua draf masih ada, dan pemakaian kuota tetap nol. A berhasil saat dipilih sendiri. B ditolak karena sisa kuota tahap itu nol. Tahap lain masih memiliki satu slot. |
| `kaprodi reviewer ganti` | Buka hasil `TIDAK_LAYAK`, ubah pilihan aktif ke `Reviewer Cadangan QA`, lalu isi alasan saat publikasi. | Reviewer lama berstatus nonaktif dan hasil sebelumnya masih ada di detail. Reviewer baru melihat tugas sesuai penugasannya. Hasil lamanya tetap melekat pada Reviewer asal. |
| Akun berakhiran `.draf`, `.admin.tolak`, dan `.acc` | Cari mahasiswa pada tahap yang sesuai. | Draf mahasiswa tidak masuk antrean. Pengajuan yang ditolak Admin tidak dapat ditugaskan. Reviewer pada pengajuan dengan Pembimbing resmi terkunci. |

**Jadwal dan dua tab.** Untuk uji jadwal, simpan dulu rentang asli dan ubah jadwal review tahap terpilih agar belum dibuka. Bandingkan daftar tugas dari akun Reviewer sebelum dan sesudah jadwal ditutup. Publikasi oleh Kaprodi mengikuti periode aktif, kuota, dan status pengajuan. Akses pengerjaan oleh Reviewer mengikuti jadwal review. Kembalikan jadwal awal setelah pemeriksaan. Untuk uji draf kedaluwarsa, buka proposal yang sama di dua tab, simpan pilihan berbeda dari satu tab, lalu kirim operasi dari tab yang masih menampilkan pilihan lama. Server harus meminta pemuatan ulang jika data lama itu masih dikirim.

## Manajemen Bimbingan

| Tahap dan nama yang dicari | Langkah uji | Hasil yang diharapkan |
| --- | --- | --- |
| KP · `kaprodi pembimbing siap` | Pilih `Pembimbing Cadangan QA`, cek draf, lalu klik **Tetapkan Pembimbing** di footer modal. | Draf belum membuka akses bimbingan. Setelah penetapan ada satu Pembimbing aktif. Dosen dan mahasiswa melihat penugasan resmi. |
| KP · `kaprodi pembimbing massal` | Centang baris A dan B. Buka konfirmasi, periksa nama dosen serta pengajuan, lalu tetapkan keduanya. | Kedua pengajuan mendapatkan Pembimbing resmi dan draf hilang dari antrean siap ditetapkan. Kuota dosen bertambah dua pemakaian. |
| ISCP/TA · `kaprodi pembimbing siap` | Buka detail jalur BARU. Tinjau asal pembimbing, lalu pilih **Wariskan Ulang** saat jadwal disposisi aktif. | ISCP mengambil penugasan asal dari KP dan TA dari ISCP. Ada satu Pembimbing aktif dengan sumber `WARISAN`. Kuota tujuan menunjukkan pemakaian warisan meski belum ada batas manual. |
| ISCP/TA · `kaprodi pembimbing lanjut` | Periksa draf pembimbing warisan jalur LANJUT, lalu klik **Tetapkan Pembimbing** di footer modal. | Pilihan warisan mengikuti tahap sumber dan tercatat pada pengajuan tujuan. Riwayat tahap sumber tetap dapat diperiksa. |
| ISCP/TA · `kaprodi pembimbing otomatis` | Masuk sebagai `qa.reviewer`, buka proposal dan kirim hasil `LAYAK`. Kembali ke Manajemen Bimbingan. | Administrasi sudah ACC pada kondisi awal. Setelah review terkini layak, sistem menetapkan Pembimbing Warisan QA secara otomatis selama jadwal disposisi terbuka. |
| ISCP/TA · `kaprodi pembimbing manual` | Periksa alasan Pembimbing sumber tidak memenuhi kelayakan. Pilih Pembimbing Cadangan QA dan tetapkan dalam jadwal aktif. | Penetapan manual mengikuti kuota dosen pengganti. Sumber penugasan tercatat sebagai penetapan Kaprodi. |
| Semua tahap · `kaprodi pembimbing ganti` dan `kaprodi pembimbing terkunci` | Bandingkan aksi kedua baris. Ganti Pembimbing pada baris pertama dengan alasan. Buka baris kedua yang sudah memiliki draf sesi. | Baris pertama mencatat dosen lama dan alasan pergantian dengan satu dosen aktif. Baris kedua mengunci pergantian sejak draf bimbingan pertama. |

**Disposisi tertunda.** Sebelum memakai `kaprodi pembimbing siap` pada ISCP atau TA, simpan rentang disposisi asli dan geser tanggal buka ke masa mendatang melalui **Atur jadwal disposisi**. Detail harus menunjukkan warisan tertunda dan Pembimbing belum resmi. Kembalikan rentang jadwal semula, buka lagi detail, lalu pakai **Wariskan Ulang**. Periksa satu penugasan resmi dan satu pemakaian kuota pada tahap tujuan.

## Pemeriksaan UI dan bukti

1. Coba filter tahap, periode, status, pencarian nama dan NIM, serta pagination. Bandingkan baris, jumlah hasil, dan KPI setelah berganti filter. Saat berpindah tahap, pastikan pilihan massal dari tahap sebelumnya tidak terbawa.
2. Setelah menetapkan atau mengganti dosen, periksa daftar, detail pengajuan, **Kuota Reviewer** atau **Kuota bimbingan**, serta detail dosen. Angka kuota dapat mencakup penugasan historis, sedangkan daftar detail dosen menampilkan penugasan aktif.
3. Buka menu yang sama pada tab kedua. Setelah mutasi di tab pertama, periksa pembaruan status dan nama dosen pada tab kedua. Periksa juga kasus modal ditutup sebelum data detail selesai dimuat.
4. Saat melaporkan hasil, catat tahap, periode, nama mahasiswa, aksi, hasil yang terlihat, dan tangkapan layar bila perlu. Untuk publikasi yang ditolak, cek baris yang dipilih dan jumlah kuota sebelum dan sesudah.

Pengujian PostgreSQL mutatif tersedia di suite [KP](../server/test/pengajuan-kp.postgres.test.js), [ISCP](../server/test/pengajuan-iscp.postgres.test.js), dan [TA](../server/test/pengajuan-ta.postgres.test.js). Suite memakai database integrasi TEST terpisah dengan fixture sendiri.
