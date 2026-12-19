import { IconCheck } from '../../common/Icons.jsx';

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
 * @param {import('react').ReactNode} [props.labelAside] - Keterangan di kanan label, mis. penghitung karakter
 * @param {string} [props.className]
 */
export function FormField({ htmlFor, label, required = false, error, labelAside, className = '', children }) {
  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={htmlFor} className="block text-xs font-semibold text-secondary">
          {label} {required && <span className="text-danger">*</span>}
        </label>
        {labelAside}
      </div>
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

/** Kolom angka dengan satuan tetap di sisi kanan. `surface` = kelas latar sesuai status nonaktif. */
export function NumberInput({ suffix, hasError, surface, ...inputProps }) {
  return (
    <div className="relative">
      <input type="number" required {...inputProps} className={`${fieldClass(hasError, surface)} pr-20`} />
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-xs text-muted">
        {suffix}
      </span>
    </div>
  );
}

/**
 * Pertanyaan pilihan tunggal bergaya radio polos (mis. nilai D/E, SPP variabel).
 *
 * @param {object} props
 * @param {string} props.name - Nama grup radio
 * @param {import('react').ReactNode} props.legend
 * @param {import('react').ReactNode} [props.hint] - Petunjuk di bawah pertanyaan
 * @param {boolean|string|null|undefined} props.value - Nilai terpilih (dibandingkan dengan `===`)
 * @param {Array<{value: boolean|string, label: string}>} props.options
 * @param {Function} props.onChange - Dipanggil dengan nilai opsi yang dipilih
 * @param {boolean} [props.disabled]
 * @param {string} [props.error]
 * @param {string} [props.className]
 */
export function RadioChoiceGroup({ name, legend, hint, value, options, onChange, disabled = false, error, className = '' }) {
  return (
    <fieldset className={className}>
      <legend className="text-xs font-semibold text-secondary">
        {legend} <span className="text-danger">*</span>
      </legend>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-x-8 gap-y-2">
        {options.map((option) => (
          <label key={String(option.value)} className="flex cursor-pointer items-center gap-2.5 text-sm text-ink has-disabled:cursor-not-allowed">
            <input
              type="radio"
              name={name}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              disabled={disabled}
              className="size-4 shrink-0 text-brand focus:ring-brand"
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {error && <p className="mt-1 text-xs font-medium text-danger">{error}</p>}
    </fieldset>
  );
}

/**
 * Kartu pilihan tunggal (mis. jalur LANJUT/BARU). `unavailable` meredupkan kartu; `disabled` mematikan klik.
 *
 * @param {object} props
 * @param {boolean} props.selected
 * @param {boolean} [props.unavailable]
 * @param {boolean} [props.disabled]
 * @param {boolean} [props.radio] - Pakai semantik `radio` (di dalam `radiogroup`); bawaan `aria-pressed`
 * @param {Function} props.onSelect
 * @param {import('react').ReactNode} props.title
 * @param {string} [props.badge]
 * @param {import('react').ReactNode} props.description
 * @param {import('react').ReactNode} [props.note] - Keterangan tambahan, mis. alasan jalur tidak tersedia
 */
export function ChoiceCard({ selected, unavailable = false, disabled = false, radio = false, onSelect, title, badge, description, note }) {
  const semantics = radio ? { role: 'radio', 'aria-checked': selected } : { 'aria-pressed': selected };
  return (
    <button
      type="button"
      {...semantics}
      disabled={disabled}
      onClick={onSelect}
      className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
        selected ? 'border-brand bg-brand-soft/60' : 'border-line bg-white hover:bg-subtle/60'
      } ${unavailable ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 ${
          selected ? 'border-brand bg-brand text-white' : 'border-slate-300'
        }`}
      >
        {selected && <IconCheck className="size-3" />}
      </span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
          {title}
          {badge && (
            <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand-pressed">{badge}</span>
          )}
        </span>
        <span className="mt-0.5 block text-xs text-secondary">{description}</span>
        {note && <span className="mt-2 block text-xs font-medium text-amber-800">{note}</span>}
      </span>
    </button>
  );
}
