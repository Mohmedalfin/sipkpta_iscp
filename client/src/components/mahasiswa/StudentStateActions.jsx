import { Link } from 'react-router-dom';
import { IconArrowRight, IconBriefcase } from '../common/Icons.jsx';

/** Dua pintasan di bawah status halaman mahasiswa: aksi utama dan kembali ke dashboard. */
export default function StudentStateActions({ to, label }) {
  return (
    <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
      <Link
        to={to}
        className="inline-flex items-center gap-2 rounded-xl bg-brand hover:bg-brand-hover active:bg-brand-pressed text-white px-4 py-2 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
      >
        <IconBriefcase className="size-3.5 text-white" />
        <span>{label}</span>
        <IconArrowRight className="size-3.5 text-white" />
      </Link>

      <Link
        to="/mahasiswa/dashboard"
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/[0.12] bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-secondary hover:text-ink transition-colors cursor-pointer"
      >
        <span>Ke Dashboard Mahasiswa</span>
      </Link>
    </div>
  );
}
