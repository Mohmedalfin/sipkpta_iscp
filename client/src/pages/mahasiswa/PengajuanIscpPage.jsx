import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import ErrorBanner from "../../components/common/ErrorBanner.jsx";
import StudentPageLoadError from "../../components/mahasiswa/StudentPageLoadError.jsx";
import StudentPageSkeleton from "../../components/mahasiswa/StudentPageSkeleton.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import {
  IscpAdministrativeRevision,
  IscpApplicationHistory,
  IscpApplicationTracker,
  IscpChecklistSidebar,
  IscpDocumentUploader,
  IscpGeneralForm,
  IscpPrerequisiteCheck,
  IscpProposalRevisionModal,
  IscpScheduleBanner,
} from "../../components/mahasiswa/pengajuan-iscp/index.js";
import {
  buildIscpDraftPayload,
  buildIscpUpdatePayload,
  selectIscpApplication,
  selectIscpPeriod,
  validateIscpDraftNumbers,
} from "../../utils/iscpForm.js";
import {
  createIscpDraft,
  downloadIscpDocument,
  getIscpApplicationDetail,
  getIscpEligibility,
  listAllOwnIscpApplications,
  pengajuanIscpErrorMessage,
  submitIscpApplication,
  updateIscpDraft,
  uploadIscpDocument,
} from "../../services/pengajuanIscp.js";
import { useToast } from "../../context/ToastContext.jsx";

const INITIAL_FORM_STATE = Object.freeze({
  judul_penelitian: "",
  objek_penelitian: "",
  lokasi_penelitian: "",
  tema_penelitian_id: "",
  ipk_saat_pengajuan: "",
  jumlah_sks_saat_pengajuan: "",
  memiliki_nilai_de: null,
  daftar_mk_nilai_de: "",
});

/**
 * Halaman Orkestrator Pengajuan Information Systems Capstone Project (ISCP) Mahasiswa
 * Menangani siklus hidup: Prasyarat KP, Jalur LANJUT vs BARU, Draf, Unggah Berkas, Submit, dan Pelacakan 4 Gerbang
 */
const ISCP_PAGE_KEY = ["student-iscp-page"];

function iscpDraftForm(eligibility, detail) {
  const prefill = eligibility?.prefill_lanjut;
  const topic = detail ? detail.versi_topik : prefill;
  const themeId = detail ? detail.topik_penelitian?.tema_penelitian_id : prefill?.tema_penelitian_id;
  return {
    ...INITIAL_FORM_STATE,
    judul_penelitian: topic?.judul_penelitian || "",
    objek_penelitian: topic?.objek_penelitian || "",
    lokasi_penelitian: topic?.lokasi_penelitian || "",
    tema_penelitian_id: themeId ? String(themeId) : "",
    ipk_saat_pengajuan: detail?.ipk_saat_pengajuan ?? "",
    jumlah_sks_saat_pengajuan: detail?.jumlah_sks_saat_pengajuan ?? "",
    memiliki_nilai_de: detail?.memiliki_nilai_de ?? null,
    daftar_mk_nilai_de: detail?.daftar_mk_nilai_de || "",
  };
}

export default function PengajuanIscpPage() {
  const toast = useToast();

  // State Halaman
  const queryClient = useQueryClient();
  const [cachedPage] = useState(() => queryClient.getQueryData(ISCP_PAGE_KEY));
  const [loading, setLoading] = useState(!cachedPage);
  const [error, setError] = useState(null);
  const pageRequest = useRef(null);
  const draftIsDirty = useRef(false);

  // Data Master & Kelayakan
  const [eligibility, setEligibility] = useState(cachedPage?.eligibility ?? null);
  const [activePengajuan, setActivePengajuan] = useState(cachedPage?.detail ?? null);

  // State Formulir
  const [pilihanTopik, setPilihanTopik] = useState(() =>
    cachedPage?.detail?.pilihan_topik ?? (cachedPage && !cachedPage.eligibility?.prefill_lanjut ? "BARU" : "LANJUT"),
  );
  const [formData, setFormData] = useState(() => iscpDraftForm(cachedPage?.eligibility, cachedPage?.detail));
  const [formErrors, setFormErrors] = useState({});
  const [setujuPernyataan, setSetujuPernyataan] = useState(false);

  // State Aksi & Dialog
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [proposalRevisionModalOpen, setProposalRevisionModalOpen] =
    useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  /**
   * Memuat data kelayakan, daftar pengajuan, dan detail pengajuan aktif
   */
  const loadPageData = async () => {
    pageRequest.current?.abort();
    const request = new AbortController();
    pageRequest.current = request;
    const { signal } = request;
    if (!eligibility && !activePengajuan) setLoading(true);
    setError(null);

    try {
      const [eligibilityRes, applicationsRes] = await Promise.all([
        getIscpEligibility({ signal }),
        listAllOwnIscpApplications({}, { signal }),
      ]);

      if (signal.aborted) return;


      // Tentukan periode aktif
      const activePeriod = selectIscpPeriod(eligibilityRes?.periode_iscp);
      const periodId = activePeriod?.periode?.id || null;

      const { selected } = selectIscpApplication(applicationsRes, periodId);

      const detail = selected ? await getIscpApplicationDetail(selected.id, { signal }) : null;
      if (signal.aborted) return;

      setEligibility(eligibilityRes);
      setActivePengajuan(detail);
      queryClient.setQueryData(ISCP_PAGE_KEY, { eligibility: eligibilityRes, detail });

      const sameDraft = !activePengajuan || detail?.id === activePengajuan.id;
      if (draftIsDirty.current && sameDraft && (!detail || detail.status_pengajuan === "DRAFT")) return;
      draftIsDirty.current = false;
      setPilihanTopik(detail?.pilihan_topik ?? (eligibilityRes?.prefill_lanjut ? "LANJUT" : "BARU"));
      setFormData(iscpDraftForm(eligibilityRes, detail));
    } catch (err) {
      if (!signal.aborted) {
        setError(pengajuanIscpErrorMessage(err));
      }
    } finally {
      if (!signal.aborted) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    loadPageData();
    return () => pageRequest.current?.abort();
  }, []);

  // Handler Perubahan Nilai Form
  const handleFormChange = (name, value) => {
    draftIsDirty.current = true;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  // Handler Ganti Jalur Topik (LANJUT vs BARU)
  const handleSelectPilihanTopik = (jalur) => {
    if (jalur === pilihanTopik) return;
    if (activePengajuan?.id) {
      toast.warning("Jalur pengajuan ISCP sudah ditetapkan saat draf dibuat.");
      return;
    }
    draftIsDirty.current = true;
    setPilihanTopik(jalur);
    if (jalur === "LANJUT" && eligibility?.prefill_lanjut) {
      const prefill = eligibility.prefill_lanjut;
      setFormData((prev) => ({
        ...prev,
        judul_penelitian: prefill.judul_penelitian || prev.judul_penelitian,
        objek_penelitian: prefill.objek_penelitian || prev.objek_penelitian,
        lokasi_penelitian: prefill.lokasi_penelitian || prev.lokasi_penelitian,
        tema_penelitian_id: prefill.tema_penelitian_id
          ? String(prefill.tema_penelitian_id)
          : prev.tema_penelitian_id,
      }));
    }
  };

  // Menentukan periode aktif saat ini
  const activePeriodInfo = selectIscpPeriod(eligibility?.periode_iscp);
  const isPeriodOpen = Boolean(
    activePeriodInfo?.is_open ?? activePeriodInfo?.can_create,
  );
  const activePeriodId = activePeriodInfo?.periode?.id || null;
  const pengajuanPrasyaratId = eligibility?.eligible_kp_pengajuan_id || null;

  // Persyaratan dokumen aktif (dari draf atau dari konfigurasi kelayakan per jalur)
  const effectiveRequirements =
    activePengajuan?.persyaratan?.length
      ? activePengajuan.persyaratan
      : (eligibility?.persyaratan || [])
          .filter(
            (r) =>
              r.pilihan_topik === pilihanTopik &&
              (!activePeriodId || r.periode_akademik_id === activePeriodId),
          )
          .sort((a, b) => a.urutan_tampil - b.urutan_tampil);

  const validateDraft = () => {
    const errors = validateIscpDraftNumbers(formData);
    setFormErrors(errors);
    if (!Object.keys(errors).length) return true;
    toast.error("Harap periksa kembali isian angka pada formulir.");
    return false;
  };

  const createDraftForActivePeriod = () => {
    if (!activePeriodId)
      throw new Error(
        "Jadwal pendaftaran ISCP belum dibuka untuk periode ini.",
      );
    return createIscpDraft(
      buildIscpDraftPayload(formData, {
        pilihanTopik,
        periodeAkademikId: activePeriodId,
        pengajuanPrasyaratId,
      }),
    );
  };

  const saveDraftChanges = async (id) => {
    await updateIscpDraft(id, buildIscpUpdatePayload(formData, pilihanTopik));
    draftIsDirty.current = false;
  };

  const handleSaveDraft = async () => {
    if (!validateDraft()) return;

    pageRequest.current?.abort();
    setIsSavingDraft(true);
    try {
      if (activePengajuan?.id) {
        // Update Draf yang ada
        await saveDraftChanges(activePengajuan.id);
        toast.success("Draf pengajuan ISCP berhasil diperbarui.");
      } else {
        await createDraftForActivePeriod();
        draftIsDirty.current = false;
        toast.success("Draf pengajuan ISCP berhasil disimpan.");
      }
      await loadPageData();
    } catch (err) {
      toast.error(pengajuanIscpErrorMessage(err));
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Handler Unggah Berkas Persyaratan
  const handleUploadDocument = async (kodeJenis, file) => {
    pageRequest.current?.abort();
    let currentId = activePengajuan?.id;

    // Jika draf belum ada di database, buat draf terlebih dahulu secara otomatis
    if (!currentId) {
      const created = await createDraftForActivePeriod();
      currentId = created.id;
    }

    await uploadIscpDocument(currentId, kodeJenis, file);
    toast.success("Berkas berhasil diunggah.");
    await loadPageData();
  };

  // Handler Unduh Berkas
  const handleDownloadDocument = async (docId, fileName = "Dokumen.pdf") => {
    if (!activePengajuan?.id) return;
    try {
      const blob = await downloadIscpDocument(activePengajuan.id, docId);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      toast.error("Gagal mengunduh berkas. Silakan coba kembali.");
    }
  };

  // Handler Kirim Pengajuan Resmi
  const handleConfirmSubmit = async () => {
    if (!activePengajuan?.id) {
      toast.error(
        "Silakan simpan draf terlebih dahulu sebelum mengirim pengajuan.",
      );
      return;
    }
    if (!validateDraft()) {
      setConfirmSubmitOpen(false);
      return;
    }

    pageRequest.current?.abort();
    setIsSubmitting(true);
    try {
      if (draftIsDirty.current) await saveDraftChanges(activePengajuan.id);
      await submitIscpApplication(activePengajuan.id);
      toast.success("Pengajuan ISCP berhasil dikirim ke Admin Program Studi.");
      setConfirmSubmitOpen(false);
      await loadPageData();
    } catch (err) {
      toast.error(pengajuanIscpErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const header = (
    <div className="border-b border-line pb-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Portal Akademik Mahasiswa
          </span>
          <h1 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-ink">
            Pengajuan Capstone Project (ISCP)
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-secondary">
            Formulir usulan Information Systems Capstone Project, pemilihan
            jalur topik (LANJUT / BARU), kelayakan akademik, dan pelacakan
            verifikasi Program Studi.
          </p>
        </div>
      </div>
    </div>
  );

  // Loading Skeleton State (Selaras dengan Pengajuan KP)
  if (loading) return <StudentPageSkeleton header={header} page="pengajuan" label="Memuat pengajuan ISCP" />;

  // Error State
  if (error && !activePengajuan && !eligibility) {
    return <StudentPageLoadError
      header={header}
      title="Gagal Memuat Pengajuan ISCP"
      description={error}
      onRetry={loadPageData}
      retrying={loading}
    />;
  }

  const isSubmittedState =
    activePengajuan && activePengajuan.status_pengajuan !== "DRAFT";

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-screen-2xl space-y-6">
      {/* ============================================================ */}
      {/* Header Halaman (Konsisten dengan Pengajuan KP)               */}
      {/* ============================================================ */}
      {header}
      <ErrorBanner title="Gagal Menyegarkan Pengajuan ISCP" message={error} onRetry={loadPageData} />

      {/* 1. Banner Jadwal Akademik & Prasyarat Terintegrasi (Bento Card) */}
      <IscpScheduleBanner
        jadwal={
          activePeriodInfo
            ? {
                tahun_ajaran: activePeriodInfo.periode?.tahun_ajaran,
                semester: activePeriodInfo.periode?.semester,
                tgl_mulai: activePeriodInfo.tanggal_buka,
                tgl_selesai: activePeriodInfo.tanggal_tutup,
                is_open: isPeriodOpen,
              }
            : null
        }
        isPrasyaratKp={Boolean(eligibility?.is_prasyarat_kp_terpenuhi)}
        dataDiri={eligibility?.data_diri}
        prefillLanjut={eligibility?.prefill_lanjut}
        isSubmittedState={isSubmittedState}
      />

      {/* 2. Tampilan Konten: Mode Tracking vs Mode Formulir */}
      {isSubmittedState ? (
        <section id="pelacakan-pengajuan" className="space-y-6">
          <IscpApplicationTracker
            detail={activePengajuan}
            onOpenProposalRevision={() => setProposalRevisionModalOpen(true)}
            onOpenHistory={() => setHistoryModalOpen(true)}
          />

          {/* Panel Revisi Administratif bila Admin Prodi memberi BELUM_OK */}
          <IscpAdministrativeRevision
            detail={activePengajuan}
            onSuccess={loadPageData}
          />

          {/* Pengunggah Berkas (mode review / perbaikan bila BELUM_OK) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <IscpDocumentUploader
                pengajuanId={activePengajuan?.id || null}
                requirements={activePengajuan?.persyaratan || []}
                dokumenList={activePengajuan?.dokumen_pengajuan || []}
                onUpload={handleUploadDocument}
                onDownload={handleDownloadDocument}
                editable={
                  activePengajuan?.status_pemeriksaan_berkas === "BELUM_OK"
                }
                disabled={isSavingDraft || isSubmitting}
              />
            </div>
            <div className="lg:col-span-4">
              <IscpChecklistSidebar
                formData={formData}
                pilihanTopik={pilihanTopik}
                requirements={activePengajuan?.persyaratan || []}
                dokumenList={activePengajuan?.dokumen_pengajuan || []}
                isPrasyaratKp={Boolean(eligibility?.is_prasyarat_kp_terpenuhi)}
                dataDiri={eligibility?.data_diri}
                isOpen={isPeriodOpen}
                setujuPernyataan={setujuPernyataan}
                onTogglePernyataan={setSetujuPernyataan}
                onSaveDraft={handleSaveDraft}
                onSubmitPengajuan={() => setConfirmSubmitOpen(true)}
                isSaving={isSavingDraft}
                isSubmitting={isSubmitting}
                readOnly={true}
              />
            </div>
          </div>
        </section>
      ) : (
        /* KONDISI B: Mode Formulir Pengisian Draf */
        <div id="formulir-pengajuan" className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Kolom Kiri: Formulir Utama & Pengunggah Dokumen */}
            <div className="space-y-6 lg:col-span-8">
              <IscpGeneralForm
                formData={formData}
                onChange={handleFormChange}
                pilihanTopik={pilihanTopik}
                onSelectPilihanTopik={handleSelectPilihanTopik}
                errors={formErrors}
                temaOptions={eligibility?.tema_penelitian || []}
                prefillLanjut={eligibility?.prefill_lanjut}
                canContinuation={Boolean(
                  activePengajuan?.pilihan_topik === "LANJUT" ||
                  (eligibility?.prefill_lanjut &&
                    activePeriodInfo?.can_create_jalur?.LANJUT !== false),
                )}
                disabled={isSavingDraft || isSubmitting}
                readOnly={false}
              />

              <IscpDocumentUploader
                pengajuanId={activePengajuan?.id || null}
                requirements={effectiveRequirements}
                dokumenList={activePengajuan?.dokumen_pengajuan || []}
                onUpload={handleUploadDocument}
                onDownload={handleDownloadDocument}
                editable={true}
                disabled={isSavingDraft || isSubmitting}
              />
            </div>

            {/* Kolom Kanan: Sidebar Ringkasan & Aksi */}
            <div className="lg:col-span-4">
              <IscpChecklistSidebar
                formData={formData}
                pilihanTopik={pilihanTopik}
                requirements={effectiveRequirements}
                dokumenList={activePengajuan?.dokumen_pengajuan || []}
                isPrasyaratKp={Boolean(eligibility?.is_prasyarat_kp_terpenuhi)}
                dataDiri={eligibility?.data_diri}
                isOpen={isPeriodOpen}
                setujuPernyataan={setujuPernyataan}
                onTogglePernyataan={setSetujuPernyataan}
                onSaveDraft={handleSaveDraft}
                onSubmitPengajuan={() => setConfirmSubmitOpen(true)}
                isSaving={isSavingDraft}
                isSubmitting={isSubmitting}
                readOnly={false}
              />
            </div>
          </div>
        </div>
      )}

      {/* Dialog Konfirmasi Submit Pengajuan */}
      <ConfirmDialog
        open={confirmSubmitOpen}
        onClose={() => setConfirmSubmitOpen(false)}
        onConfirm={handleConfirmSubmit}
        variant="primary"
        badge="Konfirmasi Pengajuan ISCP"
        title="Kirim Pengajuan Capstone Project Sekarang?"
        description="Setelah dikirimkan, berkas pengajuan Anda akan diteruskan ke Admin Program Studi untuk proses verifikasi administrasi dan Anda tidak dapat lagi mengubah data draf ini."
        confirmLabel="Ya, Kirim Pengajuan"
        cancelLabel="Periksa Kembali"
        loading={isSubmitting}
      />

      {/* Modal Revisi Proposal */}
      <IscpProposalRevisionModal
        open={proposalRevisionModalOpen}
        detail={activePengajuan}
        onClose={() => setProposalRevisionModalOpen(false)}
        onSuccess={loadPageData}
      />

      {/* Modal Riwayat Status & Log Reviewer */}
      <IscpApplicationHistory
        open={historyModalOpen}
        pengajuanId={activePengajuan?.id}
        onClose={() => setHistoryModalOpen(false)}
      />
    </div>
  );
}
