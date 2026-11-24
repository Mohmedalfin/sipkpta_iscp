import { useAcademicStage } from '../../../context/AcademicStageContext.jsx';
import { bimbinganBulkPayload } from '../../../utils/bimbinganSelection.js';
import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useFocusTrap } from '../../../hooks/useFocusTrap.js';
import { useToast } from '../../../context/ToastContext.jsx';
import ModalHeader from '../../common/ModalHeader.jsx';
import { BimbinganJenisBadge } from '../../mahasiswa/bimbingan/BimbinganStatusBadge.jsx';
import {
  bimbinganSupervisorErrorMessage,
  submitSupervisorBulkValidation,
} from '../../../services/bimbinganPembimbing.js';
import {
  IconAcademicCap,
  IconCheckCircle,
  IconExclamationCircle,
  IconExclamationTriangle,
  IconInformationCircle,
  IconSpinner,
  IconUser,
} from '../../common/Icons.jsx';

function formatShortDate(isoString) {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return '-';
  }
}

/**
 * Modal Validasi Massal (Bulk Validation) Sesi Bimbingan KP Dosen Pembimbing
 *
 * @param {object} props
 * @param {boolean} props.open - Status visibilitas modal
 * @param {Function} props.onClose - Handler saat modal ditutup
 * @param {Array<object>} props.selectedSessions - Pilihan beserta versi materi saat dicentang
 * @param {Function} props.onSuccess - Callback saat validasi massal berhasil
 */
export default function BimbinganKpBulkModal({
  open = false,
  onClose,
  selectedSessions = [],
  onSuccess,
  onClearSelection,
}) {
  const stage = useAcademicStage();
  const toast = useToast();
  const modalRef = useRef(null);
  const submitInFlight = useRef(false);

  useFocusTrap(modalRef, open, () => {
    if (!submitInFlight.current) onClose();
  });

  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [selectionConflict, setSelectionConflict] = useState(false);
  const totalCount = selectedSessions.length;
  const isOverLimit = totalCount > 20;

  // Reset form saat modal dibuka
  useEffect(() => {
    if (open) {
      setConfirmed(false);
      setError('');
      setSelectionConflict(false);
      setSubmitting(false);
      submitInFlight.current = false;
    }
  }, [open]);

  // Handler Submit Validasi Massal
  async function handleBulkSubmit(e) {
    e.preventDefault();
    if (!confirmed || submitInFlight.current || selectionConflict || totalCount === 0 || isOverLimit) return;

    setError('');
    setSubmitting(true);
    submitInFlight.current = true;

    try {
      const res = await submitSupervisorBulkValidation(bimbinganBulkPayload(selectedSessions), stage);

      const updatedCount = res?.total_diperbarui ?? totalCount;
      const idempotentCount = res?.total_idempotent ?? 0;

      let msg = `${updatedCount} sesi bimbingan berhasil divalidasi dan disetujui.`;
      if (idempotentCount > 0) {
        msg = `${updatedCount} sesi divalidasi (${idempotentCount} sesi sudah tervalidasi sebelumnya).`;
      }

      toast.success(msg);

      onSuccess?.();
      onClose();
    } catch (err) {
      const msg = bimbinganSupervisorErrorMessage(
        err,
        'Terjadi kesalahan saat memvalidasi bimbingan sekaligus.'
      );
      if ([404, 409].includes(err.response?.status)) setSelectionConflict(true);
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
      submitInFlight.current = false;
    }
  }

  if (!open) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-validate-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
    >
      <div
        ref={modalRef}
        className="w-full max-w-2xl max-h-[90vh] bg-white rounded-[22px] shadow-2xl flex flex-col overflow-hidden text-slate-800 animate-in zoom-in-95 duration-150"
      >
        {/* ================= 1. HEADER MODAL ================= */}
        <ModalHeader
          title="Validasi Sesi Bimbingan Sekaligus"
          titleId="bulk-validate-modal-title"
          subtitle={`Menyetujui ${totalCount} sesi bimbingan yang terpilih`}
          onClose={onClose}
          disabled={submitting}
        />

        {/* ================= 2. KONTEN BODY ================= */}
        <form onSubmit={handleBulkSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="p-5 sm:p-6 space-y-4 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
            {/* Banner Informasi Penjelasan */}
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/70 flex items-start gap-2.5 text-xs text-emerald-900">
              <IconInformationCircle className="size-4.5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                Seluruh sesi bimbingan terpilih akan ditandai sebagai{' '}
                <strong className="font-semibold text-emerald-950">Tervalidasi</strong>{' '}
                dan dihitung secara resmi ke dalam progres bimbingan Kerja Praktik mahasiswa.
              </div>
            </div>

            {/* Peringatan Batas Maksimal 20 Item */}
            {isOverLimit && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
                <IconExclamationTriangle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                <span className="leading-snug">
                  Maksimal 20 sesi bimbingan dapat divalidasi sekaligus per transaksi.
                  Saat ini terpilih <strong>{totalCount} sesi</strong>. Mohon kurangi pilihan Anda.
                </span>
              </div>
            )}

            {/* Error Banner jika ada kegagalan */}
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <IconExclamationCircle className="size-4 shrink-0 mt-0.5" />
                <div className="flex-1 leading-snug">
                  <p>{error}</p>
                  {selectionConflict && (
                    <button type="button" className="mt-1 font-semibold underline" onClick={onClearSelection}>
                      Kosongkan pilihan dan muat ulang
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Daftar Ringkas Mahasiswa & Sesi yang Dipilih */}
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-bold text-ink uppercase tracking-wider text-[11px]">
                  Rincian Sesi yang Divalidasi ({totalCount}):
                </span>
                <span className="text-muted text-[11px]">Status: Menunggu Validasi</span>
              </div>

              {totalCount === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-slate-200 text-center text-xs text-muted">
                  Tidak ada sesi bimbingan berstatus Menunggu Validasi yang dipilih.
                </div>
              ) : (
                <div className="border border-slate-200/80 rounded-xl divide-y divide-slate-100 max-h-56 overflow-y-auto bg-slate-50/40">
                  {selectedSessions.map((session) => {
                    const mhs = session.pengajuan?.mahasiswa || {};
                    const vTopik = session.pengajuan?.versi_topik || {};
                    const initials = mhs.nama_lengkap
                      ? mhs.nama_lengkap
                          .split(' ')
                          .slice(0, 2)
                          .map((n) => n[0])
                          .join('')
                          .toUpperCase()
                      : 'M';

                    return (
                      <div key={session.id} className="p-3 flex items-start gap-3 bg-white hover:bg-slate-50/70 transition-colors">
                        <div className="size-7 rounded-full bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700 font-bold text-[10px] shrink-0 mt-0.5">
                          {initials}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-semibold text-xs text-ink truncate">
                              {mhs.nama_lengkap || 'Mahasiswa'}
                            </span>
                            <span className="text-[10px] font-mono text-muted bg-slate-100 px-1.5 py-0.5 rounded">
                              NIM: {mhs.nim || '-'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-secondary mt-0.5 flex-wrap">
                            <span className="font-semibold text-ink">
                              Sesi #{session.id} (v{session.versi_pengiriman_terakhir})
                            </span>
                            <span>•</span>
                            <BimbinganJenisBadge jenis={session.jenis_bimbingan} />
                            <span>•</span>
                            <span>{formatShortDate(session.tanggal_bimbingan)}</span>
                          </div>

                          {vTopik.judul_penelitian && (
                            <p className="text-[11px] text-muted italic line-clamp-1 mt-0.5 flex items-center gap-1">
                              <IconAcademicCap className="size-3 text-muted shrink-0" />
                              &ldquo;{vTopik.judul_penelitian}&rdquo;
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Checkbox Konfirmasi Dosen */}
            <div className="pt-2">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200/90 bg-slate-50/70 hover:bg-slate-50 cursor-pointer transition-colors select-none">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                  disabled={submitting || totalCount === 0 || isOverLimit}
                  className="mt-0.5 size-4 rounded border-slate-300 text-brand focus:ring-brand cursor-pointer"
                />
                <span className="text-xs text-ink leading-relaxed">
                  Saya menyatakan telah meninjau catatan materi bimbingan mahasiswa di atas dan menyetujui validasi seluruh sesi ini sekaligus.
                </span>
              </label>
            </div>
          </div>

          {/* ================= 3. FOOTER AKSI ================= */}
          <div className="px-5 py-3.5 border-t border-slate-900/[0.08] bg-slate-50/50 flex items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-900/10 bg-white hover:bg-slate-100 px-4 py-2 text-xs font-semibold text-secondary hover:text-ink transition-colors cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!confirmed || submitting || selectionConflict || totalCount === 0 || isOverLimit}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 px-4 py-2 text-xs font-bold text-white shadow-xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <IconSpinner className="size-3.5 animate-spin" />
                  <span>Memvalidasi {totalCount} Sesi…</span>
                </>
              ) : (
                <>
                  <IconCheckCircle className="size-4" />
                  <span>Validasi {totalCount} Sesi Sekaligus</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
