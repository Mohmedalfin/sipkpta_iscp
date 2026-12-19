import CustomSelect from '../../common/CustomSelect.jsx';
import { FormField, SectionHeader, fieldClass } from '../pengajuan-bersama/ApplicationFormParts.jsx';

/** Form topik jalur BARU: tema, judul, dan objek penelitian. */
export default function ExtensionResearchForm({
  stage, form, errors = {}, themes = [], onChange, disabled = false, sectionNumber,
}) {
  const surface = disabled ? 'bg-subtle text-secondary' : 'bg-white';
  return (
    <section aria-labelledby="perpanjangan-topik" className="rounded-xl border border-line bg-white p-5 shadow-2xs sm:p-7">
      <SectionHeader
        id="perpanjangan-topik"
        number={sectionNumber}
        title={`Topik baru ${stage}`}
        description="Ajukan topik dan judul yang berbeda dari pengajuan sebelumnya."
      />
      <div className="mt-4 grid grid-cols-1 gap-4">
        <FormField htmlFor="perpanjangan-tema" label="Tema penelitian" required error={errors.themeId}>
          <CustomSelect id="perpanjangan-tema" value={form.themeId} disabled={disabled}
            hasError={Boolean(errors.themeId)} onChange={(value) => onChange('themeId', value)}
            placeholder="-- Pilih Tema Penelitian --"
            options={[{ value: '', label: '-- Pilih Tema Penelitian --' },
              ...themes.map((theme) => ({ value: String(theme.id), label: theme.nama_tema }))]} />
        </FormField>
        <FormField htmlFor="perpanjangan-judul" label="Judul penelitian" required error={errors.title}>
          <textarea id="perpanjangan-judul" rows={3} value={form.title} disabled={disabled}
            onChange={(event) => onChange('title', event.target.value)}
            placeholder="Tuliskan judul baru yang berbeda dari judul pengajuan sebelumnya..."
            className={fieldClass(errors.title, surface)} />
        </FormField>
        <FormField htmlFor="perpanjangan-objek" label="Objek penelitian / mitra" error={errors.object}>
          <input id="perpanjangan-objek" type="text" value={form.object} disabled={disabled}
            onChange={(event) => onChange('object', event.target.value)}
            placeholder="Contoh: nama instansi atau objek yang diteliti" className={fieldClass(errors.object, surface)} />
        </FormField>
      </div>
    </section>
  );
}
