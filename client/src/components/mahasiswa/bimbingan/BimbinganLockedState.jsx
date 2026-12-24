import { useAcademicStage } from '../../../context/AcademicStageContext.jsx';
import StudentPageState from '../StudentPageState.jsx';
import StudentStateActions from '../StudentStateActions.jsx';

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

  if (stage === 'KP' && application?.status_pengerjaan === 'SELESAI') {
    return (
      <StudentPageState
        title="Bimbingan KP Selesai"
        description="Dosen Pembimbing telah menyetujui penyelesaian Kerja Praktik Anda. Lihat status penyelesaian dan catatan kegiatan di Riwayat Akademik."
      >
        <StudentStateActions to="/mahasiswa/riwayat" label="Lihat Riwayat Akademik" />
      </StudentPageState>
    );
  }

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
      <StudentStateActions to={`/mahasiswa/pengajuan/${stage.toLowerCase()}`} label={`Lihat Status Pengajuan ${stage}`} />
    </StudentPageState>
  );
}
