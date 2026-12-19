import {
  IconArrowDownTray,
  IconArrowUpTray,
  IconCheckCircle,
  IconDocumentText,
  IconEye,
  IconSpinner,
} from '../../common/Icons.jsx';

const secondaryActionClass =
  'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink shadow-2xs transition hover:bg-subtle focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-50';

/** Tanggal dan jam unggah dalam WIB; kosong bila tanggal tidak valid. */
export function formatUploadDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return `${new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(date)} WIB`;
}

/**
 * Satu baris dokumen persyaratan: status, nama, keterangan berkas, dan aksi unggah/pratinjau/unduh.
 * Presentasi saja; seluruh handler dan status berasal dari pengunggah yang memakainya.
 *
 * @param {object} props
 * @param {string} props.name - Nama jenis dokumen
 * @param {boolean} props.required - Wajib atau kondisional
 * @param {number} props.maxMb - Batas ukuran, ditampilkan saat belum ada berkas
 * @param {{version: number, fileName: string, sizeMb: string|null, uploadedAt: string|null, note: string|null}|null} props.file
 * @param {boolean} [props.uploading]
 * @param {string} [props.error] - Pesan error unggah untuk baris ini
 * @param {boolean} props.editable - Tombol unggah/ganti tampil
 * @param {boolean} props.uploadDisabled - Tombol unggah pertama nonaktif
 * @param {boolean} props.replaceDisabled - Tombol ganti berkas nonaktif
 * @param {import('react').Ref<HTMLInputElement>} props.inputRef
 * @param {boolean} props.inputDisabled
 * @param {Function} props.onFileChange - Handler `change` pada input file tersembunyi
 * @param {Function} props.onPick - Membuka pemilih berkas
 * @param {Function} props.onPreview
 * @param {Function} props.onDownload
 */
export default function DocumentRow({
  name, required, maxMb, file, uploading = false, error, editable, uploadDisabled, replaceDisabled,
  inputRef, inputDisabled, onFileChange, onPick, onPreview, onDownload,
}) {
  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        disabled={inputDisabled}
        onChange={onFileChange}
        className="hidden"
        aria-hidden="true"
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span
            aria-hidden="true"
            className={`grid size-8 shrink-0 place-items-center rounded-full ${
              file ? 'bg-emerald-50 text-emerald-600' : 'bg-subtle text-muted'
            }`}
          >
            {file ? <IconCheckCircle className="size-4" /> : <IconDocumentText className="size-4" />}
          </span>

          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-ink">
              {name}
              <span className={`text-xs font-medium ${required ? 'text-danger' : 'text-secondary'}`}>
                {required ? 'Wajib' : 'Kondisional'}
              </span>
            </p>

            {file ? (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-secondary">
                <span className="font-semibold text-emerald-700">Terunggah (v{file.version})</span>
                <span className="max-w-[220px] truncate sm:max-w-xs" title={file.fileName}>{file.fileName}</span>
                {file.sizeMb && <span className="text-muted">{file.sizeMb} MB</span>}
                {file.uploadedAt && <span className="text-muted">{formatUploadDate(file.uploadedAt)}</span>}
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-muted">
                <span className="font-medium">Belum Diunggah</span> · PDF, maks. {maxMb} MB
              </p>
            )}

            {file?.note && (
              <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                <span className="font-semibold">Catatan Pemeriksa: </span>
                {file.note}
              </p>
            )}

            {error && <p className="mt-2 text-xs font-semibold text-danger">{error}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pl-11 sm:shrink-0 sm:justify-end sm:pl-0">
          {uploading ? (
            <span className="inline-flex items-center gap-2 rounded-lg bg-subtle px-3 py-2 text-xs font-medium text-secondary">
              <IconSpinner className="size-4 animate-spin text-brand" />
              Mengunggah...
            </span>
          ) : file ? (
            <>
              <button type="button" onClick={onPreview} className={secondaryActionClass}>
                <IconEye className="size-3.5 text-secondary" />
                Pratinjau
              </button>
              <button type="button" onClick={onDownload} className={secondaryActionClass} title="Unduh berkas PDF">
                <IconArrowDownTray className="size-3.5 text-secondary" />
                Unduh
              </button>
              {editable && (
                <button type="button" disabled={replaceDisabled} onClick={onPick} className={secondaryActionClass}>
                  <IconArrowUpTray className="size-3.5 text-secondary" />
                  Ganti Berkas
                </button>
              )}
            </>
          ) : (
            editable && (
              <button
                type="button"
                disabled={uploadDisabled}
                onClick={onPick}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-brand-hover focus:outline-hidden disabled:cursor-not-allowed disabled:opacity-50"
              >
                <IconArrowUpTray className="size-3.5" />
                Unggah
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
