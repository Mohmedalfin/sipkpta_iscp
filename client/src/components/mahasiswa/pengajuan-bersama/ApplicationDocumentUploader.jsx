import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useToast } from '../../../context/ToastContext.jsx';
import DocumentRow from './DocumentRow.jsx';
import { SectionHeader } from './ApplicationFormParts.jsx';

const PdfPreview = lazy(() => import('../../common/PdfPreview.jsx'));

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

/** Berkas terkini untuk satu jenis dokumen; jatuh ke versi apa pun bila tidak ada yang bertanda terkini. */
function findUploadedDoc(dokumenList, kodeJenis) {
  return (
    dokumenList.find((d) => extractDocCode(d) === kodeJenis && d.is_terkini !== false) ||
    dokumenList.find((d) => extractDocCode(d) === kodeJenis) ||
    null
  );
}

/**
 * Komponen Pengelola & Pengunggah Berkas Persyaratan (ISCP, TA, dan Perpanjangan)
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
            const file = uploadedDoc && {
              version: uploadedDoc.nomor_versi ?? uploadedDoc.versi_dokumen?.[0]?.nomor_versi ?? 1,
              fileName: uploadedDoc.dokumen?.nama_file_asli || `${namaJenis}.pdf`,
              sizeMb: uploadedDoc.dokumen?.ukuran_bytes
                ? (Number(uploadedDoc.dokumen.ukuran_bytes) / (1024 * 1024)).toFixed(2)
                : null,
              uploadedAt: uploadedDoc.created_at,
              note: uploadedDoc.catatan_pemeriksaan,
            };

            return (
              <li key={req.id || kodeJenis || idx} className="py-4">
                <DocumentRow
                  name={namaJenis}
                  required={isWajib}
                  maxMb={maxMb}
                  file={file}
                  uploading={isUploading}
                  error={errorMsg}
                  editable={editable}
                  uploadDisabled={disabled || !pengajuanId}
                  replaceDisabled={disabled || !pengajuanId}
                  inputRef={(el) => {
                    fileInputRefs.current[kodeJenis] = el;
                  }}
                  inputDisabled={disabled || !pengajuanId || !editable || isUploading}
                  onFileChange={(e) => handleFileChange(req, e.target.files?.[0])}
                  onPick={() => handleTriggerPicker(kodeJenis)}
                  onPreview={() => handleOpenPreview(uploadedDoc, namaJenis)}
                  onDownload={() => onDownload(uploadedDoc.id, file.fileName)}
                />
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
