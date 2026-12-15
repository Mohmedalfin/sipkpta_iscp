/** Kartu seksi pada modal kerja Kaprodi (gaya kartu Penugasan Reviewer). */
export default function ExtensionSection({ title, aside = null, children }) {
  return (
    <section className="rounded-[18px] border border-slate-900/[0.08] bg-white p-4 space-y-3 shadow-none">
      <div className="flex items-center justify-between gap-2 border-b border-slate-900/[0.06] pb-2.5">
        <h3 className="text-[11px] font-bold text-muted uppercase tracking-wider">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}
