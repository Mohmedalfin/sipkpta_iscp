import { useAcademicStage } from '../../../context/AcademicStageContext.jsx';
import { Link } from 'react-router-dom';
import { IconArrowRight, IconBriefcase } from '../../common/Icons.jsx';
import StudentPageState from '../StudentPageState.jsx';

/**
 * Tampilan status terkunci ketika mahasiswa belum memiliki pengajuan KP berstatus ACC
 * atau belum ditetapkan dosen pembimbing resmi oleh Kaprodi.
 * 
 * @param {object} props
 * @param {string} [props.reason] - Keterangan penyebab terkunci
 * @param {object} [props.application] - Data pengajuan saat ini jika ada
 */
export default function BimbinganLockedState({ reason, application }) {
  const stage = useAcademicStage();
  const statusPengajuan = application?.status_pengajuan;

  let customTitle = 'Modul Bimbingan Belum Aktif';
  let customDesc =
    'Fitur pencatatan bimbingan akademik akan terbuka otomatis setelah proposal Kerja Praktik Anda disetujui (ACC) oleh Ketua Program Studi dan Dosen Pembimbing resmi telah ditetapkan.';

  if (statusPengajuan === 'DIAJUKAN') {
    customTitle = 'Menunggu Persetujuan Pengajuan KP';
    customDesc =
      'Pengajuan Kerja Praktik Anda saat ini sedang dalam proses pemeriksaan berkas/akademik dan menunggu keputusan persetujuan akhir (ACC) oleh Ketua Program Studi.';
  } else if (statusPengajuan === 'ACC' && !application?.pembimbing) {
    customTitle = 'Menunggu Penetapan Dosen Pembimbing';
    customDesc =
      'Proposal KP Anda telah disetujui (ACC). Ketua Program Studi saat ini sedang dalam proses penetapan Dosen Pembimbing untuk Anda.';
  }

  if (stage === 'ISCP') {
    customTitle = 'Bimbingan ISCP belum tersedia';
    customDesc = 'Bimbingan terbuka setelah administrasi disetujui, semua Reviewer aktif menyatakan proposal terbaru layak, dan Pembimbing ISCP ditetapkan.';
  } else if (stage === 'TA') {
    customTitle = 'Bimbingan TA belum tersedia';
    customDesc = 'Bimbingan terbuka setelah administrasi disetujui, semua Reviewer aktif menyatakan proposal terbaru layak, dan Dosen Pembimbing TA resmi tersedia.';
  }

  return (
    <StudentPageState title={customTitle} description={reason || customDesc}>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <Link
          to={`/mahasiswa/pengajuan/${stage.toLowerCase()}`}
          className="inline-flex items-center gap-2 rounded-xl bg-brand hover:bg-brand-hover active:bg-brand-pressed text-white px-4 py-2 text-xs font-semibold shadow-xs transition-colors cursor-pointer"
        >
          <IconBriefcase className="size-3.5 text-white" />
          <span>Lihat Status Pengajuan {stage}</span>
          <IconArrowRight className="size-3.5 text-white" />
        </Link>

        <Link
          to="/mahasiswa/dashboard"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/[0.12] bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-secondary hover:text-ink transition-colors cursor-pointer"
        >
          <span>Ke Dashboard Mahasiswa</span>
        </Link>
      </div>
    </StudentPageState>
  );
}
