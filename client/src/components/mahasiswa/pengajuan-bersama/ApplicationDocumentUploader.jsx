import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  IconArrowDownTray,
  IconArrowUpTray,
  IconCheckCircle,
  IconDocumentText,
  IconEye,
  IconInformationCircle,
  IconSpinner,
} from '../../common/Icons.jsx';
import { useToast } from '../../../context/ToastContext.jsx';

const PdfPreview = lazy(() => import('../../common/PdfPreview.jsx'));

/**
 * Format tanggal upload ringkas Indonesia
 */
function formatUploadDate(isoString) {
  if (!isoString) return '';
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    return (
      new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      }).format(date) + ' WIB'
    );
  } catch {
    return '';
  }
}

/**
 * Ekstraksi kode jenis dari berbagai format relasi backend Prisma
 */
function extractDocCode(doc) {
  return (
    doc?.persyaratan_pengajuan?.jenis_dokumen?.kode_jenis ||
    doc?.jenis_dokumen?.kode_jenis ||
    doc?.persyaratan?.jenis_dokumen?.kode_jenis ||
    doc?.kode_jenis ||
    null
  );
}

/**
 * Komponen Pengelola & Pengunggah Berkas Persyaratan ISCP
 * Selaras dengan KpDocumentUploader (layout, badges, visual hierarchy, dan disabled state)
 * 
 * @param {object} props
 * @param {number|string|null} [props.pengajuanId] - ID pengajuan aktif (wajib ada untuk upload)
 * @param {Array} props.requirements - Daftar persyaratan dokumen aktif
 * @param {Array} props.dokumenList - Daftar berkas dokumen pengajuan yang sudah ada
 * @param {Function} props.onUpload - Handler unggah berkas (kodeJenis, file)
 * @param {Function} props.onDownload - Handler unduh berkas (docId, fileName)
 * @param {boolean} [props.editable] - Apakah berkas dapat diunggah/diubah
 * @param {boolean} [props.disabled] - Nonaktifkan interaksi saat simpan/submit
 */
export default function ApplicationDocumentUploader({
  stage = 'ISCP',
  downloadDocument,
  errorMessage,
  pengajuanId = null,
  requirements = [],
  dokumenList = [],
  onUpload,
  onDownload,
  editable = true,
  disabled = false,
}) {
  const toast = useToast();
  const [uploadingKode, setUploadingKode] = useState(null);
  const [localErrors, setLocalErrors] = useState({});
  const fileInputRefs = useRef({});
  const previewRequestRef = useRef(0);
  const previewUrlRef = useRef(null);

  // State Pratinjau PDF Modal
  const [previewState, setPreviewState] = useState({
    isOpen: false,
    title: '',
    url: null,
    loading: false,
    error: null,
  });

  useEffect(() => () => {
    previewRequestRef.current += 1;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  const handleTriggerPicker = (kodeJenis) => {
    if (!pengajuanId) {
      toast.error('Silakan simpan draf formulir terlebih dahulu sebelum mengunggah berkas.');
      return;
    }
    if (uploadingKode || disabled || !editable) return;

    const input = fileInputRefs.current[kodeJenis];
    if (input) {
      input.value = '';
      input.click();
    }
  };

  const handleFileChange = async (req, file) => {
    if (!file) return;

    const kodeJenis = req.jenis_dokumen?.kode_jenis;
    const maxMb = req.jenis_dokumen?.maks_ukuran_mb || 10;
    const maxBytes = maxMb * 1024 * 1024;

    // Validasi format PDF
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setLocalErrors((prev) => ({
        ...prev,
        [kodeJenis]: 'Hanya berkas format PDF (.pdf) yang diperbolehkan.',
      }));
      return;
    }

    // Validasi ukuran
    if (file.size > maxBytes) {
      const fileSizeMb = (file.size / (1024 * 1024)).toFixed(1);
      setLocalErrors((prev) => ({
        ...prev,
        [kodeJenis]: `Ukuran berkas (${fileSizeMb} MB) melebihi batas maksimal ${maxMb} MB.`,
      }));
      return;
    }

    setLocalErrors((prev) => ({ ...prev, [kodeJenis]: null }));
    setUploadingKode(kodeJenis);

    try {
      await onUpload(kodeJenis, file);
    } catch (err) {
      setLocalErrors((prev) => ({
        ...prev,
        [kodeJenis]: errorMessage(err, 'Gagal mengunggah berkas. Silakan coba kembali.'),
      }));
    } finally {
      setUploadingKode(null);
      if (fileInputRefs.current[kodeJenis]) {
        fileInputRefs.current[kodeJenis].value = '';
      }
    }
  };

  const handleOpenPreview = async (doc, title) => {
    if (!pengajuanId || !doc?.id) return;
    const requestId = ++previewRequestRef.current;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;

    setPreviewState({
      isOpen: true,
      title: title || `Dokumen Persyaratan ${stage}`,
      url: null,
      loading: true,
      error: null,
    });

    try {
      const blob = await downloadDocument(pengajuanId, doc.id);
      const pdfBlob = new Blob([blob], { type: 'application/pdf' });
      const objectUrl = URL.createObjectURL(pdfBlob);
      if (requestId !== previewRequestRef.current) {
        URL.revokeObjectURL(objectUrl);
        return;
      }
      previewUrlRef.current = objectUrl;
      setPreviewState((prev) => ({
        ...prev,
        loading: false,
        url: objectUrl,
      }));
    } catch (err) {
      if (requestId !== previewRequestRef.current) return;
      const msg = errorMessage(err, 'Gagal memuat berkas PDF untuk pratinjau.');
      setPreviewState((prev) => ({
        ...prev,
        loading: false,
        error: msg,
      }));
    }
  };

  const handleClosePreview = () => {
    previewRequestRef.current += 1;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setPreviewState({
      isOpen: false,
      title: '',
      url: null,
      loading: false,
      error: null,
    });
  };

  return (
    <section
      aria-labelledby="section-dokumen-heading"
      className="rounded-xl border border-line bg-white p-5 shadow-2xs"
    >
      <div className="flex items-center justify-between border-b border-line pb-3">
        <div className="flex items-center gap-1 sm:gap-2">
          <IconDocumentText className="size-5 shrink-0 text-brand" />
          <h3 id="section-dokumen-heading" className="text-sm font-bold text-ink sm:text-base">
            Dokumen Persyaratan {stage}
          </h3>
        </div>
        <span className="text-xs text-muted">Format PDF{stage === 'ISCP' && ' (Maks. 10 MB)'}</span>
      </div>


      <div className="mt-5 space-y-4 ps-6 sm:ps-7">
        {editable && !pengajuanId && requirements.length > 0 && (
          <p className="text-xs text-secondary">
            Simpan formulir sebagai draf terlebih dahulu untuk mulai mengunggah berkas persyaratan.
          </p>
        )}
        {requirements.length === 0 ? (
          <div className="rounded-lg border border-dashed border-line p-6 text-center text-xs text-secondary">
            Konfigurasi dokumen persyaratan {stage} belum disiapkan untuk periode ini.
          </div>
        ) : (
          requirements.map((req, idx) => {
            const kodeJenis = req.jenis_dokumen?.kode_jenis;
            const namaJenis = req.jenis_dokumen?.nama_jenis || kodeJenis;
            const isWajib = Boolean(req.is_wajib);
            const maxMb = req.jenis_dokumen?.maks_ukuran_mb || 10;

            // Cari berkas terkini yang cocok
            const uploadedDoc =
              dokumenList.find((d) => extractDocCode(d) === kodeJenis && d.is_terkini !== false) ||
              dokumenList.find((d) => extractDocCode(d) === kodeJenis) ||
              null;

            const isUploading = uploadingKode === kodeJenis;
            const errorMsg = localErrors[kodeJenis];
            const nomorVersi =
              uploadedDoc?.nomor_versi ??
              uploadedDoc?.versi_dokumen?.[0]?.nomor_versi ??
              (uploadedDoc ? 1 : null);

            const namaFile = uploadedDoc?.dokumen?.nama_file_asli || null;
            const fileSizeMb = uploadedDoc?.dokumen?.ukuran_bytes
              ? (Number(uploadedDoc.dokumen.ukuran_bytes) / (1024 * 1024)).toFixed(2)
              : null;

            return (
              <div
                key={req.id || kodeJenis || idx}
                className={`rounded-xl border p-4 transition-all sm:p-5 ${
                  uploadedDoc
                    ? 'border-line bg-emerald-50/25 shadow-2xs'
                    : isWajib
                    ? 'border-line bg-white'
                    : 'border-dashed border-line bg-subtle/30'
                }`}
              >
                {/* Hidden File Input */}
                <input
                  ref={(el) => {
                    fileInputRefs.current[kodeJenis] = el;
                  }}
                  type="file"
                  accept=".pdf,application/pdf"
                  disabled={disabled || !pengajuanId || !editable || isUploading}
                  onChange={(e) => handleFileChange(req, e.target.files?.[0])}
                  className="hidden"
                  aria-hidden="true"
                />

                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  {/* Kolom Info Berkas */}
                  <div className="flex items-start gap-3 min-w-0">
                    {uploadedDoc ? (
                      <IconCheckCircle className="mt-0.5 size-5 shrink-0 text-emerald-600" />
                    ) : (
                      <IconDocumentText className="mt-0.5 size-5 shrink-0 text-muted" />
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-ink">
                          {namaJenis}
                        </h4>
                        {isWajib ? (
                          <span className="rounded-md bg-rose-50 px-2 py-0.5 text-xs font-semibold text-danger border border-rose-200">
                            Wajib
                          </span>
                        ) : (
                          <span className="rounded-md bg-subtle px-2 py-0.5 text-xs font-medium text-secondary border border-line">
                            Kondisional
                          </span>
                        )}
                        {uploadedDoc ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800 border border-emerald-200">
                            <IconCheckCircle className="size-3 text-emerald-700" />
                            Terunggah (v{nomorVersi})
                          </span>
                        ) : (
                          <span className="rounded-md bg-subtle px-2 py-0.5 text-xs font-medium text-muted border border-line">
                            Belum Diunggah
                          </span>
                        )}
                      </div>

                      {uploadedDoc ? (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs shadow-2xs">
                            <IconDocumentText className="size-4 shrink-0 text-emerald-600" />
                            <span className="max-w-[200px] truncate font-medium text-ink sm:max-w-xs" title={namaFile || `${namaJenis}.pdf`}>
                              {namaFile || `${namaJenis}.pdf`}
                            </span>
                            {fileSizeMb && (
                              <span className="border-l border-line pl-2 text-[11px] text-muted">
                                {fileSizeMb} MB
                              </span>
                            )}
                          </div>
                          {uploadedDoc.created_at && (
                            <span className="text-[11px] text-muted">
                              Diunggah: {formatUploadDate(uploadedDoc.created_at)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="mt-2 flex items-center gap-3 text-xs text-muted">
                          <span>Format: <strong>PDF</strong></span>
                          <span>•</span>
                          <span>Maks: <strong>{maxMb} MB</strong></span>
                        </div>
                      )}

                      {/* Catatan Pemeriksaan (jika ada catatan admin/reviewer) */}
                      {uploadedDoc?.catatan_pemeriksaan && (
                        <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                          <span className="font-semibold">Catatan Pemeriksa: </span>
                          <span>{uploadedDoc.catatan_pemeriksaan}</span>
                        </div>
                      )}

                      {/* Pesan Error Lokal */}
                      {errorMsg && (
                        <p className="mt-2 text-xs font-semibold text-danger">
                          {errorMsg}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Kolom Tombol Aksi */}
                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
                    {isUploading ? (
                      <span className="inline-flex items-center gap-2 rounded-lg bg-subtle px-3 py-2 text-xs font-medium text-secondary">
                        <IconSpinner className="size-4 animate-spin text-brand" />
                        Mengunggah...
                      </span>
                    ) : uploadedDoc ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenPreview(uploadedDoc, namaJenis)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink shadow-2xs transition hover:bg-subtle focus:outline-hidden cursor-pointer"
                        >
                          <IconEye className="size-3.5 text-secondary" />
                          Pratinjau
                        </button>

                        <button
                          type="button"
                          onClick={() => onDownload(uploadedDoc.id, namaFile || `${namaJenis}.pdf`)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-secondary shadow-2xs transition hover:bg-subtle focus:outline-hidden cursor-pointer"
                          title="Unduh berkas PDF"
                        >
                          <IconArrowDownTray className="size-3.5" />
                          Unduh
                        </button>

                        {editable && (
                          <button
                            type="button"
                            disabled={disabled || !pengajuanId}
                            onClick={() => handleTriggerPicker(kodeJenis)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 shadow-2xs transition hover:bg-emerald-50 focus:outline-hidden disabled:opacity-50 cursor-pointer"
                          >
                            <IconArrowUpTray className="size-3.5 text-emerald-700" />
                            Ganti Berkas
                          </button>
                        )}
                      </>
                    ) : (
                      editable && (
                        <button
                          type="button"
                          disabled={disabled || !pengajuanId}
                          onClick={() => handleTriggerPicker(kodeJenis)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-brand-hover focus:outline-hidden disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <IconArrowUpTray className="size-3.5" />
                          Unggah
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal Pratinjau PDF Berkas */}
      {previewState.isOpen && (
        <Suspense fallback={null}>
          <PdfPreview
            isOpen={previewState.isOpen}
            onClose={handleClosePreview}
            fileUrl={previewState.url}
            fileName={previewState.title}
            loading={previewState.loading}
            error={previewState.error}
          />
        </Suspense>
      )}
    </section>
  );
}
