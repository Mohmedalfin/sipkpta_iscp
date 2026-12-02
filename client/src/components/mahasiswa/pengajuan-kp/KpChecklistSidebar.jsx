import { IconCheckCircle } from '../../common/Icons.jsx';
import ApplicationEligibilityCard from '../pengajuan-bersama/ApplicationEligibilityCard.jsx';

/**
 * Komponen Sidebar Ringkasan Kelengkapan & Aksi Simpan / Kirim Pengajuan KP
 * 
 * @param {object} props
 * @param {object} props.formData - State formulir saat ini
 * @param {Array} props.dokumenList - Daftar berkas terunggah saat ini
 * @param {object|null} props.dataDiri - Data status kelengkapan data diri mahasiswa
 * @param {object|null} props.jadwal - Data jadwal aktif (untuk cek is_open)
 * @param {boolean} props.setujuPernyataan - Nilai persetujuan pernyataan integritas
 * @param {Function} props.onTogglePernyataan - Handler toggle persetujuan
 * @param {Function} props.onSaveDraft - Handler klik simpan draf
 * @param {Function} props.onSubmitPengajuan - Handler klik kirim pengajuan (submit)
 * @param {boolean} [props.isSaving] - Loading state simpan draf
 * @param {boolean} [props.isSubmitting] - Loading state kirim pengajuan
 * @param {boolean} [props.readOnly] - Status hanya-baca jika pengajuan sudah dikirim
 */
export default function KpChecklistSidebar({
  formData,
  dokumenList = [],
  dataDiri = null,
  jadwal = null,
  setujuPernyataan = false,
  onTogglePernyataan,
  onSaveDraft,
  onSubmitPengajuan,
  isSaving = false,
  isSubmitting = false,
  readOnly = false,
}) {
  // 1. Cek Kelayakan Seksi 1: Mitra KP
  const isMitraLengkap = Boolean(
    formData.objek_penelitian?.trim() && formData.lokasi_penelitian?.trim()
  );

  // 2. Cek Kelayakan Seksi 2: Topik & Pembimbing
  const isTopikLengkap = Boolean(
    formData.tema_penelitian_id &&
      formData.judul_penelitian?.trim()?.length >= 5 &&
      formData.usulan_pembimbing_id
  );

  // 3. Cek Kelayakan Seksi 3: Syarat Akademik
  const ipkNum = Number(formData.ipk_saat_pengajuan);
  const sksNum = Number(formData.jumlah_sks_saat_pengajuan);
  const isIpkValid = formData.ipk_saat_pengajuan !== '' &&
    Number.isFinite(ipkNum) && ipkNum >= 0 && ipkNum <= 4;
  const isSksValid = formData.jumlah_sks_saat_pengajuan !== '' &&
    Number.isInteger(sksNum) && sksNum >= 0 && sksNum <= 32767;
  const isDeValid =
    formData.memiliki_nilai_de === false ||
    (formData.memiliki_nilai_de === true && Boolean(formData.daftar_mk_nilai_de?.trim()));
  const isSppAnswered = typeof formData.sudah_bayar_spp_variabel === 'boolean';
  const isAkademikLengkap = isIpkValid && isSksValid && isDeValid && isSppAnswered;

  // 4. Cek Kelayakan Seksi 4: Berkas Persyaratan KP
  const getDocCode = (d) =>
    d?.persyaratan_pengajuan?.jenis_dokumen?.kode_jenis ||
    d?.jenis_dokumen?.kode_jenis ||
    d?.persyaratan?.jenis_dokumen?.kode_jenis ||
    d?.kode_jenis ||
    null;

  const hasDocMatching = (allowedCodes) =>
    dokumenList.some(
      (d) => allowedCodes.includes(getDocCode(d)) && d.is_terkini !== false
    );

  const hasProposal = hasDocMatching(['PROPOSAL_KP']);
  const hasBuktiBayar = hasDocMatching(['BUKTI_BAYAR_PROPOSAL_KP', 'BUKTI_PEMBAYARAN_KP']);
  const hasSppDoc =
    formData.sudah_bayar_spp_variabel === true
      ? hasDocMatching(['BUKTI_SPP_VARIABEL_KP', 'SPP_VARIABEL_KP'])
      : true; // Tidak wajib jika SPP variabel false
  const hasSosialisasi = hasDocMatching([
    'SERTIFIKAT_SOSIALISASI_KP',
    'SOSIALISASI_KP',
    'SURAT_PERNYATAAN_SOSIALISASI_KP',
    'SURAT_SOSIALISASI_KP',
  ]);
  const isDokumenKpLengkap = hasProposal && hasBuktiBayar && hasSppDoc && hasSosialisasi;

  // 5. Cek Kelayakan Seksi 5: Data Diri Mahasiswa (6/6 terunggah)
  const isDataDiriLengkap = Boolean(dataDiri?.lengkap);

  // Hitung total checklist selesai
  const checklistItems = [
    { label: 'Data Mitra & Lokasi KP', completed: isMitraLengkap },
    { label: 'Topik & Usulan Pembimbing', completed: isTopikLengkap },
    { label: 'Prasyarat Akademik & Nilai', completed: isAkademikLengkap },
    { label: 'Berkas Persyaratan KP', completed: isDokumenKpLengkap },
    { label: 'Kelengkapan Data Diri (6/6)', completed: isDataDiriLengkap },
  ];

  const isAllComplete = checklistItems.every((item) => item.completed);

  const isOpen = Boolean(jadwal?.is_open);
  const canSubmit = isOpen && isAllComplete && setujuPernyataan && !isSaving && !isSubmitting && !readOnly;

  return (
    <aside
      aria-label="Panel Kelengkapan dan Tindakan Pengajuan KP"
      className="sticky top-20 space-y-5"
    >
      <ApplicationEligibilityCard
        checklistItems={checklistItems}
        setujuPernyataan={setujuPernyataan}
        onTogglePernyataan={onTogglePernyataan}
        onSaveDraft={onSaveDraft}
        onSubmitPengajuan={onSubmitPengajuan}
        isSaving={isSaving}
        isSubmitting={isSubmitting}
        readOnly={readOnly}
        canSubmit={canSubmit}
        submitLabel="Kirim Pengajuan KP"
        integrityStatement={(
          <>
            Saya menyatakan dengan sesungguhnya bahwa seluruh data dan berkas yang saya serahkan adalah <strong>benar, sah, dan dapat dipertanggungjawabkan</strong>.
          </>
        )}
      >
        {readOnly && (
          <div className="mt-4 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">
            <div className="flex items-center gap-1.5 font-bold">
              <IconCheckCircle className="size-4 text-emerald-700" />
              Pengajuan Telah Dikirim
            </div>
            <p className="mt-1 text-emerald-950/80">
              Formulir berada dalam mode hanya-baca. Pantau tahapan verifikasi dan review pada riwayat di atas.
            </p>
          </div>
        )}
      </ApplicationEligibilityCard>

      {/* Catatan Panduan Mahasiswa */}
      <div className="rounded-xl border border-line bg-white p-4 text-xs text-secondary">
        <h4 className="font-bold text-ink">Ketentuan Pengajuan KP:</h4>
        <ul className="mt-2 space-y-1.5 list-disc pl-4 leading-relaxed">
          <li>Pengajuan hanya dapat dilakukan pada periode akademik yang aktif dan terbuka.</li>
          <li>Setiap perubahan proposal tercatat secara transparan sebagai riwayat versi dokumen.</li>
          <li>Penetapan resmi dosen pembimbing dilakukan oleh Kaprodi saat keputusan ACC pengajuan diterbitkan.</li>
        </ul>
      </div>
    </aside>
  );
}

