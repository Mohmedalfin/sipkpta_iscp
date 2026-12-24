import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import ErrorBanner from '../../common/ErrorBanner.jsx';
import { IconArrowDownTray, IconSpinner } from '../../common/Icons.jsx';
import ReviewStatus from '../review-proposal/ReviewStatus.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { apiErrorMessage } from '../../../services/apiError.js';
import { reviewerError, saveReviewerBlob } from '../../../services/reviewerProposal.js';
import { REVIEWER_HISTORY_QUERY } from '../../../services/reviewerQueries.js';
import { fetchHistoryFile, fetchReviewHistoryDetail } from '../../../services/riwayatReview.js';
import { periodTitle } from '../../../utils/academicPeriod.js';
import { formatDateTime, formatShortDate } from '../../../utils/bimbinganFormat.js';

function DownloadButton({ label, onDownload }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try { await onDownload(); }
    catch (error) { toast.error(await reviewerError(error)); }
    finally { setBusy(false); }
  };
  const Icon = busy ? IconSpinner : IconArrowDownTray;
  return (
    <button type="button" onClick={download} disabled={busy}
      className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-brand-pressed hover:underline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-60">
      <Icon className={`size-3.5 ${busy ? 'animate-spin' : ''}`} />{label}
    </button>
  );
}

function TimelineEvent({ event, canDownload, onDownload }) {
  const review = event.jenis === 'REVIEW';
  return (
    <li className="relative ml-1.5 border-l-2 border-line pb-5 pl-5 last:border-transparent last:pb-0">
      <span aria-hidden="true" className={`absolute top-1 -left-[7px] size-3 rounded-full border-2 ${
        review ? 'border-white bg-brand' : 'border-slate-400 bg-white'}`} />
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h3 className="text-[13px] font-semibold text-ink">
          {review ? `Putaran ${event.putaran_ke}, proposal v${event.nomor_versi}`
            : `Revisi v${event.nomor_versi} dikirim mahasiswa`}
        </h3>
        {review && <ReviewStatus value={event.hasil_review} />}
        <time dateTime={event.waktu} className="text-xs tabular-nums text-muted">{formatDateTime(event.waktu)}</time>
      </div>
      <p className={`mt-1.5 max-w-[68ch] text-[13px] leading-relaxed break-words whitespace-pre-wrap ${
        review ? 'text-ink' : 'rounded-lg bg-subtle px-3 py-2 text-secondary'}`}>
        {event.catatan || <span className="text-muted italic">Tanpa catatan.</span>}
      </p>
      {review && canDownload && (
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <DownloadButton label={`Proposal v${event.nomor_versi}`}
            onDownload={() => onDownload('proposal', event.dokumen_pengajuan_id, `v${event.nomor_versi}`)} />
          {event.lembar_review_dokumen_id && (
            <DownloadButton label="Lembar review"
              onDownload={() => onDownload('review-sheets', event.lembar_review_dokumen_id,
                `lembar_review_${event.putaran_ke}`)} />
          )}
        </div>
      )}
    </li>
  );
}

function Fact({ label, children }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-[13px] font-semibold text-ink">{children}</dd>
    </div>
  );
}

/** Perjalanan review satu pengajuan: putaran milik reviewer dan revisi mahasiswa secara berurutan. */
export default function ReviewHistoryDetail({ item }) {
  const detail = useQuery({
    queryKey: [REVIEWER_HISTORY_QUERY, 'detail', item.pengajuan_id],
    queryFn: ({ signal }) => fetchReviewHistoryDetail(item.pengajuan_id, { signal }),
  });
  const download = async (kind, documentId, suffix) => saveReviewerBlob(
    await fetchHistoryFile(item.pengajuan_id, kind, documentId), `${item.mahasiswa.nim}_${suffix}.pdf`);

  if (detail.isError) {
    return <div className="px-4 pb-4"><ErrorBanner title="Rincian belum dapat dimuat"
      message={apiErrorMessage(detail.error, { fallback: 'Silakan coba kembali.' })}
      onRetry={() => detail.refetch()} retrying={detail.isFetching} /></div>;
  }
  if (!detail.data) {
    return <div role="status" aria-label="Memuat rincian" className="mx-4 mb-4 h-28 rounded-lg bg-subtle motion-safe:animate-pulse" />;
  }
  const { kejadian, penugasan_aktif: active, ditugaskan_at: assignedAt, tim } = detail.data;
  return (
    <div className="grid gap-5 px-4 pt-2 pb-5 @4xl/riwayat:grid-cols-[minmax(0,1fr)_200px] @4xl/riwayat:gap-8 @4xl/riwayat:pl-[182px]">
      <ol aria-label="Perjalanan review">
        {kejadian.map((event) => (
          <TimelineEvent key={event.id} event={event} canDownload={active} onDownload={download} />
        ))}
      </ol>
      <dl className="grid h-fit grid-cols-2 gap-3 border-t border-line pt-4 @4xl/riwayat:grid-cols-1 @4xl/riwayat:border-t-0 @4xl/riwayat:border-l @4xl/riwayat:pt-0 @4xl/riwayat:pl-5">
        <Fact label="Semester">{periodTitle(item.periode)}</Fact>
        {tim && <Fact label="Tim reviewer">{tim.jumlah_layak} dari {tim.jumlah_reviewer_aktif} menyatakan layak</Fact>}
        <Fact label="Ditugaskan">{formatShortDate(assignedAt)}</Fact>
      </dl>
    </div>
  );
}
