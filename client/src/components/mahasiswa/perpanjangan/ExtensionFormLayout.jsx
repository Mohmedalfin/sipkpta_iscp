export default function ExtensionFormLayout({ children, sidebar }) {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <div className="min-w-0 space-y-6 lg:col-span-8">{children}</div>
      <div className="min-w-0 lg:col-span-4">
        <aside aria-label="Kelayakan Pengajuan Perpanjangan" className="lg:sticky lg:top-20">
          {sidebar}
        </aside>
      </div>
    </div>
  );
}
