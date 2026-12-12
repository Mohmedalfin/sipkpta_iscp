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
 * @param {object} props.reviewer Props `ReviewerNotes`.
 * @param {object} props.detail Props `DetailSection`.
 * @param {import('react').ReactNode} [props.afterHeader] Catatan tambahan tepat di bawah header.
 * @param {import('react').ReactNode} [props.children] Dirender di akhir (mis. modal revisi).
 */
export default function ApplicationProgressView({
  header, steps, schedule = null, dataDiri = null, scheduleFallbackLabel, reviewer, detail, afterHeader = null, children,
}) {
  return (
    <div className="space-y-6">
      <ProgressHeader {...header} />
      {afterHeader}
      <ProgressStepper steps={steps} schedule={schedule} dataDiri={dataDiri} scheduleFallbackLabel={scheduleFallbackLabel} />
      <ReviewerNotes {...reviewer} />
      <DetailSection {...detail} />
      {children}
    </div>
  );
}
