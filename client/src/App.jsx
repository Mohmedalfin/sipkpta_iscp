import { lazy, Suspense } from 'react';
import { Link, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import { IscpStage } from './context/AcademicStageContext.jsx';
import { useAuth } from './context/AuthContext.jsx';
import AppShell from './layouts/AppShell.jsx';
import DashboardMahasiswaPage from './pages/mahasiswa/DashboardMahasiswaPage.jsx';
import DashboardAdminProdiPage from './pages/admin-prodi/DashboardAdminProdiPage.jsx';
import MasterMahasiswaPage from './pages/admin-prodi/MasterMahasiswaPage.jsx';
import MasterDosenPage from './pages/admin-prodi/MasterDosenPage.jsx';
import AcademicSettingsPage from './pages/admin-prodi/AcademicSettingsPage.jsx';
import VerifikasiDataDiriPage from './pages/admin-prodi/VerifikasiDataDiriPage.jsx';
import VerifikasiPengajuanKpPage from './pages/admin-prodi/VerifikasiPengajuanKpPage.jsx';
import DokumenMahasiswaPage from './pages/mahasiswa/DokumenMahasiswaPage.jsx';
import ProfilMahasiswaPage from './pages/mahasiswa/ProfilMahasiswaPage.jsx';
import PengajuanKpPage from './pages/mahasiswa/PengajuanKpPage.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RoleUnavailablePage from './pages/RoleUnavailablePage.jsx';

const PenugasanReviewerPage = lazy(() => import('./pages/kaprodi/PenugasanReviewerPage.jsx'));
const ManajemenPembimbingPage = lazy(() => import('./pages/kaprodi/ManajemenPembimbingPage.jsx'));
const PenugasanReviewerKpPage = PenugasanReviewerPage;
const KuotaBimbinganPage = lazy(() => import('./pages/kaprodi/KuotaBimbinganPage.jsx'));
const KuotaReviewerPage = lazy(() => import('./pages/kaprodi/KuotaReviewerPage.jsx'));
const DetailPenugasanReviewerPage = lazy(() => import('./pages/kaprodi/DetailPenugasanReviewerPage.jsx'));
const DetailBimbinganDosenPage = lazy(() => import('./pages/kaprodi/DetailBimbinganDosenPage.jsx'));
const FinalisasiPembimbingKpPage = ManajemenPembimbingPage;
const PengajuanIscpPage = lazy(() => import('./pages/mahasiswa/PengajuanIscpPage.jsx'));
const VerifikasiPengajuanIscpPage = lazy(() => import('./pages/admin-prodi/VerifikasiPengajuanIscpPage.jsx'));
const PenugasanReviewerIscpPage = lazy(() => import('./pages/kaprodi/PenugasanReviewerIscpPage.jsx'));
const ManajemenPembimbingIscpPage = lazy(() => import('./pages/kaprodi/ManajemenPembimbingIscpPage.jsx'));
const PenyelesaianIscpPage = lazy(() => import('./pages/pembimbing/PenyelesaianIscpPage.jsx'));
const ReviewKpPage = lazy(() => import('./pages/reviewer/ReviewKpPage.jsx'));
const BimbinganKpPage = lazy(() => import('./pages/mahasiswa/BimbinganKpPage.jsx'));
const PembimbingBimbinganKpPage = lazy(() => import('./pages/pembimbing/BimbinganKpPage.jsx'));

function ProtectedRoute({ role, children }) {
  const { session, initializing } = useAuth();
  if (initializing) return <div className="grid min-h-dvh place-items-center bg-canvas text-sm text-secondary" role="status">Memeriksa sesion</div>;
  if (!session?.user.activeRole) return <Navigate to="/login" replace />;
  if (role && session.user.activeRole !== role) return <Navigate to="/" replace />;
  return children;
}

function RoleLanding() {
  const { session } = useAuth();
  const role = session?.user?.activeRole;
  if (role === 'MAHASISWA') {
    return <Navigate to="/mahasiswa/dashboard" replace />;
  }
  if (role === 'ADMIN_PRODI') {
    return <Navigate to="/admin-prodi/dashboard" replace />;
  }
  if (role === 'KAPRODI') {
    return <Navigate to="/kaprodi/dashboard" replace />;
  }
  if (role === 'REVIEWER') {
    return <Navigate to="/reviewer/dashboard" replace />;
  }
  if (role === 'PEMBIMBING') {
    return <Navigate to="/pembimbing/dashboard" replace />;
  }
  return <RoleUnavailablePage />;
}

function LegacyKpRedirect({ to }) {
  const [query] = useSearchParams();
  const next = new URLSearchParams(query);
  next.set('tahap', 'KP');
  return <Navigate to={`${to}?${next.toString()}`} replace />;
}

function AcademicWorkspace({ kp: KpPage, iscp: IscpPage }) {
  const [query] = useSearchParams();
  const stage = query.get('tahap') === 'ISCP' ? 'ISCP' : 'KP';
  const stages = [
    { key: 'KP', label: 'KP' },
    { key: 'ISCP', label: 'ISCP' },
  ];
  const links = stages.map(({ key, label }) => {
    const next = new URLSearchParams();
    next.set('tahap', key);
    if (key === stage && query.get('pengajuan_id')) next.set('pengajuan_id', query.get('pengajuan_id'));
    if (query.get('periode')) next.set('periode', query.get('periode'));
    const isActive = key === stage;
    return (
      <Link
        key={key}
        to={'?' + next.toString()}
        preventScrollReset
        aria-current={isActive ? 'page' : undefined}
        className={
          'inline-flex items-center justify-center w-20 sm:w-24 rounded-xl py-1.5 text-xs sm:text-sm font-semibold transition-colors duration-150 border ' +
          (isActive
            ? 'border-brand bg-brand text-white shadow-xs'
            : 'border-line/80 bg-white text-secondary hover:bg-slate-50 hover:text-ink')
        }
      >
        <span>{label}</span>
      </Link>
    );
  });
  const Component = (stage === 'ISCP' && IscpPage) ? IscpPage : KpPage;
  return (
    <div className="space-y-4">
      <nav aria-label="Tahap akademik" className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-secondary">Pilih Tahap:</span>
        <div className="inline-flex rounded-xl bg-slate-100/80 p-1 border border-line/60 gap-1">
          {links}
        </div>
      </nav>
      <LoadedPage><Component key={stage} stage={stage} /></LoadedPage>
    </div>
  );
}

function LoadedPage({ children, iscp = false }) {
  return <Suspense fallback={<div role="status" className="p-8 text-sm text-secondary">Memuat halaman</div>}>
    {iscp ? <IscpStage>{children}</IscpStage> : children}
  </Suspense>;
}

function KaprodiKpLinks() {
  return (
    <section className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Pengajuan Kerja Praktik (KP)</h1>
        <p className="text-sm text-secondary">
          Kelola penugasan reviewer proposal dan manajemen penetapan pembimbing untuk mahasiswa Kerja Praktik (KP).
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
        <div className="rounded-2xl border border-line bg-card p-5 space-y-3 shadow-xs hover:border-brand/40 transition-colors">
          <div className="size-9 rounded-xl bg-brand/10 text-brand flex items-center justify-center font-bold text-sm">
            01
          </div>
          <div>
            <h2 className="font-semibold text-ink text-base">Penugasan Reviewer KP</h2>
            <p className="text-xs text-secondary mt-1">
              Tugaskan dosen penelaah proposal KP mahasiswa secara individual maupun massal.
            </p>
          </div>
          <Link
            to="/kaprodi/penugasan-reviewer?tahap=KP"
            className="inline-flex items-center justify-center rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover transition-colors shadow-xs"
          >
            Buka Penugasan Reviewer
          </Link>
        </div>
        <div className="rounded-2xl border border-line bg-card p-5 space-y-3 shadow-xs hover:border-brand/40 transition-colors">
          <div className="size-9 rounded-xl bg-brand/10 text-brand flex items-center justify-center font-bold text-sm">
            02
          </div>
          <div>
            <h2 className="font-semibold text-ink text-base">Manajemen Pembimbing KP</h2>
            <p className="text-xs text-secondary mt-1">
              Tinjau kelayakan 7 gerbang finalisasi pengajuan dan tetapkan dosen pembimbing KP.
            </p>
          </div>
          <Link
            to="/kaprodi/manajemen-pembimbing?tahap=KP"
            className="inline-flex items-center justify-center rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-secondary hover:bg-canvas transition-colors shadow-xs"
          >
            Buka Manajemen Pembimbing
          </Link>
        </div>
      </div>
    </section>
  );
}

function KaprodiIscpLinks() {
  return (
    <section className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Pengajuan Information Systems Capstone Project (ISCP)</h1>
        <p className="text-sm text-secondary">
          Kelola penugasan reviewer proposal dan manajemen pewarisan pembimbing untuk mahasiswa ISCP.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
        <div className="rounded-2xl border border-line bg-card p-5 space-y-3 shadow-xs hover:border-brand/40 transition-colors">
          <div className="size-9 rounded-xl bg-brand/10 text-brand flex items-center justify-center font-bold text-sm">
            01
          </div>
          <div>
            <h2 className="font-semibold text-ink text-base">Penugasan Reviewer ISCP</h2>
            <p className="text-xs text-secondary mt-1">
              Tugaskan dosen penelaah proposal ISCP mahasiswa secara individual maupun massal.
            </p>
          </div>
          <Link
            to="/kaprodi/penugasan-reviewer?tahap=ISCP"
            className="inline-flex items-center justify-center rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover transition-colors shadow-xs"
          >
            Buka Penugasan Reviewer
          </Link>
        </div>
        <div className="rounded-2xl border border-line bg-card p-5 space-y-3 shadow-xs hover:border-brand/40 transition-colors">
          <div className="size-9 rounded-xl bg-brand/10 text-brand flex items-center justify-center font-bold text-sm">
            02
          </div>
          <div>
            <h2 className="font-semibold text-ink text-base">Manajemen Pembimbing ISCP</h2>
            <p className="text-xs text-secondary mt-1">
              Tinjau kelayakan pewarisan pembimbing dari KP dan kelola pengecualian penetapan ISCP.
            </p>
          </div>
          <Link
            to="/kaprodi/manajemen-pembimbing?tahap=ISCP"
            className="inline-flex items-center justify-center rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-secondary hover:bg-canvas transition-colors shadow-xs"
          >
            Buka Manajemen Pembimbing
          </Link>
        </div>
      </div>
    </section>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<ProtectedRoute><RoleLanding /></ProtectedRoute>} />
      <Route path="/mahasiswa" element={<ProtectedRoute role="MAHASISWA"><AppShell /></ProtectedRoute>}>
        <Route index element={<Navigate to="/mahasiswa/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardMahasiswaPage />} />
        <Route path="profil" element={<ProfilMahasiswaPage />} />
        <Route path="dokumen" element={<DokumenMahasiswaPage />} />

        {/* Halaman Menu Akademik */}
        <Route path="pengajuan/kp" element={<PengajuanKpPage />} />
        <Route path="pengajuan/iscp" element={<LoadedPage><PengajuanIscpPage /></LoadedPage>} />
        <Route path="pengajuan/ta" element={<PlaceholderPage />} />
        <Route path="perpanjangan" element={<PlaceholderPage />} />
        <Route path="perubahan-judul" element={<PlaceholderPage />} />
        <Route path="status-pengajuan" element={<PlaceholderPage />} />
        <Route path="review-proposal" element={<PlaceholderPage />} />
        <Route path="riwayat" element={<PlaceholderPage />} />
        <Route path="bimbingan" element={<Navigate to="/mahasiswa/bimbingan/kp" replace />} />
        <Route path="bimbingan/kp" element={
          <Suspense fallback={<div role="status" className="p-8 text-sm text-secondary">Memuat bimbingan?</div>}>
            <BimbinganKpPage />
          </Suspense>
        } />
        <Route path="bimbingan/iscp" element={<LoadedPage iscp><BimbinganKpPage /></LoadedPage>} />
        <Route path="bimbingan/ta" element={<PlaceholderPage />} />
        <Route path="seminar" element={<PlaceholderPage />} />

        {/* Fallback rute tidak dikenal di dalam /mahasiswa selalu mengarah absolut ke /mahasiswa/dashboard */}
        <Route path="*" element={<Navigate to="/mahasiswa/dashboard" replace />} />
      </Route>

      {/* Rute Ruang Kerja Admin Program Studi */}
      <Route path="/admin-prodi" element={<ProtectedRoute role="ADMIN_PRODI"><AppShell /></ProtectedRoute>}>
        <Route index element={<Navigate to="/admin-prodi/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardAdminProdiPage />} />
        <Route path="master/mahasiswa" element={<MasterMahasiswaPage />} />
        <Route path="master/dosen" element={<MasterDosenPage />} />
        <Route path="verifikasi-data-diri" element={<VerifikasiDataDiriPage />} />
        <Route path="verifikasi-pengajuan-kp" element={<VerifikasiPengajuanKpPage />} />
        <Route path="verifikasi-pengajuan-iscp" element={<LoadedPage><VerifikasiPengajuanIscpPage /></LoadedPage>} />
        <Route path="pengajuan-kp" element={<Navigate to="/admin-prodi/verifikasi-pengajuan-kp" replace />} />
        <Route path="pengaturan-akademik" element={<AcademicSettingsPage />} />

        {/* Fallback rute tidak dikenal di dalam /admin-prodi selalu mengarah absolut ke /admin-prodi/dashboard */}
        <Route path="*" element={<Navigate to="/admin-prodi/dashboard" replace />} />
      </Route>

      {/* Rute Ruang Kerja Ketua Program Studi (Kaprodi) */}
      <Route path="/kaprodi" element={<ProtectedRoute role="KAPRODI"><AppShell /></ProtectedRoute>}>
        <Route index element={<Navigate to="/kaprodi/dashboard" replace />} />
        <Route path="dashboard" element={<PlaceholderPage />} />
        <Route path="penugasan-reviewer" element={<AcademicWorkspace kp={PenugasanReviewerPage} iscp={PenugasanReviewerPage} />} />
        <Route path="penugasan-reviewer/kuota" element={<KuotaReviewerPage />}>
          <Route path=":dosenId" element={<DetailPenugasanReviewerPage />} />
        </Route>
        <Route path="manajemen-pembimbing" element={<AcademicWorkspace kp={ManajemenPembimbingPage} iscp={ManajemenPembimbingPage} />} />
        <Route path="manajemen-pembimbing/kuota" element={<KuotaBimbinganPage />}>
          <Route path=":dosenId" element={<DetailBimbinganDosenPage />} />
        </Route>
        <Route path="kp/penugasan-reviewer" element={<LegacyKpRedirect to="/kaprodi/penugasan-reviewer" />} />
        <Route path="kp/finalisasi" element={<LegacyKpRedirect to="/kaprodi/manajemen-pembimbing" />} />
        <Route path="kp" element={<KaprodiKpLinks />} />
        <Route path="iscp" element={<KaprodiIscpLinks />} />
        <Route path="ta" element={<PlaceholderPage />} />
        <Route path="monitoring" element={<PlaceholderPage />} />
        <Route path="seminar" element={<PlaceholderPage />} />
        <Route path="*" element={<Navigate to="/kaprodi/dashboard" replace />} />
      </Route>

      {/* Rute Ruang Kerja Dosen Reviewer */}
      <Route path="/reviewer" element={<ProtectedRoute role="REVIEWER"><AppShell /></ProtectedRoute>}>
        <Route index element={<Navigate to="/reviewer/dashboard" replace />} />
        <Route path="dashboard" element={<PlaceholderPage />} />
        <Route path="review-kp" element={<Suspense fallback={<div role="status" className="p-8 text-sm text-secondary">Memuat ruang review…</div>}><ReviewKpPage /></Suspense>} />
        <Route path="review-iscp" element={<LoadedPage iscp><ReviewKpPage /></LoadedPage>} />
        <Route path="review-ta" element={<PlaceholderPage />} />
        <Route path="riwayat" element={<PlaceholderPage />} />
        <Route path="*" element={<Navigate to="/reviewer/dashboard" replace />} />
      </Route>

      {/* Rute Ruang Kerja Dosen Pembimbing */}
      <Route path="/pembimbing" element={<ProtectedRoute role="PEMBIMBING"><AppShell /></ProtectedRoute>}>
        <Route index element={<Navigate to="/pembimbing/dashboard" replace />} />
        <Route path="dashboard" element={<PlaceholderPage />} />
        <Route path="bimbingan-kp" element={
          <Suspense fallback={<div role="status" className="p-8 text-sm text-secondary">Memuat bimbingan…</div>}>
            <PembimbingBimbinganKpPage />
          </Suspense>
        } />
        <Route path="bimbingan-iscp" element={<LoadedPage iscp><PembimbingBimbinganKpPage /></LoadedPage>} />
        <Route path="bimbingan-ta" element={<PlaceholderPage />} />
        <Route path="acc-penyelesaian" element={<LoadedPage><PenyelesaianIscpPage /></LoadedPage>} />
        <Route path="*" element={<Navigate to="/pembimbing/dashboard" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
