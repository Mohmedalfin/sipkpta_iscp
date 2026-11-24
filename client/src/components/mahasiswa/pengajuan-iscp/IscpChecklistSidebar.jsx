import {
  IconCheckCircle,
  IconClipboardCheck,
  IconExclamationCircle,
  IconLockClosed,
  IconSpinner,
} from '../../common/Icons.jsx';

/**
 * Komponen Sidebar Ringkasan Kelayakan & Aksi Simpan / Kirim Pengajuan ISCP
 * 
 * @param {object} props
 * @param {object} props.formData - State formulir saat ini
 * @param {'LANJUT'|'BARU'} props.pilihanTopik - Pilihan jalur topik
 * @param {Array} props.requirements - Daftar persyaratan dokumen
 * @param {Array} props.dokumenList - Daftar berkas yang sudah terunggah
 * @param {boolean} props.isPrasyaratKp - Status pemenuhan kelulusan KP
 * @param {object|null} props.dataDiri - Status berkas data diri
 * @param {boolean} props.isOpen - Jadwal ISCP sedang dibuka
 * @param {boolean} props.setujuPernyataan - Status checkbox integritas
 * @param {Function} props.onTogglePernyataan - Handler toggle persetujuan
 * @param {Function} props.onSaveDraft - Handler klik simpan draf
 * @param {Function} props.onSubmitPengajuan - Handler klik kirim pengajuan
 * @param {boolean} [props.isSaving] - Loading state simpan draf
 * @param {boolean} [props.isSubmitting] - Loading state kirim pengajuan
 * @param {boolean} [props.readOnly] - Status hanya-baca jika pengajuan sudah dikirim
 */
export default function IscpChecklistSidebar({
  formData,
  pilihanTopik = 'LANJUT',
  requirements = [],
  dokumenList = [],
  isPrasyaratKp = false,
  dataDiri = null,
  isOpen = true,
  setujuPernyataan = false,
  onTogglePernyataan,
  onSaveDraft,
  onSubmitPengajuan,
  isSaving = false,
  isSubmitting = false,
  readOnly = false,
}) {
  // 1. Cek Prasyarat Awal (Kelulusan KP & Data Diri Terverifikasi)
  const isDataDiriLengkap = Boolean(dataDiri?.lengkap !== false);
  const isPrasyaratLengkap = isPrasyaratKp && isDataDiriLengkap;

  // 2. Cek Kelayakan Topik & Judul
  const isThemeSelected = pilihanTopik === 'LANJUT' || Boolean(formData.tema_penelitian_id);
  const isTitleValid = Boolean(formData.judul_penelitian?.trim()?.length >= 5);
  const isTopikLengkap = isThemeSelected && isTitleValid;

  // 3. Cek Kelayakan Akademik
  const ipkNum = Number(formData.ipk_saat_pengajuan);
  const sksNum = Number(formData.jumlah_sks_saat_pengajuan);
  const isIpkValid =
    formData.ipk_saat_pengajuan !== '' &&
    formData.ipk_saat_pengajuan !== null &&
    formData.ipk_saat_pengajuan !== undefined &&
    Number.isFinite(ipkNum) &&
    ipkNum >= 0 &&
    ipkNum <= 4;
  const isSksValid =
    formData.jumlah_sks_saat_pengajuan !== '' &&
    formData.jumlah_sks_saat_pengajuan !== null &&
    formData.jumlah_sks_saat_pengajuan !== undefined &&
    Number.isInteger(sksNum) &&
    sksNum >= 0 &&
    sksNum <= 32767;
  const isDeValid =
    formData.memiliki_nilai_de === false ||
    (formData.memiliki_nilai_de === true && Boolean(formData.daftar_mk_nilai_de?.trim()));
  const isAkademikLengkap = isIpkValid && isSksValid && isDeValid;

  // 4. Cek Kelengkapan Dokumen Wajib
  const getDocCode = (d) =>
    d?.persyaratan_pengajuan?.jenis_dokumen?.kode_jenis ||
    d?.jenis_dokumen?.kode_jenis ||
    d?.kode_jenis ||
    null;

  const mandatoryReqs = requirements.filter((r) => r.is_wajib);
  const uploadedCodes = new Set(
    dokumenList
      .filter((d) => d.is_terkini !== false)
      .map(getDocCode)
      .filter(Boolean)
  );

  const isDokumenLengkap =
    mandatoryReqs.length > 0 &&
    mandatoryReqs.every((r) => uploadedCodes.has(r.jenis_dokumen?.kode_jenis));

  // Agregasi Status Checklist
  const checklistItems = [
    { label: 'Prasyarat KP & Data Diri', completed: isPrasyaratLengkap },
    { label: 'Jalur Topik & Judul ISCP', completed: isTopikLengkap },
    { label: 'Prasyarat Akademik (IPK/SKS)', completed: isAkademikLengkap },
    {
      label: `Berkas Persyaratan (${uploadedCodes.size}/${mandatoryReqs.length || 0} Terunggah)`,
      completed: isDokumenLengkap,
    },
  ];

  const completedCount = checklistItems.filter((i) => i.completed).length;
  const isAllReadyToSubmit =
    isPrasyaratLengkap &&
    isTopikLengkap &&
    isAkademikLengkap &&
    isDokumenLengkap &&
    setujuPernyataan &&
    isOpen;

  return (
    <aside
      aria-label="Ringkasan Kelengkapan dan Tindakan Pengajuan ISCP"
      className="sticky top-20 space-y-4 rounded-xl border border-line bg-white p-5 shadow-2xs"
    >
      {/* Header Checklist */}
      <div className="flex items-center justify-between border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <IconClipboardCheck className="size-5 text-brand" />
          <h3 className="text-sm font-bold text-ink">Kelayakan Pengajuan</h3>
        </div>
        <span className="font-mono text-xs font-bold text-ink">
          {completedCount}/{checklistItems.length}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="h-1.5 w-full rounded-full bg-subtle overflow-hidden">
        <div
          className="h-full bg-brand transition-all duration-300 rounded-full"
          style={{ width: `${(completedCount / checklistItems.length) * 100}%` }}
        />
      </div>

      {/* Checklist List */}
      <ul className="space-y-2.5 text-xs">
        {checklistItems.map((item, idx) => (
          <li key={idx} className="flex items-center justify-between gap-2">
            <span
              className={
                item.completed
                  ? 'text-ink font-medium'
                  : 'text-secondary'
              }
            >
              {item.label}
            </span>
            {item.completed ? (
              <IconCheckCircle className="size-4 shrink-0 text-emerald-600" />
            ) : (
              <span className="size-4 shrink-0 rounded-full border border-line bg-subtle flex items-center justify-center text-[10px] text-muted font-bold">
                •
              </span>
            )}
          </li>
        ))}
      </ul>

      {!readOnly && (
        <>
          {/* Pernyataan Integritas */}
          <div className="border-t border-line pt-3.5">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={setujuPernyataan}
                onChange={(e) => onTogglePernyataan && onTogglePernyataan(e.target.checked)}
                disabled={isSubmitting || isSaving}
                className="mt-0.5 size-4 rounded border-line text-brand focus:ring-brand"
              />
              <span className="text-[11px] text-secondary leading-snug">
                Saya menyatakan bahwa seluruh isian data dan berkas yang saya ajukan adalah benar, orisinal, serta memenuhi ketentuan akademik Program Studi.
              </span>
            </label>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-2">
            {/* Simpan Draf */}
            <button
              type="button"
              disabled={isSaving || isSubmitting}
              onClick={onSaveDraft}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-xs font-bold text-ink hover:bg-subtle transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <>
                  <IconSpinner className="size-3.5 animate-spin text-brand" />
                  <span>Menyimpan Draf...</span>
                </>
              ) : (
                <span>Simpan Draf</span>
              )}
            </button>

            {/* Kirim Pengajuan */}
            <button
              type="button"
              disabled={!isAllReadyToSubmit || isSubmitting || isSaving}
              onClick={onSubmitPengajuan}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-3 py-2.5 text-xs font-bold text-white shadow-2xs hover:bg-brand/90 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <IconSpinner className="size-3.5 animate-spin text-white" />
                  <span>Mengirim Pengajuan...</span>
                </>
              ) : (
                <span>Kirim Pengajuan ISCP</span>
              )}
            </button>
          </div>

          {!isOpen && (
            <p className="text-[11px] text-center text-danger font-medium">
              Pendaftaran ISCP sedang ditutup.
            </p>
          )}
        </>
      )}
    </aside>
  );
}
