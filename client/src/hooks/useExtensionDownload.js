import { useToast } from '../context/ToastContext.jsx';
import { extensionApi, extensionBlobErrorMessage } from '../services/perpanjangan.js';
import { downloadBlob } from '../utils/downloadBlob.js';

/** Handler unduh berkas pengajuan perpanjangan dengan pesan galat yang seragam. */
export default function useExtensionDownload(applicationId) {
  const toast = useToast();
  return async (documentId, fileName) => {
    try {
      downloadBlob(await extensionApi.downloadDocument(applicationId, documentId), fileName);
    } catch (error) {
      toast.error(await extensionBlobErrorMessage(error, 'Gagal mengunduh berkas. Silakan coba kembali.'));
    }
  };
}
