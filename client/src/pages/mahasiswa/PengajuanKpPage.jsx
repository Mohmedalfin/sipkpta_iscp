import PageTitle from '../../components/common/PageTitle.jsx';
import RefreshButton from '../../components/common/RefreshButton.jsx';
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import StudentPageLoadError from '../../components/mahasiswa/StudentPageLoadError.jsx';
import StudentPageSkeleton from '../../components/mahasiswa/StudentPageSkeleton.jsx';
import { ApplicationRejection, isRegularApplicationRejected, RetryBackButton } from '../../components/mahasiswa/pengajuan-bersama/ApplicationRejection.jsx';
import useKpReviews from '../../hooks/useKpReviews.js';
import useLiveKpDetail from '../../hooks/useLiveKpDetail.js';
import { useToast } from '../../context/ToastContext.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import {
  IconArrowLeft,
  IconCheckCircle,
  IconClipboardCheck,
  IconSpinner,
} from '../../components/common/Icons.jsx';
import {
  KpAdministrativeRevision,
  KpApplicationTracker,
  KpChecklistSidebar,
  KpDocumentUploader,
  KpGeneralForm,
  KpLockedState,
  KpPrerequisiteCheck,
  KpScheduleBanner,
} from '../../components/mahasiswa/pengajuan-kp/index.js';
import { buildKpFormPayload, canRefreshKpTracking, selectKpApplication, validateKpDraftNumbers } from '../../utils/kpForm.js';
import { useOnServerRecovered } from '../../hooks/useServerStatus.js';
import {
  KP_STATUS_PENGAJUAN,
  createKpDraft,
  getKpApplicationDetail,
  getKpFormOptions,
  getKpReviews,
  listAllOwnKpApplications,
  pengajuanKpErrorMessage,
  submitKpApplication,
  updateKpDraft,
} from '../../services/pengajuanKp.js';

const INITIAL_FORM_STATE = Object.freeze({
  objek_penelitian: '',
  lokasi_penelitian: '',
  tema_penelitian_id: '',
  judul_penelitian: '',
  usulan_pembimbing_id: '',
  ipk_saat_pengajuan: '',
  jumlah_sks_saat_pengajuan: '',
  memiliki_nilai_de: null,
  daftar_mk_nilai_de: '',
  sudah_bayar_spp_variabel: null,
});

/**
 * Halaman Orkestrator Pengajuan Kerja Praktik (KP) Mahasiswa - SIPKITA
 * Mengatur siklus hidup formulir pengajuan: Draf, Validasi, Unggah Berkas, Submit, dan Pelacakan
 */
const KP_PAGE_KEY = ['student-kp-page'];

function formFromKpDetail(detail, fromRejected = false) {
  if (!fromRejected && detail?.status_pengajuan !== KP_STATUS_PENGAJUAN.DRAFT) return INITIAL_FORM_STATE;
  return {
    objek_penelitian: detail.versi_topik?.objek_penelitian || '',
    lokasi_penelitian: detail.versi_topik?.lokasi_penelitian || '',
    tema_penelitian_id: detail.topik_penelitian?.tema_penelitian?.id || '',
    judul_penelitian: detail.versi_topik?.judul_penelitian || '',
    usulan_pembimbing_id: fromRejected ? '' : detail.usulan_pembimbing?.id || '',
    ipk_saat_pengajuan: detail.ipk_saat_pengajuan ?? '',
    jumlah_sks_saat_pengajuan: detail.jumlah_sks_saat_pengajuan ?? '',
    memiliki_nilai_de: detail.memiliki_nilai_de,
    daftar_mk_nilai_de: detail.daftar_mk_nilai_de || '',
    sudah_bayar_spp_variabel: detail.sudah_bayar_spp_variabel,
  };
}

export default function PengajuanKpPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  // State Utama Halaman
  const [cachedPage] = useState(() => queryClient.getQueryData(KP_PAGE_KEY));
  const [loading, setLoading] = useState(!cachedPage);
  const draftIsDirty = useRef(false);
  const [error, setError] = useState(null);
  const [trackingError, setTrackingError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const refreshInFlight = useRef(false);

  // Data Master & Opsi Form dari Backend
  const [opsiForm, setOpsiForm] = useState(cachedPage?.options ?? null);

  // Detail Pengajuan Aktif Mahasiswa (bila ada)
  const [activePengajuan, setActivePengajuan] = useState(cachedPage?.detail ?? null);
  const [retryId, setRetryId] = useState(null);
  const rejected = isRegularApplicationRejected(activePengajuan);
  const canRetry = rejected && opsiForm?.can_create === true &&
    opsiForm.penolakan_terakhir?.id === activePengajuan.id;
  const retrying = canRetry && retryId === activePengajuan.id;
  const draftApplication = retrying ? null : activePengajuan;
  useLiveKpDetail(activePengajuan, setActivePengajuan);
  const { reviews, reviewError } = useKpReviews(activePengajuan);
  const loadSequence = useRef(0);

  // State Formulir Pengajuan
  const [formData, setFormData] = useState(() => formFromKpDetail(cachedPage?.detail));
  const [formErrors, setFormErrors] = useState({});
  const [setujuPernyataan, setSetujuPernyataan] = useState(false);

  // Loading Actions State
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);

  /**
   * Memuat opsi form, status jadwal, kelengkapan data diri, dan pengajuan KP aktif
   */
  const loadPageData = async () => {
    const sequence = ++loadSequence.current;
    if (!opsiForm && !activePengajuan) setLoading(true);
    setError(null);
    setTrackingError('');

    try {
      const [applicationsResult, optionsResult] = await Promise.allSettled([
        listAllOwnKpApplications(), getKpFormOptions('KP'),
      ]);
      if (sequence !== loadSequence.current) return;
      if (applicationsResult.status === 'rejected') throw applicationsResult.reason;
      const applications = applicationsResult.value;
      const optionsRes = optionsResult.status === 'fulfilled' ? optionsResult.value : null;
      const normalizedOptions = optionsRes && {
        ...optionsRes,
        tema_penelitian: optionsRes.tema,
        dosen_pembimbing: optionsRes.kandidat_pembimbing,
        jadwal: {
          ...optionsRes.jadwal,
          tgl_mulai: optionsRes.jadwal.tanggal_buka,
          tgl_selesai: optionsRes.jadwal.tanggal_tutup,
          tahun_ajaran: optionsRes.periode.tahun_ajaran,
          semester: optionsRes.periode.semester,
        },
      };
      if (normalizedOptions) setOpsiForm(normalizedOptions);
      const selected = selectKpApplication(
        applications, optionsRes?.periode?.id ?? opsiForm?.periode?.id ?? null,
      ) ?? (!optionsRes?.can_create ? applications.find(isRegularApplicationRejected) : null);
      const detail = selected ? await getKpApplicationDetail(selected.id) : null;
      if (sequence !== loadSequence.current) return;
      setActivePengajuan(detail);
      if (detail) queryClient.setQueryData(['kp-detail', detail.id], detail);
      if (optionsRes) {
        queryClient.setQueryData(KP_PAGE_KEY, { options: normalizedOptions, detail });
      }
      const canKeepDraft = draftIsDirty.current &&
        (!activePengajuan || detail?.id === activePengajuan.id) &&
        (!detail || detail.status_pengajuan === KP_STATUS_PENGAJUAN.DRAFT || (retrying && detail.id === retryId));
      if (!canKeepDraft) {
        draftIsDirty.current = false;
        setFormData(formFromKpDetail(detail));
      }
      if (!optionsRes) {
        setError(pengajuanKpErrorMessage(optionsResult.reason, 'Jadwal KP belum tersedia.'));
      }
    } catch (err) {
      if (sequence !== loadSequence.current) return;
      const msg = pengajuanKpErrorMessage(err, 'Gagal memuat formulir pengajuan KP.');
      setError(msg);
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  };

  useEffect(() => {
    loadPageData();
    return () => { loadSequence.current += 1; };
  }, []);
  useOnServerRecovered(loadPageData);

  /**
   * Handler perubahan nilai input formulir
   */
  const handleFormChange = (fieldName, value) => {
    draftIsDirty.current = true;
    setFormData((prev) => ({
      ...prev,
      [fieldName]: value,
    }));

    // Hapus error inline pada field yang sedang diedit
    if (formErrors[fieldName]) {
      setFormErrors((prev) => {
        const copy = { ...prev };
        delete copy[fieldName];
        return copy;
      });
    }
  };

  /**
   * Validasi client sebelum menyimpan draf awal
   */
  const validateForDraft = () => {
    const errors = validateKpDraftNumbers(formData);
    if (!formData.tema_penelitian_id) {
      errors.tema_penelitian_id = 'Pilih tema penelitian terlebih dahulu untuk menyimpan draf.';
    }
    if (!formData.judul_penelitian?.trim()) {
      errors.judul_penelitian = 'Tuliskan usulan judul KP untuk menyimpan draf.';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  /**
   * Menyimpan isian formulir sebagai Draf di server
   */
  const handleSaveDraft = async () => {
    if (isSavingDraft || isSubmitting) return;
    if (!validateForDraft()) {
      toast.error('Lengkapi Tema Penelitian dan Usulan Judul terlebih dahulu untuk menyimpan draf.');
      return;
    }

    loadSequence.current += 1;
    setIsSavingDraft(true);
    try {
      const payload = buildKpFormPayload(formData);

      let resultApp;
      if (draftApplication?.id) {
        // Update draft yang ada
        resultApp = await updateKpDraft(draftApplication.id, payload);
        toast.success('Draf pengajuan KP berhasil diperbarui.');
      } else {
        // Buat draft pengajuan baru
        resultApp = await createKpDraft(payload);
        toast.success('Draf pengajuan KP berhasil dibuat! Anda sekarang dapat mengunggah berkas persyaratan.');
      }

      // Muat ulang detail pengajuan terbaru agar ID dan relasi tersinkron
      const detail = await getKpApplicationDetail(resultApp.id);
      setActivePengajuan(detail);
      setRetryId(null);
      draftIsDirty.current = false;
      queryClient.setQueryData(KP_PAGE_KEY, (page) => page && ({ ...page, detail }));
    } catch (err) {
      const msg = pengajuanKpErrorMessage(err, 'Gagal menyimpan draf pengajuan KP.');
      toast.error(msg);
    } finally {
      setIsSavingDraft(false);
    }
  };

  /**
   * Callback saat satu berkas dokumen berhasil diunggah (refresh detail)
   */
  const handleDocumentUploaded = async () => {
    if (!activePengajuan?.id) return;
    loadSequence.current += 1;
    try {
      const detail = await getKpApplicationDetail(activePengajuan.id);
      setActivePengajuan(detail);
      queryClient.setQueryData(KP_PAGE_KEY, (page) => page && ({ ...page, detail }));
    } catch {
      // Abaikan jika background refresh gagal sesaat
    }
  };

  /**
   * Buka konfirmasi submit
   */
  const handleOpenSubmitConfirm = () => {
    setConfirmSubmitOpen(true);
  };

  /**
   * Eksekusi pengiriman pengajuan (Submit) ke Program Studi
   */
  const handleConfirmSubmit = async () => {
    if (isSubmitting) return;
    if (!draftApplication?.id) {
      toast.error('Draf pengajuan tidak ditemukan. Silakan simpan draf terlebih dahulu.');
      return;
    }
    if (!validateForDraft() || typeof formData.memiliki_nilai_de !== 'boolean' ||
        typeof formData.sudah_bayar_spp_variabel !== 'boolean') {
      toast.error('Lengkapi jawaban akademik dan SPP Variabel sebelum mengirim pengajuan.');
      return;
    }

    loadSequence.current += 1;
    setIsSubmitting(true);
    try {
      // 1. Simpan perubahan form terakhir terlebih dahulu
      await updateKpDraft(draftApplication.id, buildKpFormPayload(formData));

      // 2. Eksekusi pengiriman pengajuan (Submit)
      await submitKpApplication(draftApplication.id, true);

      toast.success('Pengajuan Kerja Praktik berhasil dikirimkan ke Program Studi!');
      setConfirmSubmitOpen(false);

      // 3. Muat ulang data halaman untuk beralih ke tampilan Tracker
      await loadPageData();
    } catch (err) {
      const msg = pengajuanKpErrorMessage(
        err,
        'Pengajuan belum dapat dikirimkan. Pastikan seluruh berkas dan syarat terpenuhi.'
      );
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isEditingApplication = !canRefreshKpTracking(activePengajuan);

  async function refreshTracking() {
    if (isEditingApplication || refreshInFlight.current || isSavingDraft || isSubmitting) return;
    refreshInFlight.current = true;
    setRefreshing(true);
    setTrackingError('');
    const id = activePengajuan.id;
    const sequence = loadSequence.current;
    try {
      const [detail] = await Promise.all([
        queryClient.fetchQuery({ queryKey: ['kp-detail', id], staleTime: 0,
          queryFn: ({ signal }) => getKpApplicationDetail(id, { signal }) }),
        queryClient.fetchQuery({ queryKey: ['kp-reviews', id], staleTime: 0,
          queryFn: ({ signal }) => getKpReviews(id, { signal }) }),
      ]);
      if (sequence === loadSequence.current) {
        setActivePengajuan(detail);
        queryClient.setQueryData(KP_PAGE_KEY, (page) => page && ({ ...page, detail }));
      }
    } catch (err) {
      if (sequence === loadSequence.current) {
        setTrackingError(pengajuanKpErrorMessage(err, 'Gagal menyegarkan pengajuan.'));
      }
    } finally {
      refreshInFlight.current = false;
      setRefreshing(false);
    }
  }

  // =========================================================================
  const header = (
    <div className="border-b border-line pb-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
            Portal Akademik Mahasiswa
          </span>
          <PageTitle className="mt-1">
            Pengajuan Kerja Praktik (KP)
          </PageTitle>
          <p className="mt-1 text-xs sm:text-sm text-secondary">
            Formulir usulan instansi mitra, topik perancangan sistem, kelayakan akademik, dan pelacakan verifikasi Program Studi.
          </p>
        </div>

        {!isEditingApplication && (
        <div className="flex items-center gap-2">
          <RefreshButton onRefresh={refreshTracking} refreshing={refreshing}
            disabled={isSavingDraft || isSubmitting} title="Segarkan data pengajuan" />
        </div>
        )}
      </div>
    </div>
  );

  // RENDER: Loading Skeleton
  // =========================================================================
  if (loading) return <StudentPageSkeleton header={header} page="pengajuan" label="Memuat pengajuan KP" />;

  // =========================================================================
  // RENDER: Error State
  // =========================================================================
  if (error && !activePengajuan && !opsiForm) {
    return <StudentPageLoadError
      header={header}
      title="Gagal Memuat Pengajuan KP"
      description={error}
      onRetry={loadPageData}
      retrying={loading}
    />;
  }

  const isScheduleOpen = Boolean(opsiForm?.jadwal?.is_open);
  const isSubmittedState =
    draftApplication && (draftApplication.status_pengajuan !== KP_STATUS_PENGAJUAN.DRAFT || !opsiForm);

  // Normalisasi daftar berkas terunggah
  const dokumenList = draftApplication?.dokumen_pengajuan || [];
  const opening = opsiForm?.jadwal?.tgl_mulai;
  const nextOpening = opening && new Date(opening).getTime() > Date.now() ? opening : null;

  function startRetry() {
    draftIsDirty.current = true;
    setRetryId(activePengajuan.id);
    setFormData(formFromKpDetail(activePengajuan, true));
    setFormErrors({});
    setSetujuPernyataan(false);
  }

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-screen-2xl space-y-6">
      {/* ============================================================ */}
      {/* Header Halaman                                               */}
      {/* ============================================================ */}
      {header}

      {/* ============================================================ */}
      {/* 1. Banner Jadwal Akademik & Prasyarat Data Diri              */}
      {/* ============================================================ */}
      {!isSubmittedState && (
        <div className="page-entrance-item">
          <KpScheduleBanner
            jadwal={opsiForm?.jadwal}
            dataDiri={opsiForm?.data_diri}
            loading={loading}
          />
        </div>
      )}

      <ErrorBanner
        title="Gagal Menyegarkan Pengajuan KP"
        message={error || trackingError}
        onRetry={error ? loadPageData : refreshTracking}
        retrying={refreshing}
      />

      <div className="page-entrance-item [--entrance-delay:40ms]">
        {/* KONDISI A: Pengajuan Sudah Terkirim (Tracking State) */}
        {isSubmittedState ? (
          <section id="pelacakan-kp" className="space-y-6">
            <KpApplicationTracker
              pengajuan={activePengajuan}
              reviews={reviews}
              reviewError={reviewError}
              onRefresh={loadPageData}
              jadwal={opsiForm?.jadwal}
              dataDiri={opsiForm?.data_diri}
              rejection={rejected && <ApplicationRejection application={activePengajuan}
                reason={opsiForm?.reason_code} nextOpening={nextOpening} onStart={canRetry ? startRetry : undefined} />}
            />
            <KpAdministrativeRevision key={activePengajuan.id} pengajuan={activePengajuan}
              persyaratan={opsiForm?.persyaratan || []} onRefresh={loadPageData} />
          </section>
        ) : !isScheduleOpen && !activePengajuan ? (
          /* ============================================================ */
          /* KONDISI B: Jadwal Ditutup & Mahasiswa Belum Memiliki Pengajuan */
          /* ============================================================ */
          <KpLockedState jadwal={opsiForm?.jadwal} />
        ) : (
          /* ============================================================ */
          /* KONDISI C: Mode Formulir Pengajuan (Draf Aktif / Pengisian)   */
          /* ============================================================ */
          <div id="formulir-kp" className="space-y-6">
            {retrying && <RetryBackButton onBack={() => { setRetryId(null); draftIsDirty.current = false; }} disabled={isSavingDraft} />}
            {/* Banner Pemeriksaan Prasyarat Data Diri */}
            <KpPrerequisiteCheck dataDiri={opsiForm?.data_diri} />

            {/* Tata Letak 2 Kolom (Formulir + Sticky Checklist Sidebar) */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Kolom Kiri: Formulir & Pengunggah Dokumen */}
              <div className="space-y-6 lg:col-span-8">
                {/* Formulir Utama */}
                <KpGeneralForm
                  formData={formData}
                  onChange={handleFormChange}
                  errors={formErrors}
                  opsiForm={opsiForm}
                  disabled={isSavingDraft || isSubmitting}
                  readOnly={false}
                />

                {/* Pengunggah Berkas Persyaratan */}
                <KpDocumentUploader
                  pengajuanId={draftApplication?.id || null}
                  dokumenList={dokumenList}
                  persyaratan={opsiForm?.persyaratan || []}
                  sudahBayarSpp={Boolean(formData.sudah_bayar_spp_variabel)}
                  onDocumentUploaded={handleDocumentUploaded}
                  disabled={isSavingDraft || isSubmitting}
                  readOnly={false}
                />
              </div>

              {/* Kolom Kanan: Sidebar Ringkasan & Aksi */}
              <div className="lg:col-span-4">
                <KpChecklistSidebar
                  formData={formData}
                  dokumenList={dokumenList}
                  dataDiri={opsiForm?.data_diri}
                  jadwal={opsiForm?.jadwal}
                  setujuPernyataan={setujuPernyataan}
                  onTogglePernyataan={setSetujuPernyataan}
                  onSaveDraft={handleSaveDraft}
                  onSubmitPengajuan={handleOpenSubmitConfirm}
                  isSaving={isSavingDraft}
                  isSubmitting={isSubmitting}
                  readOnly={false}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================ */}
      {/* Dialog Konfirmasi Submit Pengajuan                           */}
      {/* ============================================================ */}
      <ConfirmDialog
        open={confirmSubmitOpen}
        onClose={() => setConfirmSubmitOpen(false)}
        onConfirm={handleConfirmSubmit}
        variant="primary"
        badge="Konfirmasi Pengajuan KP"
        title="Kirim Pengajuan Kerja Praktik Sekarang?"
        description="Setelah dikirimkan, berkas pengajuan Anda akan diteruskan ke Admin Program Studi untuk proses verifikasi administrasi dan Anda tidak dapat lagi mengubah data draf ini."
        confirmLabel="Ya, Kirim Pengajuan"
        cancelLabel="Periksa Kembali"
        loading={isSubmitting}
      />
    </div>
  );
}

