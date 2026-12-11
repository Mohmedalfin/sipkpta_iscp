import { Link } from 'react-router-dom';
import { IconArrowLeft } from '../common/Icons.jsx';

export default function BackToLoginLink() {
  return (
    <Link to="/login" className="mt-6 inline-flex items-center gap-1.5 rounded text-sm font-semibold text-secondary hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
      <IconArrowLeft className="size-4" />Kembali ke halaman masuk
    </Link>
  );
}
