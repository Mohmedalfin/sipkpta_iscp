import { Prisma } from '@prisma/client';
export const COMPLETED = 'SELESAI';
export const COMPLETION_HISTORY = 'PENGERJAAN';
export function validCompletionSnapshot({
  approved,
  sameScope,
  minimum,
  count
}) {
  return Prisma.sql`(${approved} = 'ACC' AND (${sameScope}) IS TRUE
    AND ${minimum} >= 1 AND ${count} >= ${minimum})`;
}
