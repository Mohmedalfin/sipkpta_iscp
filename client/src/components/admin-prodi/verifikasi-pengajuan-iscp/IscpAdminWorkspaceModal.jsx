import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import ModalHeader from '../../common/ModalHeader.jsx';
import {
  IconAcademicCap,
  IconArrowDownTray,
  IconCheckCircle,
  IconClipboardCheck,
  IconClose,
  IconDocumentText,
  IconExclamationTriangle,
  IconEye,
  IconSpinner,
  IconUser,
} from '../../common/Icons.jsx';
import {
  adminPengajuanIscpErrorMessage,
  decideAdminIscpApplication,
  downloadAdminIscpDocumentFile,
  examineAdminIscpCategory,
  fetchAdminIscpDetail,
} from '../../../services/adminPengajuanIscp.js';
import { useToast } from '../../../context/ToastContext.jsx';
import IscpAdminDecisionDialog from './IscpAdminDecisionDialog.jsx';

const PdfPreview = lazy(() => import('../../common/PdfPreview.jsx'));

function formatSimpleDate(isoString) {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '-';
    return (
      new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      }).format(d) + ' WIB'
    );
  } catch {
    return '-';
  }
}

function formatBytes(bytes) {
  if (!bytes || Number.isNaN(bytes)) return '-';
  const mb = Number(bytes) / (1024 * 1024);
  return `${mb.toFixed(2)} MB`;
}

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
export default function IscpAdminWorkspaceModal({
  open,
  pengajuanId,
  onClose,
  onStatusUpdated,
}) {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const detailRequest = useRef(null);

  // Berkas yang sedang aktif dipratinjau
  const [selectedDocId, setSelectedDocId] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  // Status Review Berkas per Dokumen
  const [fileReviews, setFileReviews] = useState({});
  const [savingCategory, setSavingCategory] = useState(null);

  // Nilai Form
  const [nilaiStatus, setNilaiStatus] = useState('OK_LENGKAP');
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
      const data = await fetchAdminIscpDetail(pengajuanId, { signal });
      if (signal.aborted) return;
      setDetail(data);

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
      if (!signal.aborted) setError(adminPengajuanIscpErrorMessage(err));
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

  // Efek memuat file PDF untuk preview
  useEffect(() => {
    setPreviewUrl(null);
    if (!open || !pengajuanId || !selectedDocId) return;

    const request = new AbortController();
    const { signal } = request;
    let objectUrl;
    setPreviewLoading(true);
    setPreviewError('');

    downloadAdminIscpDocumentFile(pengajuanId, selectedDocId, { signal })
      .then((blob) => {
        if (signal.aborted) return;
        objectUrl = window.URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      })
      .catch(() => {
        if (signal.aborted) return;
        setPreviewError('Gagal memuat pratinjau dokumen PDF.');
      })
      .finally(() => {
        if (!signal.aborted) setPreviewLoading(false);
      });

    return () => {
      request.abort();
      if (objectUrl) window.URL.revokeObjectURL(objectUrl);
    };
  }, [open, pengajuanId, selectedDocId]);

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
    if (!detail) return;

    const docs = detail.dokumen_pengajuan || [];
    const dokumenPayload = docs.map((doc) => {
      const rev = fileReviews[doc.id] || {};
      const status = rev.status === 'BELUM_DIPERIKSA' ? 'OK_LENGKAP' : rev.status;
      return {
        id: doc.id,
        status: status === 'BELUM_OK' ? 'BELUM_OK' : 'OK_LENGKAP',
        catatan: status === 'BELUM_OK' ? rev.catatan?.trim() || 'Perlu perbaikan berkas.' : undefined,
      };
    });

    const anyRejected = dokumenPayload.some((d) => d.status === 'BELUM_OK');
    const categoryStatus = anyRejected ? 'BELUM_OK' : 'OK_LENGKAP';

    setSavingCategory('BERKAS');
    try {
      await examineAdminIscpCategory(detail.id, 'BERKAS', {
        expected_snapshot: detail.snapshot,
        status: categoryStatus,
        catatan: anyRejected ? 'Terdapat berkas persyaratan yang perlu diperbaiki.' : null,
        dokumen: dokumenPayload,
      });

      toast.success('Hasil pemeriksaan berkas berhasil disimpan.');
      await loadDetail();
      if (onStatusUpdated) onStatusUpdated();
    } catch (err) {
      toast.error(adminPengajuanIscpErrorMessage(err));
      if (err?.response?.data?.error?.code === 'STALE_SNAPSHOT') {
        loadDetail();
      }
    } finally {
      setSavingCategory(null);
    }
  };

  // Handler Simpan Pemeriksaan Nilai
  const handleSaveAcademicReview = async () => {
    if (!detail) return;

    if (nilaiStatus === 'BELUM_OK' && !nilaiNote.trim()) {
      toast.error('Catatan alasan perbaikan nilai wajib diisi.');
      return;
    }

    setSavingCategory('NILAI');
    try {
      await examineAdminIscpCategory(detail.id, 'NILAI', {
        expected_snapshot: detail.snapshot,
        status: nilaiStatus,
        catatan: nilaiStatus === 'BELUM_OK' ? nilaiNote.trim() : null,
      });

      toast.success('Hasil pemeriksaan nilai akademik berhasil disimpan.');
      await loadDetail();
      if (onStatusUpdated) onStatusUpdated();
    } catch (err) {
      toast.error(adminPengajuanIscpErrorMessage(err));
      if (err?.response?.data?.error?.code === 'STALE_SNAPSHOT') {
        loadDetail();
      }
    } finally {
      setSavingCategory(null);
    }
  };

  // Handler Konfirmasi Keputusan (ACC / TIDAK_ACC)
  const handleConfirmDecision = async ({ type, catatan }) => {
    if (!detail) return;

    setDecisionDialog((prev) => ({ ...prev, loading: true }));
    try {
      await decideAdminIscpApplication(detail.id, {
        expected_snapshot: detail.snapshot,
        status: type,
        catatan,
      });

      toast.success(
        type === 'ACC'
          ? 'Pengajuan ISCP berhasil disetujui secara administratif (ACC).'
          : 'Pengajuan ISCP telah ditolak secara administratif.'
      );
      setDecisionDialog({ open: false, type: 'ACC', loading: false });
      if (onStatusUpdated) onStatusUpdated();
      onClose();
    } catch (err) {
      toast.error(adminPengajuanIscpErrorMessage(err));
      setDecisionDialog((prev) => ({ ...prev, loading: false }));
      if (err?.response?.data?.error?.code === 'STALE_SNAPSHOT') {
        loadDetail();
      }
    }
  };

  if (!open) return null;

  const isPending = detail?.status_pengajuan === 'DIAJUKAN';
  const isBerkasOk = detail?.status_pemeriksaan_berkas === 'OK_LENGKAP';
  const isNilaiOk = detail?.status_pemeriksaan_akademik === 'OK_LENGKAP';
  const canAcc = isPending && isBerkasOk && isNilaiOk;
  const docs = detail?.dokumen_pengajuan || [];
  const activeDoc = docs.find((d) => d.id === selectedDocId) || docs[0];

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
              ? `Pemeriksaan ISCP — ${detail.mahasiswa?.nama_lengkap} (${detail.mahasiswa?.nim})`
              : 'Memeriksa Pengajuan ISCP'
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
            <span>Memuat data pengajuan ISCP mahasiswa...</span>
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
          <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
            {/* SISI KIRI: Formulir Pemeriksaan Berkas & Nilai */}
            <div className="w-full md:w-1/2 h-full overflow-y-auto p-5 sm:p-6 space-y-5 border-r border-slate-900/[0.08]">
              {/* Kartu Profil Mahasiswa & KP Prasyarat */}
              <section className="rounded-xl border border-line bg-subtle/30 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-ink">
                    {detail.mahasiswa?.nama_lengkap} / {detail.mahasiswa?.nim}
                  </span>
                  <span className="rounded bg-brand/10 text-brand px-2 py-0.5 text-[10px] font-bold">
                    {detail.pilihan_topik === 'LANJUT' ? 'LANJUT KP' : 'TOPIK BARU'}
                  </span>
                </div>
                <p className="text-secondary leading-relaxed">
                  <strong>Usulan Judul:</strong> {detail.versi_topik?.judul_penelitian}
                </p>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted text-[11px] pt-1 border-t border-line/60">
                  <span>
                    Prasyarat KP:{' '}
                    <strong className="text-emerald-700">Telah Selesai (ACC)</strong>
                  </span>
                  <span>
                    Data Diri:{' '}
                    <strong className="text-emerald-700">Terverifikasi</strong>
                  </span>
                </div>
              </section>

              {/* Seksi 1: Pemeriksaan Berkas Dokumen */}
              <section className="space-y-3">
                <div className="flex items-center justify-between border-b border-line pb-2">
                  <div className="flex items-center gap-2">
                    <IconDocumentText className="size-4.5 text-brand" />
                    <h3 className="text-xs font-bold text-ink uppercase tracking-wider">
                      Pemeriksaan Dokumen Persyaratan
                    </h3>
                  </div>
                  <span className="text-[11px] text-muted">{docs.length} Berkas</span>
                </div>

                <div className="space-y-3">
                  {docs.map((doc) => {
                    const isSelected = doc.id === selectedDocId;
                    const rev = fileReviews[doc.id] || { status: 'OK_LENGKAP', catatan: '' };

                    return (
                      <div
                        key={doc.id}
                        className={`rounded-xl border p-3.5 transition-all text-xs space-y-2.5 ${
                          isSelected
                            ? 'border-brand bg-brand/5 shadow-2xs'
                            : 'border-line bg-white'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <button
                              type="button"
                              onClick={() => setSelectedDocId(doc.id)}
                              className="font-bold text-ink text-left hover:text-brand hover:underline transition-colors cursor-pointer"
                            >
                              {doc.persyaratan_pengajuan?.jenis_dokumen?.nama_jenis ||
                                'Dokumen Persyaratan'}
                            </button>
                            <p className="text-[11px] text-muted truncate max-w-xs mt-0.5">
                              {doc.dokumen?.nama_file_asli} ({formatBytes(doc.dokumen?.ukuran_bytes)}) • v{doc.nomor_versi}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedDocId(doc.id)}
                            className="inline-flex items-center gap-1 rounded bg-white border border-line px-2 py-1 text-[11px] font-semibold text-secondary hover:bg-subtle transition-colors shrink-0 cursor-pointer"
                          >
                            <IconEye className="size-3" />
                            <span>Lihat PDF</span>
                          </button>
                        </div>

                        {/* Status Check Radio */}
                        <div className="flex items-center gap-4 pt-1 border-t border-line/60">
                          <label className="flex items-center gap-1.5 cursor-pointer font-medium text-emerald-800">
                            <input
                              type="radio"
                              name={`doc-status-${doc.id}`}
                              checked={rev.status === 'OK_LENGKAP'}
                              onChange={() => handleDocStatusChange(doc.id, 'OK_LENGKAP')}
                              disabled={savingCategory === 'BERKAS' || !isPending}
                              className="size-3.5 text-emerald-600 focus:ring-emerald-500"
                            />
                            <span>OK Lengkap</span>
                          </label>

                          <label className="flex items-center gap-1.5 cursor-pointer font-medium text-amber-900">
                            <input
                              type="radio"
                              name={`doc-status-${doc.id}`}
                              checked={rev.status === 'BELUM_OK'}
                              onChange={() => handleDocStatusChange(doc.id, 'BELUM_OK')}
                              disabled={savingCategory === 'BERKAS' || !isPending}
                              className="size-3.5 text-amber-600 focus:ring-amber-500"
                            />
                            <span>Perlu Revisi</span>
                          </label>
                        </div>

                        {/* Catatan jika BELUM_OK */}
                        {rev.status === 'BELUM_OK' && (
                          <div>
                            <label className="block text-[11px] font-semibold text-amber-950 mb-1">
                              Alasan / Catatan Perbaikan <span className="text-danger">*</span>
                            </label>
                            <input
                              type="text"
                              value={rev.catatan}
                              onChange={(e) => handleDocNoteChange(doc.id, e.target.value)}
                              disabled={savingCategory === 'BERKAS' || !isPending}
                              placeholder="Contoh: Tanda tangan basah pembimbing belum ada..."
                              className="w-full rounded border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-hidden"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {isPending && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={savingCategory === 'BERKAS'}
                      onClick={handleSaveFileReviews}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-brand/90 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {savingCategory === 'BERKAS' ? (
                        <>
                          <IconSpinner className="size-3.5 animate-spin text-white" />
                          <span>Menyimpan Hasil Berkas...</span>
                        </>
                      ) : (
                        <span>Simpan Hasil Berkas</span>
                      )}
                    </button>
                  </div>
                )}
              </section>

              {/* Seksi 2: Pemeriksaan Nilai & Prasyarat Akademik */}
              <section className="space-y-3 pt-3 border-t border-slate-900/[0.08]">
                <div className="flex items-center gap-2 border-b border-line pb-2">
                  <IconAcademicCap className="size-4.5 text-brand" />
                  <h3 className="text-xs font-bold text-ink uppercase tracking-wider">
                    Pemeriksaan Data Akademik & Nilai
                  </h3>
                </div>

                <div className="rounded-xl border border-line bg-subtle/20 p-4 text-xs space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-muted block text-[11px]">IPK Mahasiswa:</span>
                      <strong className="text-ink text-sm font-mono">
                        {detail.ipk_saat_pengajuan ?? '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-muted block text-[11px]">SKS Kumulatif Lulus:</span>
                      <strong className="text-ink text-sm font-mono">
                        {detail.jumlah_sks_saat_pengajuan ?? '-'} SKS
                      </strong>
                    </div>
                  </div>

                  <div>
                    <span className="text-muted block text-[11px]">Status Nilai D / E:</span>
                    <strong className="text-ink">
                      {detail.memiliki_nilai_de
                        ? `Ada Nilai D/E: ${detail.daftar_mk_nilai_de || '-'}`
                        : 'Tidak Ada (Bersih)'}
                    </strong>
                  </div>

                  {isPending && (
                    <div className="space-y-2 pt-2 border-t border-line/60">
                      <span className="block font-semibold text-ink text-xs">
                        Tentukan Status Kelayakan Nilai:
                      </span>
                      <div className="flex items-center gap-4">
                        <label className="flex items-center gap-1.5 cursor-pointer font-medium text-emerald-800">
                          <input
                            type="radio"
                            name="nilai-status"
                            checked={nilaiStatus === 'OK_LENGKAP'}
                            onChange={() => setNilaiStatus('OK_LENGKAP')}
                            className="size-3.5 text-emerald-600"
                          />
                          <span>Nilai Memenuhi Syarat (OK)</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer font-medium text-amber-900">
                          <input
                            type="radio"
                            name="nilai-status"
                            checked={nilaiStatus === 'BELUM_OK'}
                            onChange={() => setNilaiStatus('BELUM_OK')}
                            className="size-3.5 text-amber-600"
                          />
                          <span>Perlu Koreksi Nilai</span>
                        </label>
                      </div>

                      {nilaiStatus === 'BELUM_OK' && (
                        <div>
                          <label className="block text-[11px] font-semibold text-amber-950 mb-1">
                            Catatan Koreksi Nilai <span className="text-danger">*</span>
                          </label>
                          <input
                            type="text"
                            value={nilaiNote}
                            onChange={(e) => setNilaiNote(e.target.value)}
                            placeholder="Contoh: SKS pada transkrip belum mencapai batas minimal..."
                            className="w-full rounded border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-hidden"
                          />
                        </div>
                      )}

                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          disabled={savingCategory === 'NILAI'}
                          onClick={handleSaveAcademicReview}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-brand/90 transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {savingCategory === 'NILAI' ? (
                            <>
                              <IconSpinner className="size-3.5 animate-spin text-white" />
                              <span>Menyimpan Nilai...</span>
                            </>
                          ) : (
                            <span>Simpan Hasil Nilai</span>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* SISI KANAN: Pratinjau PDF Dokumen */}
            <div className="w-full md:w-1/2 h-full flex flex-col bg-slate-100">
              <div className="p-3 border-b border-line bg-white flex items-center justify-between text-xs">
                <span className="font-bold text-ink truncate max-w-sm">
                  {activeDoc?.dokumen?.nama_file_asli || 'Dokumen PDF'}
                </span>
                {previewUrl && (
                  <a
                    href={previewUrl}
                    download={activeDoc?.dokumen?.nama_file_asli || 'Dokumen.pdf'}
                    className="inline-flex items-center gap-1 text-brand font-semibold hover:underline"
                  >
                    <IconArrowDownTray className="size-3.5" />
                    <span>Unduh PDF</span>
                  </a>
                )}
              </div>

              <div className="flex-1 overflow-hidden relative">
                {previewLoading ? (
                  <div className="h-full flex flex-col items-center justify-center gap-2 text-secondary text-xs">
                    <IconSpinner className="size-6 animate-spin text-brand" />
                    <span>Memuat pratinjau dokumen...</span>
                  </div>
                ) : previewError ? (
                  <div className="h-full flex flex-col items-center justify-center p-6 gap-2 text-center text-xs text-secondary">
                    <p className="font-semibold text-danger">{previewError}</p>
                    <p className="text-muted text-[11px]">
                      Gunakan tombol Unduh di atas untuk melihat berkas secara lokal.
                    </p>
                  </div>
                ) : previewUrl ? (
                  <Suspense
                    fallback={
                      <div className="h-full flex items-center justify-center">
                        <IconSpinner className="size-6 animate-spin text-brand" />
                      </div>
                    }
                  >
                    <PdfPreview fileUrl={previewUrl} />
                  </Suspense>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-muted">
                    Pilih dokumen di sebelah kiri untuk melihat pratinjau.
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {/* Action Footer */}
        {detail && (
          <div className="p-4 border-t border-slate-900/[0.08] bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-secondary">
              Status Berkas: <strong className="text-ink">{detail.status_pemeriksaan_berkas}</strong> • Nilai: <strong className="text-ink">{detail.status_pemeriksaan_akademik}</strong>
            </div>

            <div className="flex items-center gap-2">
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
                    onClick={() => setDecisionDialog({ open: true, type: 'TIDAK_ACC', loading: false })}
                    className="rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-danger hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    Tolak Administratif
                  </button>

                  <button
                    type="button"
                    disabled={!canAcc}
                    onClick={() => setDecisionDialog({ open: true, type: 'ACC', loading: false })}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-2xs hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    title={
                      canAcc
                        ? 'Setujui Pengajuan ISCP'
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
      <IscpAdminDecisionDialog
        open={decisionDialog.open}
        type={decisionDialog.type}
        loading={decisionDialog.loading}
        onClose={() => setDecisionDialog({ open: false, type: 'ACC', loading: false })}
        onConfirm={handleConfirmDecision}
      />
    </div>
  );
}
