import ProgressHeader from './ProgressHeader.jsx';
import ProgressStepper from './ProgressStepper.jsx';
import ReviewerNotes from './ReviewerNotes.jsx';
import DetailSection from './DetailSection.jsx';

/**
 * Tampilan progres pengajuan setelah dikirim; dipakai KP, ISCP, dan TA.
 * Seluruh teks dan data diturunkan oleh pemanggil, komponen ini hanya menyusun tampilan.
 *
 * @param {object} props
 * @param {object} props.header Props `ProgressHeader`.
 * @param {Array} props.steps Hasil `buildProgressSteps`.
 * @param {object|null} [props.schedule] Jadwal untuk pita berjalan; null menyembunyikannya.
 * @param {object|null} [props.dataDiri]
 * @param {string} [props.scheduleFallbackLabel]
 * @param {object} [props.reviewer] Catatan evaluasi pada tampilan perpanjangan.
 * @param {string} [props.reviewError]
 * @param {object} props.detail Props `DetailSection`.
 * @param {import('react').ReactNode} [props.afterHeader] Catatan tambahan tepat di bawah header.
 * @param {import('react').ReactNode} [props.children] Dirender setelah rincian usulan.
 */
export default function ApplicationProgressView({
  header, steps, schedule = null, dataDiri = null, scheduleFallbackLabel, reviewer, reviewError,
  detail, afterHeader = null, children,
}) {
  return (
    <div className="space-y-6">
      <ProgressHeader {...header} />
      {afterHeader}
      <ProgressStepper steps={steps} schedule={schedule} dataDiri={dataDiri} scheduleFallbackLabel={scheduleFallbackLabel} />
      {reviewError && <p role="alert" className="rounded-xl border border-line bg-amber-50 p-3 text-xs text-amber-900">{reviewError}</p>}
      {reviewer && <ReviewerNotes {...reviewer} />}
      <DetailSection {...detail} />
      {children}
    </div>
  );
}
