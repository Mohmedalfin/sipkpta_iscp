# Simulasi Reviewer Proposal

Gunakan frontend QA di `http://127.0.0.1:5174` dan API QA di `http://127.0.0.1:5002`. Database QA adalah PostgreSQL lokal `sipkita_test_qa_pengajuan`. Akun Reviewer adalah `qa.reviewer` dengan sandi dummy `15022002`.

Setiap skenario tersedia untuk KP, ISCP, dan TA. Login mahasiswa mengikuti pola `qa.<tahap>.reviewer.<skenario>`, misalnya `qa.iscp.reviewer.tidak-layak`. Semua akun memakai sandi dummy yang sama.

| Skenario | Kondisi dan percobaan |
| --- | --- |
| `menunggu` | Penugasan aktif dan PDF proposal tersedia. Buka detail, baca PDF, lalu kirim hasil review. |
| `layak` | Hasil LAYAK dan riwayat review sudah tersedia. Periksa status dan catatan. |
| `tidak-layak` | Hasil TIDAK_LAYAK dengan catatan. Periksa tampilan mahasiswa dan siklus revisi proposal. |
| `massal.a`, `massal.b` | Dua penugasan aktif yang belum direview untuk mencoba aksi massal LAYAK. |
| `nonaktif` | Penugasan diakhiri. Pengajuan tidak tampil di antrean Reviewer aktif dan detailnya ditolak. |

Jalankan setup dari folder `server` sebelum uji manual, lalu verifikasi kondisi awal.

```powershell
node prisma/qa-pengajuan.js setup
node prisma/qa-pengajuan.js verify reviewer
```

Setup mempertahankan akun dan perubahan hasil uji manual yang sudah ada. Verifikasi memeriksa antrean, status review, detail, akses PDF privat, riwayat, dan pembatasan penugasan nonaktif pada ketiga tahap. Untuk uji siklus revisi, lakukan perubahan melalui akun mahasiswa setelah memeriksa kondisi awal.
