import { useState } from 'react';
import { useAcademicSettingsList } from '../../../hooks/useAcademicSettingsList.js';
import ContinuationRequirementsPanel from './ContinuationRequirementsPanel.jsx';
import ExtensionLimitCard from './ExtensionLimitCard.jsx';
import ExtensionReadinessCards from './ExtensionReadinessCards.jsx';
import {
  EXTENSION_APPLICATION,
  EXTENSION_STAGE_CODES,
  extensionLaneReadiness,
  proposalCodeFor,
} from './continuationRequirement.js';

export default function ExtensionSettingsPanel() {
  const [stageCode, setStageCode] = useState(EXTENSION_STAGE_CODES[0]);
  const stages = useAcademicSettingsList('stages');
  const periods = useAcademicSettingsList('periods', { limit: 100 });
  const stage = stages.data.find((row) => row.kode_tahap === stageCode);
  const activePeriod = periods.data.find((row) => row.status_periode === 'AKTIF');
  const rules = useAcademicSettingsList('requirements', {
    tahap: stage?.id, periode: activePeriod?.id, jenis_pengajuan: EXTENSION_APPLICATION, limit: 100,
  }, { enabled: Boolean(stage && activePeriod) });
  const proposalCode = proposalCodeFor(stageCode, stage);
  const lanes = Object.fromEntries(['LANJUT', 'BARU'].map((choice) => [choice, extensionLaneReadiness({
    rows: rules.data, choice, proposalCode, limit: stage?.maks_perpanjangan, hasActivePeriod: Boolean(activePeriod),
  })]));

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Tahap perpanjangan"
        className="inline-flex rounded-xl border border-slate-900/[0.08] bg-white p-1 shadow-2xs">
        {EXTENSION_STAGE_CODES.map((code) => (
          <button key={code} type="button" role="tab" aria-selected={code === stageCode}
            onClick={() => setStageCode(code)}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${code === stageCode ? 'bg-brand text-white' : 'text-secondary hover:text-ink hover:bg-slate-50'}`}>
            {code}
          </button>
        ))}
      </div>

      <ExtensionLimitCard key={`limit-${stageCode}`} stage={stage} stageCode={stageCode} onSaved={stages.refresh} />
      <ExtensionReadinessCards lanes={lanes} stageCode={stageCode}
        loading={stages.loading || periods.loading || rules.loading} />

      <ContinuationRequirementsPanel key={`rules-${stageCode}`} jenisPengajuan={EXTENSION_APPLICATION}
        stageCode={stageCode} sourceStage="" stages={stages} periods={periods} onChanged={rules.refresh} />
    </div>
  );
}
