import { formatDateTime } from '../../../utils/bimbinganFormat.js';
import { CorrectionNote } from '../../common/CorrectionUi.jsx';
import { IconArrowRight, IconDocumentText } from '../../common/Icons.jsx';

export function isRegularApplicationRejected(application) {
  return application?.status_pengajuan === 'TIDAK_ACC' && application.jenis_pengajuan !== 'PERPANJANGAN';
}

export function ApplicationRejection({ application, reason, nextOpening, onStart }) {
  const guidance = onStart
    ? 'Anda dapat memakai isian sebelumnya sebagai awal draf baru. Berkas persyaratan perlu diunggah kembali.'
    : reason === 'BATAS_PENGAJUAN_ULANG'
      ? 'Kesempatan mengajukan kembali pada periode ini sudah digunakan.'
      : 'Pengajuan baru belum tersedia. Periksa jadwal reguler dan syarat tahap Anda.';
  return (
    <section aria-label="Keputusan Admin Prodi" className="space-y-3 rounded-xl border border-line bg-white p-4 shadow-2xs sm:p-5">
      <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
        <IconDocumentText className="size-4 shrink-0 text-brand" /> Alasan penolakan
      </h3>
      <CorrectionNote label="Catatan Admin Prodi">
        {application.catatan_keputusan || 'Admin Prodi belum menambahkan catatan.'}
      </CorrectionNote>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <div className="text-sm text-secondary">
          <p>{guidance}</p>
          {!onStart && nextOpening && <p className="mt-1 font-medium">Jadwal berikutnya dibuka {formatDateTime(nextOpening)}.</p>}
        </div>
        {onStart && (
          <button type="button" onClick={onStart}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-brand px-2.5 text-xs font-semibold text-white hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            Buat pengajuan baru <IconArrowRight className="size-3.5" />
          </button>
        )}
      </div>
    </section>
  );
}

export function RetryBackButton({ onBack, disabled }) {
  return (
    <button type="button" disabled={disabled} onClick={onBack}
      className="text-xs font-semibold text-brand-pressed hover:underline disabled:opacity-50">
      Kembali ke keputusan
    </button>
  );
}
