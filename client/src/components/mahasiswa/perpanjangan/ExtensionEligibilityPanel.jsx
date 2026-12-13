import { IconCalendar, IconClock, IconExclamationCircle } from '../../common/Icons.jsx';
import { formatDateTime } from '../../../utils/bimbinganFormat.js';
import ApplicationRegistrationStatus from '../pengajuan-bersama/ApplicationRegistrationStatus.jsx';

const scheduleLabels = {
  BELUM_DIBUKA: 'Pendaftaran Belum Dibuka',
  BELUM_DIKONFIGURASI: 'Jadwal Belum Diatur',
  NONAKTIF: 'Jadwal Nonaktif',
};
const periodLabel = (period) => period ? `${period.semester === 'GANJIL' ? 'Ganjil' : 'Genap'} ${period.tahun_ajaran}` : '-';

function ScheduleFact({ icon: Icon, label, children }) {
  return (
    <div className="flex min-w-0 items-start gap-1.5">
      <dt className="flex shrink-0 items-center gap-1.5">
        {Icon && <Icon className="size-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
        {label}
      </dt>
      <dd className="font-semibold text-ink">{children}</dd>
    </div>
  );
}

export default function ExtensionEligibilityPanel({ stage, eligibility, showReasons = true }) {
  const { schedule, targetPeriod, previousPeriod, nextExtensionNumber, extensionLimit } = eligibility;
  const reasons = showReasons ? eligibility.reasons ?? [] : [];
  const limitText = extensionLimit == null ? '' : ` dari ${extensionLimit}`;

  return (
    <section aria-label={`Kelayakan Perpanjangan ${stage}`}
      className="w-full rounded-xl border border-line bg-white p-5 shadow-xs motion-safe:transition-shadow motion-safe:duration-200 hover:shadow-sm sm:p-6">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
        <h2 className="text-base font-bold tracking-tight text-ink sm:text-lg">
          {targetPeriod ? `Periode ${targetPeriod.tahun_ajaran} ${targetPeriod.semester}` : `Perpanjangan ${stage}`}
        </h2>
        {schedule && (
          <ApplicationRegistrationStatus isOpen={Boolean(schedule.is_open)}
            label={scheduleLabels[schedule.status_jadwal]} />
        )}
      </div>

      {targetPeriod && (
        <dl className="mt-4 flex flex-wrap items-start gap-x-4 gap-y-2 border-t border-line pt-3.5 text-xs text-secondary">
          <ScheduleFact icon={IconCalendar} label="Mulai:">
            {schedule?.tanggal_buka ? formatDateTime(schedule.tanggal_buka) : 'Belum ditentukan'}
          </ScheduleFact>
          <ScheduleFact icon={IconClock} label="Batas Akhir:">
            {schedule?.tanggal_tutup ? formatDateTime(schedule.tanggal_tutup) : 'Belum ditentukan'}
          </ScheduleFact>
          <ScheduleFact label="Semester Asal:">{periodLabel(previousPeriod)}</ScheduleFact>
          <ScheduleFact label="Perpanjangan Ke:">{nextExtensionNumber ?? '-'}{limitText}</ScheduleFact>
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
    </section>
  );
}
