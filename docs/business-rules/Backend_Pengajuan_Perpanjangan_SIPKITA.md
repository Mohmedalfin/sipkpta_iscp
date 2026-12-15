# PRD — Backend Pengajuan Perpanjangan SIPKITA

**Versi:** 1.0 — 11 Desember 2026  
**Scope:** Backend only (Node.js, Express, Prisma, PostgreSQL, Supabase Storage existing)  
**Tujuan:** Implementasikan perpanjangan KP, ISCP, dan TA lintas semester dengan memanfaatkan sistem pengajuan, dokumen, review proposal, penugasan dosen, dan bimbingan yang sudah tersedia.

## 1. Konteks dan instruksi pengerjaan

Perpanjangan adalah mekanisme mahasiswa mengambil kembali tahapan akademik yang belum selesai pada semester sebelumnya. Perpanjangan dan pengulangan merupakan **satu proses bisnis**, bukan dua jenis pengajuan terpisah. Contoh: KP belum selesai pada semester 1 → mahasiswa belum dapat mengajukan ISCP → mahasiswa mengajukan perpanjangan KP pada semester 2.

- Baca `AGENTS.md`, skill yang relevan, aturan bisnis, kontrak API, schema Prisma, migration, dan implementasi aktual sebelum coding.
- Jadikan keputusan dalam PRD ini sebagai acuan terbaru untuk perpanjangan apabila dokumentasi lama masih membedakan perpanjangan dan pengajuan ulang, atau memuat aturan perpanjangan yang bertentangan. Sinkronkan dokumentasi terkait secara terarah; jangan mengubah aturan pengajuan reguler yang tidak berkaitan.
- Audit terlebih dahulu ketersediaan fungsi, endpoint, konfigurasi, model data, status, RBAC, dan tes existing. Laporkan bukti lokasi kode dan klasifikasi tersedia/parsial/belum tersedia.
- Gunakan kembali service dan utilitas yang relevan. Ikuti pola arsitektur, penamaan, validasi, response envelope, error handler, transaksi, dan OpenAPI existing. Jangan menduplikasi engine pengajuan atau review.
- Setelah audit, implementasikan bertahap sesuai PRD. Jika terdapat konflik aturan yang tidak dapat diselesaikan dari keputusan final atau membutuhkan perubahan schema, laporkan dan minta persetujuan untuk bagian yang terdampak; pekerjaan lain yang tidak bergantung padanya dapat dilanjutkan.

**Di luar scope:** frontend, redesign UI, perubahan judul pada pengajuan aktif, modul pengajuan ulang tersendiri, penilaian seminar, integrasi SIKADU baru, dan perubahan arsitektur yang tidak diperlukan. Jangan menghapus data/konstanta historis pengajuan ulang apabila sudah digunakan sebelum audit dampaknya.

## 2. Aturan bisnis final

| ID | Ketentuan |
|---|---|
| PER-01 | Berlaku untuk KP, ISCP, dan TA yang belum selesai; tahap akademik tetap sama pada perpanjangan. |
| PER-02 | Perpanjangan dilakukan setelah tanggal akhir semester asal lewat (WIB) dan tahap belum selesai. Selama semester asal berjalan, mahasiswa melihat informasi bahwa bimbingan masih berlangsung. Pendaftaran efektif dimulai paling cepat pukul 00.00 WIB pada tanggal mulai semester tujuan, mengikuti jadwal Admin Prodi jika jadwal dibuka lebih lambat. |
| PER-03 | Perpanjangan pertama boleh menggunakan judul lama (`LANJUT`) atau judul baru (`BARU`). |
| PER-04 | Perpanjangan kedua dan seterusnya wajib menggunakan judul/topik baru. Berdasarkan aturan terdokumentasi sebelumnya, judul/topik tidak boleh mengulang penelitian dalam riwayat tahap yang sama; validasi substansi menjadi kewenangan akademik, bukan sekadar perbandingan teks. |
| PER-05 | Judul lama menggunakan referensi topik, versi judul, dan proposal sebelumnya; tidak wajib mengunggah proposal baru dan tidak melalui review ulang. |
| PER-06 | Judul baru wajib proposal baru, penugasan minimal satu Reviewer oleh Kaprodi, serta seluruh Reviewer aktif menyatakan LAYAK terhadap proposal versi terkini sebelum ACC. |
| PER-07 | Kaprodi memeriksa berkas, memberi catatan, menetapkan Reviewer jika diperlukan, dan memberi keputusan akhir. Admin Prodi tidak memeriksa atau memberi ACC perpanjangan. |
| PER-08 | Pembimbing sebelumnya otomatis diteruskan saat ACC melalui penugasan baru. Tidak perlu penetapan manual pada alur normal. |
| PER-09 | Hitungan bimbingan pada pengajuan periode baru dimulai dari nol. Riwayat lama tidak dihapus, disalin sebagai sesi baru, atau dihitung untuk minimum periode baru. |
| PER-10 | Buat record `Pengajuan` baru untuk periode baru; pertahankan riwayat dan tautan pengajuan sebelumnya serta prasyarat tahap. |
| PER-11 | Mahasiswa tidak boleh maju ke ISCP/TA sebelum tahap prasyarat diselesaikan sesuai aturan existing. ACC perpanjangan bukan ACC penyelesaian. |
| PER-12 | Jadwal, dokumen, dan batas kesempatan mengikuti konfigurasi tahap/periode yang sah. Tidak boleh hardcode angka maksimal atau paket dokumen. |

**Penyelarasan teknis yang perlu diverifikasi:** hitung kesempatan dari perpanjangan yang telah disetujui dalam rantai tahap yang sama, bukan dari draft, revisi, atau penolakan. Makna `maks_perpanjangan = null` dan nilai batas per tahap wajib diperiksa; jangan menganggap null berarti tanpa batas tanpa aturan yang sah. Penerusan pembimbing juga diterapkan sebagai default untuk judul baru; jika dosen lama tidak aktif/tidak memenuhi syarat, jangan aktifkan pengajuan tanpa pembimbing sah. Gunakan mekanisme penggantian pembimbing oleh Kaprodi yang sudah ada jika tersedia, atau laporkan kebutuhan penyesuaiannya.

## 3. Alur proses bisnis

### A. Mahasiswa dan eligibility

1. Mahasiswa membuka Perpanjangan. Backend menemukan pengajuan terakhir pada tahap yang sama miliknya yang telah disetujui tetapi belum selesai.
2. Validasi periode tujuan berikutnya, jadwal aktif, prasyarat tahap, batas kesempatan, histori penyelesaian, dan tidak adanya pengajuan lain yang bertentangan. Backend menghitung nomor perpanjangan serta pilihan judul yang diizinkan. Tampilkan jadwal hanya setelah kelayakan selain waktu dan minimal satu jalur valid terverifikasi, atau ketika permohonan yang sudah ada perlu ditampilkan. Jangan mencari kandidat hanya berdasarkan ketiadaan ACC tanpa memeriksa status pengajuan asal.
3. Tampilkan data asal: periode, tema, judul, objek, proposal, pembimbing, dan nomor perpanjangan. Jika tidak layak, kembalikan alasan terstruktur; jika sudah memiliki draft/permohonan, kembalikan referensinya agar dapat dilanjutkan sesuai status.
4. Mahasiswa memilih judul lama atau baru sesuai eligibility. Buat draft `Pengajuan` pada periode baru. Judul lama mengambil referensi resmi dari server; judul baru membuat topik/versi sendiri. Jangan menerima perubahan identitas pemilik, tahap, periode, atau referensi historis secara bebas dari client.
5. Muat persyaratan sesuai periode, tahap, jenis pengajuan, dan pilihan topik; unggah dokumen wajib. Untuk judul baru, proposal baru tetap wajib meskipun konfigurasi administratif keliru.
6. Submit setelah seluruh berkas wajib tersedia. Status awal pemeriksaan: **Belum Diperiksa**. Validasi ulang eligibility saat create dan submit; draft bukan reservasi kelayakan permanen.

### B. Perpanjangan pertama — judul lama

Mahasiswa submit → Kaprodi memeriksa dokumen → jika belum sesuai, beri catatan dan status Belum OK → mahasiswa merevisi dokumen pada permohonan yang sama → Kaprodi memeriksa ulang → jika lengkap, Kaprodi memberi ACC → pembimbing diteruskan otomatis → pengerjaan periode baru aktif, bimbingan 0.

Tidak ada penugasan Reviewer baru. Proposal sebelumnya dapat ditampilkan melalui referensi historis yang terotorisasi; jangan mewajibkan unggah ulang atau membuat review fiktif.

### C. Perpanjangan judul baru (pertama atau berikutnya)

Mahasiswa submit proposal baru dan berkas → Kaprodi memeriksa berkas → menetapkan Reviewer melalui mekanisme existing → Reviewer memeriksa proposal → mahasiswa merevisi jika diperlukan → seluruh Reviewer aktif menyatakan LAYAK pada versi proposal terkini → Kaprodi memberi ACC → pembimbing diteruskan → pengerjaan periode baru aktif, bimbingan 0.

Penugasan Reviewer bersifat kondisional. Gunakan alur review existing termasuk catatan, lembar review, versi proposal, dan pemeriksaan ulang. Hasil review versi lama tidak dapat memenuhi syarat ACC versi terbaru.

### D. Status dan revisi

- **Status berkas:** Belum Diperiksa, Belum OK, OK Lengkap. Gunakan hasil pemeriksaan dokumen versi terkini dan konstanta existing. Revisi mereset pemeriksaan dokumen yang berubah, bukan semua dokumen.
- **Status review:** gunakan status existing; pada judul lama review tidak diperlukan, bukan LAYAK fiktif.
- **Status pengajuan:** draft → diajukan → pemeriksaan/revisi/review sesuai kebutuhan → ACC atau Tidak ACC. Keputusan final terpisah dari kelengkapan berkas: OK Lengkap pada judul baru belum berarti ACC perpanjangan.
- **Status pengerjaan:** aktif hanya setelah ACC dan pembimbing sah. Setelah perpanjangan aktif, konteks pengerjaan lama ditutup untuk tindakan baru tanpa dinyatakan lulus. Riwayat keputusan lama tetap utuh.
- Bedakan revisi (dapat diperbaiki pada record yang sama) dari penolakan final. Jangan menambah status baru jika kondisi dapat diturunkan dari state existing. Kebijakan pengajuan kembali setelah penolakan mengikuti aturan yang sah; jangan membuka duplikasi.
- Jadwal mengontrol pembuatan/pengiriman pengajuan mahasiswa. Periksa aturan existing tentang batas revisi dan pemeriksaan setelah penutupan; jangan otomatis menghalangi Kaprodi menyelesaikan pengajuan yang telah masuk tepat waktu hanya karena jadwal submit berakhir.

## 4. Penyesuaian Admin Prodi — Persyaratan dan Fitur

Perluas konfigurasi existing, bukan membuat menu/engine administratif baru. Backend harus mendukung paket persyaratan dan jadwal untuk jenis **Perpanjangan** pada setiap tahap KP, ISCP, TA.

| Jenis pengajuan | Pilihan topik | Ketentuan |
|---|---|---|
| Reguler | BARU / LANJUT sesuai tahap | Pertahankan aturan existing, termasuk proposal terbaru dan review wajib. |
| Perpanjangan | LANJUT (judul lama) | Dokumen administratif sesuai konfigurasi; proposal historis, tanpa review ulang. |
| Perpanjangan | BARU (judul baru) | Dokumen administratif sesuai konfigurasi + proposal baru dan review wajib. |

- Konfigurasi per `periode_akademik_id`, `tahap_akademik_id`, `jenis_pengajuan`, `pilihan_topik`, dan jenis dokumen; mendukung wajib/opsional, izin reuse dokumen, urutan, serta status aktif jika tersedia.
- Contoh dokumen yang dapat dikonfigurasi: bukti pembayaran perpanjangan, kartu bimbingan periode sebelumnya, KRS terbaru, dan dokumen pendukung. **Ini contoh, bukan daftar resmi yang wajib di-seed.** Proposal baru adalah aturan bisnis wajib jalur BARU, bukan opsi yang bebas dinonaktifkan.
- Jadwal perpanjangan terpisah dari jadwal reguler untuk masing-masing tahap/periode. Gunakan konfigurasi tanggal buka/tutup dan status aktif existing.
- Audit endpoint pengaturan existing; perluas filter/validasi/kontrak bila belum mendukung jenis perpanjangan. Jika konfigurasi wajib belum tersedia atau tidak valid, kembalikan kondisi belum siap yang jelas, jangan menganggap paket kosong sebagai lengkap.
- Jaga konsistensi persyaratan permohonan yang telah dikirim. Gunakan mekanisme penguncian/snapshot/riwayat konfigurasi existing jika tersedia; jangan diam-diam mengubah syarat historis ketika konfigurasi diperbarui.
- Admin Prodi hanya mengatur konfigurasi sesuai lingkup Prodi. Tidak memiliki akses pemeriksaan, catatan keputusan, penugasan Reviewer, atau ACC permohonan perpanjangan.

## 5. Skema dan aliran data

Salinan Prisma Schema historis telah mendukung struktur berikut; verifikasi model, field, kode, constraint, dan migration aktual sebelum implementasi. **Tidak diperlukan tabel perpanjangan baru secara konseptual.**

| Model | Pemanfaatan |
|---|---|
| `Pengajuan` | Record baru, jenis perpanjangan, pilihan topik, status, pemutus, periode tujuan, FK pengajuan asal. |
| `PeriodeAkademik`, `TahapAkademik`, `JadwalProses` | Periode berikutnya, batas kesempatan (`maks_perpanjangan`), dan jadwal. |
| `TopikPenelitian`, `VersiTopik` | Referensi topik/versi lama untuk LANJUT; record baru untuk BARU, tanpa menimpa histori. |
| `JenisDokumen`, `PersyaratanPengajuan` | Master dan paket dokumen per tahap/periode/jalur. |
| `Dokumen`, `DokumenPengajuan` | Metadata storage, versi dokumen, sumber reuse, pemeriksa, catatan, status. |
| `PenugasanDosen` | Reviewer kondisional dan pembimbing otomatis; `asal_penugasan_id` menautkan penugasan lama. |
| `ReviewProposal`, `RiwayatReview` | Review proposal baru mengikuti versi dan penugasan aktual. |
| `Bimbingan`, `PenyelesaianTahap` | Hitungan per pengajuan baru; ACC penyelesaian tetap terpisah. |
| `RiwayatStatusPengajuan`, `AuditLog` | Jejak transisi, keputusan, aktor, waktu, dan catatan. |

Contoh record `Pengajuan` (ID dan kode ilustratif, sesuaikan konstanta aktual):

| Field | Reguler | Perpanjangan 1 | Perpanjangan 2 |
|---|---:|---:|---:|
| id | 110 | 120 | 130 |
| mahasiswa_id | 42 | 42 | 42 |
| tahap_akademik_id | 1 | 1 | 1 |
| periode_akademik_id | 7 | 8 | 9 |
| jenis_pengajuan | REGULER | PERPANJANGAN | PERPANJANGAN |
| pilihan_topik | BARU | LANJUT | BARU |
| pengajuan_sebelumnya_id | null | 110 | 120 |
| topik_penelitian_id | 25 | 25 | 38 |
| versi_topik_id | 30 | 30 | 45 |

`pengajuan_sebelumnya_id` menunjuk pengajuan terdahulu pada **tahap yang sama**. `pengajuan_prasyarat_id` menunjuk tahap sebelumnya yang telah selesai (KP untuk ISCP, ISCP untuk TA); pertahankan referensi yang sah pada perpanjangan. Jangan tertukar atau mengubah periode record lama.

Dokumen reuse harus mengikuti izin persyaratan periode baru, memiliki tautan `sumber_dokumen_pengajuan_id`, dan memenuhi persyaratan baru; jangan menyalin FK persyaratan semester lama. Referensi proposal historis untuk LANJUT tidak berarti dokumen administratif lama otomatis diterima. Versi dokumen/hasil review lama tetap tersimpan. Gunakan storage private dan pemeriksaan hak akses file existing.

**Transaksi dan konkurensi:** pembuatan draft/topik, penggantian versi dokumen, penugasan, serta keputusan akhir harus konsisten. Cegah dua draft/pengajuan yang bertentangan pada mahasiswa/tahap/periode yang sama, termasuk request paralel. Indeks biasa pada skema historis bukan jaminan keunikan; audit constraint aktual dan gunakan kontrol konkurensi yang memadai (locking atau transaksi serializable dengan retry/constraint yang disetujui). Jangan membuat migration tanpa persetujuan.

Saat ACC, dalam transaksi yang sama: validasi ulang kelayakan historis dan status, dokumen terkini, review apabila wajib, pembimbing sah, serta tidak adanya keputusan/pengajuan konflik; simpan keputusan; buat penugasan pembimbing baru dengan referensi asal; akhiri konteks pengerjaan lama tanpa menimpa histori; aktifkan pengajuan baru; catat riwayat/audit. Jika gagal, rollback. Notifikasi existing jika tersedia dilakukan setelah commit. Jangan menyalin sesi bimbingan atau menghapus ACC/riwayat lama.

## 6. Kontrak REST API (kandidat, existing-first)

Gunakan endpoint existing bila fungsinya sudah tersedia dan otorisasinya tepat. Nama URL, field, status code, dan response envelope berikut merupakan baseline kontrak, bukan klaim bahwa route ini telah tersedia. Seluruh operasi memerlukan autentikasi, role aktif, serta scope/ownership yang sah.

### Mahasiswa — prefix `/api/mahasiswa/perpanjangan`

| Method / path | Input utama | Hasil/aturan |
|---|---|---|
| GET `/eligibility` | `stage=KP\|ISCP\|TA` | Kelayakan, alasan, pengajuan asal, periode, nomor perpanjangan, pilihan judul, pembimbing, draft existing bila ada. |
| GET `/` | Filter tahap/periode/status, pagination existing | Daftar pengajuan sendiri. |
| GET `/requirements` | Tahap, pilihan topik, konteks periode sah | Syarat jalur yang diizinkan. |
| GET `/:id` | ID pengajuan | Detail, berkas, review, keputusan, catatan, referensi histori. |
| POST `/` | `previousApplicationId`, `topicChoice`, `research` jika BARU | Buat draft; validasi dan tentukan periode/pemilik di server. |
| PATCH `/:id` | Field yang boleh diubah | Edit draft/revisi sesuai state; judul lama tidak dapat diganti diam-diam. |
| POST `/:id/documents` | Multipart `requirementId`, `file`, atau mekanisme reuse existing | Upload/revisi dokumen terotorisasi; versi baru. |
| POST `/:id/submit` | ID pengajuan | Submit/resubmit; validasi kelengkapan dan state. |

Contoh eligibility response (bagian `data`):

```json
{
  "eligible": true,
  "stage": "KP",
  "previousApplicationId": 110,
  "targetPeriodId": 8,
  "extensionCount": 0,
  "nextExtensionNumber": 1,
  "allowedTopicChoices": ["LANJUT", "BARU"],
  "previousTopic": {"id": 25, "versionId": 30, "title": "Aplikasi Monitoring Gudang"},
  "previousSupervisor": {"id": 12},
  "existingApplicationId": null,
  "reasons": []
}
```

Contoh create LANJUT: `{"previousApplicationId":110,"topicChoice":"LANJUT"}`.

Contoh create BARU: `{"previousApplicationId":110,"topicChoice":"BARU","research":{"themeId":3,"title":"Sistem Manajemen Inventaris","object":"PT Contoh"}}`.

Response create: ID, jenis pengajuan, pilihan topik, nomor perpanjangan, `reviewRequired`, status draft. Jika perpanjangan ke-2 atau lebih, `allowedTopicChoices` hanya `["BARU"]`. Server tetap memvalidasi meskipun client memanipulasi input.

### Kaprodi — prefix `/api/kaprodi/perpanjangan`

| Method / path | Input utama | Hasil/aturan |
|---|---|---|
| GET `/` | Filter tahap/periode/status, pagination existing | Daftar permohonan dalam lingkup Prodi, bukan draft mahasiswa. |
| GET `/:id` | ID pengajuan | Detail, histori, dokumen terbaru, pembimbing, review jika wajib. |
| PATCH `/:id/documents/:documentId` | `status`, `note` | Pemeriksaan versi terkini; catatan wajib jika belum OK. |
| POST `/:id/reviewers` | `reviewerIds` | Penugasan Reviewer hanya untuk BARU, gunakan service existing dan validasi penugasan. |
| POST `/:id/decision` | `decision`, `note` | ACC atau Tidak ACC sesuai aturan; ACC atomik setelah semua syarat terpenuhi. |

Contoh pemeriksaan: `{"status":"BELUM_OK","note":"Bukti pembayaran perlu diperbaiki."}`.

Contoh penugasan: `{"reviewerIds":[15,18]}`. Minimal satu Reviewer aktif untuk BARU.

Contoh keputusan: `{"decision":"ACC","note":"Perpanjangan disetujui."}`. Response memuat application ID, status keputusan/pengerjaan, pembimbing yang diteruskan, dan jumlah bimbingan tervalidasi 0 saat aktivasi pertama. Keputusan final ulang tidak boleh menghasilkan efek samping ganda.

### Integrasi existing

- Admin Prodi: endpoint konfigurasi persyaratan, periode dan jadwal diperluas sesuai bagian 4; tidak perlu prefix baru jika existing memadai.
- Reviewer: endpoint daftar tugas, detail proposal, review, hasil/lembar review, dan revisi harus mendukung perpanjangan BARU tanpa menggandakan modul.
- Bimbingan/Penyelesaian: gunakan pengajuan aktif yang benar setelah ACC perpanjangan. Pengajuan lama hanya histori, tidak menerima bimbingan atau ACC penyelesaian baru setelah digantikan.
- Status pengajuan, dashboard, riwayat akademik, eligibility reguler, preview/download, dan notifikasi backend yang relevan harus mengenali jenis perpanjangan tanpa merusak pengajuan reguler.

**Error:** gunakan konvensi existing untuk 400 input invalid, 401 belum autentikasi, 403 role terlarang, 404 data tidak ditemukan/tidak boleh diungkap, 409 konflik state/duplikasi, serta 422 aturan bisnis tidak terpenuhi jika sesuai standar proyek. Sediakan kode/alasan terstruktur: periode tidak sah/ditutup, tahap selesai, batas tercapai, judul baru diwajibkan, konfigurasi belum siap, dokumen/review belum lengkap, pembimbing tidak tersedia.

## 7. Acceptance criteria dan QA

Jalankan pengujian nyata di PostgreSQL TEST yang terisolasi, gunakan fixture, dan jangan mereset database development/production. Uji API, RBAC, transaksi, dan integritas data; laporkan PASS/FAIL/BLOCKED dengan bukti.

| ID | Skenario | Expected result |
|---|---|---|
| QA-01 | KP/ISCP/TA belum selesai, periode berikutnya dibuka | Eligible sesuai aturan dan tahap tetap sama. |
| QA-02 | Tahap selesai / semester sama / periode tidak sah / jadwal tutup / batas tercapai | Ditolak dengan alasan tepat. |
| QA-03 | Perpanjangan pertama LANJUT | Referensi topik/proposal lama; tanpa reviewer baru. |
| QA-04 | Perpanjangan pertama BARU | Topik baru, proposal baru, review wajib. |
| QA-05 | Perpanjangan kedua LANJUT atau memakai kembali judul historis | Ditolak sesuai aturan kebaruan; tidak dapat dibypass via API. |
| QA-06 | Perpanjangan kedua BARU | Berhasil bila kesempatan tersedia, proposal dan review wajib. |
| QA-07 | Admin mengatur persyaratan/jadwal per tahap dan jalur | Paket dan eligibility sesuai konfigurasi, reguler tidak terdampak. |
| QA-08 | Syarat kosong karena konfigurasi belum siap / BARU tanpa proposal | Tidak dapat submit/ACC secara salah. |
| QA-09 | Kaprodi meminta revisi berkas | Revisi record yang sama, versi lama dan pemeriksaan berkas lain dipertahankan. |
| QA-10 | Reuse dokumen tidak diizinkan / referensi lintas mahasiswa | Ditolak. |
| QA-11 | ACC sebelum berkas lengkap atau review terkini LAYAK | Ditolak. |
| QA-12 | Reviewer tidak ditugaskan / Admin Prodi mencoba pemeriksaan atau ACC | Ditolak oleh backend. |
| QA-13 | ACC valid | Record baru aktif, pembimbing otomatis diteruskan, histori tetap utuh. |
| QA-14 | Pembimbing lama tidak memenuhi syarat | Tidak aktif tanpa penugasan sah. |
| QA-15 | Bimbingan lama 8 sesi, perpanjangan ACC | Periode baru 0, histori lama 8, aksi baru pada konteks lama ditolak. |
| QA-16 | Perpanjangan ISCP/TA | FK prasyarat dan pengajuan tahap sama benar; tidak melompati tahap. |
| QA-17 | Dua create/submit/ACC bersamaan | Tidak terjadi duplikasi atau perubahan parsial; rollback jika gagal. |
| QA-18 | Revisi/draft/penolakan | Tidak menambah kesempatan perpanjangan yang telah digunakan berdasarkan aturan penghitungan yang disahkan. |
| QA-19 | Mahasiswa mengakses pengajuan/berkas milik orang lain | Ditolak tanpa kebocoran data. |
| QA-20 | Regresi reguler KP/ISCP/TA, review, bimbingan, ACC penyelesaian, dashboard/riwayat | Fungsi existing tetap berjalan dan membaca konteks akademik yang benar. |

## 8. Tahapan dan output eksekusi

1. **Audit existing:** petakan ketersediaan schema/constraint, status, eligibility, konfigurasi Admin Prodi, upload, review, penugasan, bimbingan dan endpoint; identifikasi gap serta keputusan terbuka.
2. **Foundation:** perluas konfigurasi Admin Prodi dan eligibility perpanjangan, termasuk perhitungan urutan dan pemisahan jalur LANJUT/BARU.
3. **Mahasiswa:** draft, persyaratan, topik, dokumen, submit/resubmit, detail, histori.
4. **Kaprodi dan Reviewer:** pemeriksaan berkas, revisi, penugasan dan integrasi review existing, keputusan akhir.
5. **Aktivasi dan integrasi:** transaksi ACC, penerusan pembimbing, penguncian konteks lama, bimbingan 0, riwayat dan eligibility reguler.
6. **QA dan dokumentasi:** tes integrasi/konkurensi/regresi, OpenAPI/API contract, ringkasan perubahan, bukti hasil tes dan blocker.

**Definition of Done:** alur backend kedua pilihan perpanjangan berjalan, konfigurasi Admin Prodi berfungsi, review kondisional dan otorisasi benar, histori serta integritas data terjaga, tidak ada bug kritis pada regresi, dan kontrak API siap digunakan frontend. Jangan mengklaim selesai hanya berdasarkan audit kode atau tes yang belum dijalankan.