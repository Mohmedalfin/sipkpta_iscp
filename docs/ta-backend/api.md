# Kontrak API aktual TA ? PRD 03B

Semua JSON memakai envelope success/data atau success=false/error. Bearer JWT dengan role aktif wajib. Adapter per tahap memakai validator, transaksi dan storage shared core netral.

| Method | URL aktual | Role | Operasi |
| --- | --- | --- | --- |
| GET | /api/mahasiswa/kelayakan-ta | MAHASISWA | Kelayakan dasar ISCP dan kesiapan per periode/jalur TA |
| GET | /api/mahasiswa/pengajuan-ta | MAHASISWA | Daftar sendiri atau buat draft TA BARU/LANJUT |
| POST | /api/mahasiswa/pengajuan-ta | MAHASISWA | Daftar sendiri atau buat draft TA BARU/LANJUT |
| GET | /api/mahasiswa/pengajuan-ta/{id} | MAHASISWA | Detail atau edit draft TA milik sendiri |
| PATCH | /api/mahasiswa/pengajuan-ta/{id} | MAHASISWA | Detail atau edit draft TA milik sendiri |
| POST | /api/mahasiswa/pengajuan-ta/{id}/dokumen | MAHASISWA | Unggah PDF baru atau reuse nonproposal sesuai K5 |
| GET | /api/mahasiswa/pengajuan-ta/{id}/dokumen/{docId}/file | MAHASISWA | Unduh dokumen privat |
| POST | /api/mahasiswa/pengajuan-ta/{id}/kirim | MAHASISWA | Submit atomik dengan setuju_pernyataan=true |
| POST | /api/mahasiswa/pengajuan-ta/{id}/revisi | MAHASISWA | Revisi administratif JSON atau proposal multipart sesuai versi |
| GET | /api/mahasiswa/pengajuan-ta/{id}/riwayat | MAHASISWA | Histori versi dan keputusan TA |
| GET | /api/admin-prodi/pengajuan-ta | ADMIN_PRODI | Antrean administrasi TA dalam cakupan Prodi |
| GET | /api/admin-prodi/pengajuan-ta/{id} | ADMIN_PRODI | Detail, snapshot dan histori administrasi |
| GET | /api/admin-prodi/pengajuan-ta/{id}/dokumen/{docId}/file | ADMIN_PRODI | Unduh dokumen TA dalam cakupan pemeriksaan |
| PATCH | /api/admin-prodi/pengajuan-ta/{id}/pemeriksaan-berkas | ADMIN_PRODI | Pemeriksaan berkas menggunakan expected_snapshot |
| PATCH | /api/admin-prodi/pengajuan-ta/{id}/pemeriksaan-nilai | ADMIN_PRODI | Pemeriksaan akademik menggunakan expected_snapshot |
| POST | /api/admin-prodi/pengajuan-ta/{id}/keputusan | ADMIN_PRODI | ACC/TIDAK_ACC administratif dan evaluasi pewarisan otomatis |
| GET | /api/pembimbing/bimbingan-ta | PEMBIMBING | Daftar bimbingan TA yang ditugaskan |
| GET | /api/pembimbing/bimbingan-ta/ringkasan | PEMBIMBING | Ringkasan bimbingan TA |
| POST | /api/pembimbing/bimbingan-ta/bulk-validasi | PEMBIMBING | Validasi sesi terpilih atomik |
| GET | /api/pembimbing/bimbingan-ta/{id} | PEMBIMBING | Detail sesi TA dan histori |
| POST | /api/pembimbing/bimbingan-ta/{id}/keputusan | PEMBIMBING | Keputusan dengan expected_versi_pengiriman |
| GET | /api/pembimbing/bimbingan-ta/{id}/lampiran/{lampiranId}/file | PEMBIMBING | Lampiran privat sesi yang ditugaskan |
| GET | /api/pembimbing/penyelesaian-ta | PEMBIMBING | Daftar kesiapan, ringkasan per status, dan pilihan periode. Ringkasan mengikuti pencarian dan periode. |
| GET | /api/pembimbing/penyelesaian-ta/{pengajuanId} | PEMBIMBING | Minimum tetap 10, progres dan bukti penyelesaian |
| POST | /api/pembimbing/penyelesaian-ta/{pengajuanId}/acc | PEMBIMBING | ACC eksplisit, snapshot dan status SELESAI |
| POST | /api/pembimbing/penyelesaian-ta/acc-bulk | PEMBIMBING | ACC massal terpilih all-or-nothing |
| GET | /api/mahasiswa/pengajuan-ta/bimbingan/konteks | MAHASISWA | Baca konteks bimbingan TA sendiri. Filter opsional: pengajuan_id. Tanpa filter, memprioritaskan pengajuan yang sudah terbuka untuk bimbingan. |
| GET | /api/mahasiswa/penyelesaian-ta/{pengajuanId} | MAHASISWA | Baca hasil penyelesaian sendiri |

## Workspace existing

Semua operasi berikut memakai query tahap=TA, selain endpoint kuota yang memakai cakupan pada query/body. Riwayat disertakan detail, tanpa endpoint histori duplikat.

| Method | Prefix/suffix aktual | Role | Kontrak utama |
| --- | --- | --- | --- |
| GET/POST | /api/admin-prodi/konfigurasi/persyaratan-pengajuan | ADMIN_PRODI | K5 TA REGULER BARU/LANJUT |
| PATCH | /api/admin-prodi/konfigurasi/persyaratan-pengajuan/:id | ADMIN_PRODI | Guard konfigurasi sudah dipakai |
| GET dan GET :id | /api/admin-prodi/konfigurasi/aturan-penyelesaian | ADMIN_PRODI | Referensi aturan TA yang sudah tercatat. Penulisan aturan TA melalui API konfigurasi mengembalikan 409 ATURAN_TA_TETAP. |
| GET | /api/kaprodi/akademik/penugasan-reviewer | KAPRODI | page,limit,periode,q,status,draf_siap,tahap=TA |
| GET | /api/kaprodi/akademik/penugasan-reviewer/:pengajuanId | KAPRODI | Detail, histori dan draf_reviewer.snapshot |
| GET | /api/kaprodi/akademik/penugasan-reviewer/kandidat | KAPRODI | Kandidat eligible dengan filter existing |
| GET/PUT | /api/kaprodi/akademik/penugasan-reviewer/jadwal[/:periodeId] | KAPRODI | tanggal_buka,tanggal_tutup,is_aktif |
| GET | /api/kaprodi/akademik/penugasan-reviewer/beban/:periodeId | KAPRODI | cakupan=TA/GABUNGAN, jumlah penugasan aktif |
| GET | /api/kaprodi/akademik/penugasan-reviewer/beban/:periodeId/dosen/:dosenId/penugasan | KAPRODI | Detail penugasan aktif |
| PUT | /api/kaprodi/akademik/penugasan-reviewer/:id/draf | KAPRODI | snapshot,dosen_ids |
| POST | /api/kaprodi/akademik/penugasan-reviewer/tetapkan | KAPRODI | items berisi id,snapshot; alasan=null atau teks |
| POST | /api/kaprodi/akademik/penugasan-reviewer/:id/reviewer | KAPRODI | dosen_ids, validasi periode dan kelayakan dosen |
| POST | /api/kaprodi/akademik/penugasan-reviewer/bulk | KAPRODI | pengajuan_ids,dosen_id, atomik/idempotent |
| PATCH/POST ganti | /api/kaprodi/akademik/penugasan-reviewer/penugasan/:id[/ganti] | KAPRODI | alasan,dosen_id_baru pada penggantian |
| GET | /api/kaprodi/akademik/penugasan-reviewer/:id/dokumen/:dokumenId/file | KAPRODI | Proposal privat terkini |
| GET | /api/kaprodi/manajemen-pembimbing[/:pengajuanId] | KAPRODI | Readiness TA, sumber ISCP, alasan tertunda, histori dan draf |
| GET | /api/kaprodi/manajemen-pembimbing/:pengajuanId/kandidat | KAPRODI | page,limit,q |
| GET | /api/kaprodi/manajemen-pembimbing/kuota | KAPRODI | Daftar periode |
| GET/PUT | /api/kaprodi/manajemen-pembimbing/kuota/:periodeId[/:dosenId] | KAPRODI | cakupan=TA/GABUNGAN,batas_kuota; beban warisan/manual/reservasi |
| GET/PUT | /api/kaprodi/manajemen-pembimbing/jadwal[/:periodeId] | KAPRODI | Jadwal disposisi TA |
| PUT | /api/kaprodi/manajemen-pembimbing/:pengajuanId/draf | KAPRODI | dosen_id atau null,snapshot |
| POST | /api/kaprodi/manajemen-pembimbing/tetapkan | KAPRODI | items id,snapshot; alasan opsional, publikasi atomik |
| POST | /api/kaprodi/manajemen-pembimbing/:pengajuanId/wariskan-ulang | KAPRODI | Body kosong; created/already_assigned/not_inherited |
| POST | /api/kaprodi/manajemen-pembimbing/:pengajuanId/tetapkan | KAPRODI | dosen_id,expected_dokumen_pengajuan_id,expected_versi_topik_id,alasan |
| POST | /api/kaprodi/manajemen-pembimbing/:pengajuanId/ganti | KAPRODI | dosen_id_baru,expected_penugasan_id,alasan; ditolak setelah draft bimbingan |
| GET | /api/reviewer/pengajuan[/:id] | REVIEWER | tahap=TA, penugasan aktif; detail termasuk versi terkini |
| GET | /api/reviewer/pengajuan/:id/proposal/file | REVIEWER | PDF privat. Parameter opsional `expected_dokumen_pengajuan_id` menghasilkan `409 STALE_PROPOSAL` jika versi sudah berubah. |
| POST | /api/reviewer/pengajuan/:id/review | REVIEWER | hasil_review,catatan_reviewer,expected_dokumen_pengajuan_id,expected_versi_topik_id |
| GET | /api/reviewer/pengajuan/:id/riwayat | REVIEWER | Histori review per versi |
| POST | /api/reviewer/review/bulk-layak | REVIEWER | konfirmasi,items dengan expected proposal/topik, atomik |
| GET/POST | /api/pengajuan/:pengajuanId/bimbingan | MAHASISWA | Tahap TA ditentukan dari resource milik sesi; daftar/buat draft |
| GET/PATCH | /api/pengajuan/:pengajuanId/bimbingan/:id | MAHASISWA | Detail/edit draft |
| GET | /api/pengajuan/:pengajuanId/bimbingan/progres | MAHASISWA | Sesi TERVALIDASI unik dengan minimum tetap 10 untuk TA. |
| POST | /api/pengajuan/:pengajuanId/bimbingan/:id/kirim atau revisi | MAHASISWA | ringkasan,tanggal_bimbingan dan multipart files sesuai mode |
| GET | /api/pengajuan/:pengajuanId/bimbingan/:id/riwayat | MAHASISWA | Histori versi |
| GET | /api/pengajuan/:pengajuanId/bimbingan/:id/lampiran/:lampiranId/file | MAHASISWA | Lampiran privat |

## Payload dan respons penting

Draft LANJUT memakai periode_akademik_id, pilihan_topik=LANJUT, pengajuan_prasyarat_id opsional. BARU menambahkan tema_penelitian_id, judul_penelitian, objek_penelitian, lokasi_penelitian. Pengajuan sumber selalu diverifikasi server.

Upload proposal memakai multipart file dan kode_jenis. Reuse nonproposal memakai JSON kode_jenis dan sumber_dokumen_pengajuan_id. Proposal wajib baru. Identitas master proposal TA dari SIPKITA_TA_PROPOSAL_CODE harus berbeda dari kode KP/ISCP.

Submit memakai setuju_pernyataan=true. Pemeriksaan Admin memakai expected_snapshot dari detail. Pemeriksaan berkas menyertakan dokumen dengan id,status,catatan sesuai putusan. Keputusan Admin memakai status=ACC/TIDAK_ACC dan catatan sesuai transisi.

Revisi administratif memakai JSON aksi=SIMPAN/KIRIM,kategori=BERKAS/NILAI,fields. Revisi proposal memakai multipart file,expected_dokumen_pengajuan_id,expected_versi_topik_id,catatan dan perubahan topik yang diizinkan.

Keputusan bimbingan memakai hasil,expected_versi_pengiriman,catatan. Bulk memakai konfirmasi_sudah_diperiksa dan items dengan bimbingan_id,expected_versi_pengiriman. ACC penyelesaian individual memakai catatan_penyelesaian opsional, bulk memakai pengajuan_ids. ACC baru mengembalikan 201, retry 200.

Read/update/idempotent 200, create 201 sesuai kontrak existing. Error 400 payload/parameter, 401 sesi, 403 role/Prodi, 404 resource di luar scope, 409 status/snapshot/jadwal/kuota, 422 gate/dokumen. Detail mengandung histori sehingga tidak membutuhkan endpoint histori baru untuk setiap aktor.

Finalisasi dipicu transaksi Admin atau Reviewer terakhir. Warisan sah mengabaikan batas angka manual, tetap dihitung sebagai pemakaian. Jadwal/periode/draf menunda penugasan dan menyediakan retry. Event server pascacommit membawa tahap TA. Mutasi terkunci sesudah SELESAI.

Endpoint TA memakai adapter engine ISCP. Endpoint bersama KP/ISCP dipertahankan. Konfigurasi development belum diperiksa. Hasil PASS/FAIL aktual per fase dicatat di progress.md.

## Matriks status HTTP TA spesifik

Seluruh kombinasi method/path TA pada tabel ini telah dipanggil oleh fixture HTTP TA. Edit draft, list/ringkasan/detail Pembimbing, serta filter readiness penyelesaian diuji pada pengulangan terakhir.

| Method | URL | Role | Query/Body | Respons/error penting | Reuse/Baru | Test |
| --- | --- | --- | --- | --- | --- | --- |
| GET | /api/mahasiswa/kelayakan-ta | MAHASISWA | ID resource dan scope sesi | 200/201 sesuai operasi; 400/401/403/404/409/422 | Existing diperluas | PASS |
| GET | /api/mahasiswa/pengajuan-ta | MAHASISWA | page,limit,periode,status | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| POST | /api/mahasiswa/pengajuan-ta | MAHASISWA | periode_akademik_id,pilihan_topik,prasyarat opsional,field topik BARU | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| GET | /api/mahasiswa/pengajuan-ta/{id} | MAHASISWA | ID resource dan scope sesi | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| PATCH | /api/mahasiswa/pengajuan-ta/{id} | MAHASISWA | field formulir DRAFT | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| POST | /api/mahasiswa/pengajuan-ta/{id}/dokumen | MAHASISWA | multipart file,kode_jenis atau JSON reuse nonproposal | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| GET | /api/mahasiswa/pengajuan-ta/{id}/dokumen/{docId}/file | MAHASISWA | ID resource dan scope sesi | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| POST | /api/mahasiswa/pengajuan-ta/{id}/kirim | MAHASISWA | setuju_pernyataan=true | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| POST | /api/mahasiswa/pengajuan-ta/{id}/revisi | MAHASISWA | JSON aksi,kategori,fields atau multipart proposal dan expected versions | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| GET | /api/mahasiswa/pengajuan-ta/{id}/riwayat | MAHASISWA | ID resource dan scope sesi | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| GET | /api/admin-prodi/pengajuan-ta | ADMIN_PRODI | page,limit,periode,status | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| GET | /api/admin-prodi/pengajuan-ta/{id} | ADMIN_PRODI | ID resource dan scope sesi | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| GET | /api/admin-prodi/pengajuan-ta/{id}/dokumen/{docId}/file | ADMIN_PRODI | ID resource dan scope sesi | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| PATCH | /api/admin-prodi/pengajuan-ta/{id}/pemeriksaan-berkas | ADMIN_PRODI | expected_snapshot,status,dokumen/catatan | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| PATCH | /api/admin-prodi/pengajuan-ta/{id}/pemeriksaan-nilai | ADMIN_PRODI | expected_snapshot,status,dokumen/catatan | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| POST | /api/admin-prodi/pengajuan-ta/{id}/keputusan | ADMIN_PRODI | status,expected_snapshot,catatan | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| GET | /api/pembimbing/bimbingan-ta | PEMBIMBING | ID resource dan scope sesi | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| GET | /api/pembimbing/bimbingan-ta/ringkasan | PEMBIMBING | ID resource dan scope sesi | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| POST | /api/pembimbing/bimbingan-ta/bulk-validasi | PEMBIMBING | konfirmasi_sudah_diperiksa,items dengan expected_versi_pengiriman | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| GET | /api/pembimbing/bimbingan-ta/{id} | PEMBIMBING | ID resource dan scope sesi | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| POST | /api/pembimbing/bimbingan-ta/{id}/keputusan | PEMBIMBING | hasil,expected_versi_pengiriman,catatan | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| GET | /api/pembimbing/bimbingan-ta/{id}/lampiran/{lampiranId}/file | PEMBIMBING | ID resource dan scope sesi | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| GET | /api/pembimbing/penyelesaian-ta | PEMBIMBING | page,limit,search,status,periode_id | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| GET | /api/pembimbing/penyelesaian-ta/{pengajuanId} | PEMBIMBING | ID resource dan scope sesi | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| POST | /api/pembimbing/penyelesaian-ta/{pengajuanId}/acc | PEMBIMBING | catatan_penyelesaian | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| POST | /api/pembimbing/penyelesaian-ta/acc-bulk | PEMBIMBING | pengajuan_ids,catatan_penyelesaian | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |
| GET | /api/mahasiswa/penyelesaian-ta/{pengajuanId} | MAHASISWA | ID resource dan scope sesi | 200/201 sesuai operasi; 400/401/403/404/409/422 | Adapter engine existing | PASS |

Mapping tambahan memakai endpoint existing POST /api/reviewer/proposal/download-bulk dengan tahap=TA. K5 detail menggunakan daftar konfigurasi existing dengan filter scope dan metadata pemakaian; route GET /persyaratan-pengajuan/:id tidak ditambahkan. Histori Admin dan Kaprodi disertakan respons detail. Engine review existing tidak menyediakan upload lembar-review terpisah sehingga adapter TA mengikuti kontrak review aktual.


Modularisasi PRD 03B.1 selesai melalui checkpoint R0-R6. Struktur internal dan bukti kompatibilitas tersedia di [refactor.md](./refactor.md). Seluruh URL/payload/response pada dokumen ini tetap berlaku.
