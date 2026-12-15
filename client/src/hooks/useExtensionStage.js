import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../context/ToastContext.jsx';
import {
  extensionApi, extensionDetailQuery, extensionEligibilityQuery, extensionErrorMessage, extensionListQuery,
} from '../services/perpanjangan.js';
import { STUDENT_EXTENSION_QUERY } from '../services/realtimeQueries.js';
import { refreshQueries } from '../utils/refreshQueries.js';
import { currentApplicationId } from '../utils/perpanjangan.js';

export const EXTENSION_REVIEWS_FAMILY = 'perpanjangan-reviews';
const FAMILIES = [...Object.values(STUDENT_EXTENSION_QUERY), 'perpanjangan-list', 'perpanjangan-detail', EXTENSION_REVIEWS_FAMILY];

/** Data dan aksi satu tahap perpanjangan; komponen UI hanya menampilkan dan memanggil aksi. */
export default function useExtensionStage(stage) {
  const client = useQueryClient();
  const toast = useToast();
  const eligibility = useQuery(extensionEligibilityQuery(stage));
  const list = useQuery(extensionListQuery(stage));
  const applicationId = currentApplicationId(eligibility.data);
  const waitingForSemester = eligibility.data?.reasons?.some(({ code }) => code === 'TARGET_PERIOD_NOT_STARTED');
  const detail = useQuery(extensionDetailQuery(applicationId, !waitingForSemester));

  const refresh = () => refreshQueries(client, FAMILIES);
  // `showError` false: pemanggil menampilkan galat sendiri (pengunggah berkas memuat galat per baris).
  const useAction = (mutationFn, success, { showError = true } = {}) => useMutation({
    mutationFn,
    onSuccess: async (result) => { await refresh(); toast.success(success); return result; },
    onError: (error) => { if (showError) toast.error(extensionErrorMessage(error)); },
  });

  return {
    eligibility, list, detail, applicationId, waitingForSemester,
    refresh,
    createDraft: useAction(extensionApi.createDraft, 'Draf perpanjangan berhasil dibuat.'),
    updateDraft: useAction(({ id, research }) => extensionApi.updateDraft(id, research), 'Topik perpanjangan diperbarui.'),
    submit: useAction(extensionApi.submit, 'Pengajuan perpanjangan berhasil dikirim ke Kaprodi.'),
    upload: useAction(({ id, requirementId, file }) => extensionApi.uploadDocument(id, requirementId, file),
      'Berkas berhasil diunggah.', { showError: false }),
  };
}
