import { panelClass } from '../../common/WorkspaceUi.jsx';

export const adminDashboardPanelClass = panelClass + ' h-full min-w-0 shadow-2xs';

export function PanelHeading({ icon: Icon, children }) {
  return <h2 className="flex items-center gap-2.5 text-base font-bold text-ink">
    <Icon className="size-5 shrink-0 text-brand" aria-hidden="true" />{children}
  </h2>;
}

/** Angka antrean; `—` menandakan data belum tersedia atau tidak berlaku untuk antrean tersebut. */
export const formatQueueCount = (value) => value ?? '—';
