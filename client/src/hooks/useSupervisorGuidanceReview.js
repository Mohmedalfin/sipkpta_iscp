import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useToast } from '../context/ToastContext.jsx';
import { BIMBINGAN_SUPERVISOR_QUERY } from '../services/realtimeQueries.js';
import {
  DECISION_STATUS, bimbinganSupervisorErrorMessage, fetchSupervisorBimbinganDetail, submitSupervisorDecision,
} from '../services/bimbinganPembimbing.js';

export default function useSupervisorGuidanceReview({
  stage, sessionItem, isOpen, onClose, onDecisionSuccess, onReviewLatest,
}) {
  const toast = useToast();
  const bimbinganId = sessionItem?.id;
  const query = useQuery({
    queryKey: [BIMBINGAN_SUPERVISOR_QUERY.detail, sessionItem?.pengajuan_id, bimbinganId, stage],
    enabled: Boolean(isOpen && bimbinganId),
    queryFn: ({ signal }) => fetchSupervisorBimbinganDetail(bimbinganId, { signal, stage }),
  });

  const detail = query.data;
  const loading = query.isPending;
  const error = query.error
    ? bimbinganSupervisorErrorMessage(query.error, 'Gagal memuat rincian bimbingan.')
    : '';

  const [decision, setDecision] = useState(DECISION_STATUS.VALID);
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [reviewedVersion, setReviewedVersion] = useState(null);
  const submitInFlight = useRef(false);
  const currentVersion = detail?.versi_pengiriman_terakhir;
  const isReviewCurrent = Number.isSafeInteger(currentVersion) && currentVersion > 0 &&
    currentVersion === reviewedVersion;

  useEffect(() => {
    if (!Number.isSafeInteger(currentVersion) || currentVersion < 1) return;
    setReviewedVersion((previous) => previous ?? currentVersion);
  }, [currentVersion]);

  function reviewCurrentVersion() {
    setReviewedVersion(currentVersion);
    setDecision(DECISION_STATUS.VALID);
    setCatatan('');
    setSubmitError('');
    onReviewLatest();
  }

  async function handleSubmitDecision(e) {
    e.preventDefault();
    if (submitInFlight.current || error || !detail?.boleh_validasi || !isReviewCurrent) return;
    setSubmitError('');

    const trimmedCatatan = catatan.trim();

    // Validasi catatan wajib untuk Perlu Perbaikan atau Ditolak
    if (decision === DECISION_STATUS.REVISI && !trimmedCatatan) {
      setSubmitError('Catatan revisi wajib diisi agar mahasiswa mengetahui bagian apa yang harus diperbaiki.');
      return;
    }
    if (decision === DECISION_STATUS.DITOLAK && !trimmedCatatan) {
      setSubmitError('Alasan penolakan wajib diisi untuk memberikan penjelasan kepada mahasiswa.');
      return;
    }

    submitInFlight.current = true;
    try {
      setSubmitting(true);
      await submitSupervisorDecision(bimbinganId, {
        hasil: decision,
        catatan: trimmedCatatan || undefined,
        expected_versi_pengiriman: reviewedVersion,
      }, stage);

      toast.success(
        decision === DECISION_STATUS.VALID
          ? 'Sesi bimbingan berhasil divalidasi dan disetujui.'
          : decision === DECISION_STATUS.REVISI
          ? 'Arahan perbaikan berhasil dikirimkan ke mahasiswa.'
          : 'Sesi bimbingan berhasil ditolak.'
      );

      onDecisionSuccess?.();
      onClose();
    } catch (err) {
      const msg = bimbinganSupervisorErrorMessage(err, 'Gagal menyimpan keputusan bimbingan.');
      if (err.response?.status === 409) void query.refetch({ cancelRefetch: false });
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      submitInFlight.current = false;
      setSubmitting(false);
    }
  }

  function dismiss() {
    if (!submitInFlight.current) onClose();
  }

  return {
    detail, loading, error, retry: () => query.refetch({ cancelRefetch: false }),
    decision, setDecision, catatan, setCatatan, submitting, submitError,
    reviewedVersion, currentVersion, isReviewCurrent, reviewCurrentVersion, handleSubmitDecision, dismiss,
  };
}
