import { useAcademicStage } from '../context/AcademicStageContext.jsx';
import { useEffect, useState } from 'react';
import {
  bimbinganSupervisorErrorMessage,
  downloadSupervisorAttachment,
} from '../services/bimbinganPembimbing.js';

const emptyPreview = { loading: false, error: '', blob: null, url: '', filename: '' };

export default function useSupervisorBimbinganAttachment(bimbinganId, attachmentId) {
  const stage = useAcademicStage();
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!attachmentId) {
      setPreview(null);
      return undefined;
    }
    const controller = new AbortController();
    let url;
    setPreview(null);

    async function load() {
      try {
        const { data: blob, filename } = await downloadSupervisorAttachment(
          bimbinganId, attachmentId, { signal: controller.signal, stage },
        );
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setPreview({ bimbinganId, attachmentId, ...emptyPreview, blob, url, filename });
      } catch (error) {
        if (controller.signal.aborted) return;
        setPreview({ bimbinganId, attachmentId, ...emptyPreview,
          error: bimbinganSupervisorErrorMessage(error, 'Gagal memuat pratinjau PDF lampiran.') });
      }
    }

    void load();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [bimbinganId, attachmentId, stage]);

  if (!attachmentId) return emptyPreview;
  if (preview?.bimbinganId === bimbinganId && preview.attachmentId === attachmentId) return preview;
  return { ...emptyPreview, loading: true };
}
