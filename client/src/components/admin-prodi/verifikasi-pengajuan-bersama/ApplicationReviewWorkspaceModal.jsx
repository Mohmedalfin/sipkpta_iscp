import { useEffect, useRef, useState } from 'react';
import ModalHeader from '../../common/ModalHeader.jsx';
import {
  IconCheckCircle,
  IconSpinner,
} from '../../common/Icons.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import ApplicationReviewDecisionDialog from './ApplicationReviewDecisionDialog.jsx';

import DocumentReviewPanel from './DocumentReviewPanel.jsx';
import AcademicReviewPanel from './AcademicReviewPanel.jsx';
import ApplicationReviewPdfPanel from './ApplicationReviewPdfPanel.jsx';
import { buildDocumentReview, getReviewAvailability } from './applicationReview.js';

/**
 * Modal Workspace Pemeriksaan Pengajuan ISCP Mahasiswa (Admin Prodi)
 * Desain Minimalis, Terfokus, dan Responsif
 * 
 * @param {object} props
 * @param {boolean} props.open - Status modal buka/tutup
 * @param {number|string|null} props.pengajuanId - ID pengajuan yang diperiksa
 * @param {Function} props.onClose - Handler menutup modal
 * @param {Function} props.onStatusUpdated - Callback setelah perubahan status berhasil
 */
export default function ApplicationReviewWorkspaceModal({
  open,
  stage,
  prerequisiteStage,
  api,
  pengajuanId,
  onClose,
  onStatusUpdated,
  onDetailLoaded,
}) {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const detailRequest = useRef(null);

  // Berkas yang sedang aktif dipratinjau
  const [selectedDocId, setSelectedDocId] = useState(null);
  const previewPanelRef = useRef(null);

  // Status Review Berkas per Dokumen
  const [fileReviews, setFileReviews] = useState({});
  const [savingCategory, setSavingCategory] = useState(null);

  // Nilai Form
  const [nilaiStatus, setNilaiStatus] = useState(stage === 'TA' ? '' : 'OK_LENGKAP');
  const [nilaiNote, setNilaiNote] = useState('');

  // Decision Dialog State
  const [decisionDialog, setDecisionDialog] = useState({
    open: false,
    type: 'ACC',
    loading: false,
  });

  // Memuat Detail Pengajuan
  const loadDetail = async () => {
    if (!open || !pengajuanId) return;
    detailRequest.current?.abort();
    const request = new AbortController();
    detailRequest.current = request;
    const { signal } = request;
    setLoading(true);
    setError('');
    try {
      const data = await api.detail(pengajuanId, { signal });
      if (signal.aborted) return;
      setDetail(data);
      onDetailLoaded?.(data);

      // Inisialisasi state review berkas
      const initialFileReviews = {};
      const docs = data.dokumen_pengajuan || [];
      docs.forEach((doc) => {
        initialFileReviews[doc.id] = {
          status: doc.status_pemeriksaan || 'BELUM_DIPERIKSA',
          catatan: doc.catatan_pemeriksaan || '',
        };
      });
      setFileReviews(initialFileReviews);

      // Inisialisasi berkas yang dipilih untuk preview
      setSelectedDocId((id) => docs.some((doc) => doc.id === id) ? id : docs[0]?.id ?? null);
    } catch (err) {
      if (!signal.aborted) setError(api.errorMessage(err));
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    setDetail(null);
    setSelectedDocId(null);
    loadDetail();
    return () => detailRequest.current?.abort();
  }, [open, pengajuanId]);

  function selectDocument(id) {
    setSelectedDocId(id);
    if (window.matchMedia('(max-width: 767px)').matches) previewPanelRef.current?.scrollIntoView({ block: 'start' });
  }

  // Handler Ganti Status Review Dokumen
  const handleDocStatusChange = (docId, newStatus) => {
    setFileReviews((prev) => ({
      ...prev,
      [docId]: {
        ...prev[docId],
        status: newStatus,
        catatan: newStatus === 'OK_LENGKAP' ? '' : prev[docId]?.catatan || '',
      },
    }));
  };

  const handleDocNoteChange = (docId, note) => {
    setFileReviews((prev) => ({
      ...prev,
      [docId]: {
        ...prev[docId],
        catatan: note,
      },
    }));
  };

  // Handler Simpan Pemeriksaan Berkas
  const handleSaveFileReviews = async () => {
    if (!canReviewFiles || busy) return;

    const review = buildDocumentReview(docs, fileReviews, { explicit: stage === 'TA' });
    if (review.error) {
      toast.error(review.error);
      return;
    }

    setSavingCategory('BERKAS');
    try {
      await api.examine(detail.id, 'BERKAS', {
        expected_snapshot: detail.snapshot,
        ...review.payload,
      });

      toast.success('Hasil pemeriksaan berkas berhasil disimpan.');
      await loadDetail();
      if (onStatusUpdated) onStatusUpdated();
    } catch (err) {
      toast.error(api.errorMessage(err));
      if (err?.response?.data?.error?.code === 'STALE_SNAPSHOT') {
        loadDetail();
      }
    } finally {
      setSavingCategory(null);
    }
  };

  // Handler Simpan Pemeriksaan Nilai
  const handleSaveAcademicReview = async () => {
    if (!canReviewGrades || busy) return;

    if (!nilaiStatus) {
      toast.error('Pilih hasil pemeriksaan nilai terlebih dahulu.');
      return;
    }

    if (nilaiStatus === 'BELUM_OK' && !nilaiNote.trim()) {
      toast.error('Catatan alasan perbaikan nilai wajib diisi.');
      return;
    }

    setSavingCategory('NILAI');
    try {
      await api.examine(detail.id, 'NILAI', {
        expected_snapshot: detail.snapshot,
        status: nilaiStatus,
        catatan: nilaiStatus === 'BELUM_OK' ? nilaiNote.trim() : null,
      });

      toast.success('Hasil pemeriksaan nilai akademik berhasil disimpan.');
      await loadDetail();
      if (onStatusUpdated) onStatusUpdated();
    } catch (err) {
      toast.error(api.errorMessage(err));
      if (err?.response?.data?.error?.code === 'STALE_SNAPSHOT') {
        loadDetail();
      }
    } finally {
      setSavingCategory(null);
    }
  };

  // Handler Konfirmasi Keputusan (ACC / TIDAK_ACC)
  const handleConfirmDecision = async ({ type, catatan }) => {
    if (!isPending || busy || (type === 'ACC' && !canAcc)) return;

    setDecisionDialog((prev) => ({ ...prev, loading: true }));
    try {
      await api.decide(detail.id, {
        expected_snapshot: detail.snapshot,
        status: type,
        catatan,
      });

      toast.success(
        type === 'ACC'
          ? `Pengajuan ${stage} berhasil disetujui secara administratif (ACC).`
          : `Pengajuan ${stage} telah ditolak secara administratif.`
      );
      setDecisionDialog({ open: false, type: 'ACC', loading: false });
      if (onStatusUpdated) onStatusUpdated();
      onClose();
    } catch (err) {
      toast.error(api.errorMessage(err));
      if (err?.response?.data?.error?.code === 'STALE_SNAPSHOT') {
        setDecisionDialog({ open: false, type: 'ACC', loading: false });
        await loadDetail();
      } else {
        setDecisionDialog((prev) => ({ ...prev, loading: false }));
      }
    }
  };

  if (!open) return null;

  const { isPending, canReviewFiles, canReviewGrades, canAcc, dataVerified, docs } = getReviewAvailability(detail, stage);
  const busy = loading || Boolean(savingCategory || decisionDialog.loading);
  const activeDoc = docs.find((doc) => doc.id === selectedDocId) ?? docs[0];
  const uploadedRequirements = new Set(docs.map((doc) => doc.persyaratan_pengajuan_id));
  const missingDocuments = stage === 'TA' ? (detail?.requirements ?? [])
    .filter((rule) => rule.is_wajib && !uploadedRequirements.has(rule.id)) : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-6xl h-[92vh] rounded-[24px] bg-white shadow-2xl overflow-hidden flex flex-col transition-all">
        <ModalHeader
          title={
            detail
              ? `Pemeriksaan ${stage} — ${detail.mahasiswa?.nama_lengkap} (${detail.mahasiswa?.nim})`
              : `Memeriksa Pengajuan ${stage}`
          }
          titleId="workspace-modal-title"
          subtitle={
            detail
              ? `Jalur: ${detail.pilihan_topik} • Status: ${detail.status_pengajuan}`
              : 'Verifikasi Administratif Program Studi'
          }
          onClose={onClose}
        />

        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-secondary text-xs">
            <IconSpinner className="size-8 animate-spin text-brand" />
            <span>Memuat data pengajuan {stage} mahasiswa...</span>
          </div>
        ) : error ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 gap-3 text-center">
            <p className="text-sm font-bold text-danger">{error}</p>
            <button
              type="button"
              onClick={loadDetail}
              className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white"
            >
              Coba Lagi
            </button>
          </div>
        ) : detail ? (
          <div className="min-h-0 flex-1 overflow-y-auto md:flex md:overflow-hidden">
            {/* SISI KIRI: Formulir Pemeriksaan Berkas & Nilai */}
            <div className="w-full md:w-1/2 md:h-full md:overflow-y-auto p-5 sm:p-6 space-y-5 border-r border-slate-900/[0.08]">
              {/* Kartu Profil Mahasiswa & KP Prasyarat */}
              <section className="rounded-xl border border-line bg-subtle/30 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-ink">
                    {detail.mahasiswa?.nama_lengkap} / {detail.mahasiswa?.nim}
                  </span>
                  <span className="rounded bg-brand/10 text-brand px-2 py-0.5 text-[10px] font-bold">
                    {detail.pilihan_topik === 'LANJUT' ? `LANJUT ${prerequisiteStage}` : 'TOPIK BARU'}
                  </span>
                </div>
                <p className="text-secondary leading-relaxed">
                  <strong>Usulan Judul:</strong> {detail.versi_topik?.judul_penelitian}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted text-[11px] pt-1 border-t border-line/60">
                  <span>
                    Prasyarat {prerequisiteStage}:{' '}
                    {detail.prasyarat?.penyelesaian?.id && detail.prasyarat.status_pengerjaan === 'SELESAI'
                      ? <strong className="text-emerald-700">Telah Selesai (ACC)</strong>
                      : <strong className="text-danger">Belum Terpenuhi</strong>}
                  </span>
                  <span>
                    Data Diri:{' '}
                    {dataVerified ? <strong className="text-emerald-700">Terverifikasi</strong>
                      : <strong className="text-danger">Belum Terverifikasi</strong>}
                  </span>
                </div>
              </section>

              <DocumentReviewPanel
                docs={docs}
                selectedDocId={activeDoc?.id}
                missingDocuments={missingDocuments}
                fileReviews={fileReviews}
                canReview={canReviewFiles}
                busy={busy}
                saving={savingCategory === 'BERKAS'}
                onSelect={selectDocument}
                onStatusChange={handleDocStatusChange}
                onNoteChange={handleDocNoteChange}
                onSave={handleSaveFileReviews}
              />

              <AcademicReviewPanel
                detail={detail}
                canReview={canReviewGrades}
                busy={busy}
                saving={savingCategory === 'NILAI'}
                status={nilaiStatus}
                note={nilaiNote}
                onStatusChange={setNilaiStatus}
                onNoteChange={setNilaiNote}
                onSave={handleSaveAcademicReview}
              />
            </div>

            <ApplicationReviewPdfPanel
              key={activeDoc?.id}
              pengajuanId={pengajuanId}
              activeDoc={activeDoc}
              downloadDocument={api.downloadDocument}
              panelRef={previewPanelRef}
            />
          </div>
        ) : null}

        {/* Action Footer */}
        {detail && (
          <div className="p-4 border-t border-slate-900/[0.08] bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-secondary">
              Status Berkas: <strong className="text-ink">{detail.status_pemeriksaan_berkas}</strong> • Nilai: <strong className="text-ink">{detail.status_pemeriksaan_akademik}</strong>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-semibold text-secondary hover:bg-subtle transition-colors cursor-pointer"
              >
                Tutup
              </button>

              {isPending && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDecisionDialog({ open: true, type: 'TIDAK_ACC', loading: false })}
                    className="rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-danger hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    Tolak Administratif
                  </button>

                  <button
                    type="button"
                    disabled={!canAcc || busy}
                    onClick={() => setDecisionDialog({ open: true, type: 'ACC', loading: false })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    title={
                      canAcc
                        ? `Setujui Pengajuan ${stage}`
                        : stage === 'TA' && !dataVerified
                          ? 'Data diri mahasiswa harus terverifikasi sebelum ACC'
                          : 'Berkas dan Nilai harus berstatus OK Lengkap sebelum ACC dapat diputuskan'
                    }
                  >
                    <IconCheckCircle className="size-3.5" />
                    <span>Setujui (ACC)</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Dialog Konfirmasi Keputusan */}
      {decisionDialog.open && <ApplicationReviewDecisionDialog
        stage={stage}
        open={decisionDialog.open}
        type={decisionDialog.type}
        loading={decisionDialog.loading}
        onClose={() => setDecisionDialog({ open: false, type: 'ACC', loading: false })}
        onConfirm={handleConfirmDecision}
      />}
    </div>
  );
}
