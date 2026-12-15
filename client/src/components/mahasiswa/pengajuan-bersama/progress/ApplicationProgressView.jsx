import { useId, useState } from 'react';
import ProgressHeader from './ProgressHeader.jsx';
import ProgressStepper from './ProgressStepper.jsx';
import ReviewerNotes from './ReviewerNotes.jsx';
import DetailSection from './DetailSection.jsx';
import { ApplicationHistory, ApplicationHistoryToggle, FetchedApplicationHistory } from '../ApplicationHistory.jsx';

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
 * @param {object} [props.history] Data linimasa atau pemuat riwayat saat panel dibuka.
 * @param {import('react').ReactNode} [props.afterHeader] Catatan tambahan tepat di bawah header.
 * @param {import('react').ReactNode} [props.children] Dirender setelah rincian usulan.
 */
export default function ApplicationProgressView({
  header, steps, schedule = null, dataDiri = null, scheduleFallbackLabel, reviewer, reviewError,
  detail, history, afterHeader = null, children,
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyId = useId();
  const actions = history ? (
    <>
      <ApplicationHistoryToggle open={historyOpen} panelId={historyId} onToggle={() => setHistoryOpen((open) => !open)} />
      {header.actions}
    </>
  ) : header.actions;

  return (
    <div className="space-y-6">
      <ProgressHeader {...header} actions={actions} />
      {history && (
        <section id={historyId} aria-label="Linimasa riwayat status" hidden={!historyOpen}
          className="rounded-xl border border-line bg-white p-4 shadow-2xs sm:p-5">
          {historyOpen && (history.getHistory
            ? <FetchedApplicationHistory {...history} />
            : <ApplicationHistory {...history} />)}
        </section>
      )}
      {afterHeader}
      <ProgressStepper steps={steps} schedule={schedule} dataDiri={dataDiri} scheduleFallbackLabel={scheduleFallbackLabel} />
      {reviewError && <p role="alert" className="rounded-xl border border-line bg-amber-50 p-3 text-xs text-amber-900">{reviewError}</p>}
      {reviewer && <ReviewerNotes {...reviewer} />}
      <DetailSection {...detail} />
      {children}
    </div>
  );
}
