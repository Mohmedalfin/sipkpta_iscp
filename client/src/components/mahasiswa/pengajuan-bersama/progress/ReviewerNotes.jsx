import { IconCheckCircle, IconDocumentText } from '../../../common/Icons.jsx';
import { formatDateTime } from '../../../../utils/bimbinganFormat.js';

function ReviewerEntry({ reviewer, review }) {
  const name = reviewer.reviewer?.nama_lengkap?.trim() || 'Dosen Reviewer';
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const result = reviewer.hasil_versi_terkini;
  const isEligible = result === 'LAYAK';

  return (
    <div className="py-2.5 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line/70 pb-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-lg bg-subtle text-xs font-bold text-ink">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="break-words font-semibold text-ink">{name}</p>
            <p className="text-[11px] text-secondary">
              Reviewer proposal{review?.reviewed_at && (
                <> · <time dateTime={review.reviewed_at}>{formatDateTime(review.reviewed_at)}</time></>
              )}
            </p>
          </div>
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
          isEligible ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
        }`}>
          {isEligible && <IconCheckCircle className="size-3.5" />}
          {isEligible ? 'Layak' : result === 'TIDAK_LAYAK' ? 'Tidak layak' : result}
        </span>
      </div>
      <p className="mt-2.5 whitespace-pre-line break-words border-l-2 border-brand/25 pl-3 leading-relaxed text-secondary">
        {review?.catatan_reviewer || 'Belum ada catatan tertulis pada proposal terkini.'}
      </p>
    </div>
  );
}

/** Catatan perbaikan proposal dan hasil tiap reviewer aktif pada proposal terkini. */
export default function ReviewerNotes({ error, activeReviews, notes, currentReview }) {
  return (
    <>
      {error && (
        <p role="alert" className="rounded-xl border border-line bg-amber-50 p-3 text-xs text-amber-900">{error}</p>
      )}
      {activeReviews.length > 0 && (
        <section aria-label="Catatan Reviewer Proposal" className="rounded-xl border border-line bg-white p-4 shadow-2xs sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-ink sm:text-base">Catatan Evaluasi Reviewer Proposal</h3>
            <IconDocumentText aria-hidden="true" className="size-4 shrink-0 text-secondary" />
          </div>

          <div className="mt-2.5 divide-y divide-line text-xs sm:text-sm">
            {notes.filter((item) => item.catatan_perbaikan).map((item) => (
              <div key={item.dokumen_pengajuan_id} className="py-2.5">
                <p className="font-semibold text-ink">Catatan perbaikan proposal versi {item.nomor_versi}</p>
                <p className="mt-0.5 whitespace-pre-line break-words text-secondary">{item.catatan_perbaikan}</p>
              </div>
            ))}
            {activeReviews.map((reviewer, index) => (
              <ReviewerEntry key={reviewer.penugasan_id || index} reviewer={reviewer} review={currentReview(reviewer)} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
