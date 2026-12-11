import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import BimbinganRosterTable from '../../components/pembimbing/bimbingan/BimbinganRosterTable.jsx';
import { formatGuidancePeriod } from '../../utils/bimbinganFormat.js';
import BimbinganRosterToolbar from '../../components/pembimbing/bimbingan/BimbinganRosterToolbar.jsx';
import { guidanceSoftButtonClass } from '../../components/pembimbing/bimbingan/BimbinganNavigation.jsx';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import { Section } from '../../components/common/WorkspaceUi.jsx';
import { useAcademicStage } from '../../context/AcademicStageContext.jsx';
import { supervisorGuidancePath } from '../../services/academicStage.js';
import { bimbinganSupervisorErrorMessage, fetchSupervisorStudents } from '../../services/bimbinganPembimbing.js';
import { BIMBINGAN_SUPERVISOR_QUERY } from '../../services/realtimeQueries.js';
import { MAX_GUIDANCE_SEARCH_CHARS } from '../../utils/bimbinganLimits.js';

const PAGE_SIZE = 10;

export default function DaftarMahasiswaBimbinganPage() {
  const stage = useAcademicStage();
  const { search, state } = useLocation();
  const [url, setUrl] = useSearchParams();
  const q = url.get('q')?.trim().slice(0, MAX_GUIDANCE_SEARCH_CHARS) ?? '';
  const page = Math.max(1, Number.parseInt(url.get('page'), 10) || 1);
  const periodValue = url.get('periode') ?? '';
  const period = /^[1-9]\d*$/.test(periodValue) ? periodValue : '';
  const filters = { page, limit: PAGE_SIZE, q: q || undefined, periode_id: period || undefined };
  const query = useQuery({
    queryKey: [BIMBINGAN_SUPERVISOR_QUERY.roster, stage, filters],
    queryFn: ({ signal }) => fetchSupervisorStudents(stage, filters, signal),
    refetchOnMount: state?.guidanceUnavailable ? 'always' : true,
  });
  const error = query.error ? bimbinganSupervisorErrorMessage(query.error, 'Daftar mahasiswa bimbingan belum dapat dimuat.') : '';
  const basePath = supervisorGuidancePath(stage);
  const periods = [{ value: '', label: 'Semua periode' }, ...(query.data?.periode ?? []).map((entry) => ({
    value: String(entry.id), label: formatGuidancePeriod(entry),
  }))];
  const reload = () => query.refetch({ cancelRefetch: false });

  function updateFilters({ keyword = q, selectedPeriod = period, selectedPage = 1 } = {}) {
    const params = new URLSearchParams();
    if (keyword) params.set('q', keyword);
    if (selectedPeriod) params.set('periode', selectedPeriod);
    if (selectedPage > 1) params.set('page', String(selectedPage));
    setUrl(params, { replace: true });
  }

  return <Section wide title={'Bimbingan ' + (stage === 'KP' ? 'Kerja Praktik (KP)' : stage)}
    description="Pilih mahasiswa untuk meninjau sesi bimbingannya."
    action={<Link className={guidanceSoftButtonClass} to={basePath + '/antrean' + search}>Antrean Validasi</Link>}>
    {state?.guidanceUnavailable && <ErrorBanner title="Bimbingan Tidak Tersedia"
      message="Mahasiswa ini sudah tidak berada dalam cakupan bimbingan Anda atau pengajuan tidak ditemukan." />}
    {query.isRefetchError && <ErrorBanner title="Gagal Menyegarkan Daftar Mahasiswa" message={error}
      onRetry={reload} retrying={query.isFetching} />}
    <BimbinganRosterToolbar keyword={q} onSearch={(keyword) => updateFilters({ keyword })}
      period={period} periods={periods} onPeriodChange={(selectedPeriod) => updateFilters({ selectedPeriod })}
      onRefresh={reload} refreshing={query.isFetching} />
    <BimbinganRosterTable query={query} error={error} hasFilter={Boolean(q || period)}
      onReset={() => updateFilters({ keyword: '', selectedPeriod: '' })}
      onPageChange={(selectedPage) => updateFilters({ selectedPage })}
      detailLink={(id) => basePath + '/mahasiswa/' + id + search} />
  </Section>;
}
