BEGIN;

ALTER TABLE "kuota_reviewer_kp"
    ADD COLUMN "cakupan" VARCHAR(10) NOT NULL DEFAULT 'KP',
    ADD CONSTRAINT "ck_kuota_reviewer_cakupan" CHECK ("cakupan" IN ('KP', 'ISCP', 'GABUNGAN'));

CREATE UNIQUE INDEX "uq_kuota_reviewer_cakupan"
    ON "kuota_reviewer_kp"("periode_akademik_id", "dosen_id", "cakupan");
DROP INDEX "uq_kuota_reviewer_kp";

COMMIT;
