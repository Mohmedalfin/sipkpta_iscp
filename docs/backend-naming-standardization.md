# Standardisasi penamaan backend SIPKITA

Pedoman pengerjaan ada di [promting.md](../promting.md). Nama baru mengikuti tanggung jawab yang setara di dalam domain. Istilah seperti `Application` dipertahankan pada fungsi pengajuan yang sudah memakai istilah itu, sementara nama file tetap mengikuti istilah domain SIPKITA. Tiap tahap tetap memakai adapter dan engine yang sama seperti sebelum penataan.

## N0 — Inventaris dan batas perubahan

Inventaris mencakup 132 file JavaScript di `server/src`, ekspor, import relatif, dan pemanggilnya. Baseline kontrak memakai 225 entri route dan fingerprint OpenAPI dari `server/test/fixtures/backend-modularization-contract.json`. Sebanyak 266 path frontend, schema, migrasi, dan konfigurasi dependensi diperiksa dengan SHA-256 sebelum dan sesudah penataan.

Lima tes legacy untuk data diri, verifikasi Admin Prodi, master mahasiswa/dosen, dan impor CSV semula mengharuskan nama `sipkita_dev` pada URL masukan sebelum membentuk koneksi TEST. Setup tes sekarang menerima URL TEST langsung dan memverifikasi host lokal, nama pada URL, dan `current_database()` sebelum fixture atau pemeriksaan data. Assertion perilaku fitur tetap digunakan.

## N1–N2 — Pemetaan perubahan

| Domain | Contoh nama lama → baru | File atau pemanggil terdampak |
| --- | --- | --- |
| Pengajuan | `getOwnIscp` → `getOwnIscpApplication`, `submitTa` → `submitTaApplication`, `iscpList` → `listOwnIscpApplicationsController` | Router, controller, dan service ISCP/TA. Nama parameter adapter seperti `applicationId`, `documentCode`, dan `sourceDocumentId` membedakan objek yang diproses. |
| Administrasi | `detailAdminTa` → `getAdminTaApplication`, `getAdminKpController` → `getAdminKpApplicationController` | Router dan controller KP/ISCP/TA serta service adapter ISCP/TA. |
| Reviewer | `listReviewerKpTasks` → `listReviewerTasks`, `assignKpReviewers` → `assignApplicationReviewers` | Dua keluarga router/controller/service, registrasi `app.js`, route Kaprodi dan pengajuan KP, serta query workspace. |
| Pembimbing dan workspace | `options3` → `candidateOptions`, `readKaprodiWorkspace` → `getKaprodiWorkspaceApplication`, `lockKpApplication` → `lockApplication` | Adapter finalisasi, dispatcher, workspace, disposisi, dan pemanggil lock lintas tahap. |
| Bimbingan | `createGuidanceController` → `createBimbinganController`, `selectedId` → `selectedApplicationId` pada adapter | Router mahasiswa/pembimbing, adapter controller dan service, dispatcher, serta alias query finalisasi. |
| Penyelesaian | `completionList` → `listCompletionReadinessController`, `completeBulk` → `approveCompletionBulkController` | Controller dan router tiap tahap beserta factory, query readiness, serta registrasi aturan K6. |
| Akademik | `periodsIndex` → `listPeriodsController`, `availability` → `getAcademicAvailabilityController`, `createIscpRequirement` → `createContinuationStageRequirement` | Controller dan route konfigurasi/ketersediaan, serta service persyaratan lintas tahap. |
| Identitas | `parseOwnProfile` → `parseOwnProfileUpdate`, `parseDecisionBody` → `parseDataDiriDecisionBody` | Controller data diri, controller verifikasi, dan unit/HTTP tests. |
| Pengguna dan impor | `errorWorkbook` → `buildImportErrorWorkbook`, `importErrorsController` → `downloadImportErrorsController` | Controller/service Master Import dan route mahasiswa/dosen. |
| Autentikasi | `meController` → `getCurrentUserController`, `activeRoleController` → `selectActiveRoleController` | Auth, reset password, middleware, utilitas token, registrasi aplikasi, dan test yang mengimpor modulnya. |
| Notifikasi/SSE | `afterKpChange` → `afterApplicationChange`, `canReceiveKpEvent` → `canReceiveApplicationEvent`, `readNotifikasiController` → `markNotifikasiReadController` | Route realtime/notifikasi, controller dan service, pemanggil perubahan akademik, serta tes SSE/bimbingan. |
| Penyimpanan | `getBucketName` → `getStorageBucketName`, alias `assertIscpPrivateStorage` → `assertProposalPrivateStorage` | Adapter Supabase, service data diri/bimbingan/reviewer, penyimpanan proposal, dan tes pengajuan. |

Semua rename file berada dalam direktori semula.

| Lokasi di `server/src` | Lama → baru |
| --- | --- |
| Routes, controllers, services | `penugasan-reviewer-kp` → `penugasan-reviewer`, `review-proposal-kp` → `review-proposal` pada ketiga layer |
| `controllers/` | `bimbingan.controller.js` → `bimbingan-kp.controller.js` |
| `controllers/shared/` | Tambahan `-factory` pada `pengajuan-reguler`, `admin-pengajuan`, `bimbingan`, dan `penyelesaian-tahap` |
| `routes/shared/` | Tambahan `-factory` pada `bimbingan-mahasiswa`, `bimbingan-pembimbing`, dan `penyelesaian-tahap` |
| `services/` | `kp-application-lock.service.js` → `pengajuan-lock.service.js`, `supervisor-inheritance-policy.js` → `supervisor-inheritance-policy.service.js`, `storage.service.js` → `supabase-storage.service.js` |
| `middlewares/` | `authorizeRoles.js` → `authorize-roles.js`, `errorHandler.js` → `error-handler.js` |
| `security/` | `refreshToken.js` → `refresh-token.js`, `resetToken.js` → `password-reset-token.js` |

Sebanyak 21 file berganti nama. Perbandingan dengan snapshot N0 juga mencatat perubahan isi pada 76 file source yang tetap memakai nama awal dan 12 file tes.

<details>
<summary>Daftar file yang berubah tanpa rename</summary>

- `server/src/` memuat `app.js`.
- `server/src/controllers/` memuat `admin-data-diri.controller.js`, `admin-pengajuan-iscp.controller.js`, `admin-pengajuan-kp.controller.js`, `admin-pengajuan-ta.controller.js`, `auth.controller.js`, `bimbingan-dispatch.controller.js`, `bimbingan-iscp.controller.js`, `bimbingan-ta.controller.js`, `data-diri.controller.js`, `kaprodi-workspace.controller.js`, `konfigurasi-akademik.controller.js`, `master-import.controller.js`, `notifikasi.controller.js`, `password-reset.controller.js`, `pengajuan-iscp.controller.js`, `pengajuan-ta.controller.js`, `penyelesaian-iscp.controller.js`, `penyelesaian-kp.controller.js`, `penyelesaian-ta.controller.js`.
- `server/src/routes/` memuat `admin-data-diri.routes.js`, `admin-pengajuan-iscp.routes.js`, `admin-pengajuan-kp.routes.js`, `admin-pengajuan-ta.routes.js`, `auth.routes.js`, `bimbingan-iscp.routes.js`, `bimbingan-mahasiswa.routes.js`, `bimbingan-pembimbing.routes.js`, `bimbingan-ta.routes.js`, `data-diri.routes.js`, `dosen.routes.js`, `finalisasi-kp.routes.js`, `kaprodi-workspace.routes.js`, `ketersediaan-akademik.routes.js`, `konfigurasi-akademik.routes.js`, `mahasiswa.routes.js`, `notifikasi.routes.js`, `pengajuan-iscp.routes.js`, `pengajuan-kp.routes.js`, `pengajuan-ta.routes.js`, `penyelesaian-iscp.routes.js`, `penyelesaian-kp.routes.js`, `penyelesaian-ta.routes.js`, `realtime.routes.js`.
- `server/src/services/` memuat `admin-pengajuan-iscp.service.js`, `admin-pengajuan-kp.service.js`, `admin-pengajuan-ta.service.js`, `auth.service.js`, `bimbingan-iscp.service.js`, `bimbingan-ta.service.js`, `bimbingan.service.js`, `data-diri.service.js`, `disposisi-pembimbing.service.js`, `finalisasi-dispatch.service.js`, `finalisasi-iscp.service.js`, `finalisasi-kp.service.js`, `finalisasi-ta.service.js`, `kaprodi-workspace-query.service.js`, `kaprodi-workspace.service.js`, `konfigurasi-akademik.service.js`, `master-import.service.js`, `notifikasi.service.js`, `password-reset.service.js`, `pengajuan-iscp.service.js`, `pengajuan-kp.service.js`, `pengajuan-ta.service.js`, `realtime.service.js`, `reviewer-stage.service.js`.
- `server/src/services/shared/` memuat `admin-pengajuan-core.service.js`, `finalisasi-readiness-core.service.js`, `pengajuan-reguler-core.service.js`, `pengajuan-reguler-documents.service.js`, `penyelesaian-readiness-core.service.js`, `penyelesaian-tahap-core.service.js`, `proposal-storage.service.js`, `supervisor-inheritance.service.js`.
- `server/test/` memuat `admin-data-diri.test.js`, `auth.test.js`, `bimbingan.postgres.test.js`, `data-diri.test.js`, `dosen.postgres.test.js`, `error-handler.test.js`, `mahasiswa.postgres.test.js`, `master-import.postgres.test.js`, `password-reset.test.js`, `pengajuan-iscp.postgres.test.js`, `pengajuan-ta.postgres.test.js`, `realtime.test.js`.

</details>

## N3 — Pemeriksaan dan pengecualian

| Batch | Tes lulus | Cakupan |
| --- | ---: | --- |
| N0 | 11 | Pengujian ulang lima suite legacy dengan URL TEST langsung |
| N1 | 42 | Pengajuan KP/ISCP/TA dan kontrak |
| N2 Administrasi | 27 | KP/ISCP dan kontrak |
| N2 Reviewer | 28 | Penugasan/review KP/ISCP dan OpenAPI |
| N2 Pembimbing | 26 | Pewarisan, penggantian, kuota/disposisi, dan workspace |
| N2 Bimbingan | 13 | HTTP, lampiran, versi, bulk, dan kontrak |
| N2 Penyelesaian | 12 | Aturan penyelesaian, histori, transaksi, dan kontrak |
| N2 Akademik | 7 | K1/K2, Kurikulum, dan kontrak |
| N2 Identitas | 8 | Data diri dan verifikasi |
| N2 Pengguna | 15 | Master mahasiswa/dosen serta impor CSV |
| N2 Auth | 43 | Auth, reset password, middleware, CORS, dan kontrak. Satu tes fixture development dilewati. |
| N2 Realtime | 20 | SSE, notifikasi setelah commit/rollback, dan HTTP KP |
| N2 Storage | 15 | Penyimpanan lokal, lampiran bimbingan, dan kontrak |
| N3 Regresi akhir | 134 | Seluruh 23 berkas `*.test.js`. Nol gagal, satu tes fixture development dilewati. |

Pemeriksaan sintaks, jalur dan kapitalisasi import relatif, siklus import statis, dan `git diff --check` lulus. Pencarian referensi lama pada source/tes tidak menemukan pemanggil yang tertinggal. Fingerprint 225 entri route dan OpenAPI sesuai baseline, serta hash 266 path yang dilindungi cocok dengan snapshot N0.

Pengujian lokal menargetkan `sipkita_test_kp_d1_spp_20261105070147_1066f27b`, `sipkita_master_import_test`, `sipkita_master_dosen_test`, dan `sipkita_master_mahasiswa_test`. Suite dipilih dari `*.test.js` agar skrip operasional dalam folder test tidak ikut dijalankan. Log eksekusi tersimpan di direktori TEMP pengguna sebagai `sipkita-naming-N*.log`.

Nama untuk aksi yang memang khusus KP, class error reviewer legacy, nilai status/role, kategori notifikasi, URL, nama event, dan field Prisma/HTTP dipertahankan. Pengujian Supabase live berada di luar cakupan regresi lokal. Nama alias lokal yang hanya menjelaskan tahap tidak mengubah policy atau pembagian engine.

## Rekomendasi struktural terpisah

- Pertimbangkan pemisahan helper transaksi dari service pengajuan KP, serta pemisahan helper penyimpanan privat/PDF dari service data diri. Jika disetujui, uji publikasi setelah commit dan resolusi path penyimpanan pada perubahan tersendiri.
- Pertimbangkan penempatan pemeriksaan sesi SSE di layer akun/controller dan pemisahan konfigurasi K6 dari runtime penyelesaian melalui task tersendiri.
- Jika struktur direktori per domain diterapkan kemudian, sesuaikan pencarian Swagger dan pemeriksaan dependency core lebih dulu agar cakupannya tetap lengkap.
