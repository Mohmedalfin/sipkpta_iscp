import { MAX_GUIDANCE_DECISION_NOTE_CHARS } from '../../../utils/bimbinganLimits.js';
import { BIMBINGAN_STATUS_LABEL } from '../../../utils/bimbinganStatus.js';
import { BIMBINGAN_STATUS, DECISION_STATUS } from '../../../services/bimbinganPembimbing.js';
import { formatDateTime } from '../../../utils/bimbinganFormat.js';
import {
  IconCheckCircle, IconClock, IconClose, IconDocumentText, IconExclamationCircle, IconExclamationTriangle, IconSpinner,
} from '../../common/Icons.jsx';

const OPTIONS = [
  { value: DECISION_STATUS.VALID, label: 'Setujui', hint: 'Sesi sah & tervalidasi', icon: IconCheckCircle, iconClass: 'text-emerald-600',
    submit: 'Validasi sesi ini', button: 'bg-emerald-600 hover:bg-emerald-700',
    placeholder: 'Tulis arahan lanjutan untuk mahasiswa…' },
  { value: DECISION_STATUS.REVISI, label: 'Perbaikan', hint: 'Minta revisi mahasiswa', icon: IconExclamationTriangle, iconClass: 'text-amber-600',
    submit: 'Kirim arahan revisi', button: 'bg-amber-600 hover:bg-amber-700',
    placeholder: 'Tulis poin yang wajib diperbaiki mahasiswa…' },
  { value: DECISION_STATUS.DITOLAK, label: 'Tolak sesi', hint: 'Sesi tidak diakui', icon: IconClose, iconClass: 'text-rose-600',
    submit: 'Tolak sesi bimbingan', button: 'bg-rose-600 hover:bg-rose-700',
    placeholder: 'Tulis alasan penolakan sesi bimbingan…' },
];

const SAVED_ICON = {
  [BIMBINGAN_STATUS.VALID]: { icon: IconCheckCircle, className: 'text-emerald-600' },
  [BIMBINGAN_STATUS.REVISI]: { icon: IconExclamationTriangle, className: 'text-amber-600' },
  [BIMBINGAN_STATUS.DITOLAK]: { icon: IconClose, className: 'text-rose-600' },
};

const sectionClass = 'shrink-0 border-b border-line bg-white p-4';

function SavedDecision({ detail }) {
  const saved = SAVED_ICON[detail?.status_bimbingan] ?? { icon: IconClock, className: 'text-muted' };
  const Icon = saved.icon;
  const checkedAt = detail?.diperiksa_at ? `Diputuskan pada ${formatDateTime(detail.diperiksa_at)}. ` : '';
  return (
    <section className={sectionClass}>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
        <Icon className={`size-4.5 shrink-0 ${saved.className}`} />
        Keputusan tersimpan
        {detail?.status_bimbingan && <span className="text-xs font-normal text-secondary">· {BIMBINGAN_STATUS_LABEL[detail.status_bimbingan]}</span>}
      </h3>
      <p className="mt-0.5 text-xs text-muted">
        {checkedAt}{detail?.catatan_pembimbing_terakhir ? 'Catatan tampil di riwayat sesi.' : 'Tidak ada catatan khusus pada keputusan ini.'}
      </p>
    </section>
  );
}

export default function GuidanceReviewDecision({ detail, isPendingReview, onClose, review }) {
  const {
    decision, setDecision, catatan, setCatatan, submitting, submitError,
    reviewedVersion, currentVersion, isReviewCurrent, reviewCurrentVersion, handleSubmitDecision,
  } = review;

  if (!isPendingReview) return <SavedDecision detail={detail} />;

  const option = OPTIONS.find((item) => item.value === decision) ?? OPTIONS[0];
  const noteRequired = decision !== DECISION_STATUS.VALID;
  const SubmitIcon = option.icon;

  return (
    <section className={sectionClass}>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
        <IconDocumentText className="size-4.5 shrink-0 text-brand" />
        Keputusan telaah
      </h3>

      {submitError && (
        <div role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
          <IconExclamationCircle className="mt-0.5 size-4 shrink-0" />
          <span className="flex-1">{submitError}</span>
        </div>
      )}

      {reviewedVersion !== null && !isReviewCurrent && (
        <div role="status" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          Materi berubah ke versi {currentVersion}. Tinjau kembali sebelum mengirim keputusan.
          <button type="button" className="mt-1 block cursor-pointer font-semibold underline" onClick={reviewCurrentVersion}>
            Tinjau versi terbaru
          </button>
        </div>
      )}

      <form onSubmit={handleSubmitDecision} className="mt-3">
        <div role="radiogroup" aria-label="Keputusan telaah" className="flex gap-1 rounded-lg bg-subtle p-1">
          {OPTIONS.map(({ value, label, icon: Icon, iconClass }) => {
            const active = decision === value;
            return (
              <label key={value}
                className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-2 text-sm select-none transition-colors
                  has-focus-visible:outline-2 has-focus-visible:outline-brand ${active
                  ? 'bg-white font-semibold text-ink shadow-xs ring-1 ring-brand/40' : 'font-medium text-secondary hover:text-ink'}`}>
                <input type="radio" name="supervisor-decision" value={value} checked={active}
                  onChange={() => setDecision(value)} disabled={submitting} className="sr-only" />
                <Icon className={`size-4 shrink-0 ${active ? iconClass : 'text-muted'}`} />
                <span>{label}</span>
              </label>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-secondary" aria-live="polite">{option.hint}.</p>

        <div className="mt-3 flex items-baseline justify-between gap-3">
          <label htmlFor="decision-notes" className="text-sm font-medium text-ink">
            Catatan untuk mahasiswa <span className="font-normal text-muted">({noteRequired ? 'wajib diisi' : 'opsional'})</span>
          </label>
          <span className="text-xs tabular-nums text-muted">
            {catatan.length.toLocaleString('id-ID')} / {MAX_GUIDANCE_DECISION_NOTE_CHARS.toLocaleString('id-ID')}
          </span>
        </div>
        <textarea
          id="decision-notes"
          rows={3}
          value={catatan}
          onChange={(e) => setCatatan(e.target.value.slice(0, MAX_GUIDANCE_DECISION_NOTE_CHARS))}
          disabled={submitting}
          placeholder={option.placeholder}
          className="mt-1.5 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-muted
            focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none disabled:opacity-60"
        />

        <div className="mt-3 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} disabled={submitting}
            className="cursor-pointer rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold text-secondary hover:bg-slate-50 hover:text-ink disabled:opacity-50">
            Batal
          </button>
          <button type="submit"
            disabled={submitting || !isReviewCurrent || !detail?.boleh_validasi || (noteRequired && !catatan.trim())}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${option.button}`}>
            {submitting ? (
              <>
                <IconSpinner className="size-4 animate-spin" />
                <span>Menyimpan…</span>
              </>
            ) : (
              <>
                <SubmitIcon className="size-4" />
                <span>{option.submit}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
