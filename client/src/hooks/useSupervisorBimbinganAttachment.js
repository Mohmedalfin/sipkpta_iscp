import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  bimbinganSupervisorErrorMessage,
  downloadSupervisorAttachment,
} from '../services/bimbinganPembimbing.js';

const CACHE_MS = 30_000;
const emptyPreview = { loading: false, error: '', blob: null, url: '', filename: '' };

export default function useSupervisorBimbinganAttachment(bimbinganId, attachmentId, stage) {
  const query = useQuery({
    queryKey: ['bimbingan-pembimbing-attachment', stage, bimbinganId, attachmentId],
    queryFn: ({ signal }) => downloadSupervisorAttachment(bimbinganId, attachmentId, { signal, stage }),
    enabled: Boolean(bimbinganId && attachmentId),
    staleTime: CACHE_MS,
    gcTime: CACHE_MS,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const blob = query.isError ? null : query.data?.data;
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!blob) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(blob);
    setPreview({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  if (!attachmentId) return emptyPreview;
  if (query.isError) {
    return { ...emptyPreview, error: bimbinganSupervisorErrorMessage(query.error, 'Gagal memuat pratinjau PDF lampiran.') };
  }
  if (!preview || preview.blob !== blob) return { ...emptyPreview, loading: true };
  return { ...emptyPreview, blob, url: preview.url, filename: query.data.filename };
}
