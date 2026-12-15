import { IconAcademicCap, IconBriefcase, IconCalendarClock, IconDocumentText } from '../../common/Icons.jsx';
import {
  buildProgressSteps, checksComplete, resolveStatusConfig, resolveStepStatuses, summarizeReviews,
} from '../../../utils/applicationProgress.js';
import { EXTENSION_CHOICE_COPY } from '../../../utils/perpanjangan.js';
import ExtensionNotes from './ExtensionNotes.jsx';

const TOPIC_LABEL = Object.freeze({ KP: 'Judul Kerja Praktik', ISCP: 'Judul Capstone Project', TA: 'Judul Tugas Akhir' });

const semesterLabel = (period) => `${period.semester === 'GANJIL' ? 'Ganjil' : 'Genap'} ${period.tahun_ajaran}`;

/**
 * Memetakan detail perpanjangan (yang sudah dikirim) dan respons `/review` ke props `ApplicationProgressView`.
 * Keputusan akhir ada pada Kaprodi: pembimbing dianggap ditetapkan setelah pengajuan disetujui.
 */
export function buildExtensionProgress(detail, reviews, { stage, reviewError = '', onRevisionClick }) {
  const status = detail.status_pengajuan;
  const statusConfig = resolveStatusConfig(status, false, true);
  const topic = detail.versi_topik || {};
  const supervisor = (detail.penugasan_dosen ?? []).find((item) => item.jenis_penugasan === 'PEMBIMBING')?.dosen ?? null;
  const review = summarizeReviews(reviews, topic.id);
  // Server hanya menerima revisi untuk jalur BARU yang masih diajukan dengan hasil tidak layak pada proposal terkini.
  const canReviseProposal = detail.pilihan_topik === 'BARU' && status === 'DIAJUKAN' &&
    review.needsProposalRevision && Boolean(review.currentProposalId);
  const statuses = resolveStepStatuses({
    status, extension: true, adminRevision: false, checksComplete: checksComplete({ ...detail, jenis_pengajuan: 'PERPANJANGAN' }),
    review, supervisorAssigned: status === 'ACC', reviewRequired: detail.reviewRequired !== false,
  });

  return {
    currentProposalId: review.currentProposalId,
    view: {
      header: {
        ariaLabel: `Status Perpanjangan ${stage}`,
        eyebrow: supervisor ? 'Dosen Pembimbing' : 'Status Pengajuan',
        statusConfig,
        tag: 'Perpanjangan',
        route: detail.pilihan_topik,
        heading: supervisor?.nama_lengkap || statusConfig.label,
        number: detail.nomor_pengajuan || detail.id,
        submittedAt: detail.diajukan_at,
        topic: { label: TOPIC_LABEL[stage], title: topic.judul_penelitian || 'Judul Belum Diisi', object: topic.objek_penelitian },
        onRevisionClick: canReviseProposal ? onRevisionClick : undefined,
      },
      steps: buildProgressSteps(statuses, stage, true),
      reviewer: {
        error: reviewError, activeReviews: review.activeReviews, notes: review.notes, currentReview: review.currentReview,
      },
      detail: {
        ariaLabel: `Rincian Perpanjangan ${stage}`,
        title: `Rincian Data Perpanjangan ${stage}`,
        items: [
          { key: 'period', icon: IconCalendarClock, label: 'Semester Perpanjangan', value: semesterLabel(detail.periode_akademik) },
          { key: 'route', icon: IconDocumentText, label: 'Jalur Perpanjangan', value: EXTENSION_CHOICE_COPY[detail.pilihan_topik]?.title ?? detail.pilihan_topik },
          { key: 'object', icon: IconBriefcase, label: 'Objek Penelitian / Mitra', value: topic.objek_penelitian || '-' },
          {
            key: 'supervisor', icon: IconAcademicCap, label: 'Dosen Pembimbing', highlighted: Boolean(supervisor),
            value: supervisor?.nama_lengkap || <span className="font-normal text-muted">Mengikuti pembimbing pengajuan sebelumnya</span>,
          },
        ],
      },
      afterHeader: <ExtensionNotes detail={detail} />,
    },
  };
}
