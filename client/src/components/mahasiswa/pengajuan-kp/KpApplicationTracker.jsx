import { useState } from 'react';
import { ApplicationProgressView } from '../pengajuan-bersama/progress/index.js';
import KpProposalRevisionModal from './KpProposalRevisionModal.jsx';
import { buildKpProgress } from './kpProgressModel.jsx';

/**
 * Pelacak progres pengajuan KP mahasiswa setelah pengajuan dikirim.
 * Tampilan disusun oleh `ApplicationProgressView`; komponen ini hanya menyiapkan data KP
 * dan mengelola modal unggah revisi proposal.
 *
 * @param {object} props
 * @param {object} props.pengajuan Detail pengajuan.
 * @param {object|null} [props.reviews] Respons `/review` dari server.
 * @param {string} [props.reviewError]
 * @param {Function} props.onRefresh Memuat ulang detail pengajuan setelah revisi dikirim.
 * @param {object|null} [props.jadwal]
 * @param {object|null} [props.dataDiri]
 */
export default function KpApplicationTracker({
  pengajuan, reviews = null, reviewError = '', onRefresh, jadwal = null, dataDiri = null,
}) {
  const [isRevisionModalOpen, setIsRevisionModalOpen] = useState(false);
  if (!pengajuan) return null;

  const { view, currentProposalId } = buildKpProgress(pengajuan, reviews, {
    jadwal, dataDiri, reviewError, onRevisionClick: () => setIsRevisionModalOpen(true),
  });

  return (
    <ApplicationProgressView {...view}>
      <KpProposalRevisionModal
        isOpen={isRevisionModalOpen}
        onClose={() => setIsRevisionModalOpen(false)}
        pengajuanId={pengajuan.id}
        expectedDocId={currentProposalId}
        onSuccess={onRefresh}
      />
    </ApplicationProgressView>
  );
}
