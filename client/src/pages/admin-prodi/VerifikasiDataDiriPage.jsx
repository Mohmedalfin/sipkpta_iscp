import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  IconInformationCircle,
} from '../../components/common/Icons.jsx';
import QueueSummaryCards from '../../components/admin-prodi/verifikasi-data-diri/QueueSummaryCards.jsx';
import ReviewWorkspaceModal from '../../components/admin-prodi/verifikasi-data-diri/ReviewWorkspaceModal.jsx';
import VerificationToolbar from '../../components/admin-prodi/verifikasi-data-diri/VerificationToolbar.jsx';
import {
  ADMIN_DATA_DIRI_DETAIL_QUERY,
  adminDataDiriDetailQuery,
  adminDataDiriErrorMessage,
  fetchAdminDataDiriList,
  verifySelectedAdminDataDiri,
} from '../../services/adminDataDiri.js';
import { useQueryClient } from '@tanstack/react-query';
import { useToast } from '../../context/ToastContext.jsx';

import DataDiriTable from '../../components/admin-prodi/verifikasi-data-diri/DataDiriTable.jsx';
import { dataDiriApprovalCopy, dataDiriApprovalPolicy } from '../../components/admin-prodi/verifikasi-data-diri/dataDiriApproval.js';
import ApplicationBulkApproval from '../../components/admin-prodi/verifikasi-pengajuan-bersama/ApplicationBulkApproval.jsx';
import useAdminBulkApproval from '../../hooks/useAdminBulkApproval.js';
import { usePrefetchDetail, usePrefetchQueueNeighbors } from '../../hooks/useDetailQuery.js';

export default function VerifikasiDataDiriPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  // Differentiate initial mount loading from in-place background fetching
  const [initialLoading, setInitialLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState('');
  const [students, setStudents] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total_items: 0,
    total_pages: 1,
  });

  // Filter States
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [activeStatus, setActiveStatus] = useState(''); // '' | 'BELUM_DIVERIFIKASI' | 'PERLU_PERBAIKAN' | 'BELUM_LENGKAP' | 'TERVERIFIKASI'
  const [page, setPage] = useState(1);

  // Counter summary metrics state
  const [counts, setCounts] = useState({
    belumDiverifikasi: 0,
    perluPerbaikan: 0,
    belumLengkap: 0,
    terverifikasi: 0,
  });

  // Anti-race condition request sequence tracker
  const requestSeqRef = useRef(0);
  const requestControllerRef = useRef(null);

  // Review Workspace Modal State
  const [reviewModal, setReviewModal] = useState({
    open: false,
    studentId: null,
    queueIndex: 0,
  });

  // Debounce search input
  const searchTimeoutRef = useRef(null);
  const handleSearchChange = (val) => {
    setSearchInput(val);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      setActiveSearch(val.trim());
      setPage(1);
    }, 300);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setActiveSearch('');
    setPage(1);
  };

  // Main list fetch with race-condition prevention & smooth transitions
  const loadStudentList = useCallback(async () => {
    const currentSeq = ++requestSeqRef.current;
    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    setIsFetching(true);
    setError('');

    try {
      const response = await fetchAdminDataDiriList({
        page,
        limit: 15,
        search: activeSearch,
        status: activeStatus,
      }, { signal: controller.signal });

      // Ignore response if a newer search/filter request was started
      if (currentSeq !== requestSeqRef.current) return;

      setStudents(response.items || []);
      if (response.summary) setCounts(response.summary);
      setPagination(response.pagination || { page: 1, limit: 15, total_items: 0, total_pages: 1 });
    } catch (err) {
      if (currentSeq !== requestSeqRef.current) return;
      if (err.code === 'ERR_CANCELED') return;
      const msg = adminDataDiriErrorMessage(err, 'Gagal memuat daftar verifikasi data diri mahasiswa.');
      setError(msg);
      toast.error(msg);
    } finally {
      if (currentSeq === requestSeqRef.current) {
        setInitialLoading(false);
        setIsFetching(false);
      }
    }
  }, [page, activeSearch, activeStatus, toast]);

  useEffect(() => {
    loadStudentList();
    return () => { requestSeqRef.current += 1; requestControllerRef.current?.abort(); };
  }, [loadStudentList]);

  // Handler: Select quick filter from cards or tabs
  const handleSelectStatusFilter = (statusKey) => {
    if (activeStatus === statusKey) return;
    setActiveStatus(statusKey);
    setPage(1);
  };

  // Open Workspace Modal
  const handleOpenReview = (studentId, index) => {
    setReviewModal({
      open: true,
      studentId,
      queueIndex: index,
    });
  };

  // Prev / Next queue handlers
  const handlePrevStudent = () => {
    if (reviewModal.queueIndex > 0) {
      const nextIndex = reviewModal.queueIndex - 1;
      setReviewModal({
        open: true,
        studentId: students[nextIndex].id,
        queueIndex: nextIndex,
      });
    }
  };

  const handleNextStudent = () => {
    if (reviewModal.queueIndex < students.length - 1) {
      const nextIndex = reviewModal.queueIndex + 1;
      setReviewModal({
        open: true,
        studentId: students[nextIndex].id,
        queueIndex: nextIndex,
      });
    }
  };

  const prefetchDetail = usePrefetchDetail();
  usePrefetchQueueNeighbors({ ids: students.map((student) => student.id), index: reviewModal.queueIndex,
    toOptions: adminDataDiriDetailQuery, enabled: reviewModal.open });

  // After approval or revision in modal, silently reload table and counts
  // Detail yang tersimpan di cache ditandai usang agar dibuka ulang dengan data terbaru.
  const handleStatusUpdated = () => {
    void queryClient.invalidateQueries({ queryKey: [ADMIN_DATA_DIRI_DETAIL_QUERY], refetchType: 'none' });
    loadStudentList();
  };

  // Stable total count of all students across statuses
  const approval = useAdminBulkApproval({ items: students, scopeKey: JSON.stringify([page, activeSearch, activeStatus]),
    reload: handleStatusUpdated, approveSelected: verifySelectedAdminDataDiri,
    errorMessage: adminDataDiriErrorMessage, policy: dataDiriApprovalPolicy });

  const totalAllStudents =
    counts.belumDiverifikasi +
    counts.perluPerbaikan +
    counts.belumLengkap +
    counts.terverifikasi;

  // Active search indicator
  const isSearchActive = searchInput !== activeSearch || (isFetching && Boolean(activeSearch));

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-screen-2xl space-y-6">
      {/* 1. Header Halaman */}
      <div className="border-b border-slate-900/[0.06] pb-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
          Portal Administrasi
        </span>
        <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
          Verifikasi Data Diri Mahasiswa
        </h1>
        <p className="mt-1 text-xs sm:text-sm text-secondary">
          Pusat validasi keabsahan berkas 6 dokumen identitas resmi mahasiswa sebelum memulai siklus KP, ISCP, atau TA.
        </p>
      </div>

      {/* 2. Notice Banner */}
      <div className="rounded-[16px] border border-slate-900/[0.08] bg-white/65 p-4 flex items-start gap-3 shadow-none">
        <IconInformationCircle className="size-4.5 text-slate-500 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-ink leading-snug">
            Alur Pemeriksaan Berkas Akademik
          </p>
          <p className="text-xs text-secondary/90 leading-relaxed mt-0.5">
            Mahasiswa yang telah mengunggah lengkap 6 berkas masuk ke dalam status <strong>Menunggu Verifikasi</strong>. Gunakan tombol <strong>Periksa Berkas</strong> untuk membuka ruang telaah PDF, meminta perbaikan jika ada berkas yang buram/salah, atau melakukan verifikasi sekaligus.
          </p>
        </div>
      </div>

      {/* 3. Kartu Ringkasan Antrean (Queue Summary Cards) */}
      <QueueSummaryCards
        activeFilter={activeStatus}
        onSelectFilter={handleSelectStatusFilter}
        counts={counts}
      />

      {/* Error Banner jika fetch gagal */}
      {error && (
        <ErrorBanner
          title="Gagal Memuat Verifikasi Data Diri"
          message={error}
          onRetry={loadStudentList}
        />
      )}

      {/* 4. Toolbar: Search Bar, Filter Tabs & Actions */}
      <VerificationToolbar
        searchInput={searchInput}
        isSearchActive={isSearchActive}
        onSearchChange={handleSearchChange}
        onClearSearch={handleClearSearch}
        onRefresh={loadStudentList}
        isFetching={isFetching}
        activeStatus={activeStatus}
        onSelectStatusFilter={handleSelectStatusFilter}
        totalAllStudents={totalAllStudents}
        paginationTotalItems={pagination.total_items}
        counts={counts}
      />

      <ApplicationBulkApproval approval={approval} copy={dataDiriApprovalCopy}
        disabled={initialLoading || isFetching || Boolean(error)} />
      <DataDiriTable students={students} pagination={pagination} initialLoading={initialLoading}
        isFetching={isFetching} error={error} loadStudentList={loadStudentList} handleOpenReview={handleOpenReview}
        onPrefetch={(id) => prefetchDetail(adminDataDiriDetailQuery(id))}
        hasActiveFilter={Boolean(activeSearch || activeStatus)} onPageChange={setPage} selection={approval}
        onResetFilter={() => { handleClearSearch(); setActiveStatus(''); setPage(1); }} />

      {/* 7. Review Workspace Modal (Option A) */}
      <ReviewWorkspaceModal
        open={reviewModal.open}
        studentId={reviewModal.studentId}
        previewStudent={students.find((student) => student.id === reviewModal.studentId)}
        onClose={() => setReviewModal({ open: false, studentId: null, queueIndex: 0 })}
        onStatusUpdated={handleStatusUpdated}
        onDetailLoaded={approval.rememberDetail}
        queueIndex={reviewModal.queueIndex}
        queueTotal={students.length}
        onPrevStudent={handlePrevStudent}
        onNextStudent={handleNextStudent}
      />
    </div>
  );
}
