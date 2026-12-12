import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '../context/ToastContext.jsx';
import {
  kaprodiExtensionApi, kaprodiExtensionBlobErrorMessage, kaprodiExtensionErrorMessage,
} from '../services/kaprodiPerpanjangan.js';
import { KAPRODI_EXTENSION_LIST_FAMILIES } from './useKaprodiExtensionList.js';
import { refreshQueries } from '../utils/refreshQueries.js';
import { downloadBlob } from '../utils/downloadBlob.js';

/**
 * Aksi Kaprodi pada satu perpanjangan: periksa berkas, tetapkan reviewer, putuskan, dan unduh berkas.
 * Setiap aksi satu per satu (tidak paralel) dan memuat ulang antrean serta detail setelah berhasil.
 */
export default function useKaprodiExtensionActions(applicationId) {
  const toast = useToast();
  const client = useQueryClient();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);

  async function run(action, successMessage) {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    try {
      await action();
      await refreshQueries(client, KAPRODI_EXTENSION_LIST_FAMILIES);
      if (successMessage) toast.success(successMessage);
      return true;
    } catch (error) {
      toast.error(kaprodiExtensionErrorMessage(error));
      await refreshQueries(client, KAPRODI_EXTENSION_LIST_FAMILIES);
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return {
    busy,
    examine: (documentId, { status, note }) => run(
      () => kaprodiExtensionApi.examineDocument(applicationId, documentId, { status, note }),
      status === 'OK_LENGKAP' ? 'Berkas ditandai lengkap.' : 'Berkas ditandai perlu perbaikan.'),
    assignReviewers: (reviewerIds) => run(
      () => kaprodiExtensionApi.assignReviewers(applicationId, reviewerIds), 'Reviewer proposal ditetapkan.'),
    decide: (decision, note) => run(
      () => kaprodiExtensionApi.decide(applicationId, { decision, note }),
      decision === 'ACC' ? 'Perpanjangan disetujui.' : 'Perpanjangan tidak disetujui.'),
    download: async (documentId, fileName) => {
      try {
        downloadBlob(await kaprodiExtensionApi.downloadDocument(applicationId, documentId), fileName);
      } catch (error) {
        toast.error(await kaprodiExtensionBlobErrorMessage(error, 'Gagal mengunduh berkas. Silakan coba kembali.'));
      }
    },
  };
}
