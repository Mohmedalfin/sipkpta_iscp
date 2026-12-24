# Activity Diagram — Autentikasi dan Akses Sistem

## 1. Identitas proses

| Aspek | Keterangan |
| --- | --- |
| Proses | Autentikasi dan akses sistem SIPKITA |
| Tujuan | Pengguna masuk, mengaktifkan role yang dimiliki, mengakses halaman sesuai kewenangan, dan mengakhiri sesi. |
| Pemicu | Pengguna membuka aplikasi atau halaman login. |
| Hasil utama | Sesi pengguna aktif dan halaman sesuai role dapat diakses. |
| Hasil alternatif | Login ditolak, role tidak dapat dipilih, akses ditolak, sesi berakhir, atau pengguna keluar. |
| Cakupan | Pemulihan sesi, login, pemilihan dan pergantian role, pemeriksaan akses, pembaruan sesi, serta logout. |

Dokumen ini mengikuti implementasi yang diperiksa pada 21 Desember 2026. Activity diagram disarankan menggunakan swimlane **Pengguna**, **Client SIPKITA**, dan **Server SIPKITA**. Database dapat ditambahkan sebagai swimlane terpisah jika diagram teknis memerlukan rincian penyimpanan.

## 2. Aktor dan tanggung jawab

| Aktor | Tindakan dalam proses |
| --- | --- |
| Mahasiswa | Mengisi identitas login dan kata sandi, menggunakan halaman mahasiswa, dan keluar. |
| Admin Prodi | Masuk dan menggunakan halaman administrasi sesuai role aktif. |
| Kaprodi | Masuk dan menggunakan halaman Kaprodi sesuai role aktif. |
| Dosen Reviewer | Memilih role Reviewer jika tersedia dan mengakses halaman review sesuai kewenangan. |
| Dosen Pembimbing | Memilih role Pembimbing jika tersedia dan mengakses halaman bimbingan sesuai kewenangan. |
| Client SIPKITA | Menampilkan formulir dan pilihan role, menyimpan sesi pada browser, mengarahkan halaman, dan meminta pembaruan sesi. |
| Server SIPKITA | Memvalidasi input dan akun, memeriksa role dan sesi, menerbitkan token, mengotorisasi permintaan, dan mencabut sesi. |

Satu akun dosen dapat memiliki lebih dari satu role. Penugasan Reviewer atau Pembimbing menjadi pemeriksaan tambahan pada proses terkait, setelah autentikasi dan otorisasi role.

## 3. Kondisi awal dan hasil akhir

**Kondisi awal**

- Akun telah tersedia di sistem. Pengguna memiliki identitas login dan kata sandi.
- Akun harus berstatus aktif dan mempunyai setidaknya satu role agar login berhasil.
- Jika browser masih menyimpan sesi, client mencoba memulihkan dan memvalidasi sesi tersebut saat aplikasi dimuat.

**Kondisi akhir**

- Setelah login dan pemilihan role berhasil, sistem memiliki sesi aktif dan pengguna diarahkan ke dashboard role aktif.
- Saat akses ditolak, halaman atau permintaan yang tidak berwenang tidak diproses.
- Saat logout berhasil, sesi pada server dicabut dan data sesi pada client dibersihkan.
- Jika pembaruan sesi ditolak sebagai sesi tidak valid, client membersihkan sesi terkait dan pengguna perlu login kembali.

## 4. Alur utama login sampai dashboard

| No. | Swimlane | Aktivitas | Hasil atau keputusan |
| --- | --- | --- | --- |
| 1 | Pengguna | Membuka aplikasi atau halaman login. | Client memeriksa apakah sesi tersimpan. |
| 2 | Client | Jika sesi tersimpan, meminta data pengguna terkini kepada server. | Sesi valid dilanjutkan ke pemeriksaan role aktif. Jika pemulihan gagal, client membersihkan sesi dan menampilkan login. |
| 3 | Client | Menampilkan formulir login ketika tidak ada sesi yang dapat dipakai. | Formulir siap diisi. |
| 4 | Pengguna | Mengisi identitas login dan kata sandi, lalu menekan tombol masuk. | Client memeriksa isian. |
| 5 | Client | Memvalidasi identitas dan kata sandi, lalu mengirim permintaan login. | Jika isian tidak valid, tampilkan pesan dan kembali ke formulir. |
| 6 | Server | Memeriksa format request, pembatasan permintaan, identitas, status akun, kata sandi, dan role yang dimiliki. | Jika pemeriksaan gagal, kembalikan respons kegagalan yang sesuai. |
| 7 | Server | Membuat sesi dan token setelah autentikasi berhasil. | Sesi dan token pembaruan dicatat dalam satu transaksi. |
| 8 | Server | Memeriksa jumlah role dan ketersediaannya. | Satu role yang tersedia diaktifkan otomatis. Jika ada beberapa role atau satu role sedang tidak tersedia, role aktif belum dipilih. |
| 9 | Client | Menyimpan respons sesi pada session storage browser. | Jika role aktif sudah ada dan tersedia, lanjut ke dashboard. Jika belum, tampilkan pilihan role. |
| 10 | Pengguna | Memilih salah satu role yang dimiliki dan tersedia bila diminta. | Client mengirim pilihan ke server. |
| 11 | Server | Memeriksa kepemilikan role, ketersediaan role, akun, dan sesi. | Jika sah, role aktif sesi diperbarui dan access token baru diterbitkan. Jika gagal, pilihan ditolak. |
| 12 | Client | Menyimpan sesi terbaru dan mengarahkan pengguna berdasarkan role aktif. | Dashboard sesuai role ditampilkan. |

### Tujuan dashboard

| Role aktif | Tujuan |
| --- | --- |
| MAHASISWA | Dashboard Mahasiswa |
| ADMIN_PRODI | Dashboard Admin Prodi |
| KAPRODI | Dashboard Kaprodi |
| REVIEWER | Dashboard Reviewer |
| PEMBIMBING | Dashboard Pembimbing |

Jika role aktif tidak mempunyai tujuan pada pemetaan halaman, client menampilkan halaman role tidak tersedia.

## 5. Titik keputusan dan cabang

### D1 — Sesi tersimpan dan dapat dipulihkan?

- **Tidak ada sesi** — tampilkan formulir login.
- **Ada dan data pengguna berhasil dimuat** — periksa role aktif dan ketersediaannya.
- **Pemulihan gagal** — client membersihkan sesi lokal dan kembali ke formulir login. Kegagalan ini dapat mencakup masalah jaringan, sehingga jangan menggambarkannya selalu sebagai kata sandi salah.

### D2 — Isian dan permintaan login valid?

- **Tidak** — tampilkan kesalahan validasi. Pengguna dapat memperbaiki isian.
- **Ya** — server memeriksa akun dan kata sandi.
- **Terlalu banyak permintaan atau percobaan gagal** — server dapat menjawab HTTP 429. Pengguna perlu menunggu sebelum mencoba kembali.

### D3 — Identitas, kata sandi, status akun, dan role memenuhi syarat?

- **Ya** — buat sesi dan token.
- **Tidak** — login gagal. Server menggunakan respons login gagal yang sama untuk akun tidak ditemukan, akun tidak aktif, atau kata sandi salah. Akun tanpa role juga tidak dapat menyelesaikan login.

### D4 — Role aktif dapat ditentukan otomatis?

- **Satu role dan tersedia** — server mengaktifkannya secara otomatis.
- **Lebih dari satu role** — sistem meminta pengguna memilih role.
- **Satu role tetapi belum tersedia** — sesi terbentuk tanpa role aktif dan pilihan role ditampilkan dengan informasi ketersediaan.

Role Reviewer diperiksa terhadap jadwal review proposal. Role ini tersedia bila ada jadwal review KP, ISCP, atau TA yang berstatus dibuka. Kepemilikan role dan ketersediaan jadwal diperiksa kembali ketika role dipilih atau akses endpoint berwenang dilakukan.

### D5 — Role yang dipilih sah dan tersedia?

- **Ya** — server memperbarui role aktif pada sesi dan menerbitkan access token baru. Client menyimpan hasil lalu membuka halaman role.
- **Role tidak dimiliki atau sesi tidak memenuhi syarat** — permintaan ditolak.
- **Role sedang tidak tersedia** — server menolak pengaktifan dan memberikan keterangan. Pengguna dapat memilih role lain yang dimiliki dan tersedia.
- **Pengguna memilih masuk dengan akun lain pada layar pilihan role** — client membersihkan sesi lokal dan kembali ke login.

### D6 — Halaman dan tindakan sesuai kewenangan?

- **Sesi dan role aktif sesuai** — halaman role dibuka. Server tetap memeriksa autentikasi dan izin pada permintaan API.
- **Tidak ada sesi atau role aktif** — client mengarahkan ke login.
- **Role aktif tidak sesuai halaman** — client mengarahkan ke halaman awal yang sesuai role.
- **API menerima token/sesi tidak valid** — server menjawab HTTP 401.
- **Role aktif tidak berwenang atau sedang tidak tersedia** — server menjawab HTTP 403. Pemeriksaan kepemilikan data dan penugasan dilakukan lebih lanjut pada proses bisnis terkait.

## 6. Pergantian role setelah login

1. Pengguna yang mempunyai beberapa role memilih role lain melalui kontrol pergantian role pada antarmuka.
2. Client mengirim role yang dipilih menggunakan sesi aktif.
3. Server memeriksa bahwa role dimiliki, akun dan sesi masih aktif, serta role tersedia.
4. Jika sah, server mengganti role aktif pada sesi, menaikkan versi role sesi, dan menerbitkan access token baru.
5. Client menyimpan respons dan mengarahkan pengguna ke halaman role yang dipilih.
6. Jika pemeriksaan gagal, sistem menampilkan kesalahan dan role yang diminta tidak diaktifkan.

## 7. Sesi berakhir dan pembaruan sesi

1. Client mengirim access token saat mengakses API yang dilindungi.
2. Server memeriksa token, sesi, versi role, status akun, serta kepemilikan role.
3. Jika API menjawab HTTP 401 dan permintaan memenuhi kondisi untuk dicoba kembali, client mengirim refresh token.
4. Server memeriksa refresh token dan sesi. Jika valid, server menandai token lama telah digunakan, membuat refresh token pengganti, dan menerbitkan access token baru dalam transaksi.
5. Client menyimpan respons baru dan mencoba kembali permintaan awal.
6. Jika refresh ditolak sebagai tidak valid atau penggunaan ulang token terdeteksi, server menjawab HTTP 401. Pada penggunaan ulang, sesi server dicabut. Client membersihkan sesi yang sesuai dan memicu proses keluar dari sesi.
7. Jika terjadi gangguan jaringan atau kesalahan selain HTTP 401 saat refresh, permintaan gagal dan kesalahan diteruskan ke client.

Untuk diagram utama, bagian ini dapat dijadikan aktivitas **Validasi atau perbarui sesi**, dengan diagram lanjutan jika rincian token perlu dijelaskan.

## 8. Alur logout

1. Pengguna memilih keluar.
2. Client mengirim permintaan logout menggunakan sesi aktif.
3. Server mengautentikasi permintaan dan mencabut sesi aktif.
4. Setelah permintaan berhasil, client membersihkan sesi lokal dan pengguna kembali ke alur login.
5. Jika permintaan logout gagal, client menerima kesalahan. Implementasi membersihkan sesi melalui alur logout setelah permintaan berhasil.

## 9. Rancangan activity diagram

Gunakan satu initial node dan final node. Aktivitas dapat diletakkan pada swimlane pengguna, client, dan server. Rangkaian berikut adalah peta alur untuk digambar kembali dengan notasi UML.

```mermaid
flowchart TD
    A([Mulai]) --> B[Client memeriksa sesi tersimpan]
    B --> C{Ada sesi?}
    C -->|Ada| D[Server memvalidasi sesi dan pengguna]
    D --> E{Pemulihan berhasil?}
    E -->|Tidak| F[Client membersihkan sesi lokal]
    F --> G[Client menampilkan login]
    C -->|Tidak| G
    G --> H[Pengguna mengisi identitas dan kata sandi]
    H --> I{Isian dan batas permintaan valid?}
    I -->|Tidak| J[Tampilkan kesalahan]
    J --> H
    I -->|Ya| K[Server memeriksa akun, kata sandi, status, dan role]
    K --> L{Autentikasi berhasil?}
    L -->|Tidak| J
    L -->|Ya| M[Server membuat sesi dan token]
    M --> N{Role aktif tersedia?}
    E -->|Ya| N
    N -->|Belum| O[Client menampilkan pilihan role]
    O --> P[Pengguna memilih role]
    P --> Q{Role dimiliki dan tersedia?}
    Q -->|Tidak| R[Tampilkan pesan penolakan]
    R --> O
    Q -->|Ya| S[Server mengaktifkan role dan menerbitkan token baru]
    S --> T[Client membuka dashboard sesuai role]
    N -->|Ya| T
    T --> U[Pengguna mengakses menu atau mengganti role]
    U --> V{Sesi dan izin sesuai?}
    V -->|Ya| W[Server memproses permintaan berwenang]
    V -->|Tidak| X[Tolak akses atau perbarui sesi bila memenuhi syarat]
    W --> Y{Pengguna keluar?}
    X --> Y
    Y -->|Belum| U
    Y -->|Ya| Z[Server mencabut sesi dan client membersihkan sesi]
    Z --> AA([Selesai])
```

Pada gambar UML final, beri label guard pada setiap cabang, gunakan panah kembali untuk perbaikan input dan pemilihan role, serta hubungkan proses refresh dan logout ke hasil sukses atau gagal sesuai penjelasan di atas.

## 10. Endpoint dan data yang mendukung

| Kebutuhan | Implementasi |
| --- | --- |
| Login | `POST /api/auth/login` |
| Membaca pengguna aktif | `GET /api/auth/me` |
| Memilih atau mengganti role | `POST /api/auth/active-role` |
| Memperbarui sesi | `POST /api/auth/refresh` |
| Logout | `POST /api/auth/logout` |
| Akun dan role | Model `User`, `Role`, dan `UserRole` |
| Sesi dan refresh token | Model `AuthSession` dan `RefreshToken` |

Client menyimpan respons sesi pada session storage. Server menyimpan hash refresh token dan memeriksa status sesi pada permintaan yang dilindungi.

## 11. Batas diagram dan sumber implementasi

Lupa kata sandi tersedia pada halaman dan endpoint autentikasi, tetapi alurnya mempunyai proses email, token, dan keputusan tersendiri. Untuk menjaga diagram ini mudah dibaca, gambarkan lupa kata sandi sebagai activity diagram pendukung yang terhubung dari halaman login.

Sumber utama yang diperiksa:

- `client/src/pages/LoginPage.jsx`, `client/src/components/auth/LoginForm.jsx`, dan `client/src/components/auth/RolePicker.jsx`.
- `client/src/App.jsx`, `client/src/context/AuthContext.jsx`, `client/src/services/session.js`, dan `client/src/services/api.js`.
- `server/src/routes/auth.routes.js`, `server/src/controllers/auth.controller.js`, dan `server/src/services/auth.service.js`.
- `server/src/middlewares/authenticate.js`, `server/src/middlewares/authorize-roles.js`, dan `server/src/services/konfigurasi-akademik.service.js`.
- `server/prisma/schema.prisma` dan `docs/roles-permissions.md`.

Dokumen ini merupakan hasil penelusuran kode. Pengujian langsung seluruh cabang autentikasi tidak dilakukan dalam penyusunan dokumen.
