import { IconAcademicCap, IconSpinner } from '../../common/Icons.jsx';

export default function AcademicReviewPanel({ detail, canReview, busy, saving, status, note, onStatusChange, onNoteChange, onSave }) {
  return (
    <section className="space-y-3 pt-3 border-t border-slate-900/[0.08]">
      <div className="flex items-center gap-2 border-b border-line pb-2">
        <IconAcademicCap className="size-4.5 text-brand" />
        <h3 className="text-xs font-bold text-ink uppercase tracking-wider">
          Pemeriksaan Data Akademik & Nilai
        </h3>
      </div>

      <div className="rounded-xl border border-line bg-subtle/20 p-4 text-xs space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <span className="text-muted block text-[11px]">IPK Mahasiswa:</span>
            <strong className="text-ink text-sm font-mono">
              {detail.ipk_saat_pengajuan ?? '-'}
            </strong>
          </div>
          <div>
            <span className="text-muted block text-[11px]">SKS Kumulatif Lulus:</span>
            <strong className="text-ink text-sm font-mono">
              {detail.jumlah_sks_saat_pengajuan ?? '-'} SKS
            </strong>
          </div>
        </div>

        <div>
          <span className="text-muted block text-[11px]">Status Nilai D / E:</span>
          <strong className="text-ink">
            {detail.memiliki_nilai_de
              ? `Ada Nilai D/E: ${detail.daftar_mk_nilai_de || '-'}`
              : detail.memiliki_nilai_de === false ? 'Tidak Ada (Bersih)' : 'Belum diisi'}
          </strong>
        </div>

        {canReview && (
          <div className="space-y-2 pt-2 border-t border-line/60">
            <span className="block font-semibold text-ink text-xs">
              Tentukan Status Kelayakan Nilai:
            </span>
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-1.5 cursor-pointer font-medium text-emerald-800">
                <input
                  type="radio"
                  name="nilai-status"
                  disabled={busy}
                  checked={status === 'OK_LENGKAP'}
                  onChange={() => onStatusChange('OK_LENGKAP')}
                  className="size-3.5 text-emerald-600"
                />
                <span>Nilai Memenuhi Syarat (OK)</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer font-medium text-amber-900">
                <input
                  type="radio"
                  name="nilai-status"
                  disabled={busy}
                  checked={status === 'BELUM_OK'}
                  onChange={() => onStatusChange('BELUM_OK')}
                  className="size-3.5 text-amber-600"
                />
                <span>Perlu Koreksi Nilai</span>
              </label>
            </div>

            {status === 'BELUM_OK' && (
              <div>
                <label htmlFor="academic-review-note" className="block text-[11px] font-semibold text-amber-950 mb-1">
                  Catatan Koreksi Nilai <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  value={note}
                  disabled={busy}
                  id="academic-review-note"
                  maxLength={2000}
                  onChange={(e) => onNoteChange(e.target.value)}
                  placeholder="Contoh: SKS pada transkrip belum mencapai batas minimal..."
                  className="w-full rounded border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-hidden"
                />
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={onSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-brand/90 transition-colors cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <IconSpinner className="size-3.5 animate-spin text-white" />
                    <span>Menyimpan Nilai...</span>
                  </>
                ) : (
                  <span>Simpan Hasil Nilai</span>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
