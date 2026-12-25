import { Fragment, lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import AcademicWorkspace from './components/kaprodi/AcademicWorkspace.jsx';
import { AcademicStageProvider, IscpStage } from './context/AcademicStageContext.jsx';
import { useAuth } from './context/AuthContext.jsx';
import { pageTitle } from './utils/pageTitle.js';
import StudentPageSkeleton from './components/mahasiswa/StudentPageSkeleton.jsx';
import AppShell from './layouts/AppShell.jsx';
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

const DashboardMahasiswaPage = lazy(() => import('./pages/mahasiswa/DashboardMahasiswaPage.jsx'));
const PerpanjanganKaprodiPage = lazy(() => import('./pages/kaprodi/PerpanjanganKaprodiPage.jsx'));
const PenugasanReviewerPage = lazy(() => import('./pages/kaprodi/PenugasanReviewerPage.jsx'));
const ManajemenPembimbingPage = lazy(() => import('./pages/kaprodi/ManajemenPembimbingPage.jsx'));
const KuotaBimbinganPage = lazy(() => import('./pages/kaprodi/KuotaBimbinganPage.jsx'));
const BebanReviewerPage = lazy(() => import('./pages/kaprodi/BebanReviewerPage.jsx'));
const DetailPenugasanReviewerPage = lazy(() => import('./pages/kaprodi/DetailPenugasanReviewerPage.jsx'));
const DetailBimbinganDosenPage = lazy(() => import('./pages/kaprodi/DetailBimbinganDosenPage.jsx'));
const PenugasanReviewerKpPage = PenugasanReviewerPage;
const FinalisasiPembimbingKpPage = ManajemenPembimbingPage;
const RiwayatAkademikPage = lazy(() => import('./pages/mahasiswa/RiwayatAkademikPage.jsx'));
const RiwayatReviewPage = lazy(() => import('./pages/reviewer/RiwayatReviewPage.jsx'));
const PengajuanIscpPage = lazy(() => import('./pages/mahasiswa/PengajuanIscpPage.jsx'));
const PerpanjanganPage = lazy(() => import('./pages/mahasiswa/PerpanjanganPage.jsx'));
const PengajuanTaPage = lazy(() => import('./pages/mahasiswa/PengajuanTaPage.jsx'));
const VerifikasiPengajuanIscpPage = lazy(() => import('./pages/admin-prodi/VerifikasiPengajuanIscpPage.jsx'));
const VerifikasiPengajuanTaPage = lazy(() => import('./pages/admin-prodi/VerifikasiPengajuanTaPage.jsx'));
const ManajemenAkunPage = lazy(() => import('./pages/admin-prodi/ManajemenAkunPage.jsx'));
const PenugasanReviewerIscpPage = lazy(() => import('./pages/kaprodi/PenugasanReviewerIscpPage.jsx'));
const ManajemenPembimbingIscpPage = lazy(() => import('./pages/kaprodi/ManajemenPembimbingIscpPage.jsx'));
const DashboardKaprodiPage = lazy(() => import('./pages/kaprodi/DashboardKaprodiPage.jsx'));
const DashboardReviewerPage = lazy(() => import('./pages/reviewer/DashboardReviewerPage.jsx'));
const DashboardPembimbingPage = lazy(() => import('./pages/pembimbing/DashboardPembimbingPage.jsx'));
const PenyelesaianPembimbingPage = lazy(() => import('./pages/pembimbing/PenyelesaianPembimbingPage.jsx'));
const ReviewProposalPage = lazy(() => import('./pages/reviewer/ReviewProposalPage.jsx'));
const BimbinganMahasiswaPage = lazy(() => import('./pages/mahasiswa/BimbinganMahasiswaPage.jsx'));
const BimbinganPembimbingPage = lazy(() => import('./pages/pembimbing/BimbinganPembimbingPage.jsx'));
const DaftarMahasiswaBimbinganPage = lazy(() => import('./pages/pembimbing/DaftarMahasiswaBimbinganPage.jsx'));
const DetailMahasiswaBimbinganPage = lazy(() => import('./pages/pembimbing/DetailMahasiswaBimbinganPage.jsx'));

const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage.jsx'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage.jsx'));

const SUPERVISOR_GUIDANCE_STAGES = ['KP', 'ISCP', 'TA'];

function ProtectedRoute({ role, children }) {
  const { session, initializing } = useAuth();
  if (initializing) return <div className="grid min-h-dvh place-items-center bg-canvas text-sm text-secondary" role="status">Memeriksa sesion</div>;
  if (!session?.user.activeRole) return <Navigate to="/login" replace />;
  if (session.user.roleAvailability?.[session.user.activeRole]?.enabled === false) {
    return <Navigate to="/login" replace />;
  }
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

function LoadedPage({ children, iscp = false, fallback }) {
  return <Suspense fallback={fallback ?? <div role="status" className="p-8 text-sm text-secondary">Memuat halaman</div>}>
    {iscp ? <IscpStage>{children}</IscpStage> : children}
  </Suspense>;
}

function SupervisorGuidanceRoute({ stage, page: Page }) {
  return <LoadedPage>
    <AcademicStageProvider stage={stage}><Page key={stage} /></AcademicStageProvider>
  </LoadedPage>;
}

function ReviewerProposalRoute({ stage }) {
  const fallback = stage === 'ISCP' ? undefined : <div role="status" className="p-8 text-sm text-secondary">Memuat ruang review…</div>;
  return <LoadedPage fallback={fallback}>
    <AcademicStageProvider stage={stage}><ReviewProposalPage key={stage} /></AcademicStageProvider>
  </LoadedPage>;
}

export default function App() {
  const { pathname } = useLocation();
  useEffect(() => { document.title = pageTitle(pathname); }, [pathname]);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/lupa-kata-sandi" element={<LoadedPage><ForgotPasswordPage /></LoadedPage>} />
      <Route path="/atur-ulang-kata-sandi" element={<LoadedPage><ResetPasswordPage /></LoadedPage>} />
      <Route path="/" element={<ProtectedRoute><RoleLanding /></ProtectedRoute>} />
      <Route path="/mahasiswa" element={<ProtectedRoute role="MAHASISWA"><AppShell /></ProtectedRoute>}>
        <Route index element={<Navigate to="/mahasiswa/dashboard" replace />} />
        <Route path="dashboard" element={<LoadedPage><DashboardMahasiswaPage /></LoadedPage>} />
        <Route path="profil" element={<ProfilMahasiswaPage />} />
        <Route path="dokumen" element={<DokumenMahasiswaPage />} />

        {/* Halaman Menu Akademik */}
        <Route path="pengajuan/kp" element={<PengajuanKpPage />} />
        <Route path="pengajuan/iscp" element={<LoadedPage fallback={<StudentPageSkeleton page="pengajuan" label="Memuat pengajuan ISCP" />}><PengajuanIscpPage /></LoadedPage>} />
        <Route path="pengajuan/ta" element={<LoadedPage fallback={<StudentPageSkeleton page="pengajuan" label="Memuat pengajuan TA" />}><PengajuanTaPage /></LoadedPage>} />
        <Route path="perpanjangan" element={<LoadedPage fallback={<StudentPageSkeleton page="pengajuan" label="Memuat perpanjangan" />}><PerpanjanganPage /></LoadedPage>} />
        <Route path="perubahan-judul" element={<PlaceholderPage />} />
        <Route path="riwayat" element={<LoadedPage><RiwayatAkademikPage /></LoadedPage>} />
        <Route path="bimbingan" element={<Navigate to="/mahasiswa/bimbingan/kp" replace />} />
        <Route path="bimbingan/kp" element={
          <Suspense fallback={<StudentPageSkeleton page="bimbingan" label="Memuat bimbingan KP" />}>
            <BimbinganMahasiswaPage />
          </Suspense>
        } />
        <Route path="bimbingan/iscp" element={<LoadedPage iscp fallback={<StudentPageSkeleton page="bimbingan" label="Memuat bimbingan ISCP" />}><BimbinganMahasiswaPage /></LoadedPage>} />
        <Route path="bimbingan/ta" element={
          <LoadedPage fallback={<StudentPageSkeleton page="bimbingan" label="Memuat bimbingan TA" />}>
            <AcademicStageProvider stage="TA"><BimbinganMahasiswaPage /></AcademicStageProvider>
          </LoadedPage>
        } />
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
        <Route path="manajemen-akun" element={<LoadedPage><ManajemenAkunPage /></LoadedPage>} />
        <Route path="verifikasi-data-diri" element={<VerifikasiDataDiriPage />} />
        <Route path="verifikasi-pengajuan-kp" element={<VerifikasiPengajuanKpPage />} />
        <Route path="verifikasi-pengajuan-iscp" element={<LoadedPage><VerifikasiPengajuanIscpPage /></LoadedPage>} />
        <Route path="verifikasi-pengajuan-ta" element={<LoadedPage><VerifikasiPengajuanTaPage /></LoadedPage>} />
        <Route path="pengajuan-kp" element={<Navigate to="/admin-prodi/verifikasi-pengajuan-kp" replace />} />
        <Route path="pengaturan-akademik" element={<AcademicSettingsPage />} />

        {/* Fallback rute tidak dikenal di dalam /admin-prodi selalu mengarah absolut ke /admin-prodi/dashboard */}
        <Route path="*" element={<Navigate to="/admin-prodi/dashboard" replace />} />
      </Route>

      {/* Rute Ruang Kerja Ketua Program Studi (Kaprodi) */}
      <Route path="/kaprodi" element={<ProtectedRoute role="KAPRODI"><AppShell /></ProtectedRoute>}>
        <Route index element={<Navigate to="/kaprodi/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardKaprodiPage />} />
        <Route path="penugasan-reviewer" element={<AcademicWorkspace component={PenugasanReviewerPage} />} />
        <Route path="penugasan-reviewer/beban" element={<BebanReviewerPage />}>
          <Route path=":dosenId" element={<DetailPenugasanReviewerPage />} />
        </Route>
        <Route path="manajemen-pembimbing" element={<AcademicWorkspace component={ManajemenPembimbingPage} />} />
        <Route path="perpanjangan" element={<AcademicWorkspace component={PerpanjanganKaprodiPage} />} />
        <Route path="manajemen-pembimbing/kuota" element={<KuotaBimbinganPage />}>
          <Route path=":dosenId" element={<DetailBimbinganDosenPage />} />
        </Route>
        <Route path="kp/penugasan-reviewer" element={<LegacyKpRedirect to="/kaprodi/penugasan-reviewer" />} />
        <Route path="kp/finalisasi" element={<LegacyKpRedirect to="/kaprodi/manajemen-pembimbing" />} />
        <Route path="monitoring" element={<PlaceholderPage />} />
        <Route path="seminar" element={<PlaceholderPage />} />
        <Route path="*" element={<Navigate to="/kaprodi/dashboard" replace />} />
      </Route>

      {/* Rute Ruang Kerja Dosen Reviewer */}
      <Route path="/reviewer" element={<ProtectedRoute role="REVIEWER"><AppShell /></ProtectedRoute>}>
        <Route index element={<Navigate to="/reviewer/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardReviewerPage />} />
        <Route path="review-kp" element={<ReviewerProposalRoute stage="KP" />} />
        <Route path="review-iscp" element={<ReviewerProposalRoute stage="ISCP" />} />
        <Route path="review-ta" element={<ReviewerProposalRoute stage="TA" />} />
        <Route path="riwayat" element={<LoadedPage><RiwayatReviewPage /></LoadedPage>} />
        <Route path="*" element={<Navigate to="/reviewer/dashboard" replace />} />
      </Route>

      {/* Rute Ruang Kerja Dosen Pembimbing */}
      <Route path="/pembimbing" element={<ProtectedRoute role="PEMBIMBING"><AppShell /></ProtectedRoute>}>
        <Route index element={<Navigate to="/pembimbing/dashboard" replace />} />
        <Route path="dashboard" element={<LoadedPage><DashboardPembimbingPage /></LoadedPage>} />
        {SUPERVISOR_GUIDANCE_STAGES.map((stage) => {
          const path = 'bimbingan-' + stage.toLowerCase();
          return <Fragment key={stage}>
            <Route path={path} element={<SupervisorGuidanceRoute stage={stage} page={DaftarMahasiswaBimbinganPage} />} />
            <Route path={path + '/mahasiswa/:mahasiswaId'} element={<SupervisorGuidanceRoute stage={stage} page={DetailMahasiswaBimbinganPage} />} />
            <Route path={path + '/antrean'} element={<SupervisorGuidanceRoute stage={stage} page={BimbinganPembimbingPage} />} />
          </Fragment>;
        })}
        <Route path="acc-penyelesaian" element={<LoadedPage><PenyelesaianPembimbingPage /></LoadedPage>} />
        <Route path="seminar" element={<PlaceholderPage />} />
        <Route path="*" element={<Navigate to="/pembimbing/dashboard" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
