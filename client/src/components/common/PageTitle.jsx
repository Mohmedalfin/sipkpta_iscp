const SIZES = {
  page: 'text-2xl sm:text-3xl',
  compact: 'text-xl sm:text-2xl',
};

/**
 * Judul utama (h1) halaman SIPKITA dengan font display (Instrument Serif Italic).
 *
 * Hanya mengatur tipografi; jarak dan animasi tetap lewat `className` pemanggil.
 *
 * @param {'page'|'compact'} [size='page'] - `page` untuk header halaman, `compact` untuk kartu/panel sempit
 */
export default function PageTitle({ size = 'page', className = '', children, ...props }) {
  return (
    <h1 {...props}
      className={`font-display italic font-normal leading-tight tracking-normal text-ink ${SIZES[size]} ${className}`.trim()}>
      {children}
    </h1>
  );
}
