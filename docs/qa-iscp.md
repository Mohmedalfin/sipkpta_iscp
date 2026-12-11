# Laporan QA SIPKITA untuk evaluasi ISCP

7 Desember 2026 · Asia/Jakarta

**Verdict: NOT FULLY VERIFIED.** Alur inti KP → ISCP → TA lulus pada REST dan PostgreSQL TEST. Skenario login, logout, ACC dari UI Pembimbing, dan pembacaan bukti oleh mahasiswa lulus untuk ketiga tahap menggunakan Chrome dengan API serta PostgreSQL nyata. Pengajuan dan pemeriksaan lintas semua aktor dari awal sampai selesai belum diverifikasi seluruhnya melalui UI. Pemulihan sandi mandiri dan tiga menu Monitoring Mahasiswa masih memiliki celah cakupan.

## A. Cakupan implementasi

| Area | Status | Cakupan yang ditemukan |
| --- | --- | --- |
| Login, logout dan role aktif | Tersedia | Sesi, rotasi refresh token, pergantian role, dan proteksi route. Login dan logout akun Pembimbing serta login Mahasiswa diuji lewat browser nyata. Pergantian role diuji melalui suite HTTP dengan adapter fixture. |
| Lupa password dan ganti password | Parsial | Backend lupa/reset sandi tersedia. Halaman login hanya menampilkan bantuan pemulihan. Form permintaan dan reset mandiri, serta menu ganti sandi saat sudah login, belum ditemukan. |
| Data diri dan verifikasi | Tersedia | Profil, unggah dokumen privat, versi, kelengkapan, verifikasi dan revisi oleh Admin Prodi. |
| Pengajuan KP | Tersedia | Kelayakan, draf, dokumen, verifikasi administrasi, penugasan/review proposal dan revisi, finalisasi Kaprodi serta pembimbing. |
| Pengajuan ISCP dan TA | Tersedia | Prasyarat tahap sebelumnya, jalur BARU/LANJUT, PDF privat, verifikasi, reviewer, pewarisan dan fallback pembimbing, serta histori per pengajuan. |
| Bimbingan dan Validasi & ACC KP/ISCP/TA | Tersedia | Sesi daring/tatap muka, lampiran, perbaikan, daftar mahasiswa per pembimbing, progres, validasi sesi, ACC satuan/massal dan bukti penyelesaian. |
| Dashboard dan Monitoring Mahasiswa | Parsial | Dashboard berisi pengantar. Status, hasil review dan jejak yang tersedia dapat dilihat di halaman pengajuan terkait. Menu Status Pengajuan, Hasil Review Proposal, dan Riwayat Akademik masih menampilkan halaman pengembangan. |
| Notifikasi dan SSE | Tersedia dalam skenario yang diuji | Notifikasi hasil bimbingan KP tersimpan untuk penerima, dan event diuji setelah commit serta ketika transaksi gagal. |
| Jadwal Seminar | Belum tersedia | Route Mahasiswa menampilkan placeholder. Dikecualikan dari kewajiban lulus karena fitur seminar hanya diuji jika tersedia. |
| Perubahan Judul, Pengajuan Perpanjangan dan Pengajuan Ulang | OUT OF SCOPE | Tidak diperlakukan sebagai syarat kelulusan QA pada penugasan ini. |

Rujukan cakupan. [Route dan status halaman](../client/src/App.jsx) · [Menu per role](../client/src/config/navigation.js) · [Kontrak API TA](ta-backend/api.md) · [Aturan penyelesaian tahap](business-rules/penyelesaian-tahap.md)

## B. Matriks pengujian

| ID | Skenario dan langkah inti | Hasil yang diharapkan | Hasil aktual | Status dan bukti |
| --- | --- | --- | --- | --- |
| AUTH-01 | Login Pembimbing dari Chrome, buka menu ACC, keluar lewat konfirmasi, lalu login sebagai Mahasiswa | Ruang kerja mengikuti role, dan sesi lokal hilang saat logout | Kedua akun masuk ke ruang kerja yang sesuai. Logout mengarahkan kembali ke login | PASS · E2E-01 |
| AUTH-02 | Kirim kredensial salah dan uji rotasi refresh, reuse, logout, akun nonaktif, serta akses dengan role aktif salah | Kredensial dan sesi invalid ditolak; role aktif membatasi endpoint | Suite mengembalikan penolakan sesuai kontrak dan menguji perpindahan role | PASS · [Auth HTTP dengan adapter fixture](../server/test/auth.test.js) |
| AUTH-03 | Minta reset untuk akun TEST; tangkap token melalui mail sink; reset; coba ulang token dan login | DB menyimpan hash token, sandi baru berlaku, token sekali pakai, sesi lama dicabut | Sandi lama ditolak, sandi baru diterima, token lama gagal digunakan ulang, sesi lama ditolak | PASS · E2E-01 |
| AUTH-04 | Klik Lupa Password di login tanpa sesi | Pengguna dapat mengirim permintaan dan menyelesaikan reset bila fitur UI tersedia | Chrome menampilkan Bantuan Pemulihan Akun tanpa input email. Route reset UI belum tersedia. Pengiriman SMTP eksternal belum diuji | PARSIAL · E2E-01 · [LoginForm](../client/src/components/auth/LoginForm.jsx) |
| DIRI-01 | Edit profil, unggah PDF, ulang dokumen, coba input/berkas invalid serta akses role lain | Input valid tersimpan, dokumen memiliki versi, akses dan file invalid ditolak | Percobaan sukses/gagal cocok dengan respons HTTP, metadata DB, dan penyimpanan privat | PASS · [Data diri PostgreSQL TEST](../server/test/data-diri.test.js) |
| DIRI-02 | Admin menilai data diri, minta revisi dan jalankan verifikasi terpilih | Keputusan, histori/audit dan cakupan Prodi konsisten | Verifikasi dan revisi teruji bersama kontrol akses, snapshot, dan rollback | PASS · [Verifikasi Admin Prodi](../server/test/admin-data-diri.test.js) |
| KP-01 | Periksa kelayakan, buat draf, unggah proposal dan dokumen, kirim dan ulangi pengiriman | Dokumen wajib divalidasi; draf/pengajuan ganda tercegah | Alur D2 lulus termasuk kepemilikan dan validasi pengiriman | PASS · [Pengajuan KP](../server/test/pengajuan-kp.postgres.test.js) |
| KP-02 | Admin periksa berkas/nilai, minta revisi; reviewer memeriksa versi baru; Kaprodi finalisasi dan tetapkan Pembimbing | Status parsial atau review usang tidak membuka finalisasi. Revisi menghasilkan histori | Alur administrasi, penugasan, review, revisi, PDF privat dan finalisasi lulus | PASS · [Pengajuan KP D2–H](../server/test/pengajuan-kp.postgres.test.js) |
| ISCP-01 | Ajukan melalui jalur LANJUT dan BARU, uji sumber KP tidak selesai serta PDF yang tidak sah | Prasyarat wajib; jalur dan versi proposal dipisah; tidak ada duplikasi | Draf, lineage KP, dokumen, dan submit idempotent teruji | PASS · [Pengajuan ISCP](../server/test/pengajuan-iscp.postgres.test.js) |
| ISCP-02 | Periksa administrasi, tugaskan reviewer, minta revisi, ubah urutan ACC Admin dan review, serta simulasikan konkurensi | Pewarisan hanya berlaku setelah gate terpenuhi dan menghasilkan satu Pembimbing aktif | Jalur Admin terakhir dan mutasi paralel teruji, termasuk fallback serta histori penugasan | PASS · [Finalisasi dan bimbingan ISCP](../server/test/pengajuan-iscp.postgres.test.js) |
| TA-01 | Uji kelayakan TA sebelum ISCP selesai, lalu buat draf BARU/LANJUT dengan proposal privat | Prasyarat belum selesai ditolak; mahasiswa tidak dapat mengakses draf/berkas orang lain | Gate tahap, duplikasi, kepemilikan, PDF privat, dan jalur draf lulus | PASS · [Pengajuan TA](../server/test/pengajuan-ta.postgres.test.js) |
| TA-02 | Selesaikan pemeriksaan admin dan reviewer pada urutan berbeda; uji hasil parsial, review versi lama, kuota serta penugasan sah | Belum layak sebelum seluruh gate sah; warisan tercatat sekali dari ISCP | Hasil dan histori sesuai assertion. Penugasan yang tidak sah ditolak, tanpa timpa histori | PASS · [Finalisasi TA](../server/test/pengajuan-ta.postgres.test.js) |
| BIM-01 | Catat bimbingan online/offline, unggah PDF, lakukan revisi berulang dan uji versi stale | Hak akses dan versi berkas terjaga; hitungan memakai sesi valid | Skenario REST/PostgreSQL untuk tiga tahap lulus. UI ISCP/TA juga diuji dengan fixture API | PASS · [Bimbingan KP](../server/test/bimbingan.postgres.test.js) · [ISCP](../server/test/pengajuan-iscp.postgres.test.js) · [TA](../server/test/pengajuan-ta.postgres.test.js) · UI-01 |
| ACC-01 | Pembimbing mencari pengajuan siap, memberi ACC KP di Chrome, lalu mahasiswa membaca bukti sendiri | UI, API Pembimbing, API Mahasiswa dan PostgreSQL menunjukkan bukti yang sama | Satu bukti dan satu histori tersimpan; tahap menjadi SELESAI; snapshot menunjukkan 10 sesi pada periode fixture | PASS · E2E-01 |
| ACC-02 | ACC satuan dan bulk dengan batch valid, invalid, stale dan konkuren | Seluruh batch atomik, retry idempotent, mutasi bimbingan terkunci setelah selesai | Rollback, konkurensi, filter dan kesiapan lulus. TA ditolak pada 9 sesi dan berhasil pada 10 sesi | PASS · [ACC KP](../server/test/penyelesaian-kp.postgres.test.js) · [ACC ISCP](../server/test/pengajuan-iscp.postgres.test.js) · [ACC TA](../server/test/pengajuan-ta.postgres.test.js) |
| ACC-03 | Pembimbing memberi ACC ISCP dan TA dari Chrome dengan data yang disiapkan melalui suite PostgreSQL. Mahasiswa membaca bukti masing-masing | Keputusan UI tersimpan, snapshot mengikuti tahap, bukti yang terlihat di kedua role sama | Bukti ISCP lulus memakai minimum periode fixture. Bukti TA lulus dengan minimum 10. PostgreSQL mencatat Pembimbing yang memberi ACC dan status SELESAI | PASS · E2E-03 |
| E2E-02 | Simulasikan tiga periode melalui penugasan resmi, bimbingan dan transisi berikutnya. Gunakan pengajuan KP yang sudah disetujui sebagai fixture awal | Progres, asal Pembimbing dan pemakaian kuota tetap terpisah antarperiode/tahap | H25 lulus dengan hitungan KP/ISCP/TA per periode sebesar 10/0/0, 15/10/0, dan 12/15/10. Pengajuan KP dari awal diuji terpisah pada KP-01 dan KP-02 | PASS · [Skenario H25](../server/test/pengajuan-ta.postgres.test.js) |
| NOTIF-01 | Validasi atau minta revisi bimbingan KP; periksa inbox, jumlah belum dibaca dan SSE; uji rollback | Hanya penerima terkait memperoleh notifikasi, dan rollback tidak menerbitkan event | Inbox serta event terverifikasi melalui REST dan tes, termasuk rollback dan retry | PASS · [Bimbingan HTTP](../server/test/bimbingan.postgres.test.js) · [Realtime](../server/test/realtime.test.js) |
| MON-01 | Buka tiga menu Monitoring Mahasiswa setelah login nyata | Jika sudah diimplementasikan, menu menampilkan status, review, dan histori | Ketiganya menampilkan Modul Sedang Dalam Tahap Pengembangan | BELUM TERSEDIA · E2E-01 |
| FULL-UI | Jalankan seluruh pengajuan KP/ISCP/TA dari draf sampai ACC melalui UI semua aktor | Rangkaian lengkap dapat direplikasi melalui antarmuka | Rangkaian inti tervalidasi via REST/DB. Browser nyata mencakup E2E-01 dan E2E-03; UI-01 menggunakan fixture | BELUM TERVERIFIKASI PENUH |

**E2E-01** menggunakan Chrome headless, frontend Vite, aplikasi Express aktual, dan PostgreSQL TEST. Login memakai akun uji dengan sandi acak. Skenario ACC dimulai dari fixture KP yang sudah siap agar transaksi ACC dapat diuji langsung dari UI. Setelah operasi, bukti diverifikasi lewat endpoint kedua role dan Prisma. Email reset ditangkap melalui mail sink tanpa mengirim email eksternal.

**E2E-03** menggunakan stack yang sama. Suite TA menyiapkan pengajuan TA sampai 10 sesi dan menyiapkan ISCP melalui alur H25. Chrome melakukan ACC melalui tab TA dan ISCP, lalu memeriksa bukti melalui REST sebagai Pembimbing dan Mahasiswa. Prisma memverifikasi snapshot, pemberi ACC, dan status pengerjaan.

**UI-01** menggunakan Chrome dengan fixture API. Pengujian meliputi daftar bimbingan KP/ISCP/TA, penyaringan konteks mahasiswa, revisi dan PDF bimbingan, bukti ACC ISCP/TA, alur daftar dan detail penugasan reviewer, serta filter, ACC dan pemulihan halaman kosong di workspace TA. Hasil ini menguji perilaku komponen dan responsivitas.

## C. Temuan dan rekomendasi

| ID | Severity | Langkah reproduksi dan bukti | Dampak | Tindak lanjut |
| --- | --- | --- | --- | --- |
| QA-01 | Sedang | Dari login pilih Lupa Password. Chrome hanya menampilkan teks bantuan. Pencarian route UI tidak menemukan formulir reset atau perubahan sandi saat sudah login. Backend diuji terpisah dan berhasil | Pengguna belum dapat menyelesaikan pemulihan sandi mandiri dari UI proyek | Lengkapi alur setelah scope UI akun dikonfirmasi, kemudian uji tautan email hingga login ulang. [Form login](../client/src/components/auth/LoginForm.jsx) · [Route auth](../server/src/routes/auth.routes.js) |
| QA-02 | Sedang | Login Mahasiswa, klik Status Pengajuan, Hasil Review Proposal dan Riwayat Akademik. Ketiganya menampilkan placeholder; Dashboard hanya berisi pengantar | Mahasiswa harus membuka pengajuan tahap terkait untuk membaca perkembangan. Presentasi menu Monitoring perlu menyebutkan batas ini | Tentukan apakah menu akan dilengkapi atau disembunyikan sebelum demo kampus. [Route Mahasiswa](../client/src/App.jsx) · [Dashboard](../client/src/pages/mahasiswa/DashboardMahasiswaPage.jsx) |
| QA-03 | Rendah | Jalankan suite server. Tes kontrak awal mendapatkan 236 rute baseline setelah dua pengecualian lama, sementara fixture mengharapkan 225 | Penambahan route yang sah membuat regresi kontrak tampak gagal | Diperbaiki pada tes. Sebelas tambahan diverifikasi dengan prefiks dan metode HTTP. Hash 225 rute lama dan OpenAPI dipertahankan. [Tes kontrak](../server/test/backend-modularization.test.js) |
| QA-04 | Rendah | Bandingkan bagian keputusan akhir pada dokumen siklus umum dengan kontrak tahap aktual dan hasil ISCP/TA | Penjelasan umum dapat membuat penguji mengira semua tahap memerlukan aksi finalisasi manual Kaprodi | Selaraskan dokumen umum dengan keputusan tahap yang sudah disepakati sebelum materi evaluasi dipakai. [Siklus umum](academic-lifecycle.md) · [Kontrak TA](ta-backend/api.md) |

## D. Audit aturan bisnis

- **Kelayakan lintas tahap** bergantung pada bukti penyelesaian yang sah. ACC membuka kelayakan dan mahasiswa tetap membuat pengajuan berikutnya sendiri. Pengujian mencakup sumber ambigu, bukti tidak konsisten, dan akses data milik mahasiswa lain.
- **Administrasi, review dan penetapan Pembimbing** memegang tanggung jawab berbeda. KP tetap mengikuti keputusan akhir Kaprodi. Untuk ISCP/TA, pengujian memverifikasi rekonsiliasi setelah ACC admin serta review yang sah, dan bahwa satu Pembimbing aktif diwariskan atau jalur manual dipakai ketika syarat waris tidak terpenuhi.
- **Penyelesaian tahap** menghitung sesi berstatus TERVALIDASI pada pengajuan yang sama. KP dan ISCP memakai aturan periode. TA memakai minimum tetap 10. Bukti dan histori harus tersimpan secara atomik. Skenario stale, retry, dan konflik pada pemilihan massal diuji.
- **Perlindungan data** menggunakan autentikasi, role aktif, penugasan, kepemilikan dan batas Prodi sesuai operasi. PDF privat memakai pemeriksaan akses server. Validasi mencakup percobaan mahasiswa lain, pembimbing lain, reviewer di luar penugasan dan sejumlah role yang salah.

## E. Hasil regresi dan lingkungan

| Pemeriksaan | Hasil |
| --- | --- |
| `node --test client/test` | 278 lulus. |
| `node --test` di workspace server, flag mutatif default nonaktif | 79 lulus, 13 dilewati. Regresi kontrak lulus setelah koreksi daftar route. Tes database yang diperlukan untuk QA dijalankan terpisah. |
| REST/PostgreSQL untuk pengajuan KP, bimbingan, penyelesaian KP, ISCP dan TA | 54 lulus. |
| Data diri dan verifikasi Admin Prodi pada PostgreSQL TEST | 8 lulus. |
| Pengulangan suite ACC KP dengan subtes Chrome dan reset sandi PostgreSQL | 7 lulus, termasuk subtes tambahan untuk login, ACC, logout, bukti lintas role dan reset. |
| Pengulangan suite TA dengan Chrome terhubung ke REST/PostgreSQL | 16 lulus, termasuk skenario browser ACC ISCP dan TA. |
| Build frontend | Lulus. Vite masih memberi peringatan ukuran chunk di atas 500 kB. |

Database pengajuan dan ACC memakai `sipkita_test_kp_d1_spp_20261105070147_1066f27b`. Data diri dan verifikasi memakai `sipkita_master_import_test`. Suite memeriksa identitas database sebelum membuat fixture dan membersihkan data milik pengujian setelah selesai. Browser nyata menggunakan TEST yang sama. Database utama tidak ditulis atau direset. Tidak ada migrasi atau perubahan aturan bisnis yang dilakukan selama QA.

Bukti eksekusi lokal tersedia di direktori temporary Windows. Log `sipkita-qa-db.log` dan `sipkita-qa-diri.log` mencatat rangkaian REST/PostgreSQL asli. Log `sipkita-qa-real-browser.log` dan `sipkita-qa-real-lanjutan.log` mencatat browser nyata. Log `sipkita-qa-server-final.log`, `sipkita-qa-client.log`, dan `sipkita-qa-build.log` mencatat regresi dan build. Pengulangan pengujian memakai sebagian skenario yang sama sehingga hasil suite dilaporkan terpisah.

## F. Putusan

**NOT FULLY VERIFIED.** Alur inti yang diuji dapat ditunjukkan dengan data TEST. Sebelum menilai kesiapan penyerahan secara menyeluruh, verifikasi alur browser KP/ISCP/TA lintas semua aktor terhadap backend yang sama, lalu pastikan batas cakupan Monitoring dan pemulihan sandi dinyatakan di materi evaluasi. Ganti sandi mandiri, SMTP eksternal, seminar, dan fitur di luar scope tidak diklaim lulus.
