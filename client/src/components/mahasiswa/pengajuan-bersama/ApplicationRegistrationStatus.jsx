export default function ApplicationRegistrationStatus({ isOpen, label }) {
  const tone = isOpen ? 'bg-emerald-50 text-emerald-800' : 'bg-subtle text-secondary';
  const dot = isOpen ? 'bg-emerald-500' : 'bg-slate-400';

  return (
    <span className={'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] leading-4 font-medium ' + tone}>
      <span aria-hidden="true" className={'size-1.5 rounded-full ' + dot} />
      {label ?? (isOpen ? 'Pendaftaran Dibuka' : 'Pendaftaran Ditutup')}
    </span>
  );
}
