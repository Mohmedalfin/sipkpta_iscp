import { useState } from 'react';
import ModalHeader from '../../common/ModalHeader.jsx';
import {
  IconCheckCircle,
  IconClose,
  IconExclamationTriangle,
  IconSpinner,
} from '../../common/Icons.jsx';

/**
 * Dialog Konfirmasi Keputusan Administratif Pengajuan ISCP (ACC / TIDAK_ACC)
 * 
 * @param {object} props
 * @param {boolean} props.open - Status modal buka/tutup
 * @param {'ACC'|'TIDAK_ACC'} props.type - Jenis keputusan
 * @param {Function} props.onClose - Handler batal / tutup modal
 * @param {Function} props.onConfirm - Handler submit keputusan ({ type, catatan })
 * @param {boolean} [props.loading] - State proses pengiriman
 */
export default function ApplicationReviewDecisionDialog({
  stage,
  open,
  type = 'ACC',
  onClose,
  onConfirm,
  loading = false,
}) {
  const [catatan, setCatatan] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  if (!open) return null;

  const isReject = type === 'TIDAK_ACC';

  const handleConfirmSubmit = (e) => {
    e.preventDefault();
    if (isReject && !catatan.trim()) {
      setErrorMessage('Alasan penolakan administratif wajib diisi.');
      return;
    }
    setErrorMessage('');
    onConfirm({ type, catatan: catatan.trim() || null });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="iscp-decision-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        onClick={!loading ? onClose : undefined}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        aria-hidden="true"
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-md max-h-[90vh] rounded-[22px] bg-white shadow-2xl overflow-hidden flex flex-col transition-all">
        <ModalHeader
          title={isReject ? `Tolak Pengajuan ${stage}` : `ACC Administratif Pengajuan ${stage}`}
          titleId="iscp-decision-dialog-title"
          subtitle={isReject ? 'Penolakan Terminal' : 'Persetujuan Final Administrasi'}
          onClose={onClose}
          disabled={loading}
        />

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          <p className="text-xs leading-relaxed text-secondary">
            {isReject
              ? `Pengajuan ${stage} akan ditolak secara administratif. Alasan penolakan akan tercatat pada pengajuan mahasiswa.`
              : `Berkas dan data akademik pengajuan ${stage} dinyatakan memenuhi ketentuan Program Studi. Hasil review proposal tetap diproses melalui alurnya sendiri.`}
          </p>

          <form onSubmit={handleConfirmSubmit} className="space-y-4">
            <div>
              <label htmlFor="application-decision-note" className="mb-1.5 block text-xs font-semibold text-ink">
                {isReject ? (
                  <span>
                    Alasan Penolakan <span className="text-danger">*</span>
                  </span>
                ) : (
                  <span>Catatan Keputusan (Opsional)</span>
                )}
              </label>
              <textarea
                id="application-decision-note"
                rows={3}
                maxLength={2000}
                value={catatan}
                onChange={(e) => {
                  setCatatan(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                disabled={loading}
                placeholder={
                  isReject
                    ? 'Tuliskan alasan penolakan secara jelas dan formal...'
                    : 'Tambahkan catatan jika diperlukan...'
                }
                className={`w-full rounded-xl border p-3 text-xs text-ink placeholder:text-muted focus:outline-hidden transition-colors ${
                  errorMessage
                    ? 'border-danger focus:border-danger'
                    : 'border-slate-900/[0.12] focus:border-brand'
                }`}
              />
              {errorMessage && (
                <p className="mt-1 text-xs text-danger font-medium">{errorMessage}</p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-900/[0.06]">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="rounded-xl px-4 py-2 text-xs font-semibold text-secondary hover:bg-subtle transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={loading}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-2xs transition-colors cursor-pointer ${
                  isReject
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {loading ? (
                  <>
                    <IconSpinner className="size-3.5 animate-spin text-white" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <span>{isReject ? 'Konfirmasi Tolak' : 'Konfirmasi ACC'}</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
