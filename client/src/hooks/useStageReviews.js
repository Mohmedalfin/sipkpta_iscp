import { useQuery } from '@tanstack/react-query';

/**
 * Hasil review proposal terkini milik mahasiswa untuk pengajuan ISCP/TA.
 * Dibaca bila pengajuan sudah dikirim dan memerlukan review. Kunci `[<tahap>-history, id, 'reviews']`
 * ikut disegarkan oleh event realtime riwayat tahap.
 *
 * @param {'ISCP'|'TA'} stage
 * @param {object|null} application Detail pengajuan aktif.
 * @param {Function} getReviews `(id, { signal }) => Promise<object>` dari API tahap.
 * @param {string} [family] Kunci keluarga query; default riwayat tahap yang disegarkan event realtime.
 */
export default function useStageReviews(stage, application, getReviews, family = `${stage.toLowerCase()}-history`) {
  const enabled = Boolean(application && application.status_pengajuan !== 'DRAFT' && application.reviewRequired !== false);
  const query = useQuery({
    queryKey: [family, application?.id, 'reviews'],
    queryFn: ({ signal }) => getReviews(application.id, { signal }),
    enabled,
  });
  return {
    reviews: enabled ? query.data ?? null : null,
    reviewError: enabled && query.error ? 'Hasil review belum dapat dimuat.' : '',
  };
}
