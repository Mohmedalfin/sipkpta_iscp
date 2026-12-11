import { useQuery } from '@tanstack/react-query';
import { ISCP, iscpRead } from '../services/iscp.js';
import { bimbinganErrorMessage, fetchTaGuidanceCompletion } from '../services/bimbinganMahasiswa.js';
import { BIMBINGAN_QUERY } from '../services/realtimeQueries.js';

export default function useStudentGuidanceCompletion(stage, pengajuanId, enabled) {
  const isIscp = stage === 'ISCP';
  const iscpPath = ISCP.studentCompletion + '/' + pengajuanId;
  const proof = useQuery({
    queryKey: isIscp ? ['iscp-student-completion', iscpPath, undefined] : [BIMBINGAN_QUERY.taCompletion, pengajuanId],
    queryFn: ({ signal }) => isIscp ? iscpRead(iscpPath, undefined, signal) : fetchTaGuidanceCompletion(pengajuanId, { signal }),
    enabled: enabled && (isIscp || stage === 'TA'),
  });
  const eligibility = useQuery({
    queryKey: ['iscp-ta', ISCP.ta, undefined],
    queryFn: ({ signal }) => iscpRead(ISCP.ta, undefined, signal),
    enabled: enabled && isIscp,
  });
  const failed = enabled ? (isIscp ? [proof, eligibility].filter((query) => query.isError)
    : [proof].filter((query) => query.isError)) : [];

  return {
    proof,
    eligibility,
    loading: enabled && (proof.isPending || isIscp && eligibility.isPending),
    refreshing: enabled && (proof.isFetching || isIscp && eligibility.isFetching),
    error: failed.length ? bimbinganErrorMessage(failed[0].error, 'Informasi penyelesaian belum dapat dimuat.', stage) : '',
    retryFailed: () => Promise.all(failed.map((query) => query.refetch({ cancelRefetch: false }))),
  };
}
