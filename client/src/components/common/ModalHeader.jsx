import { IconClose } from './Icons.jsx';

/**
 * Komponen Reusable Header Modal Berkarakter (SIPKITA Brand Header)
 *
 * Menggunakan gradasi biru utama sistem (`bg-gradient-to-r from-brand via-[#366cd9] to-brand`),
 * dilengkapi 3 aksen bulatan kaca halus (*glass orbs*), tipografi putih tegas,
 * badge status kontras, dan tombol tutup bulat frosted-glass.
 *
 * @param {object} props
 * @param {React.ReactNode} props.title - Judul modal (string atau elemen JSX)
 * @param {string} [props.titleId='modal-title'] - ID atribut aria-labelledby
 * @param {React.ReactNode} [props.subtitle=null] - Deskripsi singkat / tanggal / info sesi
 * @param {React.ReactNode} [props.badge=null] - Badge status (misal BimbinganStatusBadge)
 * @param {Function} props.onClose - Callback penutup modal
 * @param {boolean} [props.disabled=false] - Status disabled tombol tutup saat proses submit/loading
 * @param {React.ReactNode} [props.actions=null] - Aksi tambahan opsional di sisi kanan
 * @param {string} [props.className=''] - Kelas styling tambahan
 */
export default function ModalHeader({
  title,
  titleId = 'modal-title',
  subtitle = null,
  badge = null,
  onClose,
  disabled = false,
  actions = null,
  className = '',
}) {
  return (
    <div
      className={`relative overflow-hidden px-5 sm:px-6 py-2.5 sm:py-3 bg-gradient-to-r from-brand via-[#366cd9] to-brand text-white shrink-0 border-none ${className}`}
    >
      {/* Aksen 3 Bulatan Kaca Halus (Glass Orbs) */}
      <div
        className="absolute -left-8 -bottom-10 w-48 h-36 rounded-full bg-white/[0.12] pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute left-36 -top-10 w-32 h-32 rounded-full bg-white/[0.06] pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute -right-6 -bottom-8 w-40 h-36 rounded-full bg-white/[0.08] pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-10 flex items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
            <h2
              id={titleId}
              className="text-[15px] sm:text-base font-bold text-white tracking-tight leading-snug truncate"
            >
              {title}
            </h2>
            {badge && <div className="shrink-0">{badge}</div>}
          </div>

          {subtitle && (
            <p className="text-[11px] sm:text-xs text-blue-100/90 mt-0.5 truncate leading-normal">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {actions}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              disabled={disabled}
              aria-label="Tutup dialog"
              title="Tutup (Esc)"
              className="size-7.5 sm:size-8 rounded-full bg-white/20 hover:bg-white/30 active:bg-white/35 border border-white/30 flex items-center justify-center text-white transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <IconClose className="size-3.5 sm:size-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
