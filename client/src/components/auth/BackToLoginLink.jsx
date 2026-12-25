import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { IconArrowLeft } from '../common/Icons.jsx';

export default function BackToLoginLink() {
  const { session } = useAuth();
  return (
    <Link to={session ? '/' : '/login'} className="mt-6 inline-flex items-center gap-1.5 rounded text-sm font-semibold text-secondary hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
      <IconArrowLeft className="size-4" />{session ? 'Kembali ke dashboard' : 'Kembali ke halaman masuk'}
    </Link>
  );
}
