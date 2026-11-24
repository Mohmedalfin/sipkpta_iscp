import { useRef, useState } from 'react';
import {
  IconArrowDownTray,
  IconArrowUpTray,
  IconCheckCircle,
  IconDocumentText,
  IconExclamationCircle,
  IconEye,
  IconSpinner,
} from '../../common/Icons.jsx';

/**
 * Format ukuran byte ke format teks ramah pengguna
 */
function formatBytes(bytes) {
  if (!bytes || Number.isNaN(bytes)) return '-';
  const mb = Number(bytes) / (1024 * 1024);
  if (mb < 0.1) {
    const kb = Number(bytes) / 1024;
    return `${kb.toFixed(1)} KB`;
  }
  return `${mb.toFixed(2)} MB`;
}

/**
 * Format tanggal ringkas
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
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '-';
  }
}

/**
 * Komponen Unggah & Manajemen Dokumen Persyaratan Pengajuan ISCP
 * Mendukung pembacaan dinamis dari persyaratanPengajuan yang dikonfigurasi prodi
 * 
 * @param {object} props
 * @param {Array} props.requirements - Daftar persyaratan dokumen aktif
 * @param {Array} props.dokumenList - Daftar berkas yang sudah terunggah
 * @param {Function} props.onUpload - Handler unggah berkas (kodeJenis, file)
 * @param {Function} props.onDownload - Handler unduh berkas (docId, fileName)
 * @param {Function} [props.onPreview] - Handler pratinjau berkas (docId)
 * @param {boolean} [props.editable] - Apakah berkas dapat diunggah/diubah
 * @param {boolean} [props.disabled] - Nonaktifkan interaksi saat proses
 */
export default function IscpDocumentUploader({
  requirements = [],
  dokumenList = [],
  onUpload,
  onDownload,
  onPreview,
  editable = true,
  disabled = false,
}) {
  const [uploadingCode, setUploadingCode] = useState(null);
  const [localErrors, setLocalErrors] = useState({});
  const fileInputRefs = useRef({});

  const handleFileSelect = async (requirement, file) => {
    if (!file) return;

    const kodeJenis = requirement.jenis_dokumen?.kode_jenis;
    const maxMb = requirement.jenis_dokumen?.maks_ukuran_mb || 10;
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
      setLocalErrors((prev) => ({
        ...prev,
        [kodeJenis]: `Ukuran berkas (${formatBytes(file.size)}) melebihi batas maksimal ${maxMb} MB.`,
      }));
      return;
    }

    setLocalErrors((prev) => ({ ...prev, [kodeJenis]: null }));
    setUploadingCode(kodeJenis);

    try {
      await onUpload(kodeJenis, file);
    } catch (err) {
      setLocalErrors((prev) => ({
        ...prev,
        [kodeJenis]: err.message || 'Gagal mengunggah berkas. Silakan coba kembali.',
      }));
    } finally {
      setUploadingCode(null);
      if (fileInputRefs.current[kodeJenis]) {
        fileInputRefs.current[kodeJenis].value = '';
      }
    }
  };

  const getDocCode = (d) =>
    d?.persyaratan_pengajuan?.jenis_dokumen?.kode_jenis ||
    d?.jenis_dokumen?.kode_jenis ||
    d?.kode_jenis ||
    null;

  return (
    <section
      aria-labelledby="section-dokumen-heading"
      className="rounded-xl border border-line bg-white p-5 shadow-2xs"
    >
      <div className="flex items-center justify-between border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <IconDocumentText className="size-5 text-brand" />
          <h3 id="section-dokumen-heading" className="text-sm font-bold text-ink sm:text-base">
            4. Dokumen Persyaratan ISCP
          </h3>
        </div>
        <span className="text-xs text-muted">Format PDF (Maks. 10 MB)</span>
      </div>

      <div className="mt-4 space-y-4">
        {requirements.length === 0 ? (
          <div className="rounded-lg border border-dashed border-line p-6 text-center text-xs text-secondary">
            Konfigurasi dokumen persyaratan ISCP belum disiapkan untuk periode ini.
          </div>
        ) : (
          requirements.map((req, idx) => {
            const kodeJenis = req.jenis_dokumen?.kode_jenis;
            const namaJenis = req.jenis_dokumen?.nama_jenis || kodeJenis;
            const isWajib = Boolean(req.is_wajib);
            const petunjuk = req.petunjuk;

            // Cari berkas terkini yang cocok
            const uploadedDoc = dokumenList.find(
              (d) => getDocCode(d) === kodeJenis && d.is_terkini !== false
            );
            const isUploading = uploadingCode === kodeJenis;
            const errorMsg = localErrors[kodeJenis];

            return (
              <div
                key={req.id || kodeJenis || idx}
                className={`rounded-xl border p-4 transition-all ${
                  uploadedDoc
                    ? 'border-line/90 bg-white'
                    : isWajib
                    ? 'border-amber-200/80 bg-amber-50/20'
                    : 'border-line/70 bg-subtle/30'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  {/* Info Dokumen */}
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs sm:text-sm font-bold text-ink">
                        {namaJenis}
                      </h4>
                      {isWajib ? (
                        <span className="rounded bg-rose-50 border border-rose-200 px-1.5 py-0.5 text-[10px] font-bold text-danger">
                          Wajib
                        </span>
                      ) : (
                        <span className="rounded bg-subtle border border-line px-1.5 py-0.5 text-[10px] font-medium text-secondary">
                          Opsional
                        </span>
                      )}

                      {/* Status Pemeriksaan */}
                      {uploadedDoc && (
                        <>
                          {uploadedDoc.status_pemeriksaan === 'OK_LENGKAP' && (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                              <IconCheckCircle className="size-3 text-emerald-600" />
                              OK Lengkap
                            </span>
                          )}
                          {uploadedDoc.status_pemeriksaan === 'BELUM_OK' && (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                              <IconExclamationCircle className="size-3 text-amber-600" />
                              Perlu Perbaikan
                            </span>
                          )}
                          {uploadedDoc.status_pemeriksaan === 'BELUM_DIPERIKSA' && (
                            <span className="rounded bg-blue-50 border border-blue-200 px-1.5 py-0.5 text-[10px] font-semibold text-brand">
                              Belum Diperiksa
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {petunjuk && (
                      <p className="text-xs text-secondary leading-relaxed">
                        {petunjuk}
                      </p>
                    )}

                    {/* Metadata Berkas Terunggah */}
                    {uploadedDoc ? (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted pt-1">
                        <span className="font-medium text-ink truncate max-w-xs">
                          {uploadedDoc.dokumen?.nama_file_asli || 'Berkas Terunggah.pdf'}
                        </span>
                        <span>•</span>
                        <span>{formatBytes(uploadedDoc.dokumen?.ukuran_bytes)}</span>
                        <span>•</span>
                        <span>Versi {uploadedDoc.nomor_versi || 1}</span>
                        {uploadedDoc.diperiksa_at && (
                          <>
                            <span>•</span>
                            <span>Diperiksa: {formatShortDate(uploadedDoc.diperiksa_at)}</span>
                          </>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] text-muted italic pt-0.5">
                        Belum ada berkas yang diunggah.
                      </p>
                    )}

                    {/* Catatan Pemeriksaan Admin bila BELUM_OK */}
                    {uploadedDoc?.status_pemeriksaan === 'BELUM_OK' && uploadedDoc.catatan_pemeriksaan && (
                      <div className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
                        <strong>Catatan Admin:</strong> {uploadedDoc.catatan_pemeriksaan}
                      </div>
                    )}

                    {/* Pesan Error Lokal */}
                    {errorMsg && (
                      <p className="mt-1.5 text-xs font-semibold text-danger">
                        {errorMsg}
                      </p>
                    )}
                  </div>

                  {/* Tombol Aksi */}
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {/* Pratinjau / Unduh bila sudah ada berkas */}
                    {uploadedDoc && (
                      <>
                        {onPreview && (
                          <button
                            type="button"
                            onClick={() => onPreview(uploadedDoc.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-subtle transition-colors cursor-pointer"
                            title="Pratinjau Dokumen"
                          >
                            <IconEye className="size-3.5 text-secondary" />
                            <span className="hidden sm:inline">Pratinjau</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDownload(uploadedDoc.id, uploadedDoc.dokumen?.nama_file_asli)}
                          className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-ink hover:bg-subtle transition-colors cursor-pointer"
                          title="Unduh Dokumen"
                        >
                          <IconArrowDownTray className="size-3.5 text-secondary" />
                          <span className="hidden sm:inline">Unduh</span>
                        </button>
                      </>
                    )}

                    {/* Tombol Unggah / Ganti Berkas */}
                    {editable && (
                      <div>
                        <input
                          ref={(el) => (fileInputRefs.current[kodeJenis] = el)}
                          type="file"
                          accept=".pdf,application/pdf"
                          disabled={disabled || isUploading}
                          onChange={(e) => handleFileSelect(req, e.target.files?.[0])}
                          className="sr-only"
                          id={`file-input-${kodeJenis}`}
                        />
                        <label
                          htmlFor={`file-input-${kodeJenis}`}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                            isUploading
                              ? 'bg-subtle text-muted cursor-wait'
                              : uploadedDoc
                              ? 'border border-line bg-white text-ink hover:bg-subtle'
                              : 'bg-brand text-white hover:bg-brand/90 shadow-2xs'
                          }`}
                        >
                          {isUploading ? (
                            <>
                              <IconSpinner className="size-3.5 animate-spin text-brand" />
                              <span>Mengunggah...</span>
                            </>
                          ) : (
                            <>
                              <IconArrowUpTray className="size-3.5" />
                              <span>{uploadedDoc ? 'Ganti Berkas' : 'Unggah PDF'}</span>
                            </>
                          )}
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
