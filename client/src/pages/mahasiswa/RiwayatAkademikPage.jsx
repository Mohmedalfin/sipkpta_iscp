import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import ErrorBanner from '../../components/common/ErrorBanner.jsx';
import PageTitle from '../../components/common/PageTitle.jsx';
import RefreshButton from '../../components/common/RefreshButton.jsx';
import HistoryEventLog from '../../components/mahasiswa/riwayat/HistoryEventLog.jsx';
import HistoryTrack from '../../components/mahasiswa/riwayat/HistoryTrack.jsx';
import StudentPageState from '../../components/mahasiswa/StudentPageState.jsx';
import StudentStateActions from '../../components/mahasiswa/StudentStateActions.jsx';
import { apiErrorMessage } from '../../services/apiError.js';
import { ACADEMIC_HISTORY_QUERY } from '../../services/realtimeQueries.js';
import { fetchAcademicHistory } from '../../services/riwayatAkademik.js';
import { defaultAttempt } from '../../utils/riwayatAkademik.js';

export function HistoryContent({ history }) {
  const { periode: periods, pengajuan: attempts, kejadian: events } = history;
  const [picked, setPicked] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  if (!attempts.length) {
    return (
      <StudentPageState title="Riwayat Akademik Belum Tersedia"
        description="Riwayat akan terisi otomatis setelah Anda mengirim pengajuan pertama, dimulai dari Kerja Praktik.">
        <StudentStateActions to="/mahasiswa/pengajuan/kp" label="Lihat Pengajuan KP" />
      </StudentPageState>
    );
  }
  const selectedId = attempts.some((item) => item.id === picked) ? picked : defaultAttempt(attempts).id;
  return (
    <div className="page-entrance grid gap-4">
      <HistoryTrack periods={periods} attempts={attempts} selectedId={selectedId} expandedId={expandedId}
        onSelect={setPicked} onToggle={setExpandedId} />
      <HistoryEventLog events={events} />
    </div>
  );
}

export default function RiwayatAkademikPage() {
  const history = useQuery({
    queryKey: [ACADEMIC_HISTORY_QUERY],
    queryFn: fetchAcademicHistory,
    refetchOnMount: 'always',
  });

  return (
    <div className="@container/riwayat mx-auto w-full max-w-screen-2xl">
      <header className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <PageTitle>Riwayat Akademik</PageTitle>
          <p className="mt-1 text-sm text-secondary">Perjalanan KP, ISCP, dan TA Anda dari semester ke semester.</p>
        </div>
        <RefreshButton title="Segarkan riwayat" refreshing={history.isFetching} onRefresh={() => history.refetch()} />
      </header>
      {history.isError && <div className="mb-4">
        <ErrorBanner title="Riwayat belum dapat dimuat"
          message={apiErrorMessage(history.error, { fallback: 'Silakan coba kembali.' })}
          onRetry={() => history.refetch()} retrying={history.isFetching} />
      </div>}
      {history.data ? <HistoryContent history={history.data} /> : history.isPending && (
        <div role="status" aria-label="Memuat riwayat akademik" className="space-y-4 motion-safe:animate-pulse">
          <div className="h-72 rounded-xl bg-subtle" />
          <div className="h-56 rounded-xl bg-subtle" />
        </div>
      )}
    </div>
  );
}
