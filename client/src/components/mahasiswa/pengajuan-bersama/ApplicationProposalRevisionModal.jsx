import { useId, useRef, useState } from 'react';
import ModalHeader from '../../common/ModalHeader.jsx';
import { useFocusTrap } from '../../../hooks/useFocusTrap.js';
import ProposalRevisionForm from './ProposalRevisionForm.jsx';

export default function ApplicationProposalRevisionModal({ stage, open, detail, onClose, onSuccess, ...props }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const [busy, setBusy] = useState(false);
  useFocusTrap(dialogRef, Boolean(open && detail), () => { if (!busy) onClose(); });
  if (!open || !detail) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-3 sm:p-5"
      onClick={(event) => { if (!busy && event.target === event.currentTarget) onClose(); }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
        <ModalHeader title={`Revisi proposal ${stage}`} titleId={titleId}
          subtitle="Perbaiki proposal sesuai catatan Reviewer" onClose={onClose} disabled={busy} />
        <ProposalRevisionForm {...props} stage={stage} detail={detail} allowAdditionalInfo onBusyChange={setBusy} className="overflow-y-auto"
          onSuccess={async () => { onClose(); await onSuccess?.(); }} />
      </div>
    </div>
  );
}
