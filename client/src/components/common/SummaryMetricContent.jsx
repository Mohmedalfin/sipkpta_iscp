export default function SummaryMetricContent({ icon: Icon, iconColor, value, title, description, showBeacon }) {
  return (
    <>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="relative">
          <Icon aria-hidden="true" className={`size-5 sm:size-6 shrink-0 ${iconColor}`} />
          {showBeacon && (
            <span aria-hidden="true" className="absolute -top-1 -right-1 flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-amber-500" />
            </span>
          )}
        </div>
        <span className="text-xl sm:text-2xl font-extrabold text-ink tracking-tight font-mono">{value}</span>
      </div>
      <p className="text-xs font-bold text-ink leading-snug truncate" title={title}>{title}</p>
      {description && (
        <p className="mt-0.5 text-[11px] text-muted leading-tight line-clamp-1" title={description}>{description}</p>
      )}
    </>
  );
}
