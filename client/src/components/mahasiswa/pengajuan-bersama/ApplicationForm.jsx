import { IconCheck } from '../../common/Icons.jsx';
import CustomSelect from '../../common/CustomSelect.jsx';
import { FormField, SectionHeader, fieldClass } from './ApplicationFormParts.jsx';

/**
 * Komponen Formulir Utama Pengajuan ISCP Mahasiswa
 * Mengakomodasi:
 * 1. Pemilihan Jalur Topik (LANJUT vs BARU)
 * 2. Data Topik, Objek, dan Lokasi Penelitian
 * 3. Prasyarat Akademik (IPK, SKS, Nilai D/E)
 * 
 * @param {object} props
 * @param {object} props.formData - Objek state data formulir
 * @param {Function} props.onChange - Handler perubahan nilai field (name, value)
 * @param {'LANJUT'|'BARU'} props.pilihanTopik - Pilihan jalur topik ISCP
 * @param {Function} props.onSelectPilihanTopik - Handler ganti jalur topik
 * @param {object} [props.errors] - Pesan validasi error per field
 * @param {Array} [props.temaOptions] - Daftar tema penelitian master
 * @param {object|null} [props.prefillLanjut] - Data topik tahap prasyarat untuk jalur LANJUT
 * @param {boolean} [props.canContinuation] - Apakah jalur LANJUT memenuhi syarat
 * @param {boolean} [props.disabled] - Nonaktif saat submit
 * @param {boolean} [props.readOnly] - Hanya-baca jika sudah dikirim
 */
export default function ApplicationForm({
  stage = 'ISCP',
  prerequisiteStage = 'KP',
  canStartNew = true,
  formData,
  onChange,
  pilihanTopik = 'LANJUT',
  onSelectPilihanTopik,
  errors = {},
  temaOptions = [],
  prefillLanjut = null,
  canContinuation = true,
  disabled = false,
  readOnly = false,
}) {
  const isLanjut = pilihanTopik === 'LANJUT';
  const fieldColor = disabled && !readOnly
    ? 'bg-subtle text-secondary'
    : 'bg-white disabled:cursor-not-allowed';

  const handleTextChange = (e) => {
    const { name, value } = e.target;
    onChange(name, value);
  };

  const handleNumberChange = (e) => {
    const { name, value } = e.target;
    onChange(name, value === '' ? '' : value);
  };

  const handleBooleanChange = (name, value) => {
    onChange(name, value);
    if (name === 'memiliki_nilai_de' && value === false) {
      onChange('daftar_mk_nilai_de', '');
    }
  };

  const handleApplyPrerequisiteTopic = () => {
    if (!prefillLanjut) return;
    if (prefillLanjut.judul_penelitian) onChange('judul_penelitian', prefillLanjut.judul_penelitian);
    if (prefillLanjut.objek_penelitian) onChange('objek_penelitian', prefillLanjut.objek_penelitian);
    if (prefillLanjut.lokasi_penelitian) onChange('lokasi_penelitian', prefillLanjut.lokasi_penelitian);
    if (prefillLanjut.tema_penelitian_id) onChange('tema_penelitian_id', String(prefillLanjut.tema_penelitian_id));
  };

  const locked = disabled || readOnly;

  return (
    <div className="divide-y divide-line rounded-xl border border-line bg-white p-5 shadow-2xs sm:p-7">
      {/* SEKSI 1: Jalur topik (LANJUT vs BARU) */}
      <section aria-labelledby="section-jalur-heading" className="pb-7">
        <SectionHeader
          id="section-jalur-heading"
          number={1}
          title={`Jalur pengajuan topik ${stage}`}
          description={`Pilih apakah melanjutkan topik ${prerequisiteStage} atau mengajukan topik baru.`}
        />

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TopicRouteOption
            selected={isLanjut}
            unavailable={!canContinuation}
            disabled={locked || !canContinuation}
            onSelect={() => onSelectPilihanTopik && onSelectPilihanTopik('LANJUT')}
            title={`Lanjutkan topik ${prerequisiteStage}`}
            badge="Disarankan"
            description={prerequisiteStage === 'KP' ? 'Melanjutkan penelitian dari Kerja Praktik.' : 'Melanjutkan penelitian dari ISCP.'}
          />
          <TopicRouteOption
            selected={!isLanjut}
            unavailable={!canStartNew}
            disabled={locked || !canStartNew}
            onSelect={() => onSelectPilihanTopik && onSelectPilihanTopik('BARU')}
            title={`Topik baru ${stage}`}
            description={`Mengajukan judul baru yang berbeda dari ${prerequisiteStage}.`}
          />
        </div>

        {isLanjut && prefillLanjut && !readOnly && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-brand-soft/60 px-4 py-2.5 text-xs">
            <span className="min-w-0 truncate text-secondary">
              Topik {prerequisiteStage} sebelumnya:{' '}
              <strong className="font-semibold text-ink">{prefillLanjut.judul_penelitian}</strong>
            </span>
            <button
              type="button"
              disabled={disabled}
              onClick={handleApplyPrerequisiteTopic}
              className="shrink-0 cursor-pointer font-semibold text-brand-pressed hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              Gunakan data {prerequisiteStage}
            </button>
          </div>
        )}
      </section>

      {/* SEKSI 2: Data topik & rencana penelitian */}
      <section aria-labelledby="section-topik-heading" className="py-7">
        <SectionHeader
          id="section-topik-heading"
          number={2}
          title={`Rencana topik & judul ${stage}`}
          description="Isian ini menjadi dasar review proposal Anda."
        />

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            htmlFor="tema_penelitian_id"
            label="Tema penelitian"
            required
            error={!isLanjut ? errors.tema_penelitian_id : undefined}
            className="sm:col-span-2"
          >
            {isLanjut ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-subtle px-3.5 py-2.5 text-sm text-secondary">
                <span className="min-w-0 font-semibold text-ink">
                  {temaOptions.find((t) => String(t.id) === String(formData.tema_penelitian_id))?.nama_tema ||
                    `Mengikuti tema ${prerequisiteStage} sebelumnya`}
                </span>
                <span className="shrink-0 text-xs text-muted">Mengikuti tema {prerequisiteStage}</span>
              </div>
            ) : (
              <div>
                <CustomSelect
                  id="tema_penelitian_id"
                  name="tema_penelitian_id"
                  value={formData.tema_penelitian_id || ''}
                  onChange={(val) => onChange('tema_penelitian_id', val)}
                  disabled={locked}
                  hasError={Boolean(errors.tema_penelitian_id)}
                  className={readOnly ? '[&_button:disabled]:bg-white' : undefined}
                  options={[
                    { value: '', label: `-- Pilih Tema Penelitian ${stage} --` },
                    ...temaOptions.map((t) => ({ value: String(t.id), label: t.nama_tema })),
                  ]}
                  placeholder={`-- Pilih Tema Penelitian ${stage} --`}
                />
              </div>
            )}
          </FormField>

          <FormField
            htmlFor="judul_penelitian"
            label={`Judul penelitian ${stage}`}
            required
            error={errors.judul_penelitian}
            className="sm:col-span-2"
          >
            <textarea
              id="judul_penelitian"
              name="judul_penelitian"
              rows={3}
              required
              disabled={locked}
              value={formData.judul_penelitian || ''}
              onChange={handleTextChange}
              placeholder={`Tuliskan judul usulan ${stage} Anda secara jelas dan spesifik (minimal 5 karakter)...`}
              className={fieldClass(errors.judul_penelitian, fieldColor)}
            />
          </FormField>

          <FormField htmlFor="objek_penelitian" label="Objek penelitian / mitra" required={stage === 'TA'}>
            <input
              id="objek_penelitian"
              name="objek_penelitian"
              type="text"
              disabled={locked}
              value={formData.objek_penelitian || ''}
              onChange={handleTextChange}
              placeholder="Contoh: PT Telkom Akses / Sistem Inventaris"
              className={fieldClass(false, fieldColor)}
            />
          </FormField>

          <FormField htmlFor="lokasi_penelitian" label="Lokasi penelitian" required={stage === 'TA'}>
            <input
              id="lokasi_penelitian"
              name="lokasi_penelitian"
              type="text"
              disabled={locked}
              value={formData.lokasi_penelitian || ''}
              onChange={handleTextChange}
              placeholder="Contoh: Semarang / Remote"
              className={fieldClass(false, fieldColor)}
            />
          </FormField>
        </div>
      </section>

      {/* SEKSI 3: Prasyarat akademik */}
      <section aria-labelledby="section-akademik-heading" className="pt-7">
        <SectionHeader
          id="section-akademik-heading"
          number={3}
          title="Prasyarat akademik & nilai"
          description="Isi sesuai data akademik Anda saat ini."
        />

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField htmlFor="ipk_saat_pengajuan" label="IPK terakhir saat pengajuan" required error={errors.ipk_saat_pengajuan}>
            <NumberInput
              id="ipk_saat_pengajuan"
              name="ipk_saat_pengajuan"
              step="0.01"
              min="0"
              max="4"
              suffix="dari 4.00"
              placeholder="Contoh: 3.45"
              disabled={locked}
              value={formData.ipk_saat_pengajuan ?? ''}
              onChange={handleNumberChange}
              hasError={errors.ipk_saat_pengajuan}
              surface={fieldColor}
            />
          </FormField>

          <FormField
            htmlFor="jumlah_sks_saat_pengajuan"
            label="Jumlah SKS lulus saat pengajuan"
            required
            error={errors.jumlah_sks_saat_pengajuan}
          >
            <NumberInput
              id="jumlah_sks_saat_pengajuan"
              name="jumlah_sks_saat_pengajuan"
              min="0"
              max="200"
              suffix="SKS"
              placeholder="Contoh: 110"
              disabled={locked}
              value={formData.jumlah_sks_saat_pengajuan ?? ''}
              onChange={handleNumberChange}
              hasError={errors.jumlah_sks_saat_pengajuan}
              surface={fieldColor}
            />
          </FormField>

          <fieldset className="sm:col-span-2">
            <legend className="text-xs font-semibold text-secondary">
              Apakah Anda memiliki mata kuliah dengan nilai D atau E? <span className="text-danger">*</span>
            </legend>
            <div className="mt-2 flex flex-wrap items-center gap-x-8 gap-y-2">
              {[
                { value: false, label: 'Tidak ada' },
                { value: true, label: 'Ya, ada nilai D / E' },
              ].map(({ value, label }) => (
                <label key={label} className="flex cursor-pointer items-center gap-2.5 text-sm text-ink has-disabled:cursor-not-allowed">
                  <input
                    type="radio"
                    name="memiliki_nilai_de"
                    checked={formData.memiliki_nilai_de === value}
                    onChange={() => handleBooleanChange('memiliki_nilai_de', value)}
                    disabled={disabled || readOnly}
                    className="size-4 shrink-0 text-brand focus:ring-brand"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
            {errors.memiliki_nilai_de && (
              <p className="mt-1 text-xs font-medium text-danger">{errors.memiliki_nilai_de}</p>
            )}
          </fieldset>

          {formData.memiliki_nilai_de === true && (
            <FormField
              htmlFor="daftar_mk_nilai_de"
              label="Daftar mata kuliah nilai D / E"
              required
              error={errors.daftar_mk_nilai_de}
              className="sm:col-span-2"
            >
              <textarea
                id="daftar_mk_nilai_de"
                name="daftar_mk_nilai_de"
                rows={2}
                required
                disabled={locked}
                value={formData.daftar_mk_nilai_de || ''}
                onChange={handleTextChange}
                placeholder="Sebutkan mata kuliah dan nilai yang diperoleh (contoh: Basis Data Lanjut (D))..."
                className={fieldClass(errors.daftar_mk_nilai_de, fieldColor)}
              />
            </FormField>
          )}
        </div>
      </section>
    </div>
  );
}

/** Kolom angka dengan satuan di sisi kanan. */
function NumberInput({ suffix, hasError, surface, ...inputProps }) {
  return (
    <div className="relative">
      <input type="number" required {...inputProps} className={`${fieldClass(hasError, surface)} pr-20`} />
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-xs text-muted">
        {suffix}
      </span>
    </div>
  );
}

/** Satu pilihan jalur topik. `unavailable` meredupkan kartu; `disabled` mematikan klik. */
function TopicRouteOption({ selected, unavailable, disabled, onSelect, title, badge, description }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onSelect}
      className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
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
      </span>
    </button>
  );
}
