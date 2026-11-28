BEGIN;
ALTER TABLE "kuota_reviewer_kp" DROP CONSTRAINT "ck_kuota_reviewer_cakupan";
ALTER TABLE "kuota_reviewer_kp" ADD CONSTRAINT "ck_kuota_reviewer_cakupan"
  CHECK ("cakupan" IN ('KP', 'ISCP', 'TA', 'GABUNGAN'));
COMMIT;
