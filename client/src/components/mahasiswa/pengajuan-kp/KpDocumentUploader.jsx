import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import ModalHeader from '../../common/ModalHeader.jsx';
import { IconExclamationCircle, IconSpinner } from '../../common/Icons.jsx';
import {
  KP_DOCUMENT_CODES,
  downloadKpDocumentFile,
  pengajuanKpErrorMessage,
  uploadKpDocument,
  validateKpDocumentFile,
} from '../../../services/pengajuanKp.js';
import { useToast } from '../../../context/ToastContext.jsx';
import DocumentRow from '../pengajuan-bersama/DocumentRow.jsx';
import { SectionHeader } from '../pengajuan-bersama/ApplicationFormParts.jsx';

const PdfPreview = lazy(() => import('../../common/PdfPreview.jsx'));

/**
 * Pemetaan toleransi kode berkas antara backend canonical dan varian
 */
const CODE_MATCH_MAP = {
  [KP_DOCUMENT_CODES.PROPOSAL]: ['PROPOSAL_KP'],
  [KP_DOCUMENT_CODES.BUKTI_BAYAR]: ['BUKTI_BAYAR_PROPOSAL_KP', 'BUKTI_PEMBAYARAN_KP'],
  [KP_DOCUMENT_CODES.SPP_VARIABEL]: ['BUKTI_SPP_VARIABEL_KP', 'SPP_VARIABEL_KP'],
  [KP_DOCUMENT_CODES.SERTIFIKAT_SOSIALISASI]: ['SERTIFIKAT_SOSIALISASI_KP', 'SOSIALISASI_KP'],
  [KP_DOCUMENT_CODES.SURAT_SOSIALISASI]: ['SURAT_PERNYATAAN_SOSIALISASI_KP', 'SURAT_SOSIALISASI_KP'],
};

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
 * Metadata jenis dokumen pengajuan KP
 */
const DOCUMENT_SPECS = {
  [KP_DOCUMENT_CODES.PROPOSAL]: {
    nama: 'Naskah Proposal Kerja Praktik',
    maxMb: 10,
    required: true,
  },
  [KP_DOCUMENT_CODES.BUKTI_BAYAR]: {
    nama: 'Bukti Pembayaran Proposal KP',
    maxMb: 5,
    required: true,
  },
  [KP_DOCUMENT_CODES.SPP_VARIABEL]: {
    nama: 'Bukti Pembayaran SPP Variabel',
    maxMb: 5,
    required: false, // Ditentukan dinamis oleh sudah_bayar_spp_variabel
  },
  [KP_DOCUMENT_CODES.SERTIFIKAT_SOSIALISASI]: {
    nama: 'Sertifikat Sosialisasi KP',
    maxMb: 5,
    required: false, // Pilihan alternatif
  },
  [KP_DOCUMENT_CODES.SURAT_SOSIALISASI]: {
    nama: 'Surat Pernyataan Sosialisasi KP',
    maxMb: 5,
    required: false, // Pilihan alternatif
  },
};

/**
 * Komponen Pengelola & Pengunggah Berkas Persyaratan Kerja Praktik (KP)
 * 
 * @param {object} props
 * @param {number|string|null} props.pengajuanId - ID Pengajuan aktif (wajib ada untuk mengunggah berkas)
 * @param {Array} props.dokumenList - Daftar berkas dokumen pengajuan yang sudah ada dari detail pengajuan
 * @param {boolean} props.sudahBayarSpp - Nilai konfirmasi SPP Variabel dari formulir
 * @param {Function} props.onDocumentUploaded - Callback saat dokumen berhasil diunggah (refresh detail)
 * @param {boolean} [props.disabled] - Status nonaktif saat submit
 * @param {boolean} [props.readOnly] - Status hanya-baca jika pengajuan sudah dikirim
 * @param {number} [props.sectionNumber] - Nomor bagian pada judul (default 4, setelah tiga bagian formulir)
 */
export default function KpDocumentUploader({
  pengajuanId,
  dokumenList = [],
  persyaratan = [],
  sudahBayarSpp = false,
  onDocumentUploaded,
  disabled = false,
  readOnly = false,
  sectionNumber = 4,
}) {
  const toast = useToast();
  const documentSpec = (code) => {
    const configured = persyaratan.find((item) => item.kode_jenis === code);
    return {
      ...DOCUMENT_SPECS[code],
      ...(configured ? {
        nama: configured.nama_jenis,
        maxMb: configured.maks_ukuran_mb,
        required: configured.is_wajib,
      } : {}),
    };
  };

  // State upload per kode jenis: menyimpan kode_jenis yang sedang proses upload
  const [uploadingKode, setUploadingKode] = useState(null);

  /**
   * Helper mencari data dokumen pengajuan berdasarkan kode_jenis
   */
  const findDocument = (kodeJenis) => {
    if (!Array.isArray(dokumenList) || dokumenList.length === 0) return null;
    const matchTargets = CODE_MATCH_MAP[kodeJenis] || [kodeJenis];

    // Utamakan dokumen versi terkini (is_terkini: true)
    const current = dokumenList.find(
      (doc) => matchTargets.includes(extractDocCode(doc)) && doc.is_terkini !== false
    );
    if (current) return current;

    // Fallback bila properti is_terkini tidak diset eksplisit
    return (
      dokumenList.find((doc) => matchTargets.includes(extractDocCode(doc))) || null
    );
  };

  // Pilihan alternatif sosialisasi: 'SERTIFIKAT' atau 'SURAT'
  const [sosialisasiChoice, setSosialisasiChoice] = useState(() => {
    const hasSurat = dokumenList.some((d) => {
      const c = extractDocCode(d);
      return c === 'SURAT_PERNYATAAN_SOSIALISASI_KP' || c === 'SURAT_SOSIALISASI_KP';
    });
    return hasSurat ? 'SURAT' : 'SERTIFIKAT';
  });

  // Sinkronisasi otomatis tab sosialisasi saat berkas terunggah
  useEffect(() => {
    const hasSertifikat = Boolean(findDocument(KP_DOCUMENT_CODES.SERTIFIKAT_SOSIALISASI));
    const hasSurat = Boolean(findDocument(KP_DOCUMENT_CODES.SURAT_SOSIALISASI));
    if (hasSurat && !hasSertifikat) {
      setSosialisasiChoice('SURAT');
    } else if (hasSertifikat && !hasSurat) {
      setSosialisasiChoice('SERTIFIKAT');
    }
  }, [dokumenList]);

  // Hidden file input refs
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

  /**
   * Memicu dialog pemilih file
   */
  const handleTriggerPicker = (kodeJenis) => {
    if (!pengajuanId) {
      toast.error('Silakan simpan draf formulir terlebih dahulu sebelum mengunggah berkas.');
      return;
    }
    if (uploadingKode || disabled || readOnly) return;

    const input = fileInputRefs.current[kodeJenis];
    if (input) {
      input.value = '';
      input.click();
    }
  };

  /**
   * Menangani pemilihan berkas dan proses upload
   */
  const handleFileChange = async (event, kodeJenis) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const spec = documentSpec(kodeJenis);

    // 1. Validasi berkas di sisi klien
    const validation = validateKpDocumentFile(file, spec.maxMb);
    if (!validation.valid) {
      toast.error(validation.error);
      return;
    }

    // 2. Kirim berkas ke backend
    setUploadingKode(kodeJenis);
    try {
      const res = await uploadKpDocument(pengajuanId, kodeJenis, file);
      const vNum = res?.nomor_versi || res?.versi?.nomor_versi || 1;
      toast.success(`Berkas ${spec.nama} berhasil diunggah (Versi ${vNum})!`);

      if (typeof onDocumentUploaded === 'function') {
        await onDocumentUploaded();
      }
    } catch (err) {
      const msg = pengajuanKpErrorMessage(err, `Gagal mengunggah ${spec.nama}.`);
      toast.error(msg);
    } finally {
      setUploadingKode(null);
      if (event.target) event.target.value = '';
    }
  };

  /**
   * Membuka modal pratinjau dokumen PDF
   */
  const handleOpenPreview = async (doc, spec) => {
    if (!pengajuanId || !doc?.id) return;
    const requestId = ++previewRequestRef.current;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;

    setPreviewState({
      isOpen: true,
      title: spec.nama,
      url: null,
      loading: true,
      error: null,
    });

    try {
      const blob = await downloadKpDocumentFile(pengajuanId, doc.id);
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
      const msg = pengajuanKpErrorMessage(err, 'Gagal memuat berkas PDF untuk pratinjau.');
      setPreviewState((prev) => ({
        ...prev,
        loading: false,
        error: msg,
      }));
    }
  };

  /**
   * Menutup modal pratinjau dan membersihkan blob url
   */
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

  /**
   * Mengunduh berkas langsung ke perangkat mahasiswa
   */
  const handleDownloadFile = async (doc, spec) => {
    if (!pengajuanId || !doc?.id) return;
    try {
      toast.info(`Mengunduh berkas ${spec.nama}...`);
      const blob = await downloadKpDocumentFile(pengajuanId, doc.id);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${kodeJenisFormat(spec.nama)}_${pengajuanId}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      const msg = pengajuanKpErrorMessage(err, 'Gagal mengunduh berkas dokumen.');
      toast.error(msg);
    }
  };

  function kodeJenisFormat(str) {
    return (str || 'Dokumen').replace(/\s+/g, '_');
  }

  // Render satu baris dokumen persyaratan
  const renderDocumentRow = (kodeJenis, isMandatoryOverride = null) => {
    const spec = documentSpec(kodeJenis);
    const doc = findDocument(kodeJenis);
    const namaFile = doc?.dokumen?.nama_file_asli || null;
    const file = doc && {
      version: doc.nomor_versi ?? doc.versi_dokumen?.[0]?.nomor_versi ?? 1,
      fileName: namaFile || `${spec.nama}.pdf`,
      sizeMb: doc.dokumen?.ukuran_bytes ? (Number(doc.dokumen.ukuran_bytes) / (1024 * 1024)).toFixed(2) : null,
      uploadedAt: doc.created_at,
      note: doc.catatan_pemeriksaan,
    };
    const isUploading = uploadingKode === kodeJenis;

    return (
      <DocumentRow
        name={spec.nama}
        required={isMandatoryOverride !== null ? isMandatoryOverride : spec.required}
        maxMb={spec.maxMb}
        file={file}
        uploading={isUploading}
        editable={!readOnly}
        uploadDisabled={disabled || !pengajuanId}
        replaceDisabled={disabled}
        inputRef={(el) => {
          fileInputRefs.current[kodeJenis] = el;
        }}
        inputDisabled={disabled || readOnly || isUploading}
        onFileChange={(e) => handleFileChange(e, kodeJenis)}
        onPick={() => handleTriggerPicker(kodeJenis)}
        onPreview={() => handleOpenPreview(doc, spec)}
        onDownload={() => handleDownloadFile(doc, spec)}
      />
    );
  };

  const sosialisasiCode = sosialisasiChoice === 'SERTIFIKAT'
    ? KP_DOCUMENT_CODES.SERTIFIKAT_SOSIALISASI
    : KP_DOCUMENT_CODES.SURAT_SOSIALISASI;
  const requiredCodes = [
    KP_DOCUMENT_CODES.PROPOSAL,
    KP_DOCUMENT_CODES.BUKTI_BAYAR,
    ...(sudahBayarSpp ? [KP_DOCUMENT_CODES.SPP_VARIABEL] : []),
  ];
  const requiredUploaded = requiredCodes.filter((code) => findDocument(code)).length
    + (findDocument(KP_DOCUMENT_CODES.SERTIFIKAT_SOSIALISASI) || findDocument(KP_DOCUMENT_CODES.SURAT_SOSIALISASI) ? 1 : 0);
  const requiredTotal = requiredCodes.length + 1;

  return (
    <section
      aria-labelledby="section-dokumen-heading"
      className="rounded-xl border border-line bg-white p-5 shadow-2xs sm:p-7"
    >
      <SectionHeader
        id="section-dokumen-heading"
        number={sectionNumber}
        title="Berkas persyaratan Kerja Praktik"
        description="Unggah berkas dalam format PDF."
        aside={(
          <span className="shrink-0 rounded-full bg-subtle px-2.5 py-1 text-xs font-semibold text-secondary">
            {requiredUploaded} dari {requiredTotal} wajib terunggah
          </span>
        )}
      />

      <ul className="mt-2 divide-y divide-line">
        {/* 1. Naskah Proposal KP (Wajib) */}
        <li className="py-4">{renderDocumentRow(KP_DOCUMENT_CODES.PROPOSAL, true)}</li>

        {/* 2. Bukti Pembayaran Proposal (Wajib) */}
        <li className="py-4">{renderDocumentRow(KP_DOCUMENT_CODES.BUKTI_BAYAR, true)}</li>

        {/* 3. Bukti SPP Variabel (Kondisional: wajib jika sudah_bayar_spp_variabel == true) */}
        <li className="py-4">{renderDocumentRow(KP_DOCUMENT_CODES.SPP_VARIABEL, sudahBayarSpp)}</li>

        {/* 4. Bukti sosialisasi KP (pilihan alternatif: Sertifikat ATAU Surat Pernyataan) */}
        <li className="py-4">
          <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-ink">
            Bukti keikutsertaan sosialisasi KP
            <span className="text-xs font-medium text-amber-700">Wajib salah satu</span>
          </p>
          <div className="mt-2 mb-3 flex flex-wrap items-center gap-x-6 gap-y-2">
            {[
              { value: 'SERTIFIKAT', label: 'Sertifikat Sosialisasi KP', code: KP_DOCUMENT_CODES.SERTIFIKAT_SOSIALISASI },
              { value: 'SURAT', label: 'Surat Pernyataan Sosialisasi KP', code: KP_DOCUMENT_CODES.SURAT_SOSIALISASI },
            ].map(({ value, label, code }) => (
              <label key={value} className="flex cursor-pointer items-center gap-2 text-sm text-ink has-disabled:cursor-not-allowed">
                <input
                  type="radio"
                  name="sosialisasi_choice"
                  checked={sosialisasiChoice === value}
                  onChange={() => setSosialisasiChoice(value)}
                  disabled={disabled || readOnly}
                  className="size-4 shrink-0 text-brand focus:ring-brand"
                />
                <span>{label}</span>
                {findDocument(code) && <span className="text-xs font-semibold text-emerald-700">(Sudah Terunggah)</span>}
              </label>
            ))}
          </div>
          {renderDocumentRow(sosialisasiCode, true)}
        </li>
      </ul>

      {/* ============================================================ */}
      {/* Modal Pratinjau PDF                                          */}
      {/* ============================================================ */}
      {previewState.isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="preview-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
        >
          {/* Backdrop */}
          <div
            onClick={handleClosePreview}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            aria-hidden="true"
          />

          {/* Modal Container */}
          <div className="relative w-full max-w-4xl h-[90vh] rounded-[22px] bg-white shadow-2xl flex flex-col overflow-hidden">
            {/* Modal Header */}
            <ModalHeader
              title={`Pratinjau: ${previewState.title}`}
              titleId="preview-title"
              subtitle="Pratinjau Berkas Dokumen Persyaratan Pengajuan"
              onClose={handleClosePreview}
            />

            {/* Modal Content */}
            <div className="relative flex-1 overflow-hidden bg-canvas p-3 sm:p-4">
              {previewState.loading ? (
                <div className="grid h-full place-items-center">
                  <div className="flex flex-col items-center gap-2 text-secondary">
                    <IconSpinner className="size-6 text-brand" />
                    <span className="text-xs">Memuat berkas PDF...</span>
                  </div>
                </div>
              ) : previewState.error ? (
                <div className="grid h-full place-items-center p-6 text-center">
                  <div className="max-w-md space-y-2">
                    <IconExclamationCircle className="mx-auto size-8 text-danger" />
                    <p className="text-sm font-semibold text-ink">Gagal Membuka Berkas</p>
                    <p className="text-xs text-secondary">{previewState.error}</p>
                  </div>
                </div>
              ) : previewState.url ? (
                <Suspense
                  fallback={
                    <div className="grid h-full place-items-center">
                      <IconSpinner className="size-6 text-brand" />
                    </div>
                  }
                >
                  <PdfPreview url={previewState.url} title={previewState.title} />
                </Suspense>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

