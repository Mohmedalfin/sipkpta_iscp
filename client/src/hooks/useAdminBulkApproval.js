import { useEffect, useRef, useState } from 'react';
import { useToast } from '../context/ToastContext.jsx';

const applicationPolicy = {
  canSelect: (row) => row.status_pengajuan === 'DIAJUKAN' && row.status_pemeriksaan_berkas !== 'BELUM_OK' &&
    row.status_pemeriksaan_akademik !== 'BELUM_OK',
  readDetail: (detail) => ({ id: detail.id, payload: detail.snapshot && !detail.is_locked && detail.status_pengajuan === 'DIAJUKAN'
    ? { id: detail.id, expected_snapshot: detail.snapshot } : null }),
  failureId: (details) => details?.[0]?.pengajuan_id,
  successMessage: (total, stage) => `ACC administratif diberikan untuk ${total} pengajuan ${stage}.`,
};

export default function useAdminBulkApproval({ stage, items, scopeKey, reload, approveSelected, errorMessage, policy = applicationPolicy }) {
  const toast = useToast();
  const [reviewed, setReviewed] = useState({});
  const [checked, setChecked] = useState([]);
  const [confirmation, setConfirmation] = useState([]);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    setReviewed({});
    setChecked([]);
    setConfirmation([]);
  }, [scopeKey]);

  const eligible = items.filter((row) => reviewed[row.id] && policy.canSelect(row));
  const selected = eligible.filter((row) => checked.includes(row.id));

  function rememberDetail(detail) {
    const { id, payload } = policy.readDetail(detail);
    if (id != null) setReviewed((previous) => ({ ...previous, [id]: payload }));
  }

  function toggle(id) {
    setChecked((previous) => previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]);
  }

  function togglePage() {
    setChecked(selected.length === eligible.length ? [] : eligible.map(({ id }) => id));
  }

  function open() {
    setConfirmation(selected.map((row) => ({
      id: row.id, payload: reviewed[row.id], name: (row.mahasiswa ?? row).nama_lengkap, nim: (row.mahasiswa ?? row).nim,
    })));
  }

  async function approve() {
    if (inFlight.current || !confirmation.length) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const { total } = await approveSelected(confirmation.map(({ payload }) => payload));
      toast.success(policy.successMessage(total, stage));
      setChecked([]);
      setConfirmation([]);
      void reload();
    } catch (error) {
      const id = policy.failureId(error?.response?.data?.error?.details);
      const row = confirmation.find((item) => item.id === id);
      const message = errorMessage(error);
      toast.error(row ? `Batch batal. ${row.name || `#${id}`}: ${message}` : `Batch gagal. ${message}`);
      if (row) {
        setReviewed((previous) => ({ ...previous, [id]: undefined }));
        setChecked((previous) => previous.filter((key) => key !== id));
        setConfirmation([]);
        void reload();
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return {
    eligibleIds: eligible.map(({ id }) => id), selectedIds: selected.map(({ id }) => id),
    rememberDetail, toggle, togglePage, confirmation, busy, open, approve,
    close: () => setConfirmation([]),
  };
}
