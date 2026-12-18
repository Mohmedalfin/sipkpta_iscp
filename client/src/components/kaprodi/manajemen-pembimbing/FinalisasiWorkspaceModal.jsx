import { isContinuationStage, supervisorSourceStage } from '../../../services/academicStage.js';
import { useFocusTrap } from '../../../hooks/useFocusTrap.js';
import useAssignmentDraftPublication from '../../../hooks/useAssignmentDraftPublication.js';
import useModalCandidates from '../../../hooks/useModalCandidates.js';
import useDetailQuery from '../../../hooks/useDetailQuery.js';
import { getAssignmentInitials } from '../assignmentDisplay.js';
import { AssignmentPublicationFooter, AssignmentPublicationReason } from '../AssignmentPublicationControls.jsx';
import { useRef, useState } from 'react';
import ModalHeader from '../../common/ModalHeader.jsx';
import {
  IconArrowDownTray,
  IconArrowLeft,
  IconArrowRight,
  IconDocumentText,
  IconExclamationCircle,
  IconExclamationTriangle,
  IconSpinner,
} from '../../common/Icons.jsx';
import {
  FinalisasiStatusBadge,
  ProposalVersionBadge,
} from './PembimbingStatusBadge.jsx';
import KelayakanChecklist from './KelayakanChecklist.jsx';
import SupervisorDraftEditor from './SupervisorDraftEditor.jsx';
import SupervisorManagementCard from './SupervisorManagementCard.jsx';
import {
  canPublishSupervisorDraft,
  downloadProposalDocument,
  kaprodiFinalisasiDetailQuery,
  kaprodiFinalisasiKpErrorMessage,
  publishSupervisorDrafts,
} from '../../../services/kaprodiFinalisasiKp.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { SplitModalSkeleton } from '../../common/ModalSkeleton.jsx';

const publicationOptions = {
  label: 'Pembimbing', publishRows: publishSupervisorDrafts, errorMessage: kaprodiFinalisasiKpErrorMessage,
  refreshOn: ['STALE_SUPERVISOR_DRAFT', 'STALE_PROPOSAL', 'DRAFT_NOT_READY', 'APPLICATION_NOT_READY',
    'SUPERVISION_STARTED', 'SUPERVISOR_DISPOSITION_CLOSED', 'QUOTA_PERIOD_CLOSED', 'INHERITANCE_AVAILABLE'],
};

/**
 * Format tanggal ringkas Indonesia
 */
function formatShortDate(isoString) {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(d);
  } catch {
    return '-';
  }
}

/**
 * Modal Kerja Detail Kelayakan, Penetapan Pembimbing Individual, & Penggantian Pembimbing KP
 * Mengikuti arsitektur dan visual 2-kolom minimalis modern selaras dengan modul Penugasan Reviewer.
 *
 * @param {object} props
 * @param {boolean} props.open - State modal terbuka
 * @param {Function} props.onClose - Handler saat modal ditutup
 * @param {number|string} props.pengajuanId - ID pengajuan yang ditinjau
 * @param {{ nama_lengkap?: string, nim?: string }} [props.previewMahasiswa] - Mahasiswa dari baris antrean, ditampilkan selama detail dimuat
 * @param {Function} [props.onDraftSaved] - Callback saat draf tersimpan
 * @param {Function} [props.onDraftPublished] - Callback saat Pembimbing resmi ditetapkan
 * @param {number} [props.queueIndex] - Urutan index antrean saat ini (1-based)
 * @param {number} [props.queueTotal] - Total jumlah pengajuan dalam antrean
 * @param {Function} [props.onPrevStudent] - Navigasi ke pengajuan sebelumnya
 * @param {Function} [props.onNextStudent] - Navigasi ke pengajuan berikutnya
 */
export default function FinalisasiWorkspaceModal({
  open = false,
  stage = 'KP',
  onClose,
  pengajuanId,
  previewMahasiswa,
  onDraftSaved,
  onDraftPublished,
  queueIndex = 1,
  queueTotal = 1,
  onPrevStudent,
  onNextStudent,
}) {
  const toast = useToast();
  const hasInheritance = isContinuationStage(stage);
  const modalRef = useRef(null);

  const { data: detail, loading, error, replace: setDetail, refetch: loadDetail } = useDetailQuery(kaprodiFinalisasiDetailQuery(pengajuanId, stage), {
    enabled: open && pengajuanId != null,
    errorMessage: (reason) => kaprodiFinalisasiKpErrorMessage(reason, 'Gagal memuat rincian kelayakan atau daftar kandidat pembimbing.'),
  });
  const needsCandidates = open && (!hasInheritance || Boolean(detail?.can_assign_pembimbing_manually || detail?.can_replace_pembimbing));
  const candidateQuery = useModalCandidates('supervisor', needsCandidates, pengajuanId, stage);
  const candidates = candidateQuery.data?.items ?? [];
  const candidatesUnavailable = candidateQuery.isPending || candidateQuery.isError;
  const canEditDraft = Boolean(detail?.can_assign_pembimbing_manually || detail?.can_replace_pembimbing || detail?.can_retry_inheritance);
  const ready = canEditDraft && !error && canPublishSupervisorDraft(detail);
  const requiresReason = ready && Boolean(detail.pembimbing);
  const publication = useAssignmentDraftPublication({
    stage, detail, snapshot: detail?.draf_pembimbing?.snapshot, ready, requiresReason, onPublished: onDraftPublished,
    refresh: () => Promise.all([loadDetail(), needsCandidates && candidateQuery.refetch({ cancelRefetch: false })]),
  }, publicationOptions);
  const { busy: mutating, publishing } = publication;

  const [downloadingDoc, setDownloadingDoc] = useState(false);

  function closeModal() {
    if (!publication.inFlight.current) onClose();
  }

  useFocusTrap(modalRef, open, closeModal);

  if (!open) return null;

  // Nama & NIM dari baris antrean tampil lebih dulu selama detail dimuat.
  const headerMahasiswa = detail?.mahasiswa ?? previewMahasiswa;
  const mahasiswaNama = headerMahasiswa?.nama_lengkap || 'Mahasiswa';
  const mahasiswaNim = headerMahasiswa?.nim || '-';
  const periode = detail?.periode_akademik
    ? `${detail.periode_akademik.tahun_ajaran} (${detail.periode_akademik.semester})`
    : '';
  const judul = detail?.versi_topik?.judul_penelitian || detail?.judul_terkini || 'Judul belum diisi';
  const versiProposal = detail?.proposal_terkini?.nomor_versi ?? detail?.versi_topik?.nomor_versi ?? 1;
  const tanggalKirim = formatShortDate(detail?.diajukan_at);

  /**
   * Handler Unduh Berkas Proposal PDF
   */
  const handleDownloadProposal = async () => {
    if (!detail?.proposal_terkini?.id) {
      toast.warning('Dokumen proposal fisik tidak ditemukan.');
      return;
    }

    setDownloadingDoc(true);
    try {
      const blob = await downloadProposalDocument(
        pengajuanId,
        detail.proposal_terkini.id,
        { stage }
      );
      const url = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        `Proposal_${stage}_${mahasiswaNim}_v${versiProposal}.pdf`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Berkas proposal berhasil diunduh.');
    } catch (err) {
      toast.error(kaprodiFinalisasiKpErrorMessage(err, 'Gagal mengunduh berkas proposal.'));
    } finally {
      setDownloadingDoc(false);
    }
  };

  return (
    <>
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-finalisasi-workspace-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
      >
        <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-[22px] bg-white shadow-2xl sm:max-h-[90dvh]">
          {/* 1. Modal Header */}
          <ModalHeader
            titleId="modal-finalisasi-workspace-title"
            title={
              <span className="inline-flex items-center gap-2.5">
                <span className="relative shrink-0 inline-flex">
                  <span className="size-7 sm:size-8 rounded-full bg-white/20 border border-white/30 inline-flex items-center justify-center font-bold text-[11px] sm:text-xs text-white tracking-tight select-none">
                    {getAssignmentInitials(mahasiswaNama)}
                  </span>
                  <span className="absolute bottom-0 right-0 size-2 sm:size-2.5 rounded-full bg-emerald-400 ring-2 ring-brand" aria-hidden="true" />
                </span>
                <span className="truncate">{mahasiswaNama}</span>
              </span>
            }
            subtitle={
              <span>
                NIM: <span className="font-mono font-semibold text-white">{mahasiswaNim}</span> {periode ? `• Periode ${periode}` : ''}
              </span>
            }
            actions={
              queueTotal > 1 ? (
                <div className="inline-flex items-center rounded-full border border-white/20 bg-white/10 p-0.5 backdrop-blur-xs">
                  <button
                    type="button"
                    disabled={queueIndex <= 1 || loading || mutating}
                    onClick={onPrevStudent}
                    className="size-6 sm:size-7 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/20 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                    title="Pengajuan Sebelumnya"
                    aria-label="Pengajuan Sebelumnya"
                  >
                    <IconArrowLeft className="size-3 sm:size-3.5" />
                  </button>
                  <span className="px-2 sm:px-2.5 text-[10px] sm:text-[11px] font-mono font-semibold text-white select-none">
                    {queueIndex} / {queueTotal}
                  </span>
                  <button
                    type="button"
                    disabled={queueIndex >= queueTotal || loading || mutating}
                    onClick={onNextStudent}
                    className="size-6 sm:size-7 rounded-full flex items-center justify-center text-white/80 hover:text-white hover:bg-white/20 disabled:opacity-25 disabled:pointer-events-none transition-colors cursor-pointer"
                    title="Pengajuan Berikutnya"
                    aria-label="Pengajuan Berikutnya"
                  >
                    <IconArrowRight className="size-3 sm:size-3.5" />
                  </button>
                </div>
              ) : null
            }
            onClose={closeModal}
            disabled={mutating}
          />

          {/* 2. Modal Body (Scrollable 2-Kolom) */}
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain bg-slate-50/40 p-3 scrollbar-thin [scrollbar-gutter:stable] sm:p-5">
            {needsCandidates && candidateQuery.isPending && <p role="status" className="text-xs text-muted">Memuat kandidat dosen…</p>}
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800"
              >
                <IconExclamationCircle className="size-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1 leading-relaxed">
                  <p>{error}</p>
                  <button type="button" onClick={loadDetail} disabled={mutating} className="mt-1 font-semibold underline">
                    Muat ulang rincian
                  </button>
                </div>
              </div>
            )}

            {loading || (!error && !detail) ? (
              <SplitModalSkeleton label="Memuat rincian kelayakan & kandidat pembimbing" />
            ) : error && !detail ? null : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Kolom Kiri: Informasi Proposal & Dokumen (5 Cols) */}
                <div className="lg:col-span-5 space-y-4">
                  {/* Card Info Proposal */}
                  <div className="rounded-[18px] border border-slate-900/[0.08] bg-white p-4 space-y-3.5 shadow-none">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-900/[0.06] pb-2.5">
                      <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                        Informasi Proposal {stage}
                      </span>
                      {detail && (
                        <FinalisasiStatusBadge
                          status={detail.status_finalisasi}
                          stage={stage}
                          reasons={detail.alasan ?? detail.reasons}
                        />
                      )}
                    </div>

                    <div>
                      <label className="text-[11px] text-muted block mb-0.5">Judul Penelitian</label>
                      <p className="text-xs font-bold text-ink leading-snug">
                        {judul}
                      </p>
                    </div>

                    {tanggalKirim && (
                      <div>
                        <label className="text-[11px] text-muted block mb-0.5">Tanggal Pengajuan</label>
                        <p className="text-xs text-secondary font-medium">
                          {tanggalKirim}
                        </p>
                      </div>
                    )}

                    {detail?.usulan_pembimbing?.nama_lengkap && (
                      <div className="pt-2 border-t border-slate-900/[0.06]">
                        <label className="text-[11px] text-muted block mb-0.5">
                          Usulan Pembimbing (Mahasiswa)
                        </label>
                        <p className="text-xs text-secondary italic">
                          {detail.usulan_pembimbing.nama_lengkap}
                        </p>
                        <span className="text-[10px] text-muted block mt-0.5">
                          *Usulan sekadar referensi, bukan penugasan resmi.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card Berkas Proposal */}
                  <div className="rounded-[18px] border border-slate-900/[0.08] bg-white p-4 space-y-3 shadow-none">
                    <div className="flex items-center justify-between border-b border-slate-900/[0.06] pb-2">
                      <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                        Berkas Proposal
                      </span>
                      {detail?.proposal_terkini && (
                        <span className="text-[11px] font-mono text-muted">
                          v{versiProposal}
                        </span>
                      )}
                    </div>

                    {detail?.proposal_terkini?.id ? (
                      <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-900/[0.06] bg-slate-50/70">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <IconDocumentText className="size-5 text-brand shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-ink truncate">
                              Proposal_KP_{mahasiswaNim}.pdf
                            </p>
                            <p className="text-[10px] text-muted">
                              Versi proposal terkini
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleDownloadProposal}
                          disabled={downloadingDoc}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/10 bg-white hover:bg-slate-50 px-2.5 py-1 text-xs font-semibold text-secondary hover:text-ink transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          {downloadingDoc ? (
                            <IconSpinner className="size-3.5 animate-spin text-brand" />
                          ) : (
                            <IconArrowDownTray className="size-3.5 text-brand" />
                          )}
                          <span>Unduh</span>
                        </button>
                      </div>
                    ) : (
                      <div className="p-3 text-center text-xs text-muted">
                        Tidak ada dokumen proposal yang terlampir.
                      </div>
                    )}
                  </div>
                </div>

                {/* Kolom Kanan: Aksi Penetapan & Kelayakan (7 Cols) */}
                <div className="lg:col-span-7 space-y-4">
                  {detail.pembimbing && (
                    <SupervisorManagementCard pembimbing={detail.pembimbing} statusBimbingan={detail.status_bimbingan}
                      canReplace={false} readOnly stage={stage} />
                  )}
                  {(canEditDraft || detail.draf_pembimbing?.pilihan) ? (
                    <SupervisorDraftEditor key={detail.id} detail={detail} candidates={candidates}
                      unavailable={candidatesUnavailable} stage={stage} canEdit={canEditDraft}
                      publishing={publishing} modalRef={modalRef}
                      candidatesError={candidateQuery.error ? kaprodiFinalisasiKpErrorMessage(candidateQuery.error) : ''}
                      onRetryCandidates={candidateQuery.refetch}
                      onInherited={async () => {
                        publication.clearFeedback();
                        onDraftPublished(detail.id);
                        await loadDetail();
                      }}
                      onBusyChange={publication.setMutationBusy}
                      onSaved={(draf_pembimbing) => {
                        const updated = { ...detail, draf_pembimbing };
                        setDetail(updated);
                        publication.clearFeedback();
                        onDraftSaved(updated);
                      }} />
                  ) : !detail.pembimbing && (
                    <div className="rounded-[18px] border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 space-y-1.5 shadow-none">
                      <div className="flex items-center gap-2">
                        <IconExclamationTriangle className="size-4 text-amber-600 shrink-0" />
                        <h4 className="font-bold text-xs text-amber-950">
                          Pengajuan Belum Siap Ditetapkan
                        </h4>
                      </div>
                      <p className="text-[11px] text-amber-800 leading-relaxed">
                        {hasInheritance
                          ? `Pembimbing ${stage} hanya dapat ditetapkan setelah status kelayakan dan review proposal terpenuhi.`
                          : 'Sesuai prosedur operasional akademik, Dosen Pembimbing hanya dapat ditetapkan setelah seluruh 7 gerbang kelayakan di bawah ini terpenuhi.'}
                      </p>
                    </div>
                  )}
                  {requiresReason && (
                    <AssignmentPublicationReason label="Pembimbing" publication={publication}
                      placeholder="Tuliskan alasan pergantian Pembimbing" />
                  )}

                  {hasInheritance && (
                    <>
                      {detail.riwayat_pembimbing?.length > 0 && (
                        <div className="rounded-[18px] border border-slate-900/[0.08] bg-white p-4 space-y-2.5 shadow-none">
                          <span className="text-[11px] font-bold text-muted uppercase tracking-wider block">
                            Riwayat Penugasan Pembimbing ({detail.riwayat_pembimbing.length})
                          </span>
                          <div className="divide-y divide-slate-900/[0.06] text-xs">
                            {detail.riwayat_pembimbing.map((item) => (
                              <div key={item.id} className="py-2 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-ink">
                                    {item.dosen?.nama_lengkap || 'Dosen Pembimbing'}
                                  </span>
                                  <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-secondary">
                                    {item.status_penugasan}
                                  </span>
                                </div>
                                <p className="text-[11px] text-muted">
                                  Sumber:{' '}
                                  <strong className="text-secondary">
                                    {item.sumber_penugasan === 'WARISAN'
                                      ? `Pewarisan ${supervisorSourceStage(stage)}`
                                      : (item.sumber_penugasan === 'DIGANTI' || item.asal_penugasan_id)
                                      ? 'Penggantian'
                                      : 'Penetapan Kaprodi'}
                                  </strong>
                                  {item.asal_penugasan_id ? ` • Asal #${item.asal_penugasan_id}` : ''}
                                  {item.alasan_perubahan ? ` • Alasan: "${item.alasan_perubahan}"` : ''}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* 2. Rincian Checklist Kelayakan Ringkas */}
                  <KelayakanChecklist
                    detail={detail}
                    compact={
                      detail.status_finalisasi === 'SIAP_DITETAPKAN' ||
                      detail.status_finalisasi === 'SIAP_DIWARISKAN'
                    }
                    stage={stage}
                  />
                </div>
              </div>
            )}
          </div>
          <AssignmentPublicationFooter label="Pembimbing" assigned={Boolean(detail?.pembimbing)} canAssign={canEditDraft}
            status={detail?.pembimbing ? 'Pembimbing resmi tersedia' : 'Belum ada Pembimbing resmi'}
            publication={publication} onClose={closeModal} />
        </div>
      </div>

    </>
  );
}
