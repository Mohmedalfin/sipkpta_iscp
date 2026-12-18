import { useRef, useState } from 'react';
import { useToast } from '../context/ToastContext.jsx';

export default function useAssignmentDraftPublication({ stage, detail, snapshot, ready, requiresReason, onPublished, refresh }, {
  label, publishRows, errorMessage, refreshOn,
}) {
  const toast = useToast();
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [changeReason, setChangeReason] = useState(null);
  const [error, setError] = useState('');
  const [blockedSnapshot, setBlockedSnapshot] = useState(null);
  const reason = changeReason?.snapshot === snapshot ? changeReason?.text ?? '' : '';
  const canPublish = ready && Boolean(snapshot) && snapshot !== blockedSnapshot &&
    (!requiresReason || Boolean(reason.trim()));

  function setMutationBusy(value) {
    inFlight.current = value;
    setBusy(value);
  }

  function clearFeedback() {
    setError('');
    setChangeReason(null);
  }

  async function publish() {
    if (!canPublish || inFlight.current) return;
    setMutationBusy(true);
    setPublishing(true);
    setError('');
    try {
      await publishRows(stage, [detail], requiresReason ? reason.trim() : null);
      setBlockedSnapshot(snapshot);
      setChangeReason(null);
      onPublished(detail.id);
      toast.success(`${label} berhasil ditetapkan.`);
      await refresh();
    } catch (err) {
      setError(errorMessage(err, `${label} gagal ditetapkan.`));
      const code = err.response?.data?.error?.code;
      if (refreshOn.includes(code)) {
        if (code.startsWith('STALE_') || code === 'DRAFT_NOT_READY') setBlockedSnapshot(snapshot);
        setChangeReason(null);
        await refresh();
      }
    } finally {
      setPublishing(false);
      setMutationBusy(false);
    }
  }

  return {
    busy, publishing, canPublish, error, reason, publish, inFlight, clearFeedback, setMutationBusy,
    setReason: (text) => setChangeReason({ snapshot, text }),
  };
}
