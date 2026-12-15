import ConfirmDialog from '../../common/ConfirmDialog.jsx';
import { topicLabel } from '../../../utils/kaprodiPerpanjangan.js';

/** Konfirmasi ACC massal; satu kegagalan membatalkan seluruh kelompok. */
export default function ExtensionBulkApprovalDialog({ selection, stage }) {
  const { confirmRows, publishing } = selection;
  return (
    <ConfirmDialog open={confirmRows.length > 0} onClose={selection.closeConfirmation} onConfirm={selection.publish}
      loading={publishing} badge="" title={`ACC Perpanjangan ${stage} (${confirmRows.length})`}
      description="Seluruh permohonan di bawah disetujui dan pembimbing sebelumnya diteruskan. Bila satu gagal, seluruh kelompok dibatalkan."
      confirmLabel="Setujui Semua">
      <ul className="mt-4 max-h-56 w-full space-y-3 overflow-auto rounded-lg border border-line p-3 text-left text-sm">
        {confirmRows.map((row) => (
          <li key={row.id}>
            <p className="font-semibold text-ink">{row.mahasiswa.nama_lengkap}</p>
            <p className="text-xs text-secondary">{row.periode_akademik.tahun_ajaran} · {row.periode_akademik.semester}
              {' · '}{topicLabel(row.pilihan_topik)} · Perpanjangan ke-{row.nomor_perpanjangan}</p>
            <p className="text-xs text-ink">Pembimbing diteruskan</p>
          </li>
        ))}
      </ul>
    </ConfirmDialog>
  );
}
