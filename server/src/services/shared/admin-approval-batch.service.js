import { serializable } from '../pengajuan-kp.service.js';
import { afterApplicationChange } from '../realtime.service.js';

export function approveAdminBatch(db, items, approve) {
  const ordered = [...items].sort((left, right) => left.id - right.id);
  return afterApplicationChange(db, 'pengajuan.administration.updated',
    () => serializable(db, async (tx) => {
      const approved = [];
      for (const item of ordered) {
        try {
          approved.push(await approve(tx, item));
        } catch (error) {
          if ([404, 409, 422].includes(error?.status) && typeof error.code === 'string') {
            error.details = [{ ...error.details, pengajuan_id: item.id }];
          }
          throw error;
        }
      }
      return { total: approved.length, items: approved };
    }, { timeout: 15000 }), ordered.map(({ id }) => id));
}
