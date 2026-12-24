# Ringkasan Pengujian SIPKITA

## Uji ulang Black Box di browser

Uji ulang pada 24 Desember 2026 (WIB) memakai Chrome melalui Playwright dan PostgreSQL lokal terisolasi. Screenshot diambil setelah konten terkait selesai dimuat.

| Kelompok | Kasus pada laporan | Diuji pada putaran ini | Berhasil | Gagal | Tidak Diuji dari cakupan uji ulang |
| --- | ---: | --- | ---: | ---: | ---: |
| A. Umum | 14 | A-07, A-10 | 2 | 0 | 0 |
| B. Mahasiswa | 15 | B-07, B-09 | 2 | 0 | 0 |
| C. Admin Prodi | 17 | — | 0 | 0 | 0 |
| D. Kaprodi | 9 | D-05, D-09 | 2 | 0 | 0 |
| E. Reviewer | 6 | E-06 | 1 | 0 | 0 |
| F. Pembimbing | 9 | F-09 | 1 | 0 | 0 |
| G. Alur penuh KP | 2 | G-01 | 1 | 0 | 0 |
| **Total** | **72** | **9** | **9** | **0** | **0** |

**Tingkat keberhasilan uji ulang 100% (9/9).** Putaran ini mengulang delapan kasus dan menambah F-09. Sebanyak 63 kasus lain memakai hasil baseline dan tidak dijalankan kembali. G-02 tetap menjadi bukti alur penuh dari baseline. [Hasil dan bukti per kasus](hasil-black-box.md) · [Bukti baseline G-02](bukti/G-02.png)

## Temuan

### BB-01 — Pesan Bimbingan KP setelah tahap selesai

1. ACC penyelesaian KP sebagai Dosen Pembimbing setelah target bimbingan tercapai.
2. Masuk sebagai mahasiswa yang sama dan buka Bimbingan KP.

**Diperbaiki.** Sebelumnya halaman menampilkan **Modul Bimbingan Belum Aktif**. F-09 memastikan halaman menampilkan **Bimbingan KP Selesai** dan tautannya membuka riwayat dengan status **Selesai**. [Sebelum](bukti/F-08-bimbingan.png) · [Sesudah](bukti/F-09.png) · [Riwayat](bukti/F-09-riwayat.png)

### BB-02 — Verifikasi Data Diri tertunda pada detail penetapan Pembimbing KP

1. Buka Manajemen Pembimbing KP sebagai Kaprodi.
2. Buka detail pengajuan mahasiswa dengan data diri terverifikasi.

**Diperbaiki.** Data ringkas sebelumnya menimpa status verifikasi pada detail. D-05 memastikan gerbang berlabel **Lolos** dan penetapan berhasil saat semua syarat terpenuhi. G-01 memastikan gerbang data diri tetap **Lolos** dan penetapan tertahan ketika review belum lengkap. [D-05](bukti/D-05.png) · [G-01](bukti/G-01.png)

### BB-03 — Notifikasi Simpan Draf menyebut tema dan judul saat IPK invalid

1. Buka draf KP dengan tema dan judul terisi.
2. Masukkan IPK 5 dan tekan Simpan Draf.

**Terbuka.** Validasi di kolom IPK menampilkan batas 0–4 dan nilai invalid tidak tersimpan. Notifikasi umum tetap meminta tema dan judul. [B-07](bukti/B-07.png)

## Pengujian otomatis server

Perintah `npm test -w server` selesai dengan kode keluar 0. Dari 131 tes, 116 lulus, 0 gagal, dan 15 berstatus SKIP. Angka ini terpisah dari hasil Black Box. Build client juga selesai dengan peringatan Vite tentang ukuran chunk. [Output asli npm test](npm-test.txt)
