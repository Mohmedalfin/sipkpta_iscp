/**
 * Placeholders for modal bodies whose height follows their content.
 *
 * They keep the shape of the section cards that replace them, so the modal opens at about its
 * final height instead of opening small and growing once the data arrives.
 */

function Line({ className = 'w-full' }) {
  return <div className={`h-3 rounded bg-slate-200/70 ${className}`} />;
}

/** A labelled value: small caption above a line, like the detail fields it stands in for. */
function Field({ wide }) {
  return (
    <div className="space-y-1.5">
      <Line className="h-2.5 w-24 bg-slate-200/50" />
      <Line className={wide ? 'w-5/6' : 'w-2/3'} />
    </div>
  );
}

/** Placeholder for one section card: a header row and `rows` labelled values. */
export function SkeletonCard({ rows = 3 }) {
  return (
    <div className="rounded-[18px] border border-slate-900/[0.08] bg-white p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2 border-b border-slate-900/[0.06] pb-2.5">
        <Line className="w-36" />
        <Line className="h-5 w-20 rounded-full" />
      </div>
      {Array.from({ length: rows }, (_, index) => <Field key={index} wide={index % 2 === 0} />)}
    </div>
  );
}

function SkeletonStatus({ label, className, children }) {
  return (
    <div role="status" aria-label={label} className={`motion-safe:animate-pulse ${className}`}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** Body of a two-column workspace (5/7 split): details on the left, assignment on the right. */
export function SplitModalSkeleton({ label }) {
  return (
    <SkeletonStatus label={label} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-5 space-y-4">
        <SkeletonCard rows={5} />
        <SkeletonCard rows={1} />
      </div>
      <div className="lg:col-span-7 space-y-4">
        <SkeletonCard rows={3} />
        <SkeletonCard rows={2} />
      </div>
    </SkeletonStatus>
  );
}

/** Body of a single-column modal: a stack of `sections`, each a heading over `rows` list items. */
export function StackModalSkeleton({ label, sections = [2, 3] }) {
  return (
    <SkeletonStatus label={label} className="space-y-5">
      {sections.map((rows, section) => (
        <div key={section} className="space-y-2.5">
          <Line className="w-40" />
          {Array.from({ length: rows }, (_, index) => (
            <div key={index} className="rounded-xl border border-slate-900/[0.08] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Line className="w-1/2" />
                <Line className="h-2.5 w-16" />
              </div>
              <Line className="h-2.5 w-5/6 bg-slate-200/50" />
            </div>
          ))}
        </div>
      ))}
    </SkeletonStatus>
  );
}
