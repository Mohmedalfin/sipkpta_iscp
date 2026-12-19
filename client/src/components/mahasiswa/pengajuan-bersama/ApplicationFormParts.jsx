/**
 * Bagian kecil yang dipakai bersama oleh formulir dan pengunggah dokumen pengajuan.
 * Hanya presentasi: tidak menyimpan state maupun memanggil API.
 */

/**
 * Judul bagian formulir: nomor langkah (opsional), judul, petunjuk singkat, dan keterangan di kanan.
 *
 * @param {object} props
 * @param {string} props.id - ID judul, dipakai `aria-labelledby` pada section
 * @param {number} [props.number] - Nomor bagian; tanpa nomor lencana tidak ditampilkan
 * @param {import('react').ReactNode} props.title
 * @param {import('react').ReactNode} [props.description]
 * @param {import('react').ReactNode} [props.aside] - Keterangan di sisi kanan judul
 */
export function SectionHeader({ id, number, title, description, aside }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3">
        {number != null && (
          <span
            aria-hidden="true"
            className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand-pressed"
          >
            {number}
          </span>
        )}
        <div className="min-w-0">
          <h3 id={id} className="text-base font-bold text-ink">{title}</h3>
          {description && <p className="mt-0.5 text-xs text-secondary">{description}</p>}
        </div>
      </div>
      {aside}
    </div>
  );
}

/**
 * Pembungkus satu isian: label, tanda wajib, isi, dan pesan error.
 *
 * @param {object} props
 * @param {string} props.htmlFor
 * @param {import('react').ReactNode} props.label
 * @param {boolean} [props.required]
 * @param {string} [props.error]
 * @param {string} [props.className]
 */
export function FormField({ htmlFor, label, required = false, error, className = '', children }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-secondary">
        {label} {required && <span className="text-danger">*</span>}
      </label>
      <div className="mt-1.5">{children}</div>
      {error && <p className="mt-1 text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}

/** Kelas dasar kolom isian teks/angka/textarea, dengan variasi border saat error. */
export function fieldClass(hasError, surface) {
  const tone = hasError
    ? 'border-danger focus:ring-2 focus:ring-danger/20'
    : 'border-line focus:border-brand focus:ring-2 focus:ring-brand/20';
  return `w-full rounded-xl border px-3.5 py-2.5 text-sm text-ink shadow-2xs transition placeholder:text-muted focus:outline-hidden ${tone} ${surface}`;
}
