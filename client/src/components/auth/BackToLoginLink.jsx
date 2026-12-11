import { Link } from 'react-router-dom';
import { IconArrowLeft } from '../common/Icons.jsx';

export default function BackToLoginLink({ className = '' }) {
  return (
    <Link to="/login" className={'inline-flex items-center gap-1.5 rounded text-sm font-semibold text-secondary hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ' + className}>
      <IconArrowLeft className="size-4" />Kembali ke halaman masuk
    </Link>
  );
}
