# Ringkasan Pengujian SIPKITA

## Black Box di browser

| Kelompok | Direncanakan | Berhasil | Gagal | Tidak Diuji | Keberhasilan dari kasus yang dijalankan |
| --- | ---: | ---: | ---: | ---: | ---: |
| A. Umum | 14 | 14 | 0 | 0 | 100,0% |
| B. Mahasiswa | 15 | 15 | 0 | 0 | 100,0% |
| C. Admin Prodi | 17 | 17 | 0 | 0 | 100,0% |
| D. Kaprodi | 9 | 9 | 0 | 0 | 100,0% |
| E. Reviewer | 6 | 6 | 0 | 0 | 100,0% |
| F. Pembimbing | 8 | 8 | 0 | 0 | 100,0% |
| G. Alur penuh KP | 2 | 2 | 0 | 0 | 100,0% |
| **Total** | **71** | **71** | **0** | **0** | **100,0%** |

Persentase dihitung dari jumlah Berhasil dibagi jumlah Berhasil dan Gagal. Hasil berlaku pada skenario dan data sintetis di lingkungan lokal. Storage Supabase dan pengiriman email eksternal berada di luar lingkungan yang dipakai.

Pada G-02, akun `qa.baru` menyelesaikan satu pengajuan KP reguler 2026/2027 Ganjil dengan satu sesi tervalidasi, sesuai minimum fixture. Riwayat Akademik menampilkan status **Selesai**, identitas Pembimbing, dan kejadian penyelesaian disetujui. [Bukti G-02](bukti/G-02.png)

## Bug yang ditemukan

### BB-01 — Pesan Bimbingan KP setelah tahap selesai

1. Masuk sebagai akun mahasiswa uji yang telah mendapatkan ACC penyelesaian KP, seperti `qa.baru` setelah G-02.
2. Buka **Riwayat Akademik** dan konfirmasi KP berstatus **Selesai**.
3. Buka **Bimbingan → Kerja Praktik (KP)**.

**Aktual.** Halaman menampilkan **Modul Bimbingan Belum Aktif** dan mengarahkan mahasiswa untuk menunggu persetujuan proposal serta penetapan Pembimbing. Kedua prasyarat itu sudah terpenuhi dalam pengajuan yang selesai.

**Diharapkan.** Halaman menjelaskan bahwa tahap telah selesai dan, bila sesi baru dikunci, menunjukkan konteks atau tautan ke riwayat yang sesuai. Pesan ini tidak menghalangi pencatatan ACC, yang sudah terkonfirmasi di Riwayat Akademik. [Bukti tampilan Bimbingan](bukti/F-08-bimbingan.png) · [Bukti status di riwayat](bukti/G-02.png)

## Pengujian otomatis server

Perintah `npm test -w server` selesai dengan kode keluar 0. Hasil mentah menunjukkan **131 tes, 116 lulus, 0 gagal, dan 15 dilewati**. Angka ini tidak masuk ke perhitungan Black Box. [Output asli](npm-test.txt)
