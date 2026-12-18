import { useId, useRef, useState } from 'react';
import { useAcademicStage } from '../../../context/AcademicStageContext.jsx';
import { reviewPayload, reviewerError, saveReviewerResult } from '../../../services/reviewerProposal.js';
import { IconArrowRight, IconDocumentSearch, IconSpinner } from '../../common/Icons.jsx';
import ReviewStatus from './ReviewStatus.jsx';

const reviewOptions = [
  { value: 'LAYAK', label: 'Layak', description: 'Proposal memenuhi kelayakan akademik.', button: 'bg-emerald-600 hover:bg-emerald-700',
    activeText: 'text-emerald-700', placeholder: 'Tambahkan masukan jika diperlukan.' },
  { value: 'TIDAK_LAYAK', label: 'Tidak layak', description: 'Mahasiswa perlu memperbaiki proposal sesuai catatan Anda.',
    button: 'bg-rose-600 hover:bg-rose-700', activeText: 'text-rose-700',
    placeholder: 'Sebutkan bagian proposal yang perlu diperbaiki dan alasannya.' },
];

function DecisionHeading({ id, version, status }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 id={id} className="flex items-center gap-2 text-sm font-semibold text-ink">
        <IconDocumentSearch className="size-4.5 shrink-0 text-brand" />Hasil review proposal
        <span className="text-xs font-normal text-muted">· versi {version}</span>
      </h3>
      <ReviewStatus value={status} />
    </div>
  );
}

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

  const option = reviewOptions.find((item) => item.value === result);
  const version = detail.versi_proposal?.nomor_versi ?? 1;

  return (
    <section aria-labelledby={headingId} className="shrink-0 rounded-xl border border-line p-4">
      <DecisionHeading id={headingId} version={version} status={detail.review_saya} />
      {canReview ? (
        <form onSubmit={submit} className="mt-3">
          <fieldset disabled={busy}>
            <legend className="sr-only">Hasil pemeriksaan</legend>
            <div role="radiogroup" className="grid grid-cols-2 gap-1 rounded-lg bg-subtle p-1">
              {reviewOptions.map((item) => {
                const active = result === item.value;
                return (
                  <label key={item.value} className={`cursor-pointer rounded-md px-2 py-2 text-center text-sm select-none transition-colors
                    has-focus-visible:outline-2 has-focus-visible:outline-brand ${active
                    ? `bg-white font-semibold shadow-xs ring-1 ring-brand/40 ${item.activeText}` : 'font-medium text-secondary hover:text-ink'}`}>
                    <input type="radio" name={headingId} value={item.value} checked={active}
                      onChange={() => setResult(item.value)} className="sr-only" />
                    {item.label}
                  </label>
                );
              })}
            </div>
          </fieldset>
          <p className="mt-2 text-xs text-secondary" aria-live="polite">{option.description}</p>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <label htmlFor={noteId} className="text-xs font-semibold text-ink">
              Catatan untuk mahasiswa <span className="font-normal text-secondary">({needsNote ? 'wajib diisi' : 'opsional'})</span>
            </label>
            <span className="text-xs tabular-nums text-muted">{note.length.toLocaleString('id-ID')} / 5.000</span>
          </div>
          <textarea id={noteId} value={note} onChange={(event) => setNote(event.target.value)}
            disabled={busy} required={needsNote} maxLength={5000} rows={4} placeholder={option.placeholder}
            className="mt-1.5 block w-full rounded-lg border border-line px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-muted
              focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none disabled:opacity-60" />
          {error && <p role="alert" className="mt-2 text-sm font-medium text-danger">{error}</p>}
          <button type="submit" disabled={busy || (needsNote && !note.trim())}
            className={`mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-semibold text-white
              transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${option.button}`}>
            {busy ? <><IconSpinner className="size-4 animate-spin" />Menyimpan…</>
              : <>Kirim hasil: {option.label}<IconArrowRight className="size-4" /></>}
          </button>
        </form>
      ) : (
        <p className="mt-2 text-sm text-secondary">
          {detail.review_saya !== 'BELUM_DIREVIEW'
            ? 'Hasil review versi ini sudah dikirim. Anda dapat menilai lagi setelah mahasiswa mengirim proposal versi baru.'
            : 'Pengajuan ini belum dapat diperiksa.'}
        </p>
      )}
    </section>
  );
}
