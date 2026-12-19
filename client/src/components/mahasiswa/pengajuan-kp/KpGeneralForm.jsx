import CustomSelect from '../../common/CustomSelect.jsx';
import {
  FormField, NumberInput, RadioChoiceGroup, SectionHeader, fieldClass,
} from '../pengajuan-bersama/ApplicationFormParts.jsx';

/**
 * Format nama dosen lengkap dengan gelar akademik
 */
function formatDosenName(dosen) {
  if (!dosen) return '-';
  const prefix = dosen.gelar_depan ? `${dosen.gelar_depan} ` : '';
  const suffix = dosen.gelar_belakang ? `, ${dosen.gelar_belakang}` : '';
  const nidn = dosen.nidn ? ` (NIDN: ${dosen.nidn})` : '';
  return `${prefix}${dosen.nama_lengkap || 'Dosen'}${suffix}${nidn}`;
}

/**
 * Komponen Formulir Pengajuan Kerja Praktik (KP)
 * Tiga bagian bernomor dalam satu panel: tempat & mitra, topik & usulan pembimbing, kelayakan akademik.
 *
 * @param {object} props
 * @param {object} props.formData - Objek state data formulir
 * @param {Function} props.onChange - Handler perubahan nilai field (name, value)
 * @param {object} props.errors - Objek pesan error validasi per field
 * @param {object|null} props.opsiForm - Data master tema dan dosen dari server
 * @param {boolean} [props.disabled] - Status nonaktif input saat sedang proses submit
 * @param {boolean} [props.readOnly] - Status hanya-baca jika pengajuan sudah dikirim
 */
export default function KpGeneralForm({
  formData,
  onChange,
  errors = {},
  opsiForm = null,
  disabled = false,
  readOnly = false,
}) {
  const temaOptions = Array.isArray(opsiForm?.tema_penelitian) ? opsiForm.tema_penelitian : [];
  const dosenOptions = Array.isArray(opsiForm?.dosen_pembimbing) ? opsiForm.dosen_pembimbing : [];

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

  const locked = disabled || readOnly;
  const surface = locked ? 'bg-subtle text-secondary' : 'bg-white';

  return (
    <div className="divide-y divide-line rounded-xl border border-line bg-white p-5 shadow-2xs sm:p-7">
      {/* SEKSI 1: Tempat & mitra */}
      <section aria-labelledby="section-mitra-heading" className="pb-7">
        <SectionHeader
          id="section-mitra-heading"
          number={1}
          title="Tempat & mitra Kerja Praktik"
          description="Instansi dan lokasi tempat Anda akan melaksanakan KP."
        />
        <div className="mt-4 grid grid-cols-1 gap-4">
          <FormField htmlFor="objek_penelitian" label="Instansi & objek KP" required error={errors.objek_penelitian}>
            <input
              id="objek_penelitian"
              name="objek_penelitian"
              type="text"
              required
              disabled={locked}
              value={formData.objek_penelitian || ''}
              onChange={handleTextChange}
              placeholder="Contoh: PT Telekomunikasi Indonesia - Divisi Digital Service"
              className={fieldClass(errors.objek_penelitian, surface)}
            />
          </FormField>

          <FormField htmlFor="lokasi_penelitian" label="Lokasi / kota pelaksanaan" required error={errors.lokasi_penelitian}>
            <input
              id="lokasi_penelitian"
              name="lokasi_penelitian"
              type="text"
              required
              disabled={locked}
              value={formData.lokasi_penelitian || ''}
              onChange={handleTextChange}
              placeholder="Contoh: Kota Yogyakarta"
              className={fieldClass(errors.lokasi_penelitian, surface)}
            />
          </FormField>
        </div>
      </section>

      {/* SEKSI 2: Topik & usulan dosen pembimbing */}
      <section aria-labelledby="section-topik-heading" className="py-7">
        <SectionHeader
          id="section-topik-heading"
          number={2}
          title="Topik & usulan dosen pembimbing"
          description="Isian ini menjadi dasar review proposal Anda."
        />
        <div className="mt-4 space-y-4">
          <FormField htmlFor="tema_penelitian_id" label="Tema penelitian" required error={errors.tema_penelitian_id}>
            <CustomSelect
              id="tema_penelitian_id"
              value={formData.tema_penelitian_id || ''}
              options={temaOptions.map((tema) => ({
                value: tema.id,
                label: tema.nama_tema,
              }))}
              onChange={(val) => onChange('tema_penelitian_id', val ? Number(val) : '')}
              placeholder="Pilih Tema Penelitian"
              disabled={locked}
              hasError={Boolean(errors.tema_penelitian_id)}
            />
          </FormField>

          <FormField
            htmlFor="judul_penelitian"
            label="Usulan judul KP"
            required
            error={errors.judul_penelitian}
            labelAside={<span className="text-[11px] text-muted">{(formData.judul_penelitian || '').length} karakter</span>}
          >
            <textarea
              id="judul_penelitian"
              name="judul_penelitian"
              rows={3}
              required
              disabled={locked}
              value={formData.judul_penelitian || ''}
              onChange={handleTextChange}
              placeholder="Contoh: Rancang Bangun Sistem Informasi Pengelolaan Presensi Pegawai Berbasis Web pada Dinas Kominfo DIY"
              className={fieldClass(errors.judul_penelitian, surface)}
            />
          </FormField>

          <FormField htmlFor="usulan_pembimbing_id" label="Usulan dosen pembimbing" required error={errors.usulan_pembimbing_id}>
            <CustomSelect
              id="usulan_pembimbing_id"
              value={formData.usulan_pembimbing_id || ''}
              options={dosenOptions.map((dosen) => ({
                value: dosen.id,
                label: formatDosenName(dosen),
                disabled: dosen.sisa_kuota === 0 && Number(formData.usulan_pembimbing_id) !== dosen.id,
                subtitle: dosen.sisa_kuota === 0 ? 'Kuota semester habis' : `${dosen.sisa_kuota ?? 0} slot tersisa`,
              }))}
              onChange={(val) => onChange('usulan_pembimbing_id', val ? Number(val) : '')}
              placeholder="Pilih Usulan Dosen Pembimbing"
              disabled={locked}
              hasError={Boolean(errors.usulan_pembimbing_id)}
              searchable={true}
            />
          </FormField>
        </div>
      </section>

      {/* SEKSI 3: Kelayakan akademik */}
      <section aria-labelledby="section-akademik-heading" className="pt-7">
        <SectionHeader
          id="section-akademik-heading"
          number={3}
          title="Data kelayakan akademik"
          description="Isi sesuai data akademik Anda saat ini."
        />
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField htmlFor="ipk_saat_pengajuan" label="IPK terakhir" required error={errors.ipk_saat_pengajuan}>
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
              surface={surface}
            />
          </FormField>

          <FormField htmlFor="jumlah_sks_saat_pengajuan" label="Total SKS lulus" required error={errors.jumlah_sks_saat_pengajuan}>
            <NumberInput
              id="jumlah_sks_saat_pengajuan"
              name="jumlah_sks_saat_pengajuan"
              step="1"
              min="0"
              max="200"
              suffix="SKS"
              placeholder="Contoh: 90"
              disabled={locked}
              value={formData.jumlah_sks_saat_pengajuan ?? ''}
              onChange={handleNumberChange}
              hasError={errors.jumlah_sks_saat_pengajuan}
              surface={surface}
            />
          </FormField>

          <div className="sm:col-span-2">
            <RadioChoiceGroup
              name="memiliki_nilai_de"
              legend="Apakah memiliki mata kuliah dengan nilai D atau E?"
              value={formData.memiliki_nilai_de}
              onChange={(value) => handleBooleanChange('memiliki_nilai_de', value)}
              options={[
                { value: false, label: 'Tidak ada' },
                { value: true, label: 'Ya, ada' },
              ]}
              disabled={locked}
              error={errors.memiliki_nilai_de}
            />
            {formData.memiliki_nilai_de === true && (
              <FormField
                htmlFor="daftar_mk_nilai_de"
                label="Daftar mata kuliah nilai D / E"
                required
                error={errors.daftar_mk_nilai_de}
                className="mt-4"
              >
                <input
                  id="daftar_mk_nilai_de"
                  name="daftar_mk_nilai_de"
                  type="text"
                  required
                  disabled={locked}
                  value={formData.daftar_mk_nilai_de || ''}
                  onChange={handleTextChange}
                  placeholder="Sebutkan mata kuliah dan nilainya (Contoh: Basis Data: D, PBO: E)"
                  className={fieldClass(errors.daftar_mk_nilai_de, surface)}
                />
              </FormField>
            )}
          </div>

          <RadioChoiceGroup
            className="sm:col-span-2"
            name="sudah_bayar_spp_variabel"
            legend="Sudah membayar SPP variabel semester ini?"
            hint="Wajib mengunggah bukti bila memilih Sudah."
            value={formData.sudah_bayar_spp_variabel}
            onChange={(value) => handleBooleanChange('sudah_bayar_spp_variabel', value)}
            options={[
              { value: false, label: 'Belum / tidak' },
              { value: true, label: 'Sudah bayar' },
            ]}
            disabled={locked}
            error={errors.sudah_bayar_spp_variabel}
          />
        </div>
      </section>
    </div>
  );
}
