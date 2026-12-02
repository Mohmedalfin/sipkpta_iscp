import ApplicationEligibilityCard from './ApplicationEligibilityCard.jsx';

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
export default function ApplicationChecklistSidebar({
  stage = 'ISCP',
  canSave = true,
  canSend = true,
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
  const isTopikLengkap = isThemeSelected && isTitleValid && (stage !== 'TA' || Boolean(
    formData.objek_penelitian?.trim() && formData.lokasi_penelitian?.trim(),
  ));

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
    { label: stage === 'TA' ? 'Prasyarat Penyelesaian ISCP' : 'Prasyarat KP & Data Diri', completed: isPrasyaratLengkap },
    { label: `Jalur Topik & Judul ${stage}`, completed: isTopikLengkap },
    { label: 'Prasyarat Akademik (IPK/SKS)', completed: isAkademikLengkap },
    {
      label: `Berkas Persyaratan (${uploadedCodes.size}/${mandatoryReqs.length || 0} Terunggah)`,
      completed: isDokumenLengkap,
    },
  ];

  const isAllReadyToSubmit =
    isPrasyaratLengkap &&
    isTopikLengkap &&
    isAkademikLengkap &&
    isDokumenLengkap &&
    setujuPernyataan &&
    isOpen && canSend;

  return (
    <aside
      aria-label={`Ringkasan Kelengkapan dan Tindakan Pengajuan ${stage}`}
      className="sticky top-20"
    >
      <ApplicationEligibilityCard
        checklistItems={checklistItems}
        setujuPernyataan={setujuPernyataan}
        onTogglePernyataan={onTogglePernyataan}
        onSaveDraft={onSaveDraft}
        canSave={canSave}
        onSubmitPengajuan={onSubmitPengajuan}
        isSaving={isSaving}
        isSubmitting={isSubmitting}
        readOnly={readOnly}
        canSubmit={isAllReadyToSubmit}
        submitLabel={`Kirim Pengajuan ${stage}`}
        closedMessage={isOpen ? undefined : `Pendaftaran ${stage} sedang ditutup.`}
        integrityStatement="Saya menyatakan bahwa seluruh isian data dan berkas yang saya ajukan adalah benar, orisinal, serta memenuhi ketentuan akademik Program Studi."
      />
    </aside>
  );
}
