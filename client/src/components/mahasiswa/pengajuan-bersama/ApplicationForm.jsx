import {
  IconAcademicCap,
  IconBriefcase,
  IconCheckCircle,
  IconCube,
  IconDocumentText,
} from '../../common/Icons.jsx';
import CustomSelect from '../../common/CustomSelect.jsx';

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
 * @param {object|null} [props.prefillLanjut] - Data topik KP untuk prefill jalur LANJUT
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

  const handleApplyPrefillKp = () => {
    if (!prefillLanjut) return;
    if (prefillLanjut.judul_penelitian) onChange('judul_penelitian', prefillLanjut.judul_penelitian);
    if (prefillLanjut.objek_penelitian) onChange('objek_penelitian', prefillLanjut.objek_penelitian);
    if (prefillLanjut.lokasi_penelitian) onChange('lokasi_penelitian', prefillLanjut.lokasi_penelitian);
    if (prefillLanjut.tema_penelitian_id) onChange('tema_penelitian_id', String(prefillLanjut.tema_penelitian_id));
  };

  return (
    <div className="space-y-5">
      {/* ============================================================ */}
      {/* SEKSI 1: Pemilihan Jalur Topik ISCP (LANJUT vs BARU)         */}
      {/* ============================================================ */}
      <section
        aria-labelledby="section-jalur-heading"
        className="rounded-xl border border-line bg-white p-5 shadow-2xs"
      >
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div className="flex items-center gap-1 sm:gap-2">
            <IconCube className="size-5 shrink-0 text-brand" />
            <h3 id="section-jalur-heading" className="text-sm font-bold text-ink sm:text-base">
              Jalur Pengajuan Topik {stage}
            </h3>
          </div>
          <span className="text-xs text-secondary font-medium">Wajib Dipilih</span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 ps-6 sm:grid-cols-2 sm:ps-7">
          {/* Opsi A: Jalur LANJUT (Melanjutkan KP) */}
          <button
            type="button"
            disabled={disabled || readOnly || !canContinuation}
            onClick={() => onSelectPilihanTopik && onSelectPilihanTopik('LANJUT')}
            className={`text-left rounded-xl border p-4 transition-all relative ${
              isLanjut
                ? 'border-line bg-brand-soft/60 shadow-xs'
                : 'border-line bg-white hover:border-slate-300 hover:bg-subtle/40'
            } ${!canContinuation ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-bold text-brand uppercase tracking-wider">
                Rekomendasi
              </span>
              {isLanjut && <IconCheckCircle className="size-4.5 text-brand shrink-0" />}
            </div>
            <h4 className="mt-1 text-sm font-bold text-ink">
              Melanjutkan Topik {prerequisiteStage} (Jalur LANJUT)
            </h4>
            <p className="mt-1 text-xs text-secondary leading-relaxed">
              {prerequisiteStage === 'KP' ? 'Melanjutkan penelitian dari Kerja Praktik.' : 'Melanjutkan penelitian dari ISCP.'}
            </p>
            <div className="mt-2.5 inline-flex items-center gap-1 rounded-md bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">
              Pembimbing Otomatis Diwariskan
            </div>
          </button>

          {/* Opsi B: Jalur BARU (Topik Baru ISCP) */}
          <button
            type="button"
            disabled={disabled || readOnly || !canStartNew}
            onClick={() => onSelectPilihanTopik && onSelectPilihanTopik('BARU')}
            className={`text-left rounded-xl border p-4 transition-all relative ${
              !isLanjut
                ? 'border-line bg-brand-soft/60 shadow-xs'
                : 'border-line bg-white hover:border-slate-300 hover:bg-subtle/40'
            } ${canStartNew ? 'cursor-pointer' : 'cursor-not-allowed opacity-50'}`}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xs font-semibold text-muted uppercase tracking-wider">
                Opsi Alternatif
              </span>
              {!isLanjut && <IconCheckCircle className="size-4.5 text-brand shrink-0" />}
            </div>
            <h4 className="mt-1 text-sm font-bold text-ink">
              Topik Baru {stage} (Jalur BARU)
            </h4>
            <p className="mt-1 text-xs text-secondary leading-relaxed">
              Mengajukan judul baru yang berbeda dari {prerequisiteStage}.
            </p>
            <div className="mt-2.5 inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
              Penetapan Pembimbing oleh Kaprodi
            </div>
          </button>
        </div>

        {/* Tombol Isi Otomatis dari KP bila Jalur LANJUT */}
        {isLanjut && prefillLanjut && !readOnly && (
          <div className="mt-3.5 flex items-center justify-between rounded-lg border border-line bg-brand-soft/50 px-3.5 py-2.5 text-xs">
            <span className="text-secondary">
              Ditemukan data topik dari Kerja Praktik Anda sebelumnya ({prefillLanjut.judul_penelitian}).
            </span>
            <button
              type="button"
              disabled={disabled}
              onClick={handleApplyPrefillKp}
              className="font-bold text-brand hover:underline shrink-0 ml-2"
            >
              Gunakan Data {prerequisiteStage}
            </button>
          </div>
        )}
      </section>

      {/* ============================================================ */}
      {/* SEKSI 2: Data Topik & Rencana Penelitian ISCP                */}
      {/* ============================================================ */}
      <section
        aria-labelledby="section-topik-heading"
        className="rounded-xl border border-line bg-white p-5 shadow-2xs"
      >
        <div className="flex items-center gap-1 border-b border-line pb-3 sm:gap-2">
          <IconDocumentText className="size-5 shrink-0 text-brand" />
          <h3 id="section-topik-heading" className="text-sm font-bold text-ink sm:text-base">
            Rencana Topik & Judul {stage}
          </h3>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 ps-6 sm:grid-cols-2 sm:ps-7">
          {/* Tema Penelitian */}
          <div className="sm:col-span-2">
            <label
              htmlFor="tema_penelitian_id"
              className="block text-xs font-semibold text-ink sm:text-sm"
            >
              Tema Penelitian <span className="text-danger">*</span>
            </label>
            {isLanjut ? (
              <div className="mt-1.5 rounded-lg border border-line bg-subtle px-3 py-2 text-xs text-secondary">
                <span className="font-semibold text-ink">
                  {temaOptions.find((t) => String(t.id) === String(formData.tema_penelitian_id))?.nama_tema ||
                    `Mengikuti Tema ${prerequisiteStage} Sebelumnya`}
                </span>
                <span className="ml-2 text-muted italic">
                  (Terkunci otomatis mengikuti tema {prerequisiteStage} pada jalur LANJUT)
                </span>
              </div>
            ) : (
              <div className="mt-1.5">
                <CustomSelect
                  id="tema_penelitian_id"
                  name="tema_penelitian_id"
                  value={formData.tema_penelitian_id || ''}
                  onChange={(val) => onChange('tema_penelitian_id', val)}
                  disabled={disabled || readOnly}
                  hasError={Boolean(errors.tema_penelitian_id)}
                  className={readOnly ? "[&_button:disabled]:bg-white" : undefined}
                  options={[
                    { value: '', label: `-- Pilih Tema Penelitian ${stage} --` },
                    ...temaOptions.map((t) => ({
                      value: String(t.id),
                      label: t.nama_tema,
                    })),
                  ]}
                  placeholder={`-- Pilih Tema Penelitian ${stage} --`}
                />
                {errors.tema_penelitian_id && (
                  <p className="mt-1 text-xs font-medium text-danger">
                    {errors.tema_penelitian_id}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Judul Penelitian ISCP */}
          <div className="sm:col-span-2">
            <label
              htmlFor="judul_penelitian"
              className="block text-xs font-semibold text-ink sm:text-sm"
            >
              Judul Penelitian {stage} <span className="text-danger">*</span>
            </label>
            <textarea
              id="judul_penelitian"
              name="judul_penelitian"
              rows={3}
              required
              disabled={disabled || readOnly}
              value={formData.judul_penelitian || ''}
              onChange={handleTextChange}
              placeholder={`Tuliskan judul usulan ${stage} Anda secara jelas dan spesifik (minimal 5 karakter)...`}
              className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-ink placeholder:text-xs placeholder:text-muted transition focus:outline-hidden ${
                errors.judul_penelitian
                  ? 'border-danger focus:ring-2 focus:ring-danger/20'
                  : 'border-line focus:border-brand focus:ring-2 focus:ring-brand/20'
              } ${fieldColor}`}
            />
            {errors.judul_penelitian && (
              <p className="mt-1 text-xs font-medium text-danger">
                {errors.judul_penelitian}
              </p>
            )}
          </div>

          {/* Objek Penelitian */}
          <div>
            <label
              htmlFor="objek_penelitian"
              className="block text-xs font-semibold text-ink sm:text-sm"
            >
              Objek Penelitian / Mitra {stage === 'TA' && <span className="text-danger">*</span>}
            </label>
            <input
              id="objek_penelitian"
              name="objek_penelitian"
              type="text"
              disabled={disabled || readOnly}
              value={formData.objek_penelitian || ''}
              onChange={handleTextChange}
              placeholder="Contoh: PT Telkom Akses / Sistem Inventaris"
              className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-ink placeholder:text-xs placeholder:text-muted transition focus:outline-hidden border-line focus:border-brand focus:ring-2 focus:ring-brand/20 ${
                fieldColor
              }`}
            />
          </div>

          {/* Lokasi Penelitian */}
          <div>
            <label
              htmlFor="lokasi_penelitian"
              className="block text-xs font-semibold text-ink sm:text-sm"
            >
              Lokasi Penelitian {stage === 'TA' && <span className="text-danger">*</span>}
            </label>
            <input
              id="lokasi_penelitian"
              name="lokasi_penelitian"
              type="text"
              disabled={disabled || readOnly}
              value={formData.lokasi_penelitian || ''}
              onChange={handleTextChange}
              placeholder="Contoh: Semarang / Remote"
              className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-ink placeholder:text-xs placeholder:text-muted transition focus:outline-hidden border-line focus:border-brand focus:ring-2 focus:ring-brand/20 ${
                fieldColor
              }`}
            />
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* SEKSI 3: Prasyarat Akademik                                  */}
      {/* ============================================================ */}
      <section
        aria-labelledby="section-akademik-heading"
        className="rounded-xl border border-line bg-white p-5 shadow-2xs"
      >
        <div className="flex items-center gap-1 border-b border-line pb-3 sm:gap-2">
          <IconAcademicCap className="size-5 shrink-0 text-brand" />
          <h3 id="section-akademik-heading" className="text-sm font-bold text-ink sm:text-base">
            Prasyarat Akademik & Nilai Mahasiswa
          </h3>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 ps-6 sm:grid-cols-2 sm:ps-7">
          {/* IPK Saat Pengajuan */}
          <div>
            <label
              htmlFor="ipk_saat_pengajuan"
              className="block text-xs font-semibold text-ink sm:text-sm"
            >
              IPK Terakhir Saat Pengajuan <span className="text-danger">*</span>
            </label>
            <input
              id="ipk_saat_pengajuan"
              name="ipk_saat_pengajuan"
              type="number"
              step="0.01"
              min="0"
              max="4"
              required
              disabled={disabled || readOnly}
              value={formData.ipk_saat_pengajuan ?? ''}
              onChange={handleNumberChange}
              placeholder="Contoh: 3.45"
              className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-ink placeholder:text-xs placeholder:text-muted transition focus:outline-hidden ${
                errors.ipk_saat_pengajuan
                  ? 'border-danger focus:ring-2 focus:ring-danger/20'
                  : 'border-line focus:border-brand focus:ring-2 focus:ring-brand/20'
              } ${fieldColor}`}
            />
            {errors.ipk_saat_pengajuan && (
              <p className="mt-1 text-xs font-medium text-danger">
                {errors.ipk_saat_pengajuan}
              </p>
            )}
          </div>

          {/* SKS Kumulatif Lulus */}
          <div>
            <label
              htmlFor="jumlah_sks_saat_pengajuan"
              className="block text-xs font-semibold text-ink sm:text-sm"
            >
              Jumlah SKS Lulus Saat Pengajuan <span className="text-danger">*</span>
            </label>
            <input
              id="jumlah_sks_saat_pengajuan"
              name="jumlah_sks_saat_pengajuan"
              type="number"
              min="0"
              max="200"
              required
              disabled={disabled || readOnly}
              value={formData.jumlah_sks_saat_pengajuan ?? ''}
              onChange={handleNumberChange}
              placeholder="Contoh: 110"
              className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-ink placeholder:text-xs placeholder:text-muted transition focus:outline-hidden ${
                errors.jumlah_sks_saat_pengajuan
                  ? 'border-danger focus:ring-2 focus:ring-danger/20'
                  : 'border-line focus:border-brand focus:ring-2 focus:ring-brand/20'
              } ${fieldColor}`}
            />
            {errors.jumlah_sks_saat_pengajuan && (
              <p className="mt-1 text-xs font-medium text-danger">
                {errors.jumlah_sks_saat_pengajuan}
              </p>
            )}
          </div>

          {/* Radio Pilihan Memiliki Nilai D atau E */}
          <div className="sm:col-span-2">
            <span className="block text-xs font-semibold text-ink sm:text-sm mb-2">
              Apakah Anda memiliki Mata Kuliah dengan Nilai D atau E? <span className="text-danger">*</span>
            </span>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-ink sm:text-sm">
                <input
                  type="radio"
                  name="memiliki_nilai_de"
                  checked={formData.memiliki_nilai_de === false}
                  onChange={() => handleBooleanChange('memiliki_nilai_de', false)}
                  disabled={disabled || readOnly}
                  className="size-4 shrink-0 text-brand focus:ring-brand"
                />
                <span>Tidak Ada (Bersih)</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-ink sm:text-sm">
                <input
                  type="radio"
                  name="memiliki_nilai_de"
                  checked={formData.memiliki_nilai_de === true}
                  onChange={() => handleBooleanChange('memiliki_nilai_de', true)}
                  disabled={disabled || readOnly}
                  className="size-4 shrink-0 text-brand focus:ring-brand"
                />
                <span>Ya, Ada Nilai D / E</span>
              </label>
            </div>
            {errors.memiliki_nilai_de && (
              <p className="mt-1 text-xs font-medium text-danger">
                {errors.memiliki_nilai_de}
              </p>
            )}
          </div>

          {/* Textarea Daftar MK Nilai D/E (bila memilih Ya) */}
          {formData.memiliki_nilai_de === true && (
            <div className="sm:col-span-2">
              <label
                htmlFor="daftar_mk_nilai_de"
                className="block text-xs font-semibold text-ink sm:text-sm"
              >
                Daftar Mata Kuliah Nilai D / E <span className="text-danger">*</span>
              </label>
              <textarea
                id="daftar_mk_nilai_de"
                name="daftar_mk_nilai_de"
                rows={2}
                required
                disabled={disabled || readOnly}
                value={formData.daftar_mk_nilai_de || ''}
                onChange={handleTextChange}
                placeholder="Sebutkan mata kuliah dan nilai yang diperoleh (contoh: Basis Data Lanjut (D))..."
                className={`mt-1.5 w-full rounded-lg border px-3 py-2 text-sm text-ink placeholder:text-xs placeholder:text-muted transition focus:outline-hidden ${
                  errors.daftar_mk_nilai_de
                    ? 'border-danger focus:ring-2 focus:ring-danger/20'
                    : 'border-line focus:border-brand focus:ring-2 focus:ring-brand/20'
                } ${fieldColor}`}
              />
              {errors.daftar_mk_nilai_de && (
                <p className="mt-1 text-xs font-medium text-danger">
                  {errors.daftar_mk_nilai_de}
                </p>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
