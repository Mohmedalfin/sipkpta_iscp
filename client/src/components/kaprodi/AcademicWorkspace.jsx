import { Suspense } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
      <Link
        key={key}
        to={'?' + next.toString()}
        preventScrollReset
        aria-current={isActive ? 'page' : undefined}
        className={
          'inline-flex items-center justify-center w-20 sm:w-24 rounded-xl py-1.5 text-xs sm:text-sm font-semibold transition-colors duration-150 border ' +
          (isActive
            ? 'border-brand bg-brand text-white shadow-xs'
            : 'border-line/80 bg-white text-secondary hover:bg-slate-50 hover:text-ink')
        }
      >
        <span>{key}</span>
      </Link>
    );
  });
  return (
    <div className="space-y-4">
      <nav aria-label="Tahap akademik" className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-secondary">Pilih Tahap:</span>
        <div className="inline-flex flex-wrap rounded-xl bg-slate-100/80 p-1 border border-line/60 gap-1">
          {links}
        </div>
      </nav>
      <Suspense fallback={<div role="status" className="p-8 text-sm text-secondary">Memuat halaman</div>}>
        <Component key={stage} stage={stage} />
      </Suspense>
    </div>
  );
}
