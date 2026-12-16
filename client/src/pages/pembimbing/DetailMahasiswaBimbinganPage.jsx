import PageTitle from '../../components/common/PageTitle.jsx';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import BimbinganPembimbingPage from './BimbinganPembimbingPage.jsx';
import { formatGuidancePeriod } from '../../utils/bimbinganFormat.js';
import { ContentStatePanel } from '../../components/common/ContentState.jsx';
import CustomSelect from '../../components/common/CustomSelect.jsx';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import { Section } from '../../components/common/WorkspaceUi.jsx';
import { BimbinganBackLink } from '../../components/pembimbing/bimbingan/BimbinganNavigation.jsx';
import { useAcademicStage } from '../../context/AcademicStageContext.jsx';
import { supervisorGuidancePath } from '../../services/academicStage.js';
import { bimbinganSupervisorErrorMessage, fetchSupervisorStudent } from '../../services/bimbinganPembimbing.js';
import { BIMBINGAN_SUPERVISOR_QUERY } from '../../services/realtimeQueries.js';

export default function DetailMahasiswaBimbinganPage() {
  const stage = useAcademicStage();
  const { mahasiswaId } = useParams();
  const { search } = useLocation();
  const studentId = /^[1-9]\d*$/.test(mahasiswaId) ? Number(mahasiswaId) : 0;
  const validId = Number.isInteger(studentId) && studentId > 0 && studentId <= 2147483647;
  const backTo = supervisorGuidancePath(stage) + search;
  const query = useQuery({
    queryKey: [BIMBINGAN_SUPERVISOR_QUERY.student, stage, studentId],
    queryFn: ({ signal }) => fetchSupervisorStudent(stage, studentId, signal),
    enabled: validId,
    staleTime: 0,
    retry: (count, error) => count < 1 && ![400, 401, 403, 404].includes(error.response?.status),
  });
  const reload = () => query.refetch({ cancelRefetch: false });
  const error = query.error ? bimbinganSupervisorErrorMessage(query.error, 'Detail mahasiswa belum dapat dimuat.') : '';
  if (!validId || [403, 404].includes(query.error?.response?.status)) {
    return <Navigate to={backTo} replace state={{ guidanceUnavailable: true }} />;
  }
  if (!query.data) {
    return <Section wide title="Detail Bimbingan" action={<BimbinganBackLink to={backTo} />}>
      {query.isPending ? <div role="status" aria-label="Memuat detail bimbingan"
        className="h-32 rounded-[18px] bg-subtle motion-safe:animate-pulse" />
        : <ContentStatePanel error title="Gagal Memuat Detail Bimbingan" description={error} onAction={reload} busy={query.isFetching} />}
    </Section>;
  }
  return <StudentSessions key={stage + ':' + studentId} student={query.data} backTo={backTo}
    reloadContext={reload} contextError={query.isRefetchError ? error : ''} refreshing={query.isFetching} />;
}

function StudentSessions({ student, backTo, reloadContext, contextError, refreshing }) {
  const [application, setApplication] = useState('');
  const applications = new Map(student.pengajuan.map((row) => [row.id, row]));
  const selected = applications.has(Number(application)) ? Number(application) : null;
  const ids = selected ? [selected] : [...applications.keys()].sort((a, b) => a - b);
  const options = [{ value: '', label: 'Semua pengajuan' }, ...student.pengajuan.map((row) => ({
    value: String(row.id), label: (row.nomor_pengajuan || '#' + row.id) + ' / ' + formatGuidancePeriod(row.periode_akademik),
  }))];
  const applicationFilter = student.pengajuan.length > 1 ? (
    <div className="col-span-full min-w-0 sm:col-auto sm:w-64">
      <label htmlFor="bimbingan-application-filter" className="sr-only">Filter pengajuan</label>
      <CustomSelect id="bimbingan-application-filter" value={selected ? String(selected) : ''} options={options}
        onChange={setApplication} placeholder="Semua pengajuan" />
    </div>
  ) : null;
  const header = <>
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-5">
      <div>
        <PageTitle>{student.nama_lengkap}</PageTitle>
        <p className="mt-1 text-xs font-medium text-secondary">NIM {student.nim}</p>
      </div>
      <BimbinganBackLink to={backTo} />
    </div>
    {contextError && <ErrorBanner title="Gagal Menyegarkan Detail Mahasiswa" message={contextError}
      onRetry={reloadContext} retrying={refreshing} />}
  </>;
  return <BimbinganPembimbingPage key={ids.join(',')} header={header} applicationFilter={applicationFilter} scope={{
    params: { mahasiswa_id: student.id, ...(selected ? { pengajuan_id: selected } : {}) },
    applicationIds: ids, applications, reloadContext,
  }} />;
}
