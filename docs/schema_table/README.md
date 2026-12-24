# Struktur tabel database SIPKITA

Gambar tiap tabel dengan gaya tampilan tabel Supabase. Gambar ini **dirender dari migrasi Prisma** di
`server/prisma/migrations/`, bukan tangkapan layar dari project Supabase.

Badge `UNIQUE` menandai kolom yang unik sendirian. Keunikan gabungan beberapa kolom atau bersyarat tidak ditandai.

| No | Tabel | Kolom | Gambar |
| --- | --- | --- | --- |
| 1 | `users` | 9 | [01_users.png](01_users.png) |
| 2 | `roles` | 5 | [02_roles.png](02_roles.png) |
| 3 | `user_roles` | 4 | [03_user_roles.png](03_user_roles.png) |
| 4 | `program_studi` | 8 | [04_program_studi.png](04_program_studi.png) |
| 5 | `mahasiswa` | 14 | [05_mahasiswa.png](05_mahasiswa.png) |
| 6 | `dosen` | 13 | [06_dosen.png](06_dosen.png) |
| 7 | `verifikasi_data_diri` | 10 | [07_verifikasi_data_diri.png](07_verifikasi_data_diri.png) |
| 8 | `dokumen_data_diri` | 12 | [08_dokumen_data_diri.png](08_dokumen_data_diri.png) |
| 9 | `password_reset_tokens` | 6 | [09_password_reset_tokens.png](09_password_reset_tokens.png) |
| 10 | `auth_sessions` | 7 | [10_auth_sessions.png](10_auth_sessions.png) |
| 11 | `refresh_tokens` | 6 | [11_refresh_tokens.png](11_refresh_tokens.png) |
| 12 | `import_batches` | 17 | [12_import_batches.png](12_import_batches.png) |
| 13 | `audit_logs` | 10 | [13_audit_logs.png](13_audit_logs.png) |
| 14 | `kurikulum` | 9 | [14_kurikulum.png](14_kurikulum.png) |
| 15 | `periode_akademik` | 8 | [15_periode_akademik.png](15_periode_akademik.png) |
| 16 | `tahap_akademik` | 8 | [16_tahap_akademik.png](16_tahap_akademik.png) |
| 17 | `jadwal_proses` | 11 | [17_jadwal_proses.png](17_jadwal_proses.png) |
| 18 | `kuota_bimbingan` | 8 | [18_kuota_bimbingan.png](18_kuota_bimbingan.png) |
| 19 | `kuota_reviewer_kp` | 8 | [19_kuota_reviewer_kp.png](19_kuota_reviewer_kp.png) |
| 20 | `pengajuan` | 34 | [20_pengajuan.png](20_pengajuan.png) |
| 21 | `tema_penelitian` | 7 | [21_tema_penelitian.png](21_tema_penelitian.png) |
| 22 | `topik_penelitian` | 8 | [22_topik_penelitian.png](22_topik_penelitian.png) |
| 23 | `versi_topik` | 12 | [23_versi_topik.png](23_versi_topik.png) |
| 24 | `riwayat_status_pengajuan` | 8 | [24_riwayat_status_pengajuan.png](24_riwayat_status_pengajuan.png) |
| 25 | `jenis_dokumen` | 10 | [25_jenis_dokumen.png](25_jenis_dokumen.png) |
| 26 | `persyaratan_pengajuan` | 13 | [26_persyaratan_pengajuan.png](26_persyaratan_pengajuan.png) |
| 27 | `dokumen` | 8 | [27_dokumen.png](27_dokumen.png) |
| 28 | `dokumen_pengajuan` | 14 | [28_dokumen_pengajuan.png](28_dokumen_pengajuan.png) |
| 29 | `penugasan_dosen` | 13 | [29_penugasan_dosen.png](29_penugasan_dosen.png) |
| 30 | `draf_penugasan_dosen` | 8 | [30_draf_penugasan_dosen.png](30_draf_penugasan_dosen.png) |
| 31 | `review_proposal` | 9 | [31_review_proposal.png](31_review_proposal.png) |
| 32 | `riwayat_review` | 11 | [32_riwayat_review.png](32_riwayat_review.png) |
| 33 | `bimbingan` | 13 | [33_bimbingan.png](33_bimbingan.png) |
| 34 | `riwayat_bimbingan` | 11 | [34_riwayat_bimbingan.png](34_riwayat_bimbingan.png) |
| 35 | `lampiran_bimbingan` | 7 | [35_lampiran_bimbingan.png](35_lampiran_bimbingan.png) |
| 36 | `perubahan_judul` | 13 | [36_perubahan_judul.png](36_perubahan_judul.png) |
| 37 | `keputusan_perubahan_judul` | 13 | [37_keputusan_perubahan_judul.png](37_keputusan_perubahan_judul.png) |
| 38 | `penyelesaian_tahap` | 9 | [38_penyelesaian_tahap.png](38_penyelesaian_tahap.png) |
| 39 | `jadwal_seminar` | 12 | [39_jadwal_seminar.png](39_jadwal_seminar.png) |
| 40 | `riwayat_jadwal_seminar` | 13 | [40_riwayat_jadwal_seminar.png](40_riwayat_jadwal_seminar.png) |
| 41 | `notifikasi` | 7 | [41_notifikasi.png](41_notifikasi.png) |
| 42 | `notifikasi_penerima` | 6 | [42_notifikasi_penerima.png](42_notifikasi_penerima.png) |
| 43 | `template_dokumen` | 12 | [43_template_dokumen.png](43_template_dokumen.png) |
| 44 | `aturan_penyelesaian_tahap` | 9 | [44_aturan_penyelesaian_tahap.png](44_aturan_penyelesaian_tahap.png) |

Untuk mencocokkan dengan database di Supabase, jalankan di SQL Editor lalu bandingkan jumlah kolomnya:

```sql
select table_name, count(*) as jumlah_kolom
from information_schema.columns
where table_schema = 'public' and table_name <> '_prisma_migrations'
group by table_name
order by table_name;
```
