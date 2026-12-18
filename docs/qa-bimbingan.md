# Simulasi Bimbingan dan ACC Penyelesaian

Gunakan frontend `http://127.0.0.1:5174` dan API `http://127.0.0.1:5002`. Database fixture adalah PostgreSQL lokal `sipkita_test_qa_pengajuan` dan PDF berada di penyimpanan privat QA.

Masuk sebagai `qa.pembimbing` dengan sandi dummy `15022002`. Gunakan profil browser terpisah untuk mahasiswa. Akun mahasiswa mengikuti pola `qa.<tahap>.bimbingan.<kondisi>`. Ganti tahap dengan `kp`, `iscp`, atau `ta`. Seluruh akun simulasi memakai sandi dummy yang sama.

## Kondisi awal

| Kondisi | Contoh akun KP | Isi dan langkah pengujian |
| --- | --- | --- |
| `kosong` | `qa.kp.bimbingan.kosong` | Pembimbing resmi tersedia dan belum ada sesi. Periksa daftar mahasiswa dan detail kosong. |
| `draf` | `qa.kp.bimbingan.draf` | Mahasiswa memiliki satu draf offline. Draf belum terlihat dalam antrean dosen. Kirim dari akun mahasiswa untuk melanjutkan. |
| `offline` | `qa.kp.bimbingan.offline` | Satu sesi offline menunggu pemeriksaan dengan tanggal, ringkasan, dan PDF. Coba Setujui, Perbaikan, atau Tolak Sesi. |
| `online` | `qa.kp.bimbingan.online` | Satu sesi online menunggu pemeriksaan dengan PDF. Tanggal pertemuan kosong mengikuti aturan sesi online. |
| `perbaikan` | `qa.kp.bimbingan.perbaikan` | Catatan dosen meminta perbaikan laporan. Masuk sebagai mahasiswa, kirim revisi, lalu tinjau versi baru dari akun dosen. Materi dan keputusan versi pertama tetap tersedia. |
| `ditolak` | `qa.kp.bimbingan.ditolak` | Satu sesi ditolak dengan catatan. Mahasiswa bisa membuat sesi baru. Sesi ditolak belum menambah jumlah tervalidasi. |
| `campuran` | `qa.kp.bimbingan.campuran` | Ada draf, menunggu, perlu perbaikan, ditolak, dan sesi tervalidasi sebanyak minimum kurang satu. Uji filter dan KPI. Bila minimum satu, jumlah tervalidasi awal nol. |
| `massal.a`, `massal.b` | `qa.kp.bimbingan.massal.a` | Masing-masing mahasiswa memiliki dua sesi menunggu, terdiri dari offline dan online. Coba validasi dari detail mahasiswa atau antrean validasi. |
| `hampir-selesai` | `qa.kp.bimbingan.hampir-selesai` | Kurang satu sesi tervalidasi dari minimum dan ada satu sesi menunggu. Validasi sesi terakhir, lalu periksa perubahan menjadi Siap ACC. |
| `siap-acc` | `qa.kp.bimbingan.siap-acc` | Sesi tervalidasi sudah mencapai minimum. Beri ACC individual melalui Validasi & ACC Tahap, lalu baca bukti dari akun mahasiswa. |
| `acc-massal.a`, `acc-massal.b` | `qa.kp.bimbingan.acc-massal.a` | Dua pengajuan siap ACC untuk percobaan ACC terpilih. Keduanya memiliki sesi tervalidasi dan Pembimbing yang sah. |
| `selesai` | `qa.kp.bimbingan.selesai` | Tahap telah selesai dengan bukti, snapshot jumlah sesi, pemberi ACC, dan riwayat. Gunakan untuk memeriksa tampilan setelah ACC. |

Tersedia **14 akun per tahap**, total **42 akun mahasiswa baru**. Dosen utama membimbing seluruh akun tersebut. Gunakan `qa.pembimbing.cadangan` untuk menguji pembatasan akses terhadap sesi dan lampiran mereka.

## Urutan percobaan

1. Masuk sebagai `qa.pembimbing`, buka **Bimbingan KP**, cari nama dengan kata `bimbingan`, dan pilih periode **2026/2027 GANJIL**. Klik mahasiswa untuk melihat sesi miliknya. Ulangi untuk ISCP dan TA.
2. Coba akun `offline` dan `online`. Baca materi sebelum memberikan keputusan. Perbaikan dan Tolak Sesi memerlukan catatan.
3. Gunakan akun `perbaikan` pada browser mahasiswa. Unggah PDF revisi dan kirim. Dari dosen, periksa riwayat dan keputusan untuk versi terbaru.
4. Coba validasi beberapa sesi memakai akun `massal.a` dan `massal.b`. Bandingkan KPI dosen dan progres mahasiswa sesudahnya.
5. Validasi sesi terakhir pada akun `hampir-selesai`. Buka **Validasi & ACC Tahap**, lalu cari mahasiswa yang sama dan cek status Siap ACC.
6. Coba ACC individual pada `siap-acc`, dan ACC terpilih pada kedua akun `acc-massal`. Gunakan akun `selesai` sebagai acuan tampilan bukti.
7. Cek pembaruan di tab mahasiswa, termasuk status, riwayat, progres, bukti, dan notifikasi. Periksa notifikasi secara terpisah dari pembaruan realtime.

Minimum KP/ISCP berasal dari konfigurasi aktif periode masing-masing. Baseline QA memakai **1 sesi**. TA mengikuti kebijakan tetap **10 sesi**. Seeder membaca konfigurasi aktual saat membuat akun, sehingga gunakan angka target yang muncul di UI.

Sesi menunggu, perlu perbaikan, dan ditolak belum dihitung sebagai sesi tervalidasi. Setelah ACC penyelesaian KP/ISCP, periksa kelayakan tahap berikutnya beserta syaratnya. Mahasiswa tetap mengirim pengajuan tahap berikutnya. ACC penyelesaian TA menutup siklus tahap akademik di SIPKITA.

## Persiapan dan verifikasi

Dari folder `server`, jalankan perintah berikut secara berurutan.

```powershell
node prisma/qa-pengajuan.js setup
node prisma/qa-pengajuan.js verify bimbingan
```

Setup membuat akun yang belum tersedia dan mempertahankan hasil uji manual akun existing. Verifikasi memeriksa kondisi awal, login mahasiswa dan Pembimbing, status, kesiapan ACC, progres, histori, PDF, serta pembatasan akses. Jalankan sebelum mengubah kondisi melalui browser. Setelah uji manual, hasil dapat berbeda dari kondisi awal.

Kasus file invalid, keputusan dengan versi usang, rollback massal, dan request berulang diuji melalui aksi browser/API terarah. Fixture menyediakan kondisi awal, sedangkan hasil tindakan tersebut perlu dicatat saat pengujian. Batas unggahan adalah tiga PDF per pengiriman, maksimal 5 MB per file.
