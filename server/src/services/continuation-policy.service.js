import { ISCP_POLICY } from './iscp-policy.service.js';
import { TA_POLICY } from './ta-policy.service.js';
const policies = new Map([['ISCP', ISCP_POLICY], ['TA', TA_POLICY]]);
export function continuationPolicy(stage) {
  const policy = policies.get(stage);
  if (!policy) throw new TypeError('Unsupported continuation stage.');
  return policy;
}
export function continuationScope(stage = 'ISCP') {
  continuationPolicy(stage);
  return {
    jenis_pengajuan: 'REGULER',
    pilihan_topik: {
      in: ['BARU', 'LANJUT']
    },
    tahap_akademik: {
      kode_tahap: stage
    }
  };
}
