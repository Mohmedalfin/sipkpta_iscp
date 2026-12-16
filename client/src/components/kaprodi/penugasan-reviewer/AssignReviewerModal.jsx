import useModalCandidates from '../../../hooks/useModalCandidates.js';
import { useRef, useState } from 'react';
import useDetailQuery from '../../../hooks/useDetailQuery.js';
import { useFocusTrap } from '../../../hooks/useFocusTrap.js';
import useAssignmentDraftPublication from '../../../hooks/useAssignmentDraftPublication.js';
import { getAssignmentInitials } from '../assignmentDisplay.js';
import ModalHeader from '../../common/ModalHeader.jsx';
import {
  IconArrowDownTray,
  IconArrowLeft,
  IconArrowRight,
  IconBriefcase,
  IconClose,
  IconDocumentSearch,
  IconDocumentText,
  IconExclamationCircle,
  IconExclamationTriangle,
  IconMapPin,
  IconSpinner,
  IconUser,
  IconUsers,
} from '../../common/Icons.jsx';
import ReviewerDraftEditor from './ReviewerDraftEditor.jsx';
import { AssignmentPublicationFooter, AssignmentPublicationReason } from '../AssignmentPublicationControls.jsx';
import {
  canPublishReviewerDraft,
  downloadProposalDocument,
  kaprodiReviewerDetailQuery,
  kaprodiReviewerKpErrorMessage,
  publishReviewerDrafts,
  reviewerDraftNeedsReason,
} from '../../../services/kaprodiReviewerKp.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { SplitModalSkeleton } from '../../common/ModalSkeleton.jsx';

const publicationOptions = {
  label: 'Reviewer', publishRows: publishReviewerDrafts, errorMessage: kaprodiReviewerKpErrorMessage,
  refreshOn: ['STALE_REVIEWER_DRAFT', 'DRAFT_NOT_READY', 'APPLICATION_FINALIZED', 'APPLICATION_NOT_ASSIGNABLE'],
};

/**
 * Format ukuran file ke satuan manusia
 */
function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/**
 * Format tanggal & jam Indonesia
 */
function formatDateTime(isoString) {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '-';
  }
}

/**
 * Modal Kerja Detail Pengajuan & Penugasan Reviewer KP Kaprodi
 *
 * @param {object} props
 * @param {boolean} props.open - State modal terbuka
 * @param {Function} props.onClose - Handler saat modal ditutup
 * @param {number|string} props.pengajuanId - ID pengajuan yang ditinjau
 * @param {{ nama_lengkap?: string, nim?: string }} [props.previewMahasiswa] - Mahasiswa dari baris antrean, ditampilkan selama detail dimuat
 * @param {Function} [props.onDraftSaved] - Callback dengan draf yang tersimpan
 * @param {Function} [props.onDraftPublished] - Callback setelah Reviewer ditetapkan pada satu pengajuan
 * @param {number} [props.queueIndex] - Urutan index antrean saat ini (1-based)
 * @param {number} [props.queueTotal] - Total jumlah pengajuan dalam antrean
 * @param {Function} [props.onPrevStudent] - Navigasi ke pengajuan sebelumnya
 * @param {Function} [props.onNextStudent] - Navigasi ke pengajuan berikutnya
 */
export default function AssignReviewerModal({
  open = false,
  onClose,
  pengajuanId,
  previewMahasiswa,
  onDraftSaved,
  onDraftPublished,
  queueIndex = 1,
  queueTotal = 1,
  onPrevStudent,
  onNextStudent,
  stage = 'KP',
}) {
  const toast = useToast();
  const modalRef = useRef(null);

  const { data: detail, loading, error, replace: setDetail, refetch } = useDetailQuery(kaprodiReviewerDetailQuery(pengajuanId, stage), {
    enabled: open && pengajuanId != null,
    errorMessage: (reason) => kaprodiReviewerKpErrorMessage(reason, 'Gagal memuat detail pengajuan atau daftar kandidat reviewer.'),
  });
  const candidateQuery = useModalCandidates('reviewer', open, pengajuanId, stage);
  const candidates = candidateQuery.data?.items ?? [];
  const candidatesUnavailable = candidateQuery.isPending || candidateQuery.isError;

  const isLocked = Boolean(detail?.pembimbing) || !detail?.can_assign_reviewer || !detail?.proposal_terkini_id;
  const requiresReason = !isLocked && reviewerDraftNeedsReason(detail);
  const publication = useAssignmentDraftPublication({
    stage, detail, snapshot: detail?.draf_reviewer?.snapshot, ready: !isLocked && canPublishReviewerDraft(detail),
    requiresReason, onPublished: onDraftPublished,
    refresh: () => Promise.all([refetch(), candidateQuery.refetch({ cancelRefetch: false })]),
  }, publicationOptions);
  const { busy: mutating, publishing } = publication;

  // Unduh dokumen
  const [downloading, setDownloading] = useState(false);

  function closeModal() {
    if (!publication.inFlight.current) onClose();
  }

  useFocusTrap(modalRef, open, closeModal);

  if (!open) return null;

  // Reviewer Aktif & Riwayat
  const activeAssignments =
    detail?.penugasan_dosen?.filter((row) => row.status_penugasan === 'AKTIF') || [];
  const inactiveAssignments =
    detail?.penugasan_dosen?.filter((row) => row.status_penugasan === 'NONAKTIF') || [];

  // Berkas Dokumen Proposal Terkini
  const proposalDoc = detail?.dokumen_pengajuan?.find((d) => Boolean(d.dokumen));

  // Handler Unduh Proposal
  const handleDownloadProposal = async () => {
    if (!proposalDoc || !detail?.id) return;
    setDownloading(true);
    try {
      const blob = await downloadProposalDocument(detail.id, proposalDoc.id, { stage });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = proposalDoc.dokumen?.nama_file_asli || `Proposal_${stage}_${detail.mahasiswa?.nim}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      const message = kaprodiReviewerKpErrorMessage(err, 'Gagal mengunduh berkas proposal.');
      toast.error(message);
    } finally {
      setDownloading(false);
    }
  };

  // Nama & NIM dari baris antrean tampil lebih dulu selama detail dimuat.
  const headerMahasiswa = detail?.mahasiswa ?? previewMahasiswa;
  const mahasiswaNama = headerMahasiswa?.nama_lengkap || 'Memuat...';
  const mahasiswaNim = headerMahasiswa?.nim || '-';
  const periode = detail?.periode_akademik
    ? `${detail.periode_akademik.tahun_ajaran} (${detail.periode_akademik.semester})`
    : '';

  return (
    <div
      ref={modalRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-assign-reviewer-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-4xl flex-col overflow-hidden rounded-[22px] bg-white shadow-2xl sm:max-h-[90dvh]">
        {/* 1. Modal Header */}
        <ModalHeader
          titleId="modal-assign-reviewer-title"
          title={
            <span className="inline-flex items-center gap-2.5">
              <span className="relative shrink-0 inline-flex">
                <span className="size-7 sm:size-8 rounded-full bg-white/20 border border-white/30 inline-flex items-center justify-center font-bold text-[11px] sm:text-xs text-white tracking-tight select-none">
                  {getAssignmentInitials(mahasiswaNama)}
                </span>
                <span
                  className="absolute bottom-0 right-0 size-2 sm:size-2.5 rounded-full bg-emerald-400 ring-2 ring-brand"
                  aria-hidden="true"
                />
              </span>
              <span className="truncate">{mahasiswaNama}</span>
            </span>
          }
          subtitle={
            <span>
              NIM: <span className="font-mono font-semibold text-white">{mahasiswaNim}</span>
              {periode ? ` • Periode ${periode}` : ''}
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

        {/* 2. Modal Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain bg-slate-50/40 p-3 scrollbar-thin [scrollbar-gutter:stable] sm:p-5">
          {candidateQuery.isPending && <p role="status" className="text-xs text-muted">Memuat kandidat dosen...</p>}
          {candidateQuery.isError && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p>{kaprodiReviewerKpErrorMessage(candidateQuery.error, 'Kandidat dosen belum dapat dimuat.')}</p>
            <button type="button" className="mt-1 font-semibold underline" onClick={() => candidateQuery.refetch()}>Coba lagi</button>
          </div>}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-danger"
            >
              <IconExclamationCircle className="size-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 leading-relaxed">
                <p>{error}</p>
                <button type="button" onClick={refetch} disabled={mutating} className="mt-1 font-semibold underline">
                  Muat ulang rincian
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <SplitModalSkeleton label="Memuat rincian pengajuan & kandidat reviewer" />
          ) : error && !detail ? null : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Kolom Kiri: Rincian Proposal (5 Cols) */}
              <div className="lg:col-span-5 space-y-4">
                {/* Card Info Pengajuan */}
                <div className="rounded-[18px] border border-slate-900/[0.08] bg-white p-4 space-y-3.5 shadow-none">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-900/[0.06] pb-2.5">
                    <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                      Informasi Proposal {stage}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${
                        detail?.status_pemeriksaan_berkas === 'OK_LENGKAP'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-blue-50 text-brand border border-blue-200'
                      }`}
                    >
                      {detail?.status_pemeriksaan_berkas === 'OK_LENGKAP' ? 'ACC Admin' : 'Menunggu Admin'}
                    </span>
                  </div>

                  <div>
                    <label className="text-[11px] text-muted block mb-0.5">Judul Penelitian</label>
                    <p className="text-xs font-bold text-ink leading-snug">
                      {detail?.versi_topik?.judul_penelitian || 'Judul belum diisi'}
                    </p>
                  </div>

                  {detail?.versi_topik?.objek_penelitian && (
                    <div>
                      <label className="text-[11px] text-muted block mb-0.5">Instansi / Objek</label>
                      <div className="flex items-center gap-1.5 text-xs font-medium text-secondary">
                        <IconMapPin className="size-3.5 text-muted shrink-0" />
                        <span>{detail.versi_topik.objek_penelitian}</span>
                      </div>
                    </div>
                  )}

                  {detail?.topik_penelitian?.tema_penelitian?.nama_tema && (
                    <div>
                      <label className="text-[11px] text-muted block mb-0.5">Tema Penelitian</label>
                      <p className="text-xs text-secondary font-medium">
                        {detail.topik_penelitian.tema_penelitian.nama_tema}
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
                      <span className="text-[10px] text-muted">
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
                    {proposalDoc && (
                      <span className="text-[11px] font-mono text-muted">
                        v{proposalDoc.nomor_versi || 1}
                      </span>
                    )}
                  </div>

                  {proposalDoc?.dokumen ? (
                    <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-900/[0.06] bg-slate-50/70">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="size-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                          <IconDocumentText className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-ink truncate">
                            {proposalDoc.dokumen.nama_file_asli}
                          </p>
                          <p className="text-[10px] text-muted font-mono">
                            {formatBytes(proposalDoc.dokumen.ukuran_bytes)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleDownloadProposal}
                        disabled={downloading}
                        className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-900/10 px-2.5 py-1 text-xs font-semibold text-secondary hover:text-ink hover:bg-slate-100 transition-colors shadow-none cursor-pointer shrink-0 disabled:opacity-50"
                        title="Unduh Berkas Proposal PDF"
                      >
                        {downloading ? (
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

              {/* Kolom Kanan: Penugasan Reviewer (7 Cols) */}
              <div className="lg:col-span-7 space-y-4">
                {/* 1. Reviewer Aktif Saat Ini */}
                <div className="rounded-[18px] border border-slate-900/[0.08] bg-white p-4 space-y-3.5 shadow-none">
                  <div className="flex items-center justify-between border-b border-slate-900/[0.06] pb-2.5">
                    <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                      Reviewer Aktif Ditugaskan
                    </span>
                    <span className="text-xs font-mono font-bold text-brand">
                      {activeAssignments.length} Reviewer Aktif
                    </span>
                  </div>

                  {activeAssignments.length === 0 ? (
                    <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 flex items-start gap-2.5">
                      <IconExclamationTriangle className="size-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Belum Ada Reviewer</p>
                        <p className="text-[11px] text-amber-800 mt-0.5">
                          Proposal ini belum memiliki dosen penelaah. Pilih dosen reviewer pada form di bawah ini.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {activeAssignments.map((assignment) => {
                        const dosen = assignment.dosen;
                        return (
                          <div
                            key={assignment.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl border border-slate-900/[0.08] bg-white shadow-none"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="size-8 rounded-full bg-brand/10 text-brand font-bold text-xs flex items-center justify-center shrink-0">
                                {getAssignmentInitials(dosen?.nama_lengkap)}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-ink truncate">
                                  {dosen?.nama_lengkap}
                                </p>
                                <p className="text-[10px] text-muted font-mono">
                                  Kode Dosen: {dosen?.kode_dosen || '-'} • Ditugaskan:{' '}
                                  {formatDateTime(assignment.created_at)}
                                </p>
                                {assignment.riwayat_review?.length > 0 && (
                                  <div className="mt-1 flex flex-wrap gap-1.5">
                                    {assignment.riwayat_review.map((rev) => (
                                      <span
                                        key={rev.id}
                                        className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                          rev.hasil_review === 'LAYAK'
                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            : rev.hasil_review === 'TIDAK_LAYAK'
                                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                                        }`}
                                      >
                                        Putaran {rev.putaran_ke}: {rev.hasil_review}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* 2. Form Tambah / Tetapkan Reviewer Baru atau Notice Terkunci */}
                {isLocked ? (
                  <div className="rounded-[18px] border border-amber-200/80 bg-amber-50/70 p-4 space-y-1.5 shadow-none">
                    <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                      <IconExclamationTriangle className="size-4 shrink-0 text-amber-600" />
                      <span>Penugasan Reviewer Dikunci</span>
                    </div>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      {detail?.pembimbing
                        ? 'Dosen Pembimbing resmi sudah ditetapkan untuk pengajuan ini. Penugasan reviewer baru maupun pergantian reviewer telah dikunci sesuai ketentuan akademik.'
                        : 'Status pengajuan saat ini tidak memenuhi syarat untuk penugasan reviewer baru.'}
                    </p>
                  </div>
                ) : (
                  <ReviewerDraftEditor
                    key={detail.id}
                    detail={detail}
                    candidates={candidates}
                    unavailable={candidatesUnavailable || publishing}
                    stage={stage}
                    modalRef={modalRef}
                    onBusyChange={publication.setMutationBusy}
                    onSaved={(draf_reviewer) => {
                      const updated = { ...detail, draf_reviewer };
                      setDetail(updated);
                      publication.clearFeedback();
                      onDraftSaved(updated);
                    }}
                  />
                )}
                {requiresReason && (
                  <AssignmentPublicationReason label="Reviewer" publication={publication}
                    placeholder="Tuliskan alasan pergantian atau pengakhiran penugasan" />
                )}

                {/* 3. Riwayat Penugasan (Histori Nonaktif) */}
                {inactiveAssignments.length > 0 && (
                  <div className="rounded-[18px] border border-slate-900/[0.08] bg-white p-4 space-y-2.5 shadow-none">
                    <div className="border-b border-slate-900/[0.06] pb-2">
                      <span className="text-[11px] font-bold text-muted uppercase tracking-wider">
                        Riwayat Penugasan Sebelumnya
                      </span>
                    </div>

                    <div className="space-y-2">
                      {inactiveAssignments.map((histori) => (
                        <div
                          key={histori.id}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-900/[0.05] text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between text-muted text-[11px]">
                            <span className="font-semibold text-secondary">
                              {histori.dosen?.nama_lengkap}
                            </span>
                            <span className="font-mono">
                              Nonaktif: {formatDateTime(histori.berakhir_at)}
                            </span>
                          </div>
                          {histori.alasan_perubahan && (
                            <p className="text-[11px] text-muted italic">
                              Alasan: &ldquo;{histori.alasan_perubahan}&rdquo;
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <AssignmentPublicationFooter label="Reviewer" assigned={activeAssignments.length > 0} canAssign={!isLocked}
          status={activeAssignments.length ? `${activeAssignments.length} Reviewer aktif` : 'Belum ada Reviewer aktif'}
          publication={publication} onClose={closeModal} />
      </div>
    </div>
  );
}

