import { Link } from 'react-router-dom';
import {
  IconArrowRight,
  IconCheckCircle,
  IconClipboardCheck,
  IconClock,
  IconDocumentText,
  IconExclamationCircle,
  IconUser,
} from '../../common/Icons.jsx';

/**
 * Format tanggal Indonesia ringkas
 */
function formatShortDate(isoString) {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '-';
    return (
      new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      }).format(d) + ' WIB'
    );
  } catch {
    return '-';
  }
}

/**
 * Komponen Visual 4-Gate Tracker Status Pengajuan ISCP Mahasiswa
 * Memantau:
 * 1. Pengajuan Dikirim
 * 2. Pemeriksaan Administrasi Admin Prodi
 * 3. Penelaahan Proposal oleh Tim Reviewer
 * 4. Penetapan Pembimbing & Pembukaan Bimbingan
 * 
 * @param {object} props
 * @param {object} props.detail - Detail pengajuan ISCP aktif
 * @param {Function} [props.onOpenProposalRevision] - Handler buka modal revisi proposal
 * @param {Function} [props.onOpenHistory] - Handler buka riwayat audit
 */
export default function ApplicationTracker({
  stage = 'ISCP',
  prerequisiteStage = 'KP',
  guidanceEnabled = true,
  needsProposalRevision,
  detail,
  onOpenProposalRevision,
  onOpenHistory,
}) {
  if (!detail) return null;

  const isDraft = detail.status_pengajuan === 'DRAFT';
  const isSubmitted = ['DIAJUKAN', 'ACC', 'TIDAK_ACC'].includes(detail.status_pengajuan);
  const isAcc = detail.status_pengajuan === 'ACC';
  const isRejected = detail.status_pengajuan === 'TIDAK_ACC';

  // Gate 2: Administrasi
  const isBerkasOk = detail.status_pemeriksaan_berkas === 'OK_LENGKAP';
  const isNilaiOk = detail.status_pemeriksaan_akademik === 'OK_LENGKAP';
  const isNeedsCorrection =
    detail.status_pemeriksaan_berkas === 'BELUM_OK' ||
    detail.status_pemeriksaan_akademik === 'BELUM_OK';

  // Gate 3: Reviewer Proposal
  const finalisasi = detail.finalisasi || {};
  const reviewerCount = finalisasi.jumlah_reviewer_aktif ?? 0;
  const reviewerLayakCount = finalisasi.jumlah_layak_versi_terkini ?? 0;
  const isAllReviewerLayak = reviewerCount > 0 && reviewerLayakCount === reviewerCount;
  const isReviewRevisionNeeded = needsProposalRevision ?? Boolean(finalisasi.perlu_revisi_proposal);

  // Gate 4: Pembimbing & Bimbingan
  const pembimbing = finalisasi.pembimbing || null;
  const isBimbinganOpen = Boolean(
    finalisasi.bimbingan_terbuka || detail.status_pengerjaan === 'SELESAI'
  );
  const isContinuation = detail.pilihan_topik === 'LANJUT';

  return (
    <div className="space-y-4">
      {/* Kartu Header Status Pengajuan */}
      <section
        aria-label={`Ringkasan Status Pengajuan ${stage}`}
        className="rounded-xl border border-line bg-white p-5 shadow-2xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-brand/10 border border-brand/20 px-2 py-0.5 text-xs font-bold text-brand">
                {isContinuation ? `JALUR LANJUT ${prerequisiteStage}` : 'JALUR TOPIK BARU'}
              </span>
              <span className="text-xs text-muted font-mono">
                #{detail.nomor_pengajuan || detail.id}
              </span>
            </div>
            <h2 className="mt-1 text-base sm:text-lg font-bold text-ink">
              {detail.versi_topik?.judul_penelitian || 'Judul Belum Diisi'}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenHistory && (
              <button
                type="button"
                onClick={onOpenHistory}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-subtle transition-colors cursor-pointer"
              >
                <IconClock className="size-3.5" />
                <span>Riwayat Status</span>
              </button>
            )}

            {isBimbinganOpen && guidanceEnabled && (
              <Link
                to={`/mahasiswa/bimbingan/iscp?pengajuan_id=${detail.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-brand/90 transition-colors"
              >
                <span>Buka Bimbingan ISCP</span>
                <IconArrowRight className="size-3.5" />
              </Link>
            )}
          </div>
        </div>

        {/* 4-Gate Flow Visual */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Gate 1: Pengajuan Dikirim */}
          <div
            className={`rounded-xl border p-3.5 transition-all ${
              isSubmitted
                ? 'border-line bg-emerald-50/40'
                : 'border-line bg-subtle/40'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-muted uppercase tracking-wider">
                Gerbang 1
              </span>
              {isSubmitted ? (
                <IconCheckCircle className="size-4 text-emerald-600" />
              ) : (
                <IconClock className="size-4 text-muted" />
              )}
            </div>
            <p className="mt-1.5 text-xs font-bold text-ink">Pengajuan Terkirim</p>
            <p className="mt-0.5 text-[11px] text-secondary">
              {detail.diajukan_at ? formatShortDate(detail.diajukan_at) : 'Masih Draf'}
            </p>
          </div>

          {/* Gate 2: Verifikasi Administrasi */}
          <div
            className={`rounded-xl border p-3.5 transition-all ${
              isAcc
                ? 'border-line bg-emerald-50/40'
                : isNeedsCorrection
                ? 'border-line bg-amber-50/50'
                : isRejected
                ? 'border-line bg-rose-50/40'
                : isSubmitted
                ? 'border-line bg-blue-50/30'
                : 'border-line bg-subtle/40'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-muted uppercase tracking-wider">
                Gerbang 2
              </span>
              {isAcc ? (
                <IconCheckCircle className="size-4 text-emerald-600" />
              ) : isNeedsCorrection ? (
                <IconExclamationCircle className="size-4 text-amber-600" />
              ) : (
                <IconClock className="size-4 text-muted" />
              )}
            </div>
            <p className="mt-1.5 text-xs font-bold text-ink">Verifikasi Administrasi</p>
            <p className="mt-0.5 text-[11px] text-secondary">
              {isAcc
                ? 'Disetujui Admin (ACC)'
                : isNeedsCorrection
                ? 'Perlu Perbaikan'
                : isRejected
                ? 'Ditolak Administratif'
                : 'Menunggu Pemeriksaan'}
            </p>
          </div>

          {/* Gate 3: Telaah Tim Reviewer */}
          <div
            className={`rounded-xl border p-3.5 transition-all ${
              isAllReviewerLayak
                ? 'border-line bg-emerald-50/40'
                : isReviewRevisionNeeded
                ? 'border-line bg-amber-50/50'
                : reviewerCount > 0
                ? 'border-line bg-blue-50/30'
                : 'border-line bg-subtle/40'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-muted uppercase tracking-wider">
                Gerbang 3
              </span>
              {isAllReviewerLayak ? (
                <IconCheckCircle className="size-4 text-emerald-600" />
              ) : isReviewRevisionNeeded ? (
                <IconExclamationCircle className="size-4 text-amber-600" />
              ) : (
                <IconClock className="size-4 text-muted" />
              )}
            </div>
            <p className="mt-1.5 text-xs font-bold text-ink">Penelaahan Proposal</p>
            <p className="mt-0.5 text-[11px] text-secondary">
              {reviewerCount === 0
                ? 'Menunggu Penugasan Reviewer'
                : `${reviewerLayakCount} / ${reviewerCount} Reviewer Layak`}
            </p>
          </div>

          {/* Gate 4: Pembimbing & Bimbingan */}
          <div
            className={`rounded-xl border p-3.5 transition-all ${
              isBimbinganOpen
                ? 'border-line bg-emerald-50/40'
                : pembimbing
                ? 'border-line bg-blue-50/30'
                : 'border-line bg-subtle/40'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold text-muted uppercase tracking-wider">
                Gerbang 4
              </span>
              {isBimbinganOpen ? (
                <IconCheckCircle className="size-4 text-emerald-600" />
              ) : (
                <IconUser className="size-4 text-muted" />
              )}
            </div>
            <p className="mt-1.5 text-xs font-bold text-ink">Dosen Pembimbing</p>
            <p className="mt-0.5 text-[11px] text-secondary truncate">
              {pembimbing
                ? pembimbing.nama_lengkap
                : isContinuation && stage !== 'TA'
                ? `Diwariskan dari ${prerequisiteStage}`
                : 'Menunggu Penetapan Kaprodi'}
            </p>
          </div>
        </div>

        {/* Catatan Keputusan Admin bila ada */}
        {detail.catatan_keputusan && (
          <div className="mt-4 rounded-lg border border-line bg-subtle/60 p-3 text-xs text-secondary">
            <strong className="text-ink">Catatan Admin Prodi:</strong> {detail.catatan_keputusan}
          </div>
        )}

        {/* Action Callout bila Reviewer memerlukan revisi proposal */}
        {isReviewRevisionNeeded && onOpenProposalRevision && (
          <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
            <div className="flex items-center gap-2.5">
              <IconExclamationCircle className="size-5 shrink-0 text-amber-700" />
              <div>
                <p className="font-bold text-amber-900">
                  Proposal {stage} Perlu Direvisi
                </p>
                <p className="text-amber-800">
                  Reviewer memberikan catatan perbaikan pada proposal Anda. Unggah revisi berkas proposal untuk dinilai kembali.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenProposalRevision}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 transition-colors cursor-pointer shrink-0"
            >
              <IconDocumentText className="size-3.5" />
              <span>Unggah Revisi Proposal</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
