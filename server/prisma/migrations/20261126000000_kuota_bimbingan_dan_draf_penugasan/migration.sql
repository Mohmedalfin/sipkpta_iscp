BEGIN;

CREATE TABLE "kuota_bimbingan" (
    "id" SERIAL NOT NULL,
    "dosen_id" INTEGER NOT NULL,
    "periode_akademik_id" INTEGER NOT NULL,
    "tahap_akademik_id" INTEGER,
    "batas_kuota" INTEGER NOT NULL,
    "diubah_oleh_user_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "kuota_bimbingan_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ck_kuota_bimbingan_batas" CHECK ("batas_kuota" >= 0),
    CONSTRAINT "kuota_bimbingan_dosen_id_fkey"
        FOREIGN KEY ("dosen_id") REFERENCES "dosen"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "kuota_bimbingan_periode_akademik_id_fkey"
        FOREIGN KEY ("periode_akademik_id") REFERENCES "periode_akademik"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "kuota_bimbingan_tahap_akademik_id_fkey"
        FOREIGN KEY ("tahap_akademik_id") REFERENCES "tahap_akademik"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "kuota_bimbingan_diubah_oleh_user_id_fkey"
        FOREIGN KEY ("diubah_oleh_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "kuota_bimbingan_dosen_id_idx" ON "kuota_bimbingan"("dosen_id");
CREATE UNIQUE INDEX "uq_kuota_bimbingan_per_tahap"
    ON "kuota_bimbingan"("periode_akademik_id", "dosen_id", "tahap_akademik_id");
CREATE UNIQUE INDEX "uq_kuota_bimbingan_gabungan"
    ON "kuota_bimbingan"("periode_akademik_id", "dosen_id")
    WHERE "tahap_akademik_id" IS NULL;

CREATE TABLE "draf_penugasan_dosen" (
    "id" SERIAL NOT NULL,
    "pengajuan_id" INTEGER NOT NULL,
    "dosen_id" INTEGER NOT NULL,
    "jenis_penugasan" VARCHAR(20) NOT NULL,
    "urutan" SMALLINT NOT NULL,
    "diubah_oleh_user_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "draf_penugasan_dosen_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ck_draf_penugasan_jenis" CHECK ("jenis_penugasan" IN ('REVIEWER', 'PEMBIMBING')),
    CONSTRAINT "ck_draf_penugasan_urutan" CHECK ("urutan" > 0),
    CONSTRAINT "draf_penugasan_dosen_pengajuan_id_fkey"
        FOREIGN KEY ("pengajuan_id") REFERENCES "pengajuan"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "draf_penugasan_dosen_dosen_id_fkey"
        FOREIGN KEY ("dosen_id") REFERENCES "dosen"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "draf_penugasan_dosen_diubah_oleh_user_id_fkey"
        FOREIGN KEY ("diubah_oleh_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "uq_draf_penugasan_urutan"
    ON "draf_penugasan_dosen"("pengajuan_id", "jenis_penugasan", "urutan");
CREATE UNIQUE INDEX "uq_draf_penugasan_dosen"
    ON "draf_penugasan_dosen"("pengajuan_id", "jenis_penugasan", "dosen_id");
CREATE UNIQUE INDEX "uq_draf_pembimbing" ON "draf_penugasan_dosen"("pengajuan_id")
    WHERE "jenis_penugasan" = 'PEMBIMBING';

-- Kedua tabel diakses oleh backend melalui koneksi database.
ALTER TABLE "kuota_bimbingan" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "draf_penugasan_dosen" ENABLE ROW LEVEL SECURITY;

COMMIT;
