import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import ErrorBanner from "../../common/ErrorBanner.jsx";
import StudentPageLoadError from "../StudentPageLoadError.jsx";
import StudentPageSkeleton from "../StudentPageSkeleton.jsx";
import ConfirmDialog from "../../common/ConfirmDialog.jsx";
import {
  ApplicationAdministrativeRevision,
  ApplicationHistory,
  ApplicationTracker,
  ApplicationChecklistSidebar,
  ApplicationDocumentUploader,
  ApplicationForm,
  ApplicationProposalRevisionModal,
  ApplicationScheduleBanner,
} from "./index.js";
import {
  buildIscpDraftPayload,
  buildIscpUpdatePayload,
  selectIscpApplication,
  selectIscpPeriod,
  validateIscpDraftNumbers,
} from "../../../utils/iscpForm.js";
import { canEditApplicationDraft, selectApplicationPath } from "../../../utils/iscpForm.js";
import useStageReviews from "../../../hooks/useStageReviews.js";
import { ApplicationRejection, isRegularApplicationRejected, RetryBackButton } from './ApplicationRejection.jsx';
import { useToast } from "../../../context/ToastContext.jsx";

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

function applicationDraftForm(eligibility, detail) {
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

export default function RegularApplicationWorkspace({ config }) {
  const { stage, prerequisiteStage, title, description, periodsKey, sourceKey, prerequisiteKey, api, errorMessage } = config;
  const viewStage = { stage, prerequisiteStage };
  const pageKey = [`student-${stage.toLowerCase()}-page`];
  const isTa = stage === 'TA';
  const toast = useToast();

  // State Halaman
  const queryClient = useQueryClient();
  const [cachedPage] = useState(() => queryClient.getQueryData(pageKey));
  const [loading, setLoading] = useState(!cachedPage);
  const [error, setError] = useState(null);
  const pageRequest = useRef(null);
  const draftIsDirty = useRef(false);

  // Data Master & Kelayakan
  const [eligibility, setEligibility] = useState(cachedPage?.eligibility ?? null);
  const [activePengajuan, setActivePengajuan] = useState(cachedPage?.detail ?? null);
  const [retryId, setRetryId] = useState(null);
  const activePeriodInfo = selectIscpPeriod(eligibility?.[periodsKey]);
  const rejected = isRegularApplicationRejected(activePengajuan);
  const canRetry = rejected && activePeriodInfo?.can_create === true &&
    activePeriodInfo.penolakan_terakhir?.id === activePengajuan.id;
  const retrying = canRetry && retryId === activePengajuan.id;
  const draftApplication = retrying ? null : activePengajuan;
  const isSubmittedState = Boolean(draftApplication && draftApplication.status_pengajuan !== 'DRAFT');

  // State Formulir
  const [pilihanTopik, setPilihanTopik] = useState(() =>
    cachedPage?.detail?.pilihan_topik ?? selectApplicationPath(cachedPage?.eligibility, selectIscpPeriod(cachedPage?.eligibility?.[periodsKey]), true),
  );
  const [formData, setFormData] = useState(() => applicationDraftForm(cachedPage?.eligibility, cachedPage?.detail));
  const [formErrors, setFormErrors] = useState({});
  const [setujuPernyataan, setSetujuPernyataan] = useState(false);

  // State Aksi & Dialog
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [proposalRevisionModalOpen, setProposalRevisionModalOpen] =
    useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const taDetailQuery = useQuery({
    queryKey: ['ta-student-detail', activePengajuan?.id],
    queryFn: ({ signal }) => api.getDetail(activePengajuan.id, { signal }),
    enabled: isTa && Boolean(activePengajuan && activePengajuan.status_pengajuan !== 'DRAFT'),
  });
  const trackedApplication = (isTa ? taDetailQuery.data : null) ?? activePengajuan;
  const { reviews, reviewError } = useStageReviews(stage, trackedApplication, api.getReviews);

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
        api.getEligibility({ signal }),
        api.list({}, { signal }),
      ]);

      if (signal.aborted) return;


      // Tentukan periode aktif
      const activePeriod = selectIscpPeriod(eligibilityRes?.[periodsKey]);
      const periodId = activePeriod?.periode?.id || null;

      const { selected } = selectIscpApplication(applicationsRes, periodId);

      const selectedId = activePeriod?.pengajuan_id ?? selected?.id ??
        (!activePeriod?.can_create ? applicationsRes.find(isRegularApplicationRejected)?.id : null);
      const detail = selectedId ? await api.getDetail(selectedId, { signal }) : null;
      if (signal.aborted) return;

      if (isTa && detail) queryClient.setQueryData(['ta-student-detail', detail.id], detail);
      setEligibility(eligibilityRes);
      setActivePengajuan(detail);
      queryClient.setQueryData(pageKey, { eligibility: eligibilityRes, detail });

      const sameDraft = (detail?.id ?? null) === (activePengajuan?.id ?? null);
      if (draftIsDirty.current && sameDraft && (!detail || detail.status_pengajuan === "DRAFT" || retrying)) return;
      draftIsDirty.current = false;
      setPilihanTopik(detail?.pilihan_topik ?? selectApplicationPath(eligibilityRes, activePeriod, true));
      setFormData(applicationDraftForm(eligibilityRes, detail));
    } catch (err) {
      if (!signal.aborted) {
        setError(errorMessage(err));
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
    if (draftApplication?.id) {
      toast.warning(`Jalur pengajuan ${stage} sudah ditetapkan saat draf dibuat.`);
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
  const isPeriodOpen = Boolean(
    activePeriodInfo?.is_open ?? activePeriodInfo?.can_create,
  );
  const activePeriodId = activePeriodInfo?.periode?.id || null;
  const nextOpening = (eligibility?.[periodsKey] ?? [])
    .filter((period) => period.reason_code === 'JADWAL_BELUM_DIBUKA')
    .map((period) => period.tanggal_buka).sort()[0];
  const pengajuanPrasyaratId = eligibility?.[sourceKey] || null;
  const hasPrerequisite = Boolean(eligibility?.[prerequisiteKey]);
  const canSave = canEditApplicationDraft({
    application: draftApplication,
    period: activePeriodInfo,
    hasPrerequisite,
    path: pilihanTopik,
  });

  function startRetry() {
    const currentPath = activePengajuan.pilihan_topik;
    const path = activePeriodInfo.can_create_jalur?.[currentPath]
      ? currentPath : selectApplicationPath(eligibility, activePeriodInfo, true);
    const values = applicationDraftForm(eligibility, activePengajuan);
    if (path === 'LANJUT') values.tema_penelitian_id = String(eligibility.prefill_lanjut.tema_penelitian_id);
    draftIsDirty.current = true;
    setRetryId(activePengajuan.id);
    setPilihanTopik(path);
    setFormData(values);
    setFormErrors({});
    setSetujuPernyataan(false);
  }

  // Persyaratan dokumen aktif (dari draf atau dari konfigurasi kelayakan per jalur)
  const effectiveRequirements =
    draftApplication?.persyaratan?.length
      ? draftApplication.persyaratan
      : (eligibility?.persyaratan || [])
          .filter(
            (r) =>
              r.pilihan_topik === pilihanTopik &&
              (!activePeriodId || r.periode_akademik_id === activePeriodId),
          )
          .sort((a, b) => a.urutan_tampil - b.urutan_tampil);

  const validateDraft = () => {
    const errors = validateIscpDraftNumbers(formData);
    if (isTa && pilihanTopik === 'BARU' && !Number(formData.tema_penelitian_id)) {
      errors.tema_penelitian_id = 'Pilih tema penelitian.';
    }
    if (isTa && (formData.judul_penelitian?.trim()?.length ?? 0) < 5) {
      errors.judul_penelitian = 'Isi judul penelitian minimal 5 karakter.';
    }
    setFormErrors(errors);
    if (!Object.keys(errors).length) return true;
    toast.error("Harap periksa kembali isian formulir.");
    return false;
  };

  const createDraftForActivePeriod = () => {
    if (!activePeriodId)
      throw new Error(`Jadwal pendaftaran ${stage} belum dibuka untuk periode ini.`);
    return api.createDraft(
      buildIscpDraftPayload(formData, {
        pilihanTopik,
        periodeAkademikId: activePeriodId,
        pengajuanPrasyaratId,
      }),
    );
  };

  const saveDraftChanges = async (id) => {
    await api.updateDraft(id, buildIscpUpdatePayload(formData, pilihanTopik));
    draftIsDirty.current = false;
  };

  const handleSaveDraft = async () => {
    if (!canSave || !validateDraft()) return;

    pageRequest.current?.abort();
    setIsSavingDraft(true);
    try {
      if (draftApplication?.id) {
        // Update Draf yang ada
        await saveDraftChanges(draftApplication.id);
        toast.success(`Draf pengajuan ${stage} berhasil diperbarui.`);
      } else {
        await createDraftForActivePeriod();
        setRetryId(null);
        draftIsDirty.current = false;
        toast.success(`Draf pengajuan ${stage} berhasil disimpan.`);
      }
      await loadPageData();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Handler Unggah Berkas Persyaratan
  const handleUploadDocument = async (kodeJenis, file) => {
    pageRequest.current?.abort();
    await api.uploadDocument(draftApplication.id, kodeJenis, file);
    toast.success("Berkas berhasil diunggah.");
    await loadPageData();
  };

  // Handler Unduh Berkas
  const handleDownloadDocument = async (docId, fileName = "Dokumen.pdf") => {
    if (!activePengajuan?.id) return;
    try {
      const blob = await api.downloadDocument(activePengajuan.id, docId);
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
    if (!canSave || isSavingDraft || isSubmitting) return;
    if (!draftApplication?.id) {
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
      if (draftIsDirty.current) await saveDraftChanges(draftApplication.id);
      const submitted = await api.submit(draftApplication.id);
      if (isTa && submitted) {
        const detail = { ...draftApplication, ...submitted };
        queryClient.setQueryData(['ta-student-detail', detail.id], detail);
        setActivePengajuan(detail);
        queryClient.setQueryData(pageKey, { eligibility, detail });
      }
      toast.success(`Pengajuan ${stage} berhasil dikirim ke Admin Program Studi.`);
      setConfirmSubmitOpen(false);
      await loadPageData();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const header = (
    <header className="border-b border-line pb-5">
      <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
        Portal Akademik Mahasiswa
      </span>
      <h1 className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-ink">
        {title}
      </h1>
      <p className="mt-1 text-xs sm:text-sm text-secondary">
        {description}
      </p>
    </header>
  );

  // Loading Skeleton State (Selaras dengan Pengajuan KP)
  if (loading) return <StudentPageSkeleton header={header} page="pengajuan" label={`Memuat pengajuan ${stage}`} />;

  // Error State
  if (error && !activePengajuan && !eligibility) {
    return <StudentPageLoadError
      header={header}
      title={`Gagal Memuat Pengajuan ${stage}`}
      description={error}
      onRetry={loadPageData}
      retrying={loading}
    />;
  }

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-screen-2xl space-y-6">
      {/* ============================================================ */}
      {/* Header Halaman (Konsisten dengan Pengajuan KP)               */}
      {/* ============================================================ */}
      {header}
      <ErrorBanner title={`Gagal Menyegarkan Pengajuan ${stage}`} message={error} onRetry={loadPageData} />

      {!isSubmittedState && (
        <div className="page-entrance-item">
          <ApplicationScheduleBanner
            {...viewStage}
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
            prerequisiteMet={eligibility?.[prerequisiteKey]}
            prefillLanjut={eligibility?.prefill_lanjut}
          />
        </div>
      )}

      <div className="page-entrance-item [--entrance-delay:40ms]">
        {/* 2. Tampilan Konten: Mode Tracking vs Mode Formulir */}
        {isSubmittedState ? (
          <section id="pelacakan-pengajuan" className="space-y-6">
            <ApplicationTracker
              {...viewStage}
              guidanceEnabled={!isTa}
              detail={trackedApplication}
              reviews={reviews}
              reviewError={reviewError}
              onOpenProposalRevision={() => setProposalRevisionModalOpen(true)}
              reviseProposal={api.reviseProposal}
              onProposalRevised={loadPageData}
              resolveError={errorMessage}
              onOpenHistory={() => setHistoryModalOpen(true)}
              rejection={rejected ? <ApplicationRejection application={trackedApplication}
                reason={activePeriodInfo?.reason_code} nextOpening={nextOpening} onStart={canRetry ? startRetry : undefined} /> : undefined}
            />

            <ApplicationAdministrativeRevision
              key={trackedApplication.id}
              stage={stage}
              api={{
                uploadDocument: api.uploadDocument,
                saveFields: (id, kategori, fields) => api.reviseAdministration(id, { aksi: 'SIMPAN', kategori, fields }),
                async send(id, categories, onSent) {
                  for (const kategori of categories) {
                    await api.reviseAdministration(id, { aksi: 'KIRIM', kategori });
                    onSent(kategori);
                  }
                },
              }}
              errorMessage={errorMessage}
              detail={trackedApplication}
              onRefresh={loadPageData}
            />
          </section>
        ) : (
          /* KONDISI B: Mode Formulir Pengisian Draf */
          <div id="formulir-pengajuan" className="space-y-6">
            {retrying && <RetryBackButton onBack={() => { setRetryId(null); draftIsDirty.current = false; }} disabled={isSavingDraft} />}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Kolom Kiri: Formulir Utama & Pengunggah Dokumen */}
              <div className="space-y-6 lg:col-span-8">
                <ApplicationForm
                  {...viewStage}
                  canStartNew={draftApplication ? pilihanTopik === "BARU" : activePeriodInfo?.can_create_jalur?.BARU === true}
                  formData={formData}
                  onChange={handleFormChange}
                  pilihanTopik={pilihanTopik}
                  onSelectPilihanTopik={handleSelectPilihanTopik}
                  errors={formErrors}
                  temaOptions={eligibility?.tema_penelitian || []}
                  prefillLanjut={eligibility?.prefill_lanjut}
                  canContinuation={Boolean(
                    draftApplication?.pilihan_topik === "LANJUT" ||
                    (!draftApplication && eligibility?.prefill_lanjut &&
                      activePeriodInfo?.can_create_jalur?.LANJUT === true),
                  )}
                  disabled={isSavingDraft || isSubmitting}
                  readOnly={!canSave}
                />

                <ApplicationDocumentUploader
                  stage={stage}
                  downloadDocument={api.downloadDocument}
                  errorMessage={errorMessage}
                  pengajuanId={draftApplication?.id || null}
                  requirements={effectiveRequirements}
                  dokumenList={draftApplication ? trackedApplication?.dokumen_pengajuan || [] : []}
                  onUpload={handleUploadDocument}
                  onDownload={handleDownloadDocument}
                  editable={true}
                  disabled={isSavingDraft || isSubmitting || !canSave}
                />
            </div>

            {/* Kolom Kanan: Sidebar Ringkasan & Aksi */}
            <div className="lg:col-span-4">
              <ApplicationChecklistSidebar
                stage={stage}
                canSave={canSave}
                formData={formData}
                pilihanTopik={pilihanTopik}
                requirements={effectiveRequirements}
                dokumenList={draftApplication ? trackedApplication?.dokumen_pengajuan || [] : []}
                isPrasyaratKp={hasPrerequisite}
                dataDiri={eligibility?.data_diri}
                isOpen={isPeriodOpen}
                canSend={Boolean(draftApplication && canSave)}
                setujuPernyataan={setujuPernyataan}
                onTogglePernyataan={setSetujuPernyataan}
                onSaveDraft={handleSaveDraft}
                onSubmitPengajuan={() => setConfirmSubmitOpen(true)}
                isSaving={isSavingDraft}
                isSubmitting={isSubmitting}
              />
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Dialog Konfirmasi Submit Pengajuan */}
      <ConfirmDialog
        open={confirmSubmitOpen}
        onClose={() => setConfirmSubmitOpen(false)}
        onConfirm={handleConfirmSubmit}
        variant="primary"
        badge={`Konfirmasi Pengajuan ${stage}`}
        title={isTa ? "Kirim Pengajuan Tugas Akhir Sekarang?" : "Kirim Pengajuan Capstone Project Sekarang?"}
        description="Setelah dikirimkan, berkas pengajuan Anda akan diteruskan ke Admin Program Studi untuk proses verifikasi administrasi dan Anda tidak dapat lagi mengubah data draf ini."
        confirmLabel="Ya, Kirim Pengajuan"
        cancelLabel="Periksa Kembali"
        loading={isSubmitting}
      />

      {/* Modal Revisi Proposal */}
      {proposalRevisionModalOpen && <ApplicationProposalRevisionModal
        stage={stage}
        reviseProposal={api.reviseProposal}
        open={proposalRevisionModalOpen}
        detail={trackedApplication}
        reviews={reviews}
        proposalId={reviews?.dokumen_pengajuan_id}
        resolveError={errorMessage}
        onClose={() => setProposalRevisionModalOpen(false)}
        onSuccess={loadPageData}
      />}

      {/* Modal Riwayat Status & Log Reviewer */}
      {historyModalOpen && <ApplicationHistory
        stage={stage}
        getHistory={api.getHistory}
        errorMessage={errorMessage}
        open={historyModalOpen}
        pengajuanId={activePengajuan?.id}
        onClose={() => setHistoryModalOpen(false)}
      />}
    </div>
  );
}
