import { useState } from 'react';
import ConfirmDialog from '../../common/ConfirmDialog.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import ApplicationDocumentUploader from '../pengajuan-bersama/ApplicationDocumentUploader.jsx';
import { extensionApi, extensionBlobErrorMessage, extensionErrorMessage } from '../../../services/perpanjangan.js';
import { downloadBlob } from '../../../utils/downloadBlob.js';
import { formatDateTime } from '../../../utils/bimbinganFormat.js';
import {
  EXTENSION_CHOICE_COPY, extensionStatusKey, isCorrection, isEditable, withDocumentCodes,
} from '../../../utils/perpanjangan.js';
import ExtensionNotes from './ExtensionNotes.jsx';
import ExtensionStatusBadge from './ExtensionStatusBadge.jsx';
import ExtensionSubmitPanel from './ExtensionSubmitPanel.jsx';
import ExtensionTopicSection from './ExtensionTopicSection.jsx';
import ExtensionTracker from './ExtensionTracker.jsx';

/** Pengajuan perpanjangan yang sudah dibuat: topik, berkas, progres, dan pengiriman. */
export default function ExtensionApplicationView({ stage, detail, actions }) {
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const editable = isEditable(detail);
  const correction = isCorrection(detail);
  const requirements = detail.requirements ?? [];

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

  const handleSubmit = () => actions.submit.mutate(detail.id, { onSettled: () => setConfirmOpen(false) });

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
          <ExtensionTopicSection key={detail.versi_topik?.id} stage={stage} detail={detail} editable={editable}
            saving={actions.updateDraft.isPending}
            onSave={(research) => actions.updateDraft.mutate({ id: detail.id, research })} />
          <ApplicationDocumentUploader stage={`Perpanjangan ${stage}`} errorMessage={extensionErrorMessage}
            downloadDocument={extensionApi.downloadDocument} pengajuanId={detail.id} requirements={requirements}
            dokumenList={withDocumentCodes(detail)} onUpload={handleUpload} onDownload={handleDownload}
            editable={editable} disabled={actions.submit.isPending} />
        </div>
        <div className="space-y-6 lg:col-span-4">
          <ExtensionTracker detail={detail} />
          <ExtensionSubmitPanel detail={detail} editable={editable} correction={correction}
            submitting={actions.submit.isPending} onSubmit={() => setConfirmOpen(true)} />
        </div>
      </div>

      <ConfirmDialog open={confirmOpen} onClose={() => setConfirmOpen(false)} onConfirm={handleSubmit}
        variant="primary" badge={`Konfirmasi Perpanjangan ${stage}`}
        title={correction ? 'Kirim Perbaikan Berkas Sekarang?' : 'Kirim Pengajuan Perpanjangan Sekarang?'}
        description={correction
          ? 'Perbaikan berkas akan diperiksa ulang oleh Kaprodi. Dengan melanjutkan, Anda menyatakan data dan berkas yang diajukan adalah benar.'
          : 'Pengajuan akan diteruskan ke Kaprodi untuk diperiksa dan diputuskan. Setelah dikirim, data draf tidak dapat diubah. Dengan melanjutkan, Anda menyatakan data dan berkas yang diajukan adalah benar, orisinal, serta memenuhi ketentuan akademik Program Studi.'}
        confirmLabel="Ya, Kirim" cancelLabel="Periksa Kembali" loading={actions.submit.isPending} />
    </div>
  );
}
