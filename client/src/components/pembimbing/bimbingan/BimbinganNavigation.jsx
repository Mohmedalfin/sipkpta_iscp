import { Link } from 'react-router-dom';
import { IconArrowLeft } from '../../common/Icons.jsx';

const buttonBase = 'inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand';

export const guidanceButtonClass = buttonBase + ' border border-line bg-white text-secondary hover:bg-subtle hover:text-ink';
export const guidancePrimaryButtonClass = buttonBase + ' bg-brand text-white hover:bg-brand-hover';

export const guidanceSoftButtonClass = buttonBase + ' bg-brand-soft text-brand-pressed hover:bg-brand/10';

export function BimbinganBackLink({ to }) {
  return (
    <Link to={to} className={guidanceSoftButtonClass}>
      <IconArrowLeft className="size-3.5 shrink-0" />
      Kembali ke Daftar Mahasiswa
    </Link>
  );
}
