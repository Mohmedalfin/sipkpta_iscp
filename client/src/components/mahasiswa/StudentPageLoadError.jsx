import { IconRefresh } from '../common/Icons.jsx';
import StudentPageState from './StudentPageState.jsx';

export default function StudentPageLoadError({ header, title, description, onRetry, retrying = false }) {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 2xl:max-w-screen-2xl">
      {header}
      <StudentPageState error title={title} description={description}>
        {onRetry && <button type="button" onClick={onRetry} disabled={retrying} aria-busy={retrying}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60">
          <IconRefresh className={`size-3.5${retrying ? ' motion-safe:animate-spin' : ''}`} />
          Coba Lagi
        </button>}
      </StudentPageState>
    </div>
  );
}
