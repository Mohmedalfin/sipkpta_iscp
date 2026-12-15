const stageLabels = { KP: 'Kerja Praktik', ISCP: 'Capstone Project', TA: 'Tugas Akhir' };

export default function AcademicStageTab({ as: Control = 'button', stage, active, ...props }) {
  return (
    <Control {...props}
      className={'-mb-px shrink-0 cursor-pointer whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ' +
        (active ? 'border-brand text-brand' : 'border-transparent text-secondary hover:text-ink')}>
      {stage}
      <span className="ml-2 hidden text-xs font-medium text-muted sm:inline">{stageLabels[stage]}</span>
    </Control>
  );
}
