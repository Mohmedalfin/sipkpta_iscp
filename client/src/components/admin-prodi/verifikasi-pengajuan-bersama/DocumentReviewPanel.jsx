import { IconDocumentText, IconEye, IconSpinner } from '../../common/Icons.jsx';

function formatBytes(bytes) {
  if (!bytes || Number.isNaN(bytes)) return '-';
  const mb = Number(bytes) / (1024 * 1024);
  return `${mb.toFixed(2)} MB`;
}

export default function DocumentReviewPanel({ docs, selectedDocId, missingDocuments, fileReviews, canReview, busy, saving, onSelect, onStatusChange, onNoteChange, onSave }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between border-b border-line pb-2">
        <div className="flex items-center gap-2">
          <IconDocumentText className="size-4.5 text-brand" />
          <h3 className="text-xs font-bold text-ink uppercase tracking-wider">
            Pemeriksaan Dokumen Persyaratan
          </h3>
        </div>
        <span className="text-[11px] text-muted">{docs.length} Berkas</span>
      </div>

      {missingDocuments.length > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          Berkas wajib belum tersedia: {missingDocuments.map((rule) => rule.jenis_dokumen?.nama_jenis).filter(Boolean).join(', ')}.
        </p>
      )}
      <div className="space-y-3">
        {!docs.length && <p className="text-xs text-secondary">Belum ada dokumen untuk diperiksa.</p>}
        {docs.map((doc) => {
          const isSelected = doc.id === selectedDocId;
          const rev = fileReviews[doc.id] || { status: 'OK_LENGKAP', catatan: '' };

          return (
            <div
              key={doc.id}
              className={`rounded-xl border p-3.5 transition-all text-xs space-y-2.5 ${
                isSelected
                  ? 'border-brand bg-brand/5 shadow-2xs'
                  : 'border-line bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <button
                    type="button"
                    onClick={() => onSelect(doc.id)}
                    className="font-bold text-ink text-left hover:text-brand hover:underline transition-colors cursor-pointer"
                  >
                    {doc.persyaratan_pengajuan?.jenis_dokumen?.nama_jenis ||
                      'Dokumen Persyaratan'}
                  </button>
                  <p className="text-[11px] text-muted truncate max-w-xs mt-0.5">
                    {doc.dokumen?.nama_file_asli} ({formatBytes(doc.dokumen?.ukuran_bytes)}) • v{doc.nomor_versi}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onSelect(doc.id)}
                  className="inline-flex items-center gap-1 rounded bg-white border border-line px-2 py-1 text-[11px] font-semibold text-secondary hover:bg-subtle transition-colors shrink-0 cursor-pointer"
                >
                  <IconEye className="size-3" />
                  <span>Lihat PDF</span>
                </button>
              </div>

              {/* Status Check Radio */}
              <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-line/60">
                <label className="flex items-center gap-1.5 cursor-pointer font-medium text-emerald-800">
                  <input
                    type="radio"
                    name={`doc-status-${doc.id}`}
                    checked={rev.status === 'OK_LENGKAP'}
                    onChange={() => onStatusChange(doc.id, 'OK_LENGKAP')}
                    disabled={busy || !canReview}
                    className="size-3.5 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>OK Lengkap</span>
                </label>

                <label className="flex items-center gap-1.5 cursor-pointer font-medium text-amber-900">
                  <input
                    type="radio"
                    name={`doc-status-${doc.id}`}
                    checked={rev.status === 'BELUM_OK'}
                    onChange={() => onStatusChange(doc.id, 'BELUM_OK')}
                    disabled={busy || !canReview}
                    className="size-3.5 text-amber-600 focus:ring-amber-500"
                  />
                  <span>Perlu Revisi</span>
                </label>
              </div>

              {/* Catatan jika BELUM_OK */}
              {rev.status === 'BELUM_OK' && (
                <div>
                  <label htmlFor={`doc-note-${doc.id}`} className="block text-[11px] font-semibold text-amber-950 mb-1">
                    Alasan / Catatan Perbaikan <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    id={`doc-note-${doc.id}`}
                    maxLength={2000}
                    value={rev.catatan}
                    onChange={(e) => onNoteChange(doc.id, e.target.value)}
                    disabled={busy || !canReview}
                    placeholder="Contoh: Tanda tangan basah pembimbing belum ada..."
                    className="w-full rounded border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-hidden"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {canReview && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={busy || !docs.length}
            onClick={onSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-brand/90 transition-colors cursor-pointer disabled:opacity-50"
          >
            {saving ? (
              <>
                <IconSpinner className="size-3.5 animate-spin text-white" />
                <span>Menyimpan Hasil Berkas...</span>
              </>
            ) : (
              <span>Simpan Hasil Berkas</span>
            )}
          </button>
        </div>
      )}
    </section>
  );
}
