# Progres implementasi Backend TA � PRD 03B v1.1

## Batas dan keputusan

Pengujian mutatif memakai PostgreSQL lokal sipkita_test_kp_d1_spp_20261105070147_1066f27b dan storage lokal sementara. Identitas database diperiksa sebelum migrasi/fixture. Kode frontend tidak diedit dalam task ini.

Engine ISCP diperluas dengan parameter tahap eksplisit, default ISCP tetap berlaku. TA memakai source ISCP. Master proposal ditentukan oleh SIPKITA_TA_PROPOSAL_CODE dan harus berbeda dari proposal KP/ISCP. K5/K6 TA dan jadwal perlu disiapkan di lingkungan deployment. Konfigurasi operasional development belum diverifikasi.

## Checkpoint fase

| Fase | Hasil implementasi | Verifikasi nyata |
| --- | --- | --- |
| A | Policy K5 TA, K6 existing, eligibility dasar dan operasional additive | HTTP konfigurasi, proposal wajib, prasyarat, role, owner, Prodi |
| B | Adapter draft BARU/LANJUT, topik versi sendiri, upload/reuse privat, submit/revisi/histori | HTTP duplicate race, upload proposal baru, akses file, submit idempotent, histori sumber |
| C | Adapter pemeriksaan berkas/nilai dan keputusan administratif | HTTP expected_snapshot, ACC/TIDAK_ACC, histori, scope Prodi, rollback |
| D | Registry TA, kuota khusus/GABUNGAN, draf/publikasi, review versi terkini | HTTP publikasi tanpa akses pada draf, kuota nol dan rollback, stale proposal, revisi |
| E | Finalisasi otomatis dan WARISAN ISCP, manual/quota, jadwal/draf, retry | Admin-last/reviewer-last, rollback tanpa event, retry bersamaan, sumber rusak, fallback, Reviewer pending dinonaktifkan |
| F | Engine bimbingan generik mahasiswa dan adapter Pembimbing TA | HTTP online/offline, lampiran privat, revisi versi, bulk atomik/idempotent, ganti ditolak setelah bimbingan |
| G | Penyelesaian individual/bulk, minimum TA per periode, snapshot dan terminal lock | HTTP minimum hilang/kurang/cukup, role, retry, bulk concurrency, administratif tetap ACC |
| H | Regresi KP/ISCP, cohort P1/P2/P3, SSE, OpenAPI, Prisma | PASS pada suite gabungan dan pengulangan TA terakhir |

Migrasi baru 20261128000000_kuota_reviewer_ta hanya mengganti CHECK cakupan Reviewer dengan KP/ISCP/TA/GABUNGAN dalam transaksi. Sembilan migrasi lama tidak diedit. Prisma migrate deploy dan migrate status berhasil di TEST, sepuluh migrasi selesai. Prisma validate PASS. Representasi String Prisma existing mencukupi, tanpa perubahan schema pada task ini.

## Pemetaan acceptance criteria

| ID | Bukti yang dijalankan |
| --- | --- |
| H01 | TA HTTP role/owner/prasyarat; bukti ISCP dengan status tidak konsisten membuat eligibility false |
| H02 | TA BARU/LANJUT dan referensi sumber sah |
| H03 | K5 kosong/opsional/reuse proposal ditolak; identitas proposal scoped |
| H04 | Versi topik TA, proposal direvisi, dokumen/histori lama tersimpan |
| H05 | Dua draft bersamaan, submit kurang dokumen, submit berulang; jadwal tutup juga pada regresi engine ISCP |
| H06 | TA auth/role/owner/stage/Prodi/PDF privat dan scope penugasan |
| H07 | TA pemeriksaan per item, ACC/TIDAK_ACC, histori; revisi administratif lengkap juga diuji pada engine ISCP |
| H08 | Deploy migrasi tambahan pada baseline sembilan migrasi; TA diterima, scope ilegal ditolak tanpa menambah row |
| H09 | Draf TA tanpa hak review; kuota Reviewer nol menolak publikasi dan mempertahankan seluruh penugasan lama |
| H10 | Reviewer belum lengkap/TIDAK_LAYAK tidak finalisasi; nonaktivasi pemeriksa pending memicu evaluasi TA |
| H11 | Keputusan stale setelah revisi proposal TA ditolak; histori tetap ada |
| H12 | TA admin-last dan reviewer-last menghasilkan WARISAN tanpa endpoint Kaprodi tambahan |
| H13 | TA BARU/LANJUT tanpa kuota manual; batas nol khusus dan GABUNGAN tidak menghalangi warisan |
| H14 | TA pemakaian melebihi batas, sisa manual nol; race manual/warisan juga diuji pada engine ISCP |
| H15 | Sumber ISCP sah tetapi dosen tidak eligible membuka manual, tetap ditolak tanpa kuota/nol; sumber rusak fail closed |
| H16 | Disposisi tutup, pembukaan, Wariskan Ulang; guard periode juga diuji regresi ISCP |
| H17 | Dua retry TA bersamaan, draf tertunda, idempotensi existing; pemicu Admin/Reviewer paralel diuji engine ISCP |
| H18 | Penggantian TA setelah bimbingan ditolak; penggantian sebelum bimbingan dan histori diuji engine ISCP/KP |
| H19 | TA offline/online, lampiran PDF privat, revisi versi, stale bulk rollback dan validasi massal |
| H20 | Progress TA menghitung sesi unik, revisi tidak double count, cohort memeriksa bimbingan ISCP tidak dihitung sebagai TA |
| H21 | TA minimum K6 hilang/kurang/cukup, role salah |
| H22 | ACC TA individual dan bulk bersamaan, retry, satu bukti, administratif tetap ACC |
| H23 | Mutasi TA setelah SELESAI ditolak dan histori masih dapat dibaca |
| H24 | SSE owner/audience/rollback existing, metadata TA dan periode, rollback pewarisan TA tanpa event |
| H25 | Cohort 37 mahasiswa KP, 25 pewarisan ISCP dan 10 pewarisan TA melalui engine resmi |
| H26 | Suite PostgreSQL KP, ISCP, bimbingan dan penyelesaian existing |

Kasus yang disebut sebagai regresi engine bersama diuji pada KP/ISCP. Hal tersebut dibedakan dari fixture HTTP TA pada tabel ini.

## Cohort H25

| Periode | KP resmi | ISCP warisan | TA warisan |
| --- | --- | --- | --- |
| P1 | 10 | 0 | 0 |
| P2 | 15 | 10 | 0 |
| P3 | 12 | 15 | 10 |

Kuota manual ISCP/TA tidak dibuat. Lineage sumber, beban, sisa KP dan histori periode diperiksa.

Batas fixture cohort disampaikan eksplisit. Sumber KP dimulai setelah ACC administratif sebagai data sintetis. Review, penetapan Pembimbing KP, bimbingan, ACC penyelesaian, pengajuan ISCP/TA, proposal baru, administrasi/review, pewarisan dan penyelesaian ISCP melewati HTTP engine produksi. Penugasan WARISAN tidak ditulis langsung oleh fixture. Draft sampai administrasi KP dicakup suite regresi KP tersendiri.

## File/lapisan

- Routes dan mounting � app.js, pengajuan-iscp.routes.js, admin-pengajuan-iscp.routes.js, bimbingan-mahasiswa.routes.js, bimbingan-pembimbing.routes.js, penyelesaian-kp.routes.js.
- Controller � pengajuan-iscp, admin-pengajuan-iscp, kaprodi-workspace, review-proposal-kp, bimbingan, penyelesaian-kp.
- Policy/service � continuation-policy, keluarga pengajuan-iscp dan admin-pengajuan-iscp, finalisasi-iscp/readiness, reviewer-stage, review-proposal-kp, penugasan-reviewer-kp, kaprodi-workspace/query, disposisi-pembimbing, konfigurasi-akademik, bimbingan, penyelesaian-kp/readiness, realtime.
- Dokumentasi server � config/ta-openapi.js dan config/swagger.js. Matriks lengkap path/payload ada di api.md.
- Pengujian � pengajuan-ta.postgres.test.js, realtime.test.js, docs.test.js, assertion cakupan pada pengajuan-iscp.postgres.test.js dan histori migrasi pada pengajuan-kp.postgres.test.js.
- Migrasi baru � server/prisma/migrations/20261128000000_kuota_reviewer_ta/migration.sql.

## Kendala dan batas verifikasi

- Pembukaan jadwal belum memicu pewarisan otomatis; retry memakai operasi existing.
- Test storage lokal memverifikasi PDF/versioning/cleanup. Bucket Supabase deployment belum diuji dalam sesi ini.
- Test pg memberi peringatan client.query bersamaan yang juga berasal dari pola Promise.all Prisma existing. Assertion tetap lulus; driver tidak diubah.
- Discovery runner node --test awal sempat menjalankan skrip operasional K3 dalam folder test. Skrip tersebut membaca sipkita_dev, termasuk smoke read-only, tanpa flag --execute dan tanpa write. Runner dihentikan lalu dibatasi pada berkas .test.js dengan DATABASE_URL TEST eksplisit.
- Tidak ada perubahan kode client atau penulisan database utama dari implementasi ini. Perubahan pengguna yang telah ada di working tree dipertahankan.

## Hasil akhir

Fase A?H selesai dengan pengujian terarah PASS. Cakupan setiap acceptance criterion mengikuti matriks di atas, termasuk pembedaan kasus TA spesifik dan regresi engine bersama.

| Pemeriksaan | Hasil aktual |
| --- | --- |
| Suite gabungan PostgreSQL KP/ISCP/TA, bimbingan, penyelesaian, realtime dan OpenAPI | 65 PASS, 0 FAIL, 0 SKIP |
| Suite TA terakhir setelah penambahan smoke seluruh adapter endpoint | 15 PASS, 0 FAIL, 0 SKIP |
| Suite server khusus berkas .test.js dengan opt-in PostgreSQL nonaktif | 72 PASS, 0 FAIL, 13 SKIP dari 85 tes |
| OpenAPI + realtime terarah | 15 PASS, 0 FAIL |
| Prisma validate | PASS |
| Prisma migrate status pada TEST | Up to date, 10 migrasi selesai |
| CHECK kuota Reviewer | KP/ISCP/TA/GABUNGAN diterima, nilai ilegal ditolak |
| git diff --check | PASS |

Jumlah suite saling beririsan, bukan total kasus unik. Tiga belas SKIP adalah suite PostgreSQL opt-in pada runner unit; suite PostgreSQL relevan dijalankan terpisah dengan opt-in aktif.

Command regresi dari server memakai node --test --test-concurrency=1 --test-reporter=spec dengan berkas pengajuan-ta.postgres.test.js, pengajuan-iscp.postgres.test.js, pengajuan-kp.postgres.test.js, bimbingan.postgres.test.js, penyelesaian-kp.postgres.test.js, realtime.test.js, docs.test.js. Flag SIPKITA_TA_REAL_DB, SIPKITA_ISCP_REAL_DB, SIPKITA_PENGAJUAN_KP_REAL_DB, SIPKITA_BIMBINGAN_REAL_DB dan SIPKITA_PENYELESAIAN_KP_REAL_DB diaktifkan. Seluruh fixture memverifikasi target TEST sendiri.

Log lokal sementara tersedia sebagai sipkita-ta-complete.log, sipkita-ta-final.log dan sipkita-ta-unit-safe.log di direktori TEMP pengguna.

Tidak ada blocker keputusan bisnis baru. Kesiapan deployment membutuhkan konfigurasi master/jadwal TA dan identitas proposal resmi di lingkungan tujuan, serta izin penerapan migrasi Reviewer TA ke lingkungan tersebut. Tidak ada langkah deployment database utama dilakukan pada task ini.


Modularisasi PRD 03B.1 selesai melalui checkpoint R0-R6. Struktur internal dan bukti kompatibilitas tersedia di [refactor.md](./refactor.md). Seluruh URL/payload/response pada dokumen ini tetap berlaku.
