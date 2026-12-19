import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import {
  IconArrowDownTray,
  IconArrowUpTray,
  IconCheckCircle,
  IconDocumentText,
  IconEye,
  IconSpinner,
} from '../../common/Icons.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { SectionHeader } from './ApplicationFormParts.jsx';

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
const secondaryActionClass =
  'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink shadow-2xs transition hover:bg-subtle focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-50';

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
 * @param {number} [props.sectionNumber] - Nomor bagian pada judul; kosong bila tidak berada dalam formulir bernomor
 * @param {number|string|null} [props.pengajuanId] - ID pengajuan aktif (wajib ada untuk upload)
 * @param {Array} props.requirements - Daftar persyaratan dokumen aktif
 * @param {Array} props.dokumenList - Daftar berkas dokumen pengajuan yang sudah ada
 * @param {Function} props.onUpload - Handler unggah berkas (kodeJenis, file)
 * @param {Function} props.onDownload - Handler unduh berkas (docId, fileName)
 * @param {boolean} [props.editable] - Apakah berkas dapat diunggah/diubah
 * @param {boolean} [props.disabled] - Nonaktifkan interaksi saat simpan/submit
 */
/** Berkas terkini untuk satu jenis dokumen; jatuh ke versi apa pun bila tidak ada yang bertanda terkini. */
function findUploadedDoc(dokumenList, kodeJenis) {
  return (
    dokumenList.find((d) => extractDocCode(d) === kodeJenis && d.is_terkini !== false) ||
    dokumenList.find((d) => extractDocCode(d) === kodeJenis) ||
    null
  );
}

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
  sectionNumber,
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

  const mandatory = requirements.filter((req) => req.is_wajib);
  const mandatoryUploaded = mandatory.filter(
    (req) => findUploadedDoc(dokumenList, req.jenis_dokumen?.kode_jenis),
  ).length;

  return (
    <section
      aria-labelledby="section-dokumen-heading"
      className="rounded-xl border border-line bg-white p-5 shadow-2xs sm:p-7"
    >
      <SectionHeader
        id="section-dokumen-heading"
        number={sectionNumber}
        title={`Dokumen persyaratan ${stage}`}
        description="Unggah berkas dalam format PDF."
        aside={mandatory.length > 0 && (
          <span className="shrink-0 rounded-full bg-subtle px-2.5 py-1 text-xs font-semibold text-secondary">
            {mandatoryUploaded} dari {mandatory.length} wajib terunggah
          </span>
        )}
      />

      {editable && !pengajuanId && requirements.length > 0 && (
        <p className="mt-4 rounded-xl bg-brand-soft/60 px-4 py-2.5 text-xs text-secondary">
          Simpan formulir sebagai draf terlebih dahulu untuk mulai mengunggah berkas persyaratan.
        </p>
      )}

      {requirements.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-line p-6 text-center text-xs text-secondary">
          Konfigurasi dokumen persyaratan {stage} belum disiapkan untuk periode ini.
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {requirements.map((req, idx) => {
            const kodeJenis = req.jenis_dokumen?.kode_jenis;
            const namaJenis = req.jenis_dokumen?.nama_jenis || kodeJenis;
            const isWajib = Boolean(req.is_wajib);
            const maxMb = req.jenis_dokumen?.maks_ukuran_mb || 10;
            const uploadedDoc = findUploadedDoc(dokumenList, kodeJenis);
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
              <li key={req.id || kodeJenis || idx} className="py-4">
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

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      aria-hidden="true"
                      className={`grid size-8 shrink-0 place-items-center rounded-full ${
                        uploadedDoc ? 'bg-emerald-50 text-emerald-600' : 'bg-subtle text-muted'
                      }`}
                    >
                      {uploadedDoc ? <IconCheckCircle className="size-4" /> : <IconDocumentText className="size-4" />}
                    </span>

                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-ink">
                        {namaJenis}
                        <span className={`text-xs font-medium ${isWajib ? 'text-danger' : 'text-secondary'}`}>
                          {isWajib ? 'Wajib' : 'Kondisional'}
                        </span>
                      </p>

                      {uploadedDoc ? (
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-secondary">
                          <span className="font-semibold text-emerald-700">Terunggah (v{nomorVersi})</span>
                          <span className="max-w-[220px] truncate sm:max-w-xs" title={namaFile || `${namaJenis}.pdf`}>
                            {namaFile || `${namaJenis}.pdf`}
                          </span>
                          {fileSizeMb && <span className="text-muted">{fileSizeMb} MB</span>}
                          {uploadedDoc.created_at && (
                            <span className="text-muted">{formatUploadDate(uploadedDoc.created_at)}</span>
                          )}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-xs text-muted">
                          <span className="font-medium">Belum Diunggah</span> · PDF, maks. {maxMb} MB
                        </p>
                      )}

                      {uploadedDoc?.catatan_pemeriksaan && (
                        <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                          <span className="font-semibold">Catatan Pemeriksa: </span>
                          {uploadedDoc.catatan_pemeriksaan}
                        </p>
                      )}

                      {errorMsg && <p className="mt-2 text-xs font-semibold text-danger">{errorMsg}</p>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pl-11 sm:shrink-0 sm:justify-end sm:pl-0">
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
                          className={secondaryActionClass}
                        >
                          <IconEye className="size-3.5 text-secondary" />
                          Pratinjau
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownload(uploadedDoc.id, namaFile || `${namaJenis}.pdf`)}
                          className={secondaryActionClass}
                          title="Unduh berkas PDF"
                        >
                          <IconArrowDownTray className="size-3.5 text-secondary" />
                          Unduh
                        </button>
                        {editable && (
                          <button
                            type="button"
                            disabled={disabled || !pengajuanId}
                            onClick={() => handleTriggerPicker(kodeJenis)}
                            className={secondaryActionClass}
                          >
                            <IconArrowUpTray className="size-3.5 text-secondary" />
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
                          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-brand-hover focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <IconArrowUpTray className="size-3.5" />
                          Unggah
                        </button>
                      )
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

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
