import CustomSelect from '../common/CustomSelect.jsx';
import { IconInformationCircle } from '../common/Icons.jsx';
import AssignmentListSearch from './AssignmentListSearch.jsx';

export default function LecturerAssignmentFilters({ periods, periodId, scope, stages, q, disabled, onFilterChange, id, scopeLabel, scopeNote }) {
  const periodOptions = [
    { value: '', label: 'Pilih periode', disabled: true },
    ...periods.map((period) => ({ value: String(period.id), label: period.tahun_ajaran + ' · ' + period.semester })),
  ];
  const searchId = id + '-search';
  const scopeOptions = [
    { value: '', label: 'Pilih cakupan', disabled: true },
    ...stages.map((stage) => ({ value: stage, label: 'Khusus ' + stage })),
    { value: 'GABUNGAN', label: 'Gabungan KP, ISCP, dan TA' },
  ];

  return (
    <div className="rounded-[18px] border border-slate-900/[0.08] bg-white p-4 sm:p-5">
      <fieldset disabled={disabled} className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="min-w-0 space-y-1.5">
          <label htmlFor={id + '-period'} className="block text-xs font-semibold text-secondary">Periode akademik</label>
          <CustomSelect id={id + '-period'} value={String(periodId)} options={periodOptions} disabled={disabled}
            onChange={(periode) => onFilterChange({ periode })} />
        </div>
        <div className="min-w-0 space-y-1.5">
          <label htmlFor={id + '-scope'} className="block text-xs font-semibold text-secondary">{scopeLabel}</label>
          <CustomSelect id={id + '-scope'} value={scope} options={scopeOptions} searchable={false} disabled={disabled}
            onChange={(cakupan) => onFilterChange({ cakupan })} />
        </div>
        <div className="min-w-0 space-y-1.5">
          <label htmlFor={searchId} className="block text-xs font-semibold text-secondary">Cari dosen</label>
          <AssignmentListSearch key={q} id={searchId} value={q} label="Cari dosen"
            placeholder="Nama atau kode dosen…" onSearch={(value) => onFilterChange({ q: value })} />
        </div>
      </fieldset>
      {scopeNote && <p className="mt-4 flex items-start gap-2 border-t border-line pt-3 text-xs text-secondary">
        <IconInformationCircle className="size-4 shrink-0" aria-hidden="true" />
        {scopeNote}
      </p>}
    </div>
  );
}
