/** Identitas dan data ringkas akun di bagian atas menu profil. Baris tanpa data tidak ditampilkan. */
export default function ProfileSummary({ name, loginId, roleLabel, profile }) {
  const details = [
    ['Email', profile?.email],
    ['Program studi', profile?.program_studi],
    ['Angkatan', profile?.tahun_angkatan],
    ['NIDN', profile?.nidn],
  ].filter(([, value]) => value);

  return (
    <div className="border-b border-line">
      <div className="px-2.5 py-2.5">
        <div className="min-w-0">
          <p className="text-sm font-bold leading-snug text-ink break-words">{name}</p>
          {name !== loginId && <p className="text-xs text-muted">{loginId}</p>}
          <span className="mt-1 inline-block rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold text-brand">
            {roleLabel}
          </span>
        </div>
      </div>
      {details.length > 0 && (
        <dl className="mx-1 mb-2 space-y-1.5 rounded-lg bg-canvas px-2.5 py-2 text-xs">
          {details.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="shrink-0 text-muted">{label}</dt>
              <dd className="min-w-0 truncate text-right font-semibold text-ink" title={String(value)}>{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
