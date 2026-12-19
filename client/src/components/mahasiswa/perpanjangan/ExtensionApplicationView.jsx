import { useState } from 'react';
import ConfirmDialog from '../../common/ConfirmDialog.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import ApplicationDocumentUploader from '../pengajuan-bersama/ApplicationDocumentUploader.jsx';
import ApplicationEligibilityCard from '../pengajuan-bersama/ApplicationEligibilityCard.jsx';
import useExtensionResearchForm from '../../../hooks/useExtensionResearchForm.js';
import useExtensionDownload from '../../../hooks/useExtensionDownload.js';
import { extensionApi, extensionErrorMessage } from '../../../services/perpanjangan.js';
import { formatDateTime } from '../../../utils/bimbinganFormat.js';
import {
  EXTENSION_CHOICE_COPY, EXTENSION_INTEGRITY_STATEMENT, extensionChecklist, extensionStatusKey, isCorrection, isEditable, showsExtensionDocuments, withDocumentCodes,
} from '../../../utils/perpanjangan.js';
import ExtensionFormLayout from './ExtensionFormLayout.jsx';
import ExtensionNotes from './ExtensionNotes.jsx';
import ExtensionStatusBadge from './ExtensionStatusBadge.jsx';
import ExtensionSubmittedView from './ExtensionSubmittedView.jsx';
import ExtensionTopicSection from './ExtensionTopicSection.jsx';

/** Pengajuan perpanjangan: dapat diubah (draf/perbaikan berkas) atau tampilan progres setelah dikirim. */
export default function ExtensionApplicationView(props) {
  const { detail } = props;
  if (!isEditable(detail)) return <ExtensionSubmittedView stage={props.stage} detail={detail} onRefresh={props.actions.refresh} />;
  // Isian topik dimulai ulang bila versi topik berganti.
  return <ExtensionEditor key={`${detail.id}:${detail.versi_topik?.id}`} {...props} />;
}

/** Draf atau perbaikan berkas: topik, berkas, dan kartu kelayakan untuk mengirim. */
function ExtensionEditor({ stage, detail, actions }) {
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [declared, setDeclared] = useState(false);
  const correction = isCorrection(detail);
  const requirements = detail.requirements ?? [];
  const research = useExtensionResearchForm(detail);
  const checklist = extensionChecklist(detail, research.isValid);
  const saving = actions.updateDraft.isPending;
  const documents = withDocumentCodes(detail);
  const visibleDocuments = research.isNew ? documents.filter((doc) => doc.is_terkini !== false) : documents;
  const canSubmit = declared && checklist.every((item) => item.completed) && !research.hasChanges &&
    (!research.isNew || !actions.upload.isPending);

  const handleUpload = async (code, file) => {
    const requirement = requirements.find((rule) => rule.jenis_dokumen.kode_jenis === code);
    await actions.upload.mutateAsync({ id: detail.id, requirementId: requirement.id, file });
  };

  const handleDownload = useExtensionDownload(detail.id);

  const handleSaveDraft = () => {
    if (research.validate()) actions.updateDraft.mutate({ id: detail.id, research: research.changes });
  };

  const handleOpenSubmit = () => {
    if (!canSubmit) return;
    if (research.isNew && !research.validate()) {
      toast.error('Harap periksa kembali isian topik.');
      return;
    }
    setConfirmOpen(true);
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    try {
      await actions.submit.mutateAsync(detail.id);
      setDeclared(false);
    } catch {
      // Galat sudah ditampilkan oleh toast aksi.
    } finally {
      setConfirmOpen(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line bg-white p-5 shadow-2xs">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-ink sm:text-base">
            Perpanjangan {stage} · {detail.periode_akademik.semester === 'GANJIL' ? 'Ganjil' : 'Genap'} {detail.periode_akademik.tahun_ajaran}
          </h2>
          <p className="mt-1 text-xs text-secondary">
            Jalur: <span className="font-semibold text-ink">{EXTENSION_CHOICE_COPY[detail.pilihan_topik]?.title}</span>
            {detail.diajukan_at && <> · Dikirim {formatDateTime(detail.diajukan_at)}</>}
          </p>
        </div>
        <ExtensionStatusBadge status={extensionStatusKey(detail)} />
      </div>

      <ExtensionNotes detail={detail} />

      <ExtensionFormLayout sidebar={
        <ApplicationEligibilityCard checklistItems={checklist}
          integrityStatement={EXTENSION_INTEGRITY_STATEMENT}
          setujuPernyataan={declared} onTogglePernyataan={setDeclared}
          saveLabel={correction ? 'Simpan Perubahan Topik' : 'Simpan Draf'}
          canSave={research.isNew && research.hasChanges && !actions.upload.isPending}
          onSaveDraft={handleSaveDraft} isSaving={saving}
          canSubmit={canSubmit}
          onSubmitPengajuan={handleOpenSubmit} isSubmitting={actions.submit.isPending}
          submitLabel={correction ? 'Kirim Perbaikan Berkas' : `Kirim Perpanjangan ${stage}`} />
      }>
        <ExtensionTopicSection stage={stage} detail={detail} research={research} editable saving={saving} sectionNumber={1} />
        {research.hasChanges && (
          <p role="status" className="rounded-xl border border-line bg-brand-soft p-4 text-xs text-secondary">
            Simpan topik sebelum mengunggah proposal. Perubahan topik memerlukan proposal versi terbaru.
          </p>
        )}
        {showsExtensionDocuments(detail) && (
          <ApplicationDocumentUploader stage={`Perpanjangan ${stage}`} errorMessage={extensionErrorMessage}
            downloadDocument={extensionApi.downloadDocument} pengajuanId={detail.id} requirements={requirements}
            dokumenList={visibleDocuments} onUpload={handleUpload} onDownload={handleDownload}
            editable sectionNumber={2} disabled={saving || actions.submit.isPending || research.hasChanges} />
        )}
      </ExtensionFormLayout>

      <ConfirmDialog open={confirmOpen} onClose={() => setConfirmOpen(false)} onConfirm={handleSubmit}
        variant="primary" badge={`Konfirmasi Perpanjangan ${stage}`}
        title={correction ? 'Kirim Perbaikan Berkas Sekarang?' : 'Kirim Pengajuan Perpanjangan Sekarang?'}
        description={correction
          ? 'Perbaikan berkas akan diperiksa ulang oleh Kaprodi.'
          : 'Pengajuan akan diteruskan ke Kaprodi untuk diperiksa dan diputuskan. Setelah dikirim, data draf tidak dapat diubah.'}
        confirmLabel="Ya, Kirim" cancelLabel="Periksa Kembali" loading={actions.submit.isPending} />
    </div>
  );
}
