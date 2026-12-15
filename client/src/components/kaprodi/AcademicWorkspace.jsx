import { Suspense } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AcademicStageTab from '../common/AcademicStageTab.jsx';
import { KAPRODI_WORKSPACE_STAGES, readKaprodiWorkspaceStage } from '../../services/academicStage.js';

export default function AcademicWorkspace({ component: Component }) {
  const [query] = useSearchParams();
  const stage = readKaprodiWorkspaceStage(query.get('tahap'));
  const links = KAPRODI_WORKSPACE_STAGES.map((key) => {
    const next = new URLSearchParams();
    next.set('tahap', key);
    if (key === stage && query.get('pengajuan_id')) next.set('pengajuan_id', query.get('pengajuan_id'));
    if (query.get('periode')) next.set('periode', query.get('periode'));
    const isActive = key === stage;
    return (
      <AcademicStageTab
        as={Link}
        key={key}
        stage={key}
        active={isActive}
        to={'?' + next.toString()}
        preventScrollReset
        aria-current={isActive ? 'page' : undefined}
      />
    );
  });
  const stageNavigation = (
    <nav aria-label="Tahap akademik" className="flex gap-1 overflow-x-auto border-b border-line">
      {links}
    </nav>
  );

  return (
    <Suspense fallback={<div role="status" className="p-8 text-sm text-secondary">Memuat halaman</div>}>
      <Component key={stage} stage={stage} stageNavigation={stageNavigation} />
    </Suspense>
  );
}
