import CustomSelect from '../../common/CustomSelect.jsx';
import { IconDocumentText } from '../../common/Icons.jsx';

const fieldClass = (invalid) => `mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-ink placeholder:text-xs placeholder:text-muted transition focus:outline-hidden disabled:bg-subtle ${
  invalid ? 'border-danger focus:ring-2 focus:ring-danger/20' : 'border-line focus:border-brand focus:ring-2 focus:ring-brand/20'}`;

function FieldError({ message }) {
  return message ? <p className="mt-1 text-xs font-medium text-danger">{message}</p> : null;
}

/** Form topik jalur BARU: tema, judul, dan objek penelitian. */
export default function ExtensionResearchForm({ stage, form, errors = {}, themes = [], onChange, disabled = false }) {
  return (
    <section aria-labelledby="perpanjangan-topik" className="rounded-xl border border-line bg-white p-5 shadow-2xs">
      <div className="flex items-center gap-2 border-b border-line pb-3">
        <IconDocumentText className="size-5 shrink-0 text-brand" />
        <h3 id="perpanjangan-topik" className="text-sm font-bold text-ink sm:text-base">Topik Baru {stage}</h3>
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4">
        <div>
          <label htmlFor="perpanjangan-tema" className="block text-xs font-semibold text-ink sm:text-sm">
            Tema Penelitian <span className="text-danger">*</span>
          </label>
          <div className="mt-1.5">
            <CustomSelect id="perpanjangan-tema" value={form.themeId} disabled={disabled}
              hasError={Boolean(errors.themeId)} onChange={(value) => onChange('themeId', value)}
              placeholder="-- Pilih Tema Penelitian --"
              options={[{ value: '', label: '-- Pilih Tema Penelitian --' },
                ...themes.map((theme) => ({ value: String(theme.id), label: theme.nama_tema }))]} />
            <FieldError message={errors.themeId} />
          </div>
        </div>
        <div>
          <label htmlFor="perpanjangan-judul" className="block text-xs font-semibold text-ink sm:text-sm">
            Judul Penelitian <span className="text-danger">*</span>
          </label>
          <textarea id="perpanjangan-judul" rows={3} value={form.title} disabled={disabled}
            onChange={(event) => onChange('title', event.target.value)}
            placeholder="Tuliskan judul baru yang berbeda dari judul pengajuan sebelumnya..."
            className={fieldClass(errors.title)} />
          <FieldError message={errors.title} />
        </div>
        <div>
          <label htmlFor="perpanjangan-objek" className="block text-xs font-semibold text-ink sm:text-sm">
            Objek Penelitian / Mitra
          </label>
          <input id="perpanjangan-objek" type="text" value={form.object} disabled={disabled}
            onChange={(event) => onChange('object', event.target.value)}
            placeholder="Contoh: nama instansi atau objek yang diteliti" className={fieldClass(errors.object)} />
          <FieldError message={errors.object} />
        </div>
      </div>
    </section>
  );
}
