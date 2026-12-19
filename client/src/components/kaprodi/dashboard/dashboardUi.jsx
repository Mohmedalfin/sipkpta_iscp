import { IconChevronRight } from '../../common/Icons.jsx';
import { Link } from 'react-router-dom';

export const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';
export const panelClass = 'flex h-full flex-col rounded-xl border border-line bg-white p-5';

export function PanelHeading({ icon: Icon, children }) {
  return (
    <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
      <Icon className="size-4.5 shrink-0 text-brand" aria-hidden="true" />{children}
    </h2>
  );
}

/** Tautan kaki panel; `mt-auto` menempel di dasar sehingga panel sejajar berakhir pada garis yang sama. */
export function PanelLink({ to, children }) {
  return (
    <Link to={to} className={`mt-auto inline-flex min-h-6 items-center gap-1 self-start rounded pt-3 text-xs font-semibold text-brand-pressed hover:underline ${focusRing}`}>
      {children}<IconChevronRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}

export const PanelMessage = ({ children }) => <p className="mt-3 text-sm text-secondary">{children}</p>;
