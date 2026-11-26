import { useQuery } from '@tanstack/react-query';
import { fetchSupervisorDispositionNotice } from '../../services/academicSettings.js';

const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' });

export default function SupervisorDispositionNotice({ role }) {
  const query = useQuery({
    queryKey: ['supervisor-disposition-notice', role],
    queryFn: ({ signal }) => fetchSupervisorDispositionNotice(signal),
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
  });
  if (!query.data?.length) return null;

  return (
    <section aria-label="Jadwal disposisi pembimbing" className="mx-auto mb-4 max-w-7xl rounded-xl border border-line bg-white px-4 py-3">
      <h2 className="text-sm font-semibold text-ink">Jadwal disposisi pembimbing</h2>
      <ul className="mt-2 space-y-2 text-sm text-secondary">
        {query.data.map((row) => (
          <li key={row.tahap + '-' + row.periode.id}>
            <p className="font-medium text-ink">
              {row.tahap} · {row.periode.tahun_ajaran} {row.periode.semester.toLowerCase()} · {row.status_jadwal === 'DIBUKA' ? 'Sedang berlangsung' : 'Akan dibuka'}
            </p>
            <p>{dateTime.format(new Date(row.tanggal_buka))} – {dateTime.format(new Date(row.tanggal_tutup))} WIB</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
