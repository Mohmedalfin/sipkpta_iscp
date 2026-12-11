import { IconCalendar, IconExclamationCircle, IconInformationCircle } from '../../common/Icons.jsx';
import { formatDateTime } from '../../../utils/bimbinganFormat.js';

const periodLabel = (period) => period ? `${period.semester === 'GANJIL' ? 'Ganjil' : 'Genap'} ${period.tahun_ajaran}` : '-';

function Fact({ label, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-ink">{children}</dd>
    </div>
  );
}

/** Ringkasan kelayakan dari server: periode, urutan perpanjangan, jadwal, dan alasan bila belum bisa. */
export default function ExtensionEligibilityPanel({ stage, eligibility, showReasons = true }) {
  const { schedule } = eligibility;
  const reasons = showReasons ? eligibility.reasons ?? [] : [];
  const hasPeriod = Boolean(eligibility.targetPeriod);
  const limitText = eligibility.extensionLimit == null ? '' : ` dari ${eligibility.extensionLimit}`;

  return (
    <section aria-labelledby="perpanjangan-kelayakan" className="rounded-xl border border-line bg-white p-5 shadow-2xs">
      <div className="flex items-center gap-2 border-b border-line pb-3">
        <IconCalendar className="size-5 shrink-0 text-brand" />
        <h2 id="perpanjangan-kelayakan" className="text-sm font-bold text-ink sm:text-base">
          Kelayakan Perpanjangan {stage}
        </h2>
      </div>

      {hasPeriod && (
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Fact label="Semester Asal">{periodLabel(eligibility.previousPeriod)}</Fact>
          <Fact label="Semester Tujuan">{periodLabel(eligibility.targetPeriod)}</Fact>
          <Fact label="Perpanjangan Ke">{eligibility.nextExtensionNumber}{limitText}</Fact>
          <Fact label="Jadwal Pengajuan">
            {schedule?.tanggal_buka ? (
              <span className="block text-xs font-medium leading-relaxed">
                {formatDateTime(schedule.tanggal_buka)} – {formatDateTime(schedule.tanggal_tutup)}
              </span>
            ) : 'Belum dikonfigurasi'}
          </Fact>
        </dl>
      )}

      {reasons.length > 0 && (
        <ul className="mt-4 space-y-2" aria-label="Alasan belum dapat mengajukan">
          {reasons.map(({ code, message }) => (
            <li key={code} role="alert"
              className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <IconExclamationCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <span>{message}</span>
            </li>
          ))}
        </ul>
      )}

      {eligibility.eligible && (
        <p className="mt-4 flex items-start gap-2 rounded-lg border border-blue-200 bg-brand-soft p-3 text-xs text-blue-900">
          <IconInformationCircle className="mt-0.5 size-4 shrink-0 text-brand" />
          Perpanjangan diperiksa dan diputuskan langsung oleh Kaprodi, tanpa verifikasi Admin Program Studi.
        </p>
      )}
    </section>
  );
}
