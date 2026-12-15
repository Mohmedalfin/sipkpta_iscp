import { useRef, useState } from 'react';
import { CorrectionFileField, CorrectionNote, CorrectionSubmit } from '../../common/CorrectionUi.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { summarizeReviews } from '../../../utils/applicationProgress.js';
import { validateRevisionPdf } from '../../../utils/administrativeRevision.js';

const fieldClass = 'w-full rounded-lg border border-line px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-2 focus:outline-brand/20';

function proposalCode(stage) {
  return 'PROPOSAL_' + stage.split(' ').at(-1);
}

export default function ProposalRevisionForm({
  stage, detail, reviews, reviseProposal, onSuccess, proposalId, header, onBusyChange, className,
  allowAdditionalInfo = false,
  resolveError = (error) => error?.message,
}) {
  const toast = useToast();
  const inFlight = useRef(false);
  const [file, setFile] = useState(null);
  const [note, setNote] = useState('');
  const [title, setTitle] = useState(detail?.versi_topik?.judul_penelitian ?? '');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const code = proposalCode(stage);
  const proposal = detail.dokumen_pengajuan?.find((doc) => doc.is_terkini !== false &&
    (doc.persyaratan_pengajuan?.jenis_dokumen?.kode_jenis ?? doc.jenis_dokumen?.kode_jenis) === code);
  const currentProposalId = proposalId ?? detail.finalisasi?.proposal_terkini?.id ?? proposal?.id;
  const limit = (detail.persyaratan ?? detail.requirements ?? []).find((rule) => rule.jenis_dokumen?.kode_jenis === code);
  const maxMb = Number(limit?.jenis_dokumen?.maks_ukuran_mb) || 10;
  const isKp = stage === 'KP';
  const versionId = detail.versi_topik?.id;
  const summary = summarizeReviews(reviews, versionId);
  const notes = summary.activeReviews.filter((reviewer) => reviewer.hasil_versi_terkini === 'TIDAK_LAYAK')
    .map((reviewer) => ({ id: reviewer.penugasan_id, text: summary.currentReview(reviewer)?.catatan_reviewer?.trim(),
      name: reviewer.reviewer?.nama_lengkap }));
  const displayedNotes = notes.filter(({ text }) => text);

  function selectFile(selected) {
    const error = validateRevisionPdf(selected, maxMb);
    setFile(error ? null : selected);
    setErrorMessage(error);
  }

  async function submit(event) {
    event.preventDefault();
    if (!file || inFlight.current || submitted) return;
    if (!isKp && (!currentProposalId || !versionId)) {
      setErrorMessage('Versi proposal belum tersedia. Muat ulang pengajuan sebelum mencoba lagi.');
      return;
    }
    inFlight.current = true;
    setBusy(true);
    onBusyChange?.(true);
    setErrorMessage('');
    try {
      await reviseProposal(detail.id, {
        expected_dokumen_pengajuan_id: currentProposalId,
        expected_versi_topik_id: versionId,
        catatan: allowAdditionalInfo ? note.trim() || undefined : undefined,
        topic: allowAdditionalInfo && !isKp && title.trim() && title.trim() !== detail.versi_topik?.judul_penelitian
          ? { judul_penelitian: title.trim() } : undefined,
        file,
      });
    } catch (error) {
      setErrorMessage(resolveError(error) || 'Revisi proposal belum dapat dikirim. Coba lagi.');
      return;
    } finally {
      inFlight.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
    setSubmitted(true);
    toast.success('Revisi proposal berhasil dikirim ke Reviewer.');
    await onSuccess?.();
  }

  return (
    <form onSubmit={submit} aria-label="Revisi proposal" className={className}>
      {header}
      <div className="space-y-3.5 p-4 sm:px-6">
        {displayedNotes.map(({ id, name, text }) => (
          <CorrectionNote key={id ?? name ?? text} label={name ? `Catatan Reviewer · ${name}` : 'Catatan Reviewer'}>{text}</CorrectionNote>
        ))}
        <CorrectionFileField title="Proposal revisi" filename={file?.name ?? proposal?.dokumen?.nama_file_asli}
          status={file ? 'Berkas pengganti dipilih' : null} hint={`PDF, maksimal ${maxMb} MB.`}
          selected={Boolean(file)} disabled={busy || submitted} onSelect={selectFile} />
        {allowAdditionalInfo && <details className="text-sm text-secondary">
          <summary className="w-fit cursor-pointer py-1 font-medium text-ink">Informasi tambahan (opsional)</summary>
          <div className="mt-2 grid max-w-2xl gap-3">
            {!isKp && (
              <label className="grid gap-1 text-xs font-semibold text-ink">
                Judul penelitian
                <input className={fieldClass} value={title} onChange={(event) => setTitle(event.target.value)}
                  maxLength={255} disabled={busy || submitted} />
              </label>
            )}
            <label className="grid gap-1 text-xs font-semibold text-ink">
              Catatan perbaikan untuk Reviewer
              <textarea className={fieldClass} rows={2} value={note} onChange={(event) => setNote(event.target.value)}
                maxLength={5000} disabled={busy || submitted} placeholder="Ringkas bagian proposal yang sudah diperbaiki." />
            </label>
          </div>
        </details>}
        {errorMessage && <p role="alert" className="text-sm text-danger">{errorMessage}</p>}
        <div className="flex justify-end border-t border-line pt-3">
          {submitted ? <p role="status" className="text-sm text-secondary">Proposal versi terbaru sudah dikirim.</p>
            : <CorrectionSubmit busy={busy} disabled={!file}>Kirim revisi proposal</CorrectionSubmit>}
        </div>
      </div>
    </form>
  );
}
