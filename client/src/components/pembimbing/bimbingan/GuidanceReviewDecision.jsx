import { MAX_GUIDANCE_DECISION_NOTE_CHARS } from '../../../utils/bimbinganLimits.js';
import { DECISION_STATUS } from '../../../services/bimbinganPembimbing.js';
import { IconCheckCircle, IconClock, IconClose, IconExclamationCircle, IconExclamationTriangle, IconSpinner } from '../../common/Icons.jsx';
import { formatDateTime } from '../../../utils/bimbinganFormat.js';

export default function GuidanceReviewDecision({ detail, isPendingReview, onClose, review }) {
  const {
    decision, setDecision, catatan, setCatatan, submitting, submitError,
    reviewedVersion, currentVersion, isReviewCurrent, reviewCurrentVersion, handleSubmitDecision,
  } = review;

  return (
    <div className="p-4 sm:p-5 border-b border-slate-900/[0.08]">
      <div className="mb-3">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
          Keputusan Telaah
        </span>
      </div>

      {submitError && (
        <div className="mb-3.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
          <IconExclamationCircle className="size-4 shrink-0 mt-0.5" />
          <span className="flex-1">{submitError}</span>
        </div>
      )}

      {isPendingReview && reviewedVersion !== null && !isReviewCurrent && (
        <div role="status" className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
          Materi berubah ke versi {currentVersion}. Tinjau kembali sebelum mengirim keputusan.
          <button type="button" className="block mt-1 font-semibold underline" onClick={reviewCurrentVersion}>
            Tinjau versi terbaru
          </button>
        </div>
      )}

      {isPendingReview ? (
        <form onSubmit={handleSubmitDecision} className="space-y-3.5">
          {/* Kartu Pilihan Keputusan Modern & Bersih */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {/* 1. Validasi / Setujui */}
            <label
              className={`flex flex-col p-2.5 rounded-xl border cursor-pointer transition-all select-none ${
                decision === DECISION_STATUS.VALID
                  ? 'border-emerald-600 bg-emerald-50/50 text-emerald-950 ring-1 ring-emerald-500'
                  : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
              }`}
            >
              <input
                type="radio"
                name="supervisor-decision"
                value={DECISION_STATUS.VALID}
                checked={decision === DECISION_STATUS.VALID}
                onChange={() => setDecision(DECISION_STATUS.VALID)}
                className="sr-only"
              />
              <div className="flex items-center gap-1.5 font-bold text-xs text-emerald-800">
                <IconCheckCircle className="size-3.5 shrink-0 text-emerald-600" />
                <span>Setujui</span>
              </div>
              <p className="text-[10px] text-emerald-900/80 mt-0.5 leading-snug">
                Sesi sah & tervalidasi
              </p>
            </label>

            {/* 2. Perlu Perbaikan */}
            <label
              className={`flex flex-col p-2.5 rounded-xl border cursor-pointer transition-all select-none ${
                decision === DECISION_STATUS.REVISI
                  ? 'border-amber-500 bg-amber-50/50 text-amber-950 ring-1 ring-amber-400'
                  : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
              }`}
            >
              <input
                type="radio"
                name="supervisor-decision"
                value={DECISION_STATUS.REVISI}
                checked={decision === DECISION_STATUS.REVISI}
                onChange={() => setDecision(DECISION_STATUS.REVISI)}
                className="sr-only"
              />
              <div className="flex items-center gap-1.5 font-bold text-xs text-amber-800">
                <IconExclamationTriangle className="size-3.5 shrink-0 text-amber-600" />
                <span>Perbaikan</span>
              </div>
              <p className="text-[10px] text-amber-900/80 mt-0.5 leading-snug">
                Minta revisi mahasiswa
              </p>
            </label>

            {/* 3. Tolak Sesi */}
            <label
              className={`flex flex-col p-2.5 rounded-xl border cursor-pointer transition-all select-none ${
                decision === DECISION_STATUS.DITOLAK
                  ? 'border-rose-500 bg-rose-50/50 text-rose-950 ring-1 ring-rose-400'
                  : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
              }`}
            >
              <input
                type="radio"
                name="supervisor-decision"
                value={DECISION_STATUS.DITOLAK}
                checked={decision === DECISION_STATUS.DITOLAK}
                onChange={() => setDecision(DECISION_STATUS.DITOLAK)}
                className="sr-only"
              />
              <div className="flex items-center gap-1.5 font-bold text-xs text-rose-800">
                <IconClose className="size-3.5 shrink-0 text-rose-600" />
                <span>Tolak Sesi</span>
              </div>
              <p className="text-[10px] text-rose-900/80 mt-0.5 leading-snug">
                Sesi tidak diakui
              </p>
            </label>
          </div>

          {/* Textarea Catatan Dosen */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="decision-notes" className="font-semibold text-ink">
                Catatan Pembimbing
                {decision !== DECISION_STATUS.VALID && (
                  <span className="text-rose-500 ml-1 font-bold">*</span>
                )}
              </label>
              <span className="text-[10px] text-muted font-mono">
                {catatan.length}/{MAX_GUIDANCE_DECISION_NOTE_CHARS.toLocaleString('id-ID')}
              </span>
            </div>
            <textarea
              id="decision-notes"
              rows={3}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value.slice(0, MAX_GUIDANCE_DECISION_NOTE_CHARS))}
              disabled={submitting}
              placeholder={
                decision === DECISION_STATUS.VALID
                  ? 'Tuliskan catatan arahan lanjutan (opsional)...'
                  : decision === DECISION_STATUS.REVISI
                  ? 'Tuliskan poin-poin yang wajib diperbaiki oleh mahasiswa (wajib)...'
                  : 'Tuliskan alasan penolakan sesi bimbingan (wajib)...'
              }
              className="w-full rounded-xl border border-slate-900/10 bg-white px-3 py-2 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand leading-relaxed"
            />
            {decision !== DECISION_STATUS.VALID && !catatan.trim() && (
              <p className="text-[11px] text-amber-700 mt-1 flex items-center gap-1">
                <IconExclamationTriangle className="size-3 shrink-0" />
                Catatan wajib diisi ketika meminta perbaikan atau menolak sesi.
              </p>
            )}
          </div>

          {/* Action Button Footer */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-secondary hover:text-ink transition-colors cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={
                submitting || !isReviewCurrent || !detail?.boleh_validasi ||
                (decision !== DECISION_STATUS.VALID && !catatan.trim())
              }
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-semibold text-white shadow-2xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                decision === DECISION_STATUS.VALID
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : decision === DECISION_STATUS.REVISI
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {submitting ? (
                <>
                  <IconSpinner className="size-3.5 animate-spin" />
                  <span>Menyimpan…</span>
                </>
              ) : (
                <>
                  {decision === DECISION_STATUS.VALID && <IconCheckCircle className="size-3.5" />}
                  {decision === DECISION_STATUS.REVISI && <IconExclamationTriangle className="size-3.5" />}
                  {decision === DECISION_STATUS.DITOLAK && <IconClose className="size-3.5" />}
                  <span>
                    {decision === DECISION_STATUS.VALID
                      ? 'Validasi Sesi Ini'
                      : decision === DECISION_STATUS.REVISI
                      ? 'Kirim Arahan Revisi'
                      : 'Tolak Sesi Bimbingan'}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        /* Display Catatan yang Sudah Ditetapkan */
        <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-bold text-ink">Catatan Telaah Tersimpan:</span>
            {detail?.diperiksa_at && (
              <span className="text-[11px] text-muted flex items-center gap-1">
                <IconClock className="size-3" />
                {formatDateTime(detail.diperiksa_at)}
              </span>
            )}
          </div>
          <p className="text-xs text-secondary leading-relaxed whitespace-pre-wrap">
            {detail?.catatan_pembimbing_terakhir || (
              <span className="italic text-muted">Tidak ada catatan khusus yang diberikan pada sesi ini.</span>
            )}
          </p>
        </div>
      )}
    </div>
  );
}
