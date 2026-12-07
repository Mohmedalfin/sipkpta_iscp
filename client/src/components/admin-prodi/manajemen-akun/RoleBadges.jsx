import { roleLabel } from './accountPresentation.js';

export default function RoleBadges({ roles }) {
  if (!roles.length) return <span className="text-muted">Belum memiliki role</span>;
  return <div className="flex flex-wrap gap-1.5">{roles.map((role) => (
    <span key={role} className="rounded-lg bg-subtle px-2 py-1 text-xs font-semibold text-secondary">{roleLabel(role)}</span>
  ))}</div>;
}
