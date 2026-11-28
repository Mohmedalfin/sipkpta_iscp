BEGIN;

CREATE TABLE "kuota_reviewer_kp" (
    "id" SERIAL NOT NULL,
    "periode_akademik_id" INTEGER NOT NULL,
    "dosen_id" INTEGER NOT NULL,
    "batas_kuota" INTEGER NOT NULL,
    "diubah_oleh_user_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "kuota_reviewer_kp_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ck_kuota_reviewer_kp_batas" CHECK ("batas_kuota" >= 0),
    CONSTRAINT "kuota_reviewer_kp_periode_akademik_id_fkey"
        FOREIGN KEY ("periode_akademik_id") REFERENCES "periode_akademik"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT "kuota_reviewer_kp_dosen_id_fkey"
        FOREIGN KEY ("dosen_id") REFERENCES "dosen"("id") ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT "kuota_reviewer_kp_diubah_oleh_user_id_fkey"
        FOREIGN KEY ("diubah_oleh_user_id") REFERENCES "users"("id") ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE UNIQUE INDEX "uq_kuota_reviewer_kp"
    ON "kuota_reviewer_kp"("periode_akademik_id", "dosen_id");
CREATE INDEX "kuota_reviewer_kp_dosen_id_idx" ON "kuota_reviewer_kp"("dosen_id");

ALTER TABLE "kuota_reviewer_kp" ENABLE ROW LEVEL SECURITY;

COMMIT;
