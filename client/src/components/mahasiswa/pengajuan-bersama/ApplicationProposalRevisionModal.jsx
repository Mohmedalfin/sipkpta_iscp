import { useRef, useState } from 'react';
import ModalHeader from '../../common/ModalHeader.jsx';
import {
  IconArrowUpTray,
  IconClose,
  IconDocumentText,
  IconSpinner,
} from '../../common/Icons.jsx';
import { useToast } from '../../../context/ToastContext.jsx';

/**
 * Modal Unggah Revisi Proposal ISCP Mahasiswa
 * Dipicu saat Reviewer menetapkan hasil 'TIDAK_LAYAK' pada proposal terkini
 * 
 * @param {object} props
 * @param {boolean} props.open - Status modal buka/tutup
 * @param {object} props.detail - Detail pengajuan ISCP aktif
 * @param {Function} props.onClose - Handler menutup modal
 * @param {Function} props.onSuccess - Callback setelah revisi berhasil diunggah
 * @param {number|string} [props.proposalId] - ID dokumen proposal terkini bila tidak tersedia di `detail`
 * @param {Function} [props.resolveError] - Pengubah galat menjadi pesan; default memakai `error.message`
 */
export default function ApplicationProposalRevisionModal({
  stage = 'ISCP',
  reviseProposal,
  open,
  detail,
  onClose,
  onSuccess,
  proposalId = null,
  resolveError = (error) => error?.message,
}) {
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [catatan, setCatatan] = useState('');
  const [judulPenelitian, setJudulPenelitian] = useState(
    detail?.versi_topik?.judul_penelitian || ''
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (!open || !detail) return null;

  const proposalDoc = proposalId ? { id: proposalId } : detail.finalisasi?.proposal_terkini ||
    detail.dokumen_pengajuan?.find(
      (d) =>
        d.persyaratan_pengajuan?.jenis_dokumen?.kode_jenis === 'PROPOSAL_ISCP' ||
        d.jenis_dokumen?.kode_jenis === 'PROPOSAL_ISCP'
    );
  const versiTopik = detail.versi_topik;

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (selected.type !== 'application/pdf' && !selected.name.toLowerCase().endsWith('.pdf')) {
      setErrorMessage('Hanya berkas PDF (.pdf) yang diperbolehkan.');
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      setErrorMessage('Ukuran berkas melebihi batas maksimal 10 MB.');
      return;
    }

    setErrorMessage('');
    setFile(selected);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setErrorMessage('Silakan pilih berkas PDF proposal perbaikan yang sudah direvisi.');
      return;
    }
    if (!proposalDoc?.id || !versiTopik?.id) {
      setErrorMessage('Data dokumen proposal atau versi topik sebelumnya tidak valid.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      await reviseProposal(detail.id, {
        expected_dokumen_pengajuan_id: proposalDoc.id,
        expected_versi_topik_id: versiTopik.id,
        catatan: catatan.trim() || undefined,
        topic: judulPenelitian.trim() ? { judul_penelitian: judulPenelitian.trim() } : undefined,
        file,
      });

      toast.success(`Revisi proposal ${stage} berhasil dikirim ke Tim Reviewer.`);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setErrorMessage(resolveError(err) || 'Gagal mengunggah revisi proposal.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="proposal-revision-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        onClick={!isSubmitting ? onClose : undefined}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-lg max-h-[90vh] rounded-[22px] bg-white shadow-2xl overflow-hidden flex flex-col transition-all">
        <ModalHeader
          title={`Unggah Revisi Proposal ${stage}`}
          titleId="proposal-revision-title"
          subtitle="Tindak Lanjut Catatan Reviewer"
          onClose={onClose}
          disabled={isSubmitting}
        />

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          <p className="text-xs text-secondary leading-relaxed">
            Silakan unggah naskah proposal {stage} yang telah Anda sempurnakan sesuai masukan Tim Reviewer. Berkas ini akan tercatat sebagai versi baru dan dinilai kembali.
          </p>

          {errorMessage && (
            <div className="rounded-lg border border-danger/30 bg-rose-50 p-3 text-xs font-semibold text-danger">
              {errorMessage}
            </div>
          )}

          {/* Judul Penelitian (Bila ada penyesuaian) */}
          <div>
            <label htmlFor="rev-judul" className="block text-xs font-semibold text-ink">
              Judul Penelitian {stage} (Dapat Disesuaikan)
            </label>
            <textarea
              id="rev-judul"
              rows={2}
              value={judulPenelitian}
              onChange={(e) => setJudulPenelitian(e.target.value)}
              disabled={isSubmitting}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-xs text-ink focus:border-brand focus:outline-hidden"
              placeholder="Judul penelitian terkini..."
            />
          </div>

          {/* Catatan untuk Reviewer */}
          <div>
            <label htmlFor="rev-catatan" className="block text-xs font-semibold text-ink">
              Catatan Perbaikan untuk Reviewer (Opsional)
            </label>
            <textarea
              id="rev-catatan"
              rows={3}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              disabled={isSubmitting}
              className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-xs text-ink focus:border-brand focus:outline-hidden"
              placeholder="Ringkasan poin-poin yang telah direvisi berdasarkan saran Reviewer..."
            />
          </div>

          {/* Unggah Berkas PDF */}
          <div>
            <label className="block text-xs font-semibold text-ink mb-1">
              Berkas Proposal Revisi (PDF) <span className="text-danger">*</span>
            </label>
            <div className="rounded-xl border border-dashed border-line bg-subtle/30 p-4 text-center">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                disabled={isSubmitting}
                onChange={handleFileChange}
                className="sr-only"
                id="modal-proposal-file"
              />
              <label
                htmlFor="modal-proposal-file"
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-brand/90 transition-colors cursor-pointer"
              >
                <IconArrowUpTray className="size-3.5" />
                <span>Pilih Berkas PDF Revisi</span>
              </label>

              {file ? (
                <div className="mt-2.5 flex items-center justify-center gap-2 text-xs text-ink font-medium">
                  <IconDocumentText className="size-4 text-brand" />
                  <span className="truncate max-w-xs">{file.name}</span>
                  <span className="text-muted">({(file.size / (1024 * 1024)).toFixed(2)} MB)</span>
                </div>
              ) : (
                <p className="mt-2 text-[11px] text-muted">
                  Format .pdf dengan ukuran maksimal 10 MB
                </p>
              )}
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-lg border border-line bg-white px-3.5 py-2 text-xs font-semibold text-secondary hover:bg-subtle transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !file}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-brand/90 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <IconSpinner className="size-3.5 animate-spin text-white" />
                  <span>Mengunggah...</span>
                </>
              ) : (
                <span>Kirim Revisi Proposal</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
