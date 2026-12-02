import { Field, FormDialog, inputClass } from './SettingsUi.jsx';
import AcademicStatusBadge from './AcademicStatusBadge.jsx';
import { IconDocumentText, IconInformationCircle } from '../../common/Icons.jsx';

export default function ContinuationRequirementDialog({ form, stageCode, sourceStage, periods, eligibleDocs, proposalCode, handleSave }) {
  const values = form.editor?.values;
  const code = values?.documentCode ?? eligibleDocs.find((doc) => doc.id === Number(values?.jenis_dokumen_id))?.kode_jenis;
  const isProposal = Boolean(proposalCode && code === proposalCode);
  return (
    <FormDialog
      title={form.editor?.id ? `Ubah Persyaratan Dokumen ${stageCode}` : `Tambah Persyaratan Dokumen ${stageCode}`}
      subtitle={
        form.editor?.id
          ? `Sesuaikan ketentuan keharusan, hak guna ulang berkas ${sourceStage}, nomor urut, dan petunjuk untuk ${form.editor.values.documentName || 'dokumen persyaratan'}.`
          : `Petakan berkas persyaratan ke periode semester dan jalur topik ${stageCode}.`
      }
      open={Boolean(form.editor)}
      onClose={form.close}
      onSubmit={handleSave}
      busy={form.busy}
      error={form.error}
      submitLabel={form.editor?.id ? 'Simpan Perubahan' : `Daftarkan Persyaratan ${stageCode}`}
    >
      {form.editor && (
        <div className="space-y-4">
          {/* Callout Info Ketentuan Persyaratan ISCP */}
          <div className="rounded-[14px] border border-blue-200/80 bg-blue-50/70 p-3.5 flex items-start gap-3 text-xs leading-relaxed text-blue-900">
            <IconInformationCircle className="size-4.5 text-brand shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-brand">
                {form.editor.id === null ? `Ketentuan Persyaratan ${stageCode}` : `Ubah Pengaturan Berkas Persyaratan ${stageCode}`}
              </p>
              <p className="text-slate-600 mt-0.5">
                {form.editor.id === null
                  ? `Proposal ${stageCode} wajib berformat PDF (maks. 10 MB) dan harus diunggah baru. Berkas pelengkap yang memenuhi ketentuan dapat digunakan kembali dari pengajuan ${sourceStage}.`
                  : `Perbarui keharusan dokumen, izin guna ulang berkas ${sourceStage}, urutan tampil, atau petunjuk unggah.`}
              </p>
            </div>
          </div>

          {/* Bagian 1: Pemetaan Dokumen / Dokumen Terpilih */}
          {form.editor.id === null ? (
            <div className="space-y-3 pt-1">
              <div className="border-b border-slate-900/[0.06] pb-1.5 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  1. Pemetaan Dokumen & Jalur Pengajuan
                </h3>
                <span className="text-[11px] text-muted font-normal">
                  Tanda bintang (<span className="text-rose-500 font-bold">*</span>) wajib diisi
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Field
                  label="Periode Akademik"
                  name="periode_akademik_id"
                  value={form.editor.values.periode_akademik_id}
                  onChange={form.change}
                  required
                  helperText="Pilih semester akademik pelaksanaan."
                >
                  <option value="">Pilih Periode Akademik</option>
                  {periods.data.map((row) => (
                    <option key={row.id} value={row.id}>
                      Semester {row.semester} {row.tahun_ajaran} ({row.status_periode})
                    </option>
                  ))}
                </Field>

                <Field
                  label={`Jalur Pilihan Topik ${stageCode}`}
                  name="pilihan_topik"
                  value={form.editor.values.pilihan_topik}
                  onChange={form.change}
                  required
                  helperText="Pilih jalur pengajuan mahasiswa."
                >
                  <option value="BARU">Jalur Baru (Topik / Studi Kasus Baru)</option>
                  <option value="LANJUT">Jalur Lanjut (Kelanjutan dari {sourceStage})</option>
                </Field>
              </div>

              <Field
                label="Jenis Dokumen yang Disyaratkan"
                name="jenis_dokumen_id"
                value={form.editor.values.jenis_dokumen_id}
                onChange={(e) => {
                  form.change(e);
                  const selectedDoc = eligibleDocs.find((d) => d.id === Number(e.target.value));
                  if (proposalCode && selectedDoc?.kode_jenis === proposalCode) {
                    form.change({ target: { name: 'is_wajib', type: 'checkbox', checked: true } });
                    form.change({ target: { name: 'boleh_gunakan_dokumen_sebelumnya', type: 'checkbox', checked: false } });
                  }
                }}
                required
                helperText={`Pilih jenis berkas dokumen ${stageCode} yang disyaratkan.`}
              >
                <option value="">Pilih Jenis Dokumen</option>
                {eligibleDocs.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.nama_jenis} ({row.kode_jenis})
                  </option>
                ))}
              </Field>

              {/* Checkbox Ketentuan */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="flex items-start gap-2.5 rounded-xl border border-slate-900/[0.08] bg-slate-50/60 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_wajib"
                    checked={form.editor.values.is_wajib}
                    onChange={form.change}
                    disabled={isProposal}
                    className="size-4 rounded text-brand focus:ring-brand mt-0.5"
                  />
                  <div>
                    <span className="text-xs font-semibold text-ink block">Dokumen Wajib</span>
                    <span className="text-[11px] text-muted block mt-0.5">
                      Mahasiswa wajib mengunggah berkas ini sebelum submit pengajuan.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 rounded-xl border border-slate-900/[0.08] bg-slate-50/60 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    name="boleh_gunakan_dokumen_sebelumnya"
                    checked={form.editor.values.boleh_gunakan_dokumen_sebelumnya}
                    onChange={form.change}
                    disabled={isProposal}
                    className="size-4 rounded text-brand focus:ring-brand mt-0.5"
                  />
                  <div>
                    <span className="text-xs font-semibold text-ink block">Boleh Guna Ulang Berkas {sourceStage}</span>
                    <span className="text-[11px] text-muted block mt-0.5">
                      Mahasiswa dapat menggunakan dokumen yang memenuhi syarat dari pengajuan {sourceStage}.
                    </span>
                  </div>
                </label>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <div className="border-b border-slate-900/[0.06] pb-1.5 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  1. Dokumen Persyaratan Terpilih
                </h3>
              </div>

              <div className="rounded-xl border border-slate-900/[0.08] bg-slate-50/70 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="size-10 rounded-xl bg-brand/10 border border-brand/20 flex items-center justify-center text-brand shrink-0">
                    <IconDocumentText className="size-5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-ink block">
                      {form.editor.values.documentName || `Dokumen Persyaratan ${stageCode}`}
                    </span>
                    <span className="text-[11px] text-muted block mt-0.5">
                      Tahap {stageCode} • {form.editor.values.pilihan_topik === 'BARU' ? 'Jalur Baru' : 'Jalur Lanjut'} • Pengajuan Reguler
                    </span>
                  </div>
                </div>
                <AcademicStatusBadge status={form.editor.values.is_wajib ? 'WAJIB' : 'OPSIONAL'} size="sm" />
              </div>

              {/* Checkbox Ketentuan Saat Edit */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <label className="flex items-start gap-2.5 rounded-xl border border-slate-900/[0.08] bg-slate-50/60 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_wajib"
                    checked={form.editor.values.is_wajib}
                    onChange={form.change}
                    disabled={isProposal}
                    className="size-4 rounded text-brand focus:ring-brand mt-0.5"
                  />
                  <div>
                    <span className="text-xs font-semibold text-ink block">Dokumen Wajib</span>
                    <span className="text-[11px] text-muted block mt-0.5">
                      {isProposal ? 'Mutlak wajib untuk proposal' : 'Wajib diunggah mahasiswa'}
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 rounded-xl border border-slate-900/[0.08] bg-slate-50/60 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    name="boleh_gunakan_dokumen_sebelumnya"
                    checked={form.editor.values.boleh_gunakan_dokumen_sebelumnya}
                    onChange={form.change}
                    disabled={isProposal}
                    className="size-4 rounded text-brand focus:ring-brand mt-0.5"
                  />
                  <div>
                    <span className="text-xs font-semibold text-ink block">Guna Ulang Dari {sourceStage}</span>
                    <span className="text-[11px] text-muted block mt-0.5">
                      Gunakan berkas dari pengajuan {sourceStage} yang memenuhi syarat.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-2.5 rounded-xl border border-slate-900/[0.08] bg-slate-50/60 p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_aktif"
                    checked={form.editor.values.is_aktif}
                    disabled={isProposal}
                    onChange={form.change}
                    className="size-4 rounded text-brand focus:ring-brand mt-0.5"
                  />
                  <div>
                    <span className="text-xs font-semibold text-ink block">Status Aktif</span>
                    <span className="text-[11px] text-muted block mt-0.5">
                      Persyaratan ini aktif berlaku
                    </span>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* Bagian 2: Urutan Tampil & Petunjuk Pengunggahan */}
          <div className="space-y-3 pt-1">
            <div className="border-b border-slate-900/[0.06] pb-1.5 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                2. Urutan & Petunjuk Pengunggahan
              </h3>
            </div>

            <Field
              label="Urutan Posisi pada Formulir Mahasiswa"
              name="urutan_tampil"
              type="number"
              min={1}
              max={32767}
              value={form.editor.values.urutan_tampil}
              onChange={form.change}
              required
              helperText="Nomor urut posisi berkas ini muncul di formulir mahasiswa (contoh: 1, 2, 3, dst.)."
            />

            <div className="space-y-1">
              <label
                htmlFor="petunjuk"
                className="block text-xs font-semibold text-slate-700"
              >
                Petunjuk Khusus Pengunggahan Mahasiswa
              </label>
              <textarea
                id="petunjuk"
                name="petunjuk"
                value={form.editor.values.petunjuk}
                onChange={form.change}
                maxLength={2000}
                rows={3}
                placeholder={`Tuliskan petunjuk unggah berkas ${stageCode}.`}
                className={`${inputClass} resize-none`}
              />
              <div className="flex items-center justify-between text-[11px] text-muted pt-0.5">
                <span>Opsional. Ditampilkan sebagai petunjuk di bawah kartu unggah mahasiswa.</span>
                <span>{(form.editor.values.petunjuk || '').length}/2000</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </FormDialog>
  );
}
