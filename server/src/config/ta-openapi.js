// Actual TA routes. Shared workspace endpoints are documented in docs/ta-backend/api.md.
export const taApiOperations = [
  [
    "/api/mahasiswa/kelayakan-ta",
    [
      "get"
    ],
    "MAHASISWA",
    "Kelayakan dasar ISCP dan kesiapan per periode/jalur TA"
  ],
  [
    "/api/mahasiswa/pengajuan-ta",
    [
      "get",
      "post"
    ],
    "MAHASISWA",
    "Daftar sendiri atau buat draft TA BARU/LANJUT"
  ],
  [
    "/api/mahasiswa/pengajuan-ta/{id}",
    [
      "get",
      "patch"
    ],
    "MAHASISWA",
    "Detail atau edit draft TA milik sendiri"
  ],
  [
    "/api/mahasiswa/pengajuan-ta/{id}/dokumen",
    [
      "post"
    ],
    "MAHASISWA",
    "Unggah PDF baru atau reuse nonproposal sesuai K5"
  ],
  [
    "/api/mahasiswa/pengajuan-ta/{id}/dokumen/{docId}/file",
    [
      "get"
    ],
    "MAHASISWA",
    "Unduh dokumen privat"
  ],
  [
    "/api/mahasiswa/pengajuan-ta/{id}/kirim",
    [
      "post"
    ],
    "MAHASISWA",
    "Submit atomik dengan setuju_pernyataan=true"
  ],
  [
    "/api/mahasiswa/pengajuan-ta/{id}/revisi",
    [
      "post"
    ],
    "MAHASISWA",
    "Revisi administratif JSON atau proposal multipart sesuai versi"
  ],
  [
    "/api/mahasiswa/pengajuan-ta/{id}/riwayat",
    [
      "get"
    ],
    "MAHASISWA",
    "Histori versi dan keputusan TA"
  ],
  [
    "/api/admin-prodi/pengajuan-ta",
    [
      "get"
    ],
    "ADMIN_PRODI",
    "Antrean administrasi TA dalam cakupan Prodi"
  ],
  [
    "/api/admin-prodi/pengajuan-ta/{id}",
    [
      "get"
    ],
    "ADMIN_PRODI",
    "Detail, snapshot dan histori administrasi"
  ],
  [
    "/api/admin-prodi/pengajuan-ta/{id}/dokumen/{docId}/file",
    [
      "get"
    ],
    "ADMIN_PRODI",
    "Unduh dokumen TA dalam cakupan pemeriksaan"
  ],
  [
    "/api/admin-prodi/pengajuan-ta/{id}/pemeriksaan-berkas",
    [
      "patch"
    ],
    "ADMIN_PRODI",
    "Pemeriksaan berkas menggunakan expected_snapshot"
  ],
  [
    "/api/admin-prodi/pengajuan-ta/{id}/pemeriksaan-nilai",
    [
      "patch"
    ],
    "ADMIN_PRODI",
    "Pemeriksaan akademik menggunakan expected_snapshot"
  ],
  [
    "/api/admin-prodi/pengajuan-ta/{id}/keputusan",
    [
      "post"
    ],
    "ADMIN_PRODI",
    "ACC/TIDAK_ACC administratif dan evaluasi pewarisan otomatis"
  ],
  [
    "/api/pembimbing/bimbingan-ta",
    [
      "get"
    ],
    "PEMBIMBING",
    "Daftar bimbingan TA yang ditugaskan"
  ],
  [
    "/api/pembimbing/bimbingan-ta/ringkasan",
    [
      "get"
    ],
    "PEMBIMBING",
    "Ringkasan bimbingan TA"
  ],
  [
    "/api/pembimbing/bimbingan-ta/bulk-validasi",
    [
      "post"
    ],
    "PEMBIMBING",
    "Validasi sesi terpilih atomik"
  ],
  [
    "/api/pembimbing/bimbingan-ta/{id}",
    [
      "get"
    ],
    "PEMBIMBING",
    "Detail sesi TA dan histori"
  ],
  [
    "/api/pembimbing/bimbingan-ta/{id}/keputusan",
    [
      "post"
    ],
    "PEMBIMBING",
    "Keputusan dengan expected_versi_pengiriman"
  ],
  [
    "/api/pembimbing/bimbingan-ta/{id}/lampiran/{lampiranId}/file",
    [
      "get"
    ],
    "PEMBIMBING",
    "Lampiran privat sesi yang ditugaskan"
  ],
  [
    "/api/pembimbing/penyelesaian-ta",
    [
      "get"
    ],
    "PEMBIMBING",
    "Daftar readiness penyelesaian TA"
  ],
  [
    "/api/pembimbing/penyelesaian-ta/{pengajuanId}",
    [
      "get"
    ],
    "PEMBIMBING",
    "Minimum K6, progres dan bukti penyelesaian"
  ],
  [
    "/api/pembimbing/penyelesaian-ta/{pengajuanId}/acc",
    [
      "post"
    ],
    "PEMBIMBING",
    "ACC eksplisit, snapshot dan status SELESAI"
  ],
  [
    "/api/pembimbing/penyelesaian-ta/acc-bulk",
    [
      "post"
    ],
    "PEMBIMBING",
    "ACC massal terpilih all-or-nothing"
  ],
  [
    "/api/mahasiswa/penyelesaian-ta/{pengajuanId}",
    [
      "get"
    ],
    "MAHASISWA",
    "Baca hasil penyelesaian sendiri"
  ]
];
export const taApiPaths = Object.fromEntries(taApiOperations.map(([path, methods, role, summary]) => [
  path, Object.fromEntries(methods.map((method) => [method, {
    tags: ['TA'], summary, description: 'Role aktif ' + role + '. Kontrak payload mengikuti engine ISCP. Lihat docs/ta-backend/api.md.',
    security: [{ bearerAuth: [] }],
    parameters: [...path.matchAll(/\{(\w+)\}/g)].map(([, name]) => ({
      name, in: 'path', required: true, schema: { type: 'integer', minimum: 1 },
    })),
    responses: {
      '200': { description: 'Sukses atau hasil idempotent' },
      ...(method === 'post' ? { '201': { description: 'Record baru dibuat jika operasi create' } } : {}),
      '400': { description: 'Payload atau parameter tidak valid' },
      '401': { description: 'Sesi diperlukan' }, '403': { description: 'Role atau penugasan tidak berwenang' },
      '404': { description: 'Resource tidak ditemukan dalam scope' },
      '409': { description: 'Konflik status, snapshot, kuota atau konfigurasi' },
      '422': { description: 'Gate akademik atau dokumen belum terpenuhi' },
    },
  }]))
]));
