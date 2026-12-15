import { useId, useRef, useState } from 'react';
import { useAcademicStage } from '../../../context/AcademicStageContext.jsx';
import { reviewPayload, reviewerError, saveReviewerResult } from '../../../services/reviewerProposal.js';
import { CorrectionHeading, CorrectionSubmit } from '../../common/CorrectionUi.jsx';
import { IconDocumentSearch } from '../../common/Icons.jsx';
import ReviewStatus from './ReviewStatus.jsx';

const reviewOptions = [
  { value: 'LAYAK', label: 'Layak', description: 'Proposal memenuhi kelayakan akademik.' },
  { value: 'TIDAK_LAYAK', label: 'Tidak Layak', description: 'Mahasiswa perlu memperbaiki proposal sesuai catatan Anda.' },
];

export default function ReviewDecisionForm({ detail, onSaved, onBusy, onStale }) {
  const stage = useAcademicStage();
  const headingId = useId();
  const noteId = useId();
  const [result, setResult] = useState('LAYAK');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const needsNote = result === 'TIDAK_LAYAK';
  const canReview = detail.review_saya === 'BELUM_DIREVIEW' && detail.eligible_layak_bulk !== false &&
    ['DIAJUKAN', 'ACC'].includes(detail.status_pengajuan);

  async function submit(event) {
    event.preventDefault();
    if (!canReview || submitting.current || (needsNote && !note.trim())) return;
    submitting.current = true;
    setError('');
    setBusy(true);
    onBusy?.(true);
    try {
      await saveReviewerResult(detail.pengajuan_id, reviewPayload(detail, result, note), stage);
      onSaved();
    } catch (failure) {
      if (onStale && failure.response?.data?.error?.code === 'STALE_PROPOSAL') {
        onStale();
        return;
      }
      setError(await reviewerError(failure));
    } finally {
      submitting.current = false;
      setBusy(false);
      onBusy?.(false);
    }
  }

  return (
    <section aria-labelledby={headingId} className="overflow-hidden rounded-xl border border-line bg-white">
      <CorrectionHeading icon={IconDocumentSearch} id={headingId} title="Hasil review proposal"
        description={'Penilaian untuk proposal versi ' + (detail.versi_proposal?.nomor_versi ?? 1) + '.'}
        badge={<ReviewStatus value={detail.review_saya} />} />
      {canReview ? (
        <form onSubmit={submit} className="space-y-4 p-4 sm:px-6">
          <fieldset disabled={busy} className="space-y-2">
            <legend className="mb-2 text-xs font-semibold text-ink">Hasil pemeriksaan</legend>
            {reviewOptions.map((option) => (
              <label key={option.value} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-line px-3 py-2.5
                hover:bg-subtle has-[:checked]:border-brand/40 has-[:checked]:bg-brand-soft">
                <input type="radio" name={headingId} value={option.value} checked={result === option.value}
                  onChange={() => setResult(option.value)} className="mt-0.5 size-4 shrink-0 accent-brand" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink">{option.label}</span>
                  <span className="block text-xs text-secondary">{option.description}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor={noteId} className="text-xs font-semibold text-ink">
                Catatan Reviewer <span className="font-normal text-secondary">({needsNote ? 'wajib' : 'opsional'})</span>
              </label>
              <span className="text-xs text-secondary">{note.length} / 5.000</span>
            </div>
            <textarea id={noteId} value={note} onChange={(event) => setNote(event.target.value)}
              disabled={busy} required={needsNote} maxLength={5000} rows={4}
              className="block w-full rounded-lg border border-line px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-2 focus:outline-brand/20"
              placeholder={needsNote ? 'Sebutkan bagian proposal yang perlu diperbaiki dan alasannya.' : 'Tambahkan masukan jika diperlukan.'} />
          </div>
          {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
          <div className="flex justify-end border-t border-line pt-3">
            <CorrectionSubmit busy={busy} disabled={needsNote && !note.trim()}>Kirim hasil review</CorrectionSubmit>
          </div>
        </form>
      ) : (
        <p className="px-4 py-4 text-sm text-secondary sm:px-6">
          {detail.review_saya !== 'BELUM_DIREVIEW'
            ? 'Hasil review versi ini telah dikirim. Anda dapat menilai kembali setelah mahasiswa mengirim proposal versi baru.'
            : 'Pengajuan ini belum dapat diperiksa.'}
        </p>
      )}
    </section>
  );
}
