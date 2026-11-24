import { useState } from 'react';
import {
  IconArrowRight,
  IconCheckCircle,
  IconExclamationTriangle,
  IconSpinner,
} from '../../common/Icons.jsx';
import { reviseIscpAdministration } from '../../../services/pengajuanIscp.js';
import { useToast } from '../../../context/ToastContext.jsx';

/**
 * Komponen Formulir Perbaikan Administratif ISCP (Berkas / Nilai)
 * Dipicu ketika status pemeriksaan Admin Prodi bernilai 'BELUM_OK'
 * 
 * @param {object} props
 * @param {object} props.detail - Detail pengajuan ISCP aktif
 * @param {Function} props.onSuccess - Callback setelah perbaikan berhasil dikirim
 */
export default function IscpAdministrativeRevision({ detail, onSuccess }) {
  const toast = useToast();

  const isBerkasRevision = detail.status_pemeriksaan_berkas === 'BELUM_OK';
  const isNilaiRevision = detail.status_pemeriksaan_akademik === 'BELUM_OK';

  const [savingCategory, setSavingCategory] = useState(null);
  const [submittingCategory, setSubmittingCategory] = useState(null);

  // Local state for academic revision
  const [academicFields, setAcademicFields] = useState({
    ipk_saat_pengajuan: detail.ipk_saat_pengajuan ?? '',
    jumlah_sks_saat_pengajuan: detail.jumlah_sks_saat_pengajuan ?? '',
    memiliki_nilai_de: detail.memiliki_nilai_de ?? false,
    daftar_mk_nilai_de: detail.daftar_mk_nilai_de ?? '',
  });
  const [academicSaved, setAcademicSaved] = useState(false);

  if (!isBerkasRevision && !isNilaiRevision) return null;

  // Handle Simpan Perubahan Nilai
  const handleSaveAcademicChanges = async () => {
    setSavingCategory('NILAI');
    try {
      await reviseIscpAdministration(detail.id, {
        aksi: 'SIMPAN',
        kategori: 'NILAI',
        fields: {
          ipk_saat_pengajuan: Number(academicFields.ipk_saat_pengajuan),
          jumlah_sks_saat_pengajuan: Number(academicFields.jumlah_sks_saat_pengajuan),
          memiliki_nilai_de: academicFields.memiliki_nilai_de,
          daftar_mk_nilai_de: academicFields.memiliki_nilai_de
            ? academicFields.daftar_mk_nilai_de?.trim() || null
            : null,
        },
      });
      setAcademicSaved(true);
      toast.success('Perubahan data akademik berhasil disimpan.');
    } catch (err) {
      toast.error(err?.message || 'Gagal menyimpan perubahan nilai.');
    } finally {
      setSavingCategory(null);
    }
  };

  // Handle Kirim Perbaikan Resmi ke Admin Prodi
  const handleSubmitRevision = async (kategori) => {
    setSubmittingCategory(kategori);
    try {
      await reviseIscpAdministration(detail.id, {
        aksi: 'KIRIM',
        kategori,
      });
      toast.success(`Perbaikan ${kategori === 'BERKAS' ? 'berkas' : 'nilai'} berhasil dikirim ke Admin Prodi.`);
      if (onSuccess) onSuccess();
    } catch (err) {
      toast.error(err?.message || `Gagal mengirim perbaikan ${kategori}. Pastikan perubahan telah disimpan.`);
    } finally {
      setSubmittingCategory(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* 1. Panel Perbaikan Berkas */}
      {isBerkasRevision && (
        <section
          aria-labelledby="revisi-berkas-heading"
          className="rounded-xl border border-amber-300 bg-amber-50/70 p-5 shadow-2xs space-y-3.5"
        >
          <div className="flex items-start gap-2.5">
            <IconExclamationTriangle className="size-5 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <h3 id="revisi-berkas-heading" className="text-sm font-bold text-amber-950">
                Perbaikan Berkas Persyaratan Diperlukan
              </h3>
              <p className="mt-0.5 text-xs text-amber-900 leading-relaxed">
                Admin Program Studi meminta perbaikan pada berkas pengajuan ISCP Anda. Silakan periksa berkas yang ditandai <strong>Perlu Revisi</strong> pada seksi Dokumen di bawah, unggah dokumen revisi, lalu kirimkan konfirmasi perbaikan.
              </p>
            </div>
          </div>

          {detail.catatan_pemeriksaan_berkas && (
            <div className="rounded-lg border border-amber-300/80 bg-white/80 p-3 text-xs text-amber-950">
              <strong className="text-ink">Catatan Admin Prodi:</strong> {detail.catatan_pemeriksaan_berkas}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={submittingCategory === 'BERKAS'}
              onClick={() => handleSubmitRevision('BERKAS')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-2 text-xs font-bold text-white hover:bg-amber-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              {submittingCategory === 'BERKAS' ? (
                <>
                  <IconSpinner className="size-3.5 animate-spin text-white" />
                  <span>Mengirim Perbaikan Berkas...</span>
                </>
              ) : (
                <>
                  <IconArrowRight className="size-3.5" />
                  <span>Kirim Perbaikan Berkas ke Admin</span>
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* 2. Panel Perbaikan Nilai & Akademik */}
      {isNilaiRevision && (
        <section
          aria-labelledby="revisi-nilai-heading"
          className="rounded-xl border border-amber-300 bg-amber-50/70 p-5 shadow-2xs space-y-3.5"
        >
          <div className="flex items-start gap-2.5">
            <IconExclamationTriangle className="size-5 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <h3 id="revisi-nilai-heading" className="text-sm font-bold text-amber-950">
                Perbaikan Data Akademik & Nilai Diperlukan
              </h3>
              <p className="mt-0.5 text-xs text-amber-900 leading-relaxed">
                Admin Program Studi meminta koreksi pada isian IPK, jumlah SKS, atau status nilai D/E Anda.
              </p>
            </div>
          </div>

          {detail.catatan_pemeriksaan_akademik && (
            <div className="rounded-lg border border-amber-300/80 bg-white/80 p-3 text-xs text-amber-950">
              <strong className="text-ink">Catatan Admin Prodi:</strong> {detail.catatan_pemeriksaan_akademik}
            </div>
          )}

          {/* Form Koreksi Nilai */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 rounded-lg border border-amber-200 bg-white p-4 text-xs">
            <div>
              <label className="block font-semibold text-ink">IPK Saat Pengajuan</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="4"
                value={academicFields.ipk_saat_pengajuan}
                onChange={(e) => {
                  setAcademicFields((p) => ({ ...p, ipk_saat_pengajuan: e.target.value }));
                  setAcademicSaved(false);
                }}
                className="mt-1 w-full rounded border border-line px-2.5 py-1.5 text-ink focus:border-brand focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block font-semibold text-ink">Jumlah SKS Lulus</label>
              <input
                type="number"
                min="0"
                max="200"
                value={academicFields.jumlah_sks_saat_pengajuan}
                onChange={(e) => {
                  setAcademicFields((p) => ({ ...p, jumlah_sks_saat_pengajuan: e.target.value }));
                  setAcademicSaved(false);
                }}
                className="mt-1 w-full rounded border border-line px-2.5 py-1.5 text-ink focus:border-brand focus:outline-hidden"
              />
            </div>

            <div className="sm:col-span-2">
              <span className="block font-semibold text-ink mb-1.5">Mata Kuliah Nilai D atau E</span>
              <div className="flex items-center gap-4">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={academicFields.memiliki_nilai_de === false}
                    onChange={() => {
                      setAcademicFields((p) => ({ ...p, memiliki_nilai_de: false, daftar_mk_nilai_de: '' }));
                      setAcademicSaved(false);
                    }}
                    className="size-3.5 text-brand"
                  />
                  <span>Tidak Ada</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    checked={academicFields.memiliki_nilai_de === true}
                    onChange={() => {
                      setAcademicFields((p) => ({ ...p, memiliki_nilai_de: true }));
                      setAcademicSaved(false);
                    }}
                    className="size-3.5 text-brand"
                  />
                  <span>Ada Nilai D / E</span>
                </label>
              </div>
            </div>

            {academicFields.memiliki_nilai_de && (
              <div className="sm:col-span-2">
                <label className="block font-semibold text-ink">Daftar Mata Kuliah Nilai D/E</label>
                <textarea
                  rows={2}
                  value={academicFields.daftar_mk_nilai_de}
                  onChange={(e) => {
                    setAcademicFields((p) => ({ ...p, daftar_mk_nilai_de: e.target.value }));
                    setAcademicSaved(false);
                  }}
                  className="mt-1 w-full rounded border border-line px-2.5 py-1.5 text-ink focus:border-brand focus:outline-hidden"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={savingCategory === 'NILAI'}
              onClick={handleSaveAcademicChanges}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              {savingCategory === 'NILAI' ? (
                <>
                  <IconSpinner className="size-3.5 animate-spin text-amber-700" />
                  <span>Menyimpan Perubahan...</span>
                </>
              ) : (
                <span>Simpan Perubahan Nilai</span>
              )}
            </button>

            <button
              type="button"
              disabled={submittingCategory === 'NILAI' || !academicSaved}
              onClick={() => handleSubmitRevision('NILAI')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-800 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {submittingCategory === 'NILAI' ? (
                <>
                  <IconSpinner className="size-3.5 animate-spin text-white" />
                  <span>Mengirim Perbaikan Nilai...</span>
                </>
              ) : (
                <>
                  <IconArrowRight className="size-3.5" />
                  <span>Kirim Perbaikan Nilai ke Admin</span>
                </>
              )}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
