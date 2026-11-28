# Modularisasi backend ISCP dan TA

Implementasi PRD 03B.1 selesai. Semua checkpoint R0-R6 lulus. Baseline adalah working tree pengguna pada awal task, sehingga perubahan terdahulu tetap dipertahankan.

## Checkpoint dan bukti

| Checkpoint | Hasil | Pengujian PostgreSQL TEST |
| --- | --- | --- |
| R0 | PASS | 66 tes baseline; 225 entri route, OpenAPI dan hash file terlarang direkam |
| R1 | PASS | 36 tes ISCP/TA untuk pengajuan, dokumen, lineage dan seluruh lifecycle |
| R2 | PASS | 21 tes ISCP untuk administrasi, revisi, dokumen dan finalisasi |
| R3 | PASS | 36 tes ISCP/TA untuk readiness, dua urutan keputusan, warisan, concurrency, fallback dan kuota |
| R4 | PASS | 44 tes bimbingan KP/ISCP/TA dan lifecycle terkait |
| R5 | PASS | 42 tes penyelesaian KP/ISCP/TA, eligibility, snapshot, bulk, idempotensi dan terminal lock |
| R6 | PASS | 66 tes regresi akhir, 5 tes struktur/kontrak; unit 77 PASS dan 13 SKIP |

Jumlah saling beririsan, bukan total kasus unik. Tidak ada assertion bisnis existing yang dilonggarkan atau dihapus.

## Struktur akhir

| Lapisan | Entry point ISCP | Entry point TA | Shared |
| --- | --- | --- | --- |
| Pengajuan | routes/controllers/services pengajuan-iscp | routes/controllers/services pengajuan-ta | pengajuan-reguler-core/rules/context/documents, factory controller |
| Administrasi | routes/controllers/services admin-pengajuan-iscp | routes/controllers/services admin-pengajuan-ta | admin-pengajuan-core/query, factory controller |
| Finalisasi | finalisasi-iscp dan finalisasi-iscp-readiness services | finalisasi-ta dan finalisasi-ta-readiness services | supervisor-inheritance dan finalisasi-readiness-core |
| Bimbingan | bimbingan-iscp routes/controllers/services | bimbingan-ta routes/controllers/services | bimbingan.service.js, factory controller dan route builder |
| Penyelesaian | penyelesaian-iscp routes/controllers/services | penyelesaian-ta routes/controllers/services | penyelesaian-tahap-core, penyelesaian-readiness-core, factory controller dan route builder |
| Policy | iscp-policy.service.js | ta-policy.service.js | continuation-policy.service.js dengan allowlist internal |

Lokasi engine netral adalah server/src/services/shared/. Parser/response bersama berada di server/src/controllers/shared/. Definisi route berulang yang tetap membutuhkan policy role/tahap berada di server/src/routes/shared/. Seluruh module service tetap menggunakan akhiran .service.js.

## Mapping file asal ke tujuan

| Asal | Tujuan dan caller |
| --- | --- |
| pengajuan-iscp.service.js yang menangani dua tahap | Isi engine dipindahkan ke shared/pengajuan-reguler-core.service.js; file asal menjadi adapter ISCP dan pengajuan-ta.service.js mengikat TA_POLICY |
| pengajuan-iscp-rules/context/documents.service.js | Dipindahkan ke shared/pengajuan-reguler-rules/context/documents.service.js; semua import terkait diperbarui, tanpa menyisakan shim yang tidak dipakai |
| admin-pengajuan-iscp.service.js dan admin-pengajuan-iscp-query.service.js | Engine dipindahkan ke shared/admin-pengajuan-core dan admin-pengajuan-query; service/controller/router ISCP/TA terpisah |
| finalisasi-iscp.service.js dan finalisasi-iscp-readiness.service.js | Engine dipindahkan ke shared/supervisor-inheritance dan finalisasi-readiness-core; adapter ISCP/TA dipanggil finalisasi-dispatch.service.js oleh workspace/hook lintas tahap |
| bimbingan.controller.js dan router dengan opsi stage | Factory parser berada di controllers/shared/bimbingan.controller.js; controller/service tahap mengikat stage sendiri; route khusus tahap memasok controller ke builder bersama |
| penyelesaian-kp.service.js dan penyelesaian-kp-readiness.service.js | Engine bersama dipindahkan ke shared/penyelesaian-tahap-core dan penyelesaian-readiness-core; ekspor KP kompatibel dipertahankan |
| Eligibility ISCP/TA di service penyelesaian KP | DTO dan source policy dipindahkan ke penyelesaian-iscp/ta.service.js; helper readiness/snapshot tetap netral |
| Guard storage privat dan snapshot yang memicu circular dependency | shared/proposal-storage.service.js dan shared/completion-snapshot.service.js memutus siklus antar pengajuan, readiness, dan penyelesaian |

Adapter TA tidak mengimpor implementasi ISCP. Adapter ISCP tidak mengimpor implementasi TA. Core tidak mengimpor adapter tahap; pengecekan import graph juga memastikan tidak ada circular import yang melewati core. Helper KP yang sudah reusable untuk transaksi, lock, scope dan kandidat tetap digunakan di lokasi existing agar tidak merombak KP secara independen.

## Kompatibilitas route

| Method dan keluarga URL baseline | Wiring akhir | Hasil |
| --- | --- | --- |
| GET/POST /api/mahasiswa/pengajuan-iscp serta seluruh child routes | pengajuan-iscp.routes -> controller ISCP -> service ISCP -> core | Identik |
| GET/POST /api/mahasiswa/pengajuan-ta serta seluruh child routes | pengajuan-ta.routes -> controller TA -> service TA -> core | Identik |
| GET/PATCH/POST /api/admin-prodi/pengajuan-iscp/ta beserta PDF/keputusan | Adapter router/controller/service sesuai tahap -> core Admin | Identik |
| Endpoint Reviewer dan workspace Kaprodi dengan tahap=ISCP/TA | Route lintas tahap tetap terpusat; dispatcher finalisasi memilih adapter tahap | Identik |
| /api/mahasiswa/pengajuan-iscp/:id/bimbingan dan konteksnya | Route/controller/service ISCP -> engine bimbingan | Identik |
| /api/pengajuan/:pengajuanId/bimbingan dan semua child routes | Router generik mahasiswa -> resolver resource milik sesi -> bimbingan-dispatch.controller -> controller/service tahap | Identik |
| /api/pembimbing/bimbingan-iscp/ta dan child routes | bimbingan-iscp/ta.routes -> controller/service sesuai tahap | Identik |
| /api/pembimbing/penyelesaian-iscp/ta dan child routes | penyelesaian-iscp/ta.routes -> controller/service sesuai tahap -> core | Identik |
| /api/mahasiswa/penyelesaian-iscp/ta/:pengajuanId dan /kelayakan-iscp/ta | Adapter penyelesaian mahasiswa sesuai tahap | Identik |
| Seluruh route KP dan alias yang telah ada | Tetap pada entry point KP dan adapter kompatibilitas yang diperlukan | Identik |

Seluruh 225 entri method/path/prefix dibandingkan dengan baseline R0. OpenAPI publik juga identik. Payload, envelope, status/error, query, multipart field, pagination, actor scope, transaksi dan event dipertahankan oleh parser/engine yang sama dan diverifikasi melalui regresi HTTP. Rate limiter pengajuan dan bimbingan tetap memakai instance bersama lintas ISCP/TA.

Nama file router TA untuk bimbingan memuat entry point Pembimbing. Endpoint mahasiswa TA yang sejak awal generik sengaja tetap pada router mahasiswa bersama dengan dispatch berdasarkan resource, tanpa URL alias baru.

## Pengujian dan isolasi

Target semua operasi mutatif adalah PostgreSQL lokal sipkita_test_kp_d1_spp_20261105070147_1066f27b. Setiap fixture memeriksa host dan SELECT current_database(). Runner/subprocess juga diberi DATABASE_URL TEST secara eksplisit. Storage pengujian berupa direktori lokal sementara. Tidak ada runner discovery bebas yang menjalankan skrip deployment K3.

Regresi akhir memakai node --test --test-concurrency=1 --test-reporter=spec dengan berkas pengajuan-ta.postgres.test.js, pengajuan-iscp.postgres.test.js, pengajuan-kp.postgres.test.js, bimbingan.postgres.test.js, penyelesaian-kp.postgres.test.js, realtime.test.js dan docs.test.js. Flag opt-in PostgreSQL relevan diaktifkan. Log per fase berada pada TEMP pengguna dengan nama sipkita-modular-R0.log sampai sipkita-modular-R6.log.

Unit runner hanya memilih berkas berakhiran .test.js dan mengikat koneksi TEST. Hasil akhir 90 tes: 77 PASS, 0 FAIL, 13 SKIP. SKIP baseline tetap karena opt-in khusus tidak diaktifkan dalam runner unit. KP/ISCP/TA, bimbingan dan penyelesaian dijalankan nyata melalui runner regresi terpisah. Suite auth fixture development, verifikasi/data diri, master dosen/mahasiswa, impor, konfigurasi K1/K2 dan kurikulum berada di luar scope dan tetap opt-in.

Tes tambahan backend-modularization.test.js mengunci fingerprint 225 route dan OpenAPI dari baseline R0, memeriksa arah dependency/cycle core, policy allowlist termasuk constructor/__proto__, dan satu instance limiter lintas tahap. Fixture fingerprint tidak memuat kredensial atau data pribadi.

Cohort existing tetap menghasilkan P1=10 KP/0 ISCP/0 TA, P2=15/10/0, P3=12/15/10. Fixture KP dimulai setelah administrasi. Penugasan, bimbingan, penyelesaian dan lifecycle lanjutan memakai engine HTTP; ini tidak mengklaim cohort menguji pengajuan awal KP.

Prisma validate PASS. Prisma migrate status TEST up to date dengan 10 migrasi existing, tanpa menjalankan migrasi/seed. Hash 241 file frontend/schema/migration identik R0. git diff --check PASS.

## Batas verifikasi

Tidak ada perubahan frontend, schema, migration, konfigurasi deployment atau write database utama. Perubahan pengguna sebelumnya tetap dipertahankan. Tidak ada blocker bisnis baru. Deployment/cloud dan bucket Supabase tidak diuji dalam refactor ini. Peringatan pg client.query bersamaan dan MockTimers experimental dari baseline tetap tercatat, tanpa mengubah driver atau assertion.
