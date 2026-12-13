import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext.jsx';
import ErrorBanner from '../../common/ErrorBanner.jsx';
import { useCachedAcademicSettingsList } from '../../../hooks/useAcademicSettingsList.js';
import ContinuationRequirementsPanel from './ContinuationRequirementsPanel.jsx';
import ExtensionLimitCard from './ExtensionLimitCard.jsx';
import ExtensionReadinessCards from './ExtensionReadinessCards.jsx';
import { readExtensionReadiness, saveExtensionReadiness } from './extensionReadinessSnapshot.js';
import {
  EXTENSION_APPLICATION,
  EXTENSION_STAGE_CODES,
  extensionLaneReadiness,
  proposalCodeFor,
} from './continuationRequirement.js';

export default function ExtensionSettingsPanel() {
  const { session } = useAuth();
  const userId = session?.user?.id;
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedStage = searchParams.get('tahapPerpanjangan');
  const stageCode = EXTENSION_STAGE_CODES.includes(selectedStage) ? selectedStage : EXTENSION_STAGE_CODES[0];
  const selectStage = (code) => {
    if (code === stageCode) return;
    const params = new URLSearchParams(searchParams);
    params.set('tahapPerpanjangan', code);
    setSearchParams(params, { replace: true });
  };
  const stages = useCachedAcademicSettingsList('stages');
  const periods = useCachedAcademicSettingsList('periods', { limit: 100 });
  const stage = stages.data.find((row) => row.kode_tahap === stageCode);
  const activePeriod = periods.data.find((row) => row.status_periode === 'AKTIF');
  const rules = useCachedAcademicSettingsList('requirements', {
    tahap: stage?.id, periode: activePeriod?.id, jenis_pengajuan: EXTENSION_APPLICATION, limit: 100,
  }, { enabled: Boolean(stage && activePeriod) });
  const loading = stages.loading || periods.loading || rules.loading;
  const error = stages.error || periods.error || rules.error;
  const hasReadinessData = stages.hasData && periods.hasData && (!stage || !activePeriod || rules.hasData);
  const retry = () => {
    if (stages.error) stages.refresh();
    if (periods.error) periods.refresh();
    if (rules.error && stage && activePeriod) rules.refresh();
  };
  const proposalCode = proposalCodeFor(stageCode, stage);
  const limit = stage?.maks_perpanjangan;
  const hasActivePeriod = Boolean(activePeriod);
  const freshLanes = useMemo(() => {
    if (!hasReadinessData) return null;
    return Object.fromEntries(['LANJUT', 'BARU'].map((choice) => [choice, extensionLaneReadiness({
      rows: rules.data, choice, proposalCode, limit, hasActivePeriod,
    })]));
  }, [hasReadinessData, rules.data, proposalCode, limit, hasActivePeriod]);
  const lanes = freshLanes ?? readExtensionReadiness(userId, stageCode);

  useEffect(() => {
    if (freshLanes && !error) saveExtensionReadiness(userId, stageCode, freshLanes);
  }, [freshLanes, error, userId, stageCode]);

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Tahap perpanjangan"
        className="inline-flex rounded-xl border border-slate-900/[0.08] bg-white p-1 shadow-2xs">
        {EXTENSION_STAGE_CODES.map((code) => (
          <button key={code} type="button" role="tab" aria-selected={code === stageCode}
            onClick={() => selectStage(code)}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${code === stageCode ? 'bg-brand text-white' : 'text-secondary hover:text-ink hover:bg-slate-50'}`}>
            {code}
          </button>
        ))}
      </div>

      <ExtensionLimitCard key={`limit-${stageCode}`} stage={stage} stageCode={stageCode} onSaved={stages.refresh} />
      <ErrorBanner title="Kesiapan perpanjangan gagal diperbarui" message={error}
        onRetry={retry} retrying={stages.refreshing || periods.refreshing || rules.refreshing} />
      {lanes ? (
        <ExtensionReadinessCards lanes={lanes} stageCode={stageCode} loading={false} />
      ) : loading && (
        <div role="status" aria-label="Memuat kesiapan perpanjangan" className="grid gap-4 sm:grid-cols-2">
          <div className="h-36 rounded-[18px] border border-line bg-subtle motion-safe:animate-pulse" />
          <div className="h-36 rounded-[18px] border border-line bg-subtle motion-safe:animate-pulse" />
        </div>
      )}

      <ContinuationRequirementsPanel key={`rules-${stageCode}`} jenisPengajuan={EXTENSION_APPLICATION}
        stageCode={stageCode} sourceStage="" stages={stages} periods={periods} onRequirementsRefresh={stage && activePeriod ? rules.refresh : undefined} />
    </div>
  );
}
