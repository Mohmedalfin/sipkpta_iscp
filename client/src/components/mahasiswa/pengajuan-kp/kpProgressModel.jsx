import {
  IconAcademicCap, IconBriefcase, IconMapPin, IconUser,
} from '../../common/Icons.jsx';
import {
  buildProgressSteps, checksComplete, isExtensionApplication, isReviewRequired, effectiveSchedule, needsAdminRevision, resolveStatusConfig,
  resolveStepStatuses, summarizeReviews,
} from '../../../utils/applicationProgress.js';

const REVISION_STATUSES = ['DIAJUKAN', 'ACC'];

function heading(isOfficial, proposedSupervisor) {
  if (isOfficial) return 'Dosen Pembimbing Resmi';
  return proposedSupervisor ? 'Usulan Pembimbing' : 'Status Pengajuan';
}

/**
 * Memetakan detail pengajuan KP dan hasil review ke props `ApplicationProgressView`.
 */
export function buildKpProgress(pengajuan, reviews, { jadwal = null, dataDiri = null, reviewError = '' } = {}) {
  const status = pengajuan.status_pengajuan;
  const extension = isExtensionApplication(pengajuan);
  const adminRevision = needsAdminRevision(pengajuan);
  const topic = pengajuan.versi_topik || {};
  const officialSupervisor = pengajuan.pembimbing?.dosen || null;
  const proposedSupervisor = pengajuan.usulan_pembimbing || null;
  const supervisorName = (officialSupervisor || proposedSupervisor)?.nama_lengkap || null;
  const review = summarizeReviews(reviews, topic.id);
  const canReviseProposal = !extension && review.needsProposalRevision && REVISION_STATUSES.includes(status);

  const statuses = resolveStepStatuses({
    status,
    extension,
    adminRevision,
    checksComplete: checksComplete(pengajuan),
    review,
    supervisorAssigned: Boolean(officialSupervisor),
    reviewRequired: isReviewRequired(pengajuan),
  });
  const statusConfig = resolveStatusConfig(status, adminRevision, extension, statuses);

  return {
    revisionProposalId: canReviseProposal ? review.currentProposalId : null,
    view: {
      header: {
        ariaLabel: 'Status Pengajuan Kerja Praktik',
        eyebrow: heading(Boolean(officialSupervisor), proposedSupervisor),
        statusConfig,
        tag: extension ? 'Perpanjangan' : undefined,
        route: pengajuan.pilihan_topik,
        heading: status === 'TIDAK_ACC' ? statusConfig.label : supervisorName || statusConfig.label,
        number: pengajuan.nomor_pengajuan || pengajuan.id,
        submittedAt: pengajuan.diajukan_at,
        topic: {
          label: 'Judul Kerja Praktik',
          title: topic.judul_penelitian || 'Pengajuan Kerja Praktik',
          object: topic.objek_penelitian,
        },
      },
      steps: buildProgressSteps(statuses, 'KP', extension),
      history: !extension && status !== 'DRAFT' ? { events: pengajuan.riwayat_status, assignments: reviews?.items } : undefined,
      schedule: effectiveSchedule(jadwal, pengajuan.periode_akademik),
      dataDiri,
      scheduleFallbackLabel: 'Periode KP',
      reviewError,
      detail: {
        ariaLabel: 'Rincian Usulan KP',
        title: 'Rincian Data Usulan Kerja Praktik',
        items: [
          { key: 'object', icon: IconBriefcase, label: 'Instansi & Objek KP', value: topic.objek_penelitian || '-' },
          { key: 'location', icon: IconMapPin, label: 'Lokasi / Kota Pelaksanaan', value: topic.lokasi_penelitian || '-' },
          { key: 'proposed', icon: IconUser, label: 'Usulan Pembimbing (Mahasiswa)', value: proposedSupervisor?.nama_lengkap || '-' },
          {
            key: 'official', icon: IconAcademicCap, label: 'Dosen Pembimbing Resmi (Ditetapkan Kaprodi)', highlighted: Boolean(officialSupervisor),
            value: officialSupervisor?.nama_lengkap || <span className="font-normal text-muted">Menunggu penetapan resmi Kaprodi</span>,
          },
        ],
      },
    },
  };
}
