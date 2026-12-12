import { useState } from 'react';
import ConfirmDialog from '../../common/ConfirmDialog.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import ApplicationDocumentUploader from '../pengajuan-bersama/ApplicationDocumentUploader.jsx';
import ApplicationEligibilityCard from '../pengajuan-bersama/ApplicationEligibilityCard.jsx';
import useExtensionResearchForm from '../../../hooks/useExtensionResearchForm.js';
import { extensionApi, extensionBlobErrorMessage, extensionErrorMessage } from '../../../services/perpanjangan.js';
import { downloadBlob } from '../../../utils/downloadBlob.js';
import { formatDateTime } from '../../../utils/bimbinganFormat.js';
import {
  EXTENSION_CHOICE_COPY, extensionChecklist, extensionStatusKey, isCorrection, isEditable, withDocumentCodes,
} from '../../../utils/perpanjangan.js';
import ExtensionNotes from './ExtensionNotes.jsx';
import ExtensionStatusBadge from './ExtensionStatusBadge.jsx';
import ExtensionSubmitPanel from './ExtensionSubmitPanel.jsx';
import ExtensionTopicSection from './ExtensionTopicSection.jsx';
import ExtensionTracker from './ExtensionTracker.jsx';

/** Pengajuan perpanjangan yang sudah dibuat: topik, berkas, progres, dan pengiriman. */
export default function ExtensionApplicationView(props) {
  // Isian topik dimulai ulang bila versi topik berganti.
  return <ExtensionApplication key={`${props.detail.id}:${props.detail.versi_topik?.id}`} {...props} />;
}

function ExtensionApplication({ stage, detail, actions }) {
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [declared, setDeclared] = useState(false);
  const editable = isEditable(detail);
  const correction = isCorrection(detail);
  const requirements = detail.requirements ?? [];
  const research = useExtensionResearchForm(stage, detail, editable);
  const checklist = extensionChecklist(detail, research.isValid);
  const saving = actions.updateDraft.isPending;

  const handleUpload = async (code, file) => {
    const requirement = requirements.find((rule) => rule.jenis_dokumen.kode_jenis === code);
    await actions.upload.mutateAsync({ id: detail.id, requirementId: requirement.id, file });
  };

  const handleDownload = async (documentId, fileName) => {
    try {
      downloadBlob(await extensionApi.downloadDocument(detail.id, documentId), fileName);
    } catch (error) {
      toast.error(await extensionBlobErrorMessage(error, 'Gagal mengunduh berkas. Silakan coba kembali.'));
    }
  };

  const handleSaveDraft = () => {
    if (research.validate()) actions.updateDraft.mutate({ id: detail.id, research: research.changes });
  };

  const handleOpenSubmit = () => {
    if (research.isNew && !research.validate()) {
      toast.error('Harap periksa kembali isian topik.');
      return;
    }
    setConfirmOpen(true);
  };

  // Perubahan topik yang belum tersimpan disimpan lebih dulu agar yang dikirim sama dengan yang tampil.
  const handleSubmit = async () => {
    try {
      if (research.hasChanges) await actions.updateDraft.mutateAsync({ id: detail.id, research: research.changes });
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <ExtensionTopicSection stage={stage} detail={detail} research={research} editable={editable} saving={saving} />
          <ApplicationDocumentUploader stage={`Perpanjangan ${stage}`} errorMessage={extensionErrorMessage}
            downloadDocument={extensionApi.downloadDocument} pengajuanId={detail.id} requirements={requirements}
            dokumenList={withDocumentCodes(detail)} onUpload={handleUpload} onDownload={handleDownload}
            editable={editable} disabled={actions.submit.isPending} />
        </div>
        <div className="space-y-6 lg:col-span-4">
          {editable ? (
            <aside aria-label="Kelayakan Pengajuan Perpanjangan" className="sticky top-20">
              <ApplicationEligibilityCard checklistItems={checklist}
                integrityStatement="Saya menyatakan bahwa seluruh isian data dan berkas yang saya ajukan adalah benar, orisinal, serta memenuhi ketentuan akademik Program Studi."
                setujuPernyataan={declared} onTogglePernyataan={setDeclared}
                saveLabel="Simpan Perubahan Topik" canSave={research.isNew && research.hasChanges}
                onSaveDraft={handleSaveDraft} isSaving={saving}
                canSubmit={declared && checklist.every((item) => item.completed)}
                onSubmitPengajuan={handleOpenSubmit} isSubmitting={actions.submit.isPending}
                submitLabel={correction ? 'Kirim Perbaikan Berkas' : `Kirim Pengajuan Perpanjangan ${stage}`}
                readOnly={false} />
            </aside>
          ) : (
            <>
              <ExtensionTracker detail={detail} />
              <ExtensionSubmitPanel detail={detail} />
            </>
          )}
        </div>
      </div>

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
