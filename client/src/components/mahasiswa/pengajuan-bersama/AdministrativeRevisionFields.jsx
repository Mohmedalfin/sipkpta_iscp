import { useId } from 'react';
import { IconAcademicCap, IconDocumentText } from '../../common/Icons.jsx';
import { CorrectionFileField, CorrectionNote } from '../../common/CorrectionUi.jsx';
import { revisionTopicLabels } from '../../../utils/administrativeRevision.js';

const inputClass = 'min-h-10 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-normal text-ink focus:border-brand focus:outline-2 focus:outline-brand/20';
const sectionClass = 'space-y-3.5 border-b border-line px-4 py-4 sm:px-6';

function RevisionDocument({ row, file, error, busy, onSelect, alreadyUploaded, groupNote }) {
  return (
    <div className="space-y-2">
      {row.note && row.note !== groupNote && <CorrectionNote label={`Catatan untuk ${row.title}`}>{row.note}</CorrectionNote>}
      <CorrectionFileField title={row.title} filename={file?.name ?? row.filename}
        status={file ? (alreadyUploaded ? 'Berkas sudah diunggah' : 'Berkas pengganti dipilih')
          : row.needsReplacement ? (row.filename ? 'Perlu diganti' : 'Perlu diunggah') : null}
        hint={`PDF, maksimal ${row.maxMb} MB.`} selected={Boolean(file)} disabled={busy}
        onSelect={(next) => onSelect(row, next)} />
      {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}

export function AdministrativeDocumentFields({ note, documents, files, uploaded, errors, busy, onSelect, topic, onTopic }) {
  const heading = useId();
  const selected = documents.filter((row) => row.needsReplacement || row.note || files[row.code]);
  const other = documents.filter((row) => !selected.includes(row));
  const primaryDocs = selected.length ? selected : other;
  const otherDocs = selected.length ? other : [];
  const groupNote = note?.trim();
  const renderDocument = (row) => (
    <RevisionDocument key={row.code} row={row} file={files[row.code]} error={errors[row.code]}
      busy={busy} onSelect={onSelect} groupNote={groupNote} alreadyUploaded={uploaded.get(row.code) === files[row.code]} />
  );
  return (
    <section aria-labelledby={heading} className={sectionClass}>
      <h4 id={heading} className="flex items-center gap-2 text-sm font-bold text-ink">
        <IconDocumentText className="size-4 shrink-0 text-brand" /> Berkas yang perlu diperbaiki
      </h4>
      <CorrectionNote label="Catatan Admin Prodi">{groupNote}</CorrectionNote>
      {primaryDocs.length ? primaryDocs.map(renderDocument)
        : <p className="text-sm text-secondary">Berkas yang dapat diubah belum tersedia. Periksa catatan Admin Prodi.</p>}
      {otherDocs.length > 0 && (
        <details className="text-sm text-secondary">
          <summary className="w-fit cursor-pointer py-1 font-medium text-ink">Berkas lain yang dapat diperbaiki</summary>
          <div className="mt-2 space-y-2">{otherDocs.map(renderDocument)}</div>
        </details>
      )}
      {topic && (
        <details className="text-sm text-secondary">
          <summary className="w-fit cursor-pointer py-1 font-medium text-ink">Ubah data usulan KP jika diminta</summary>
          <div className="mt-2 grid max-w-2xl gap-3">
            {Object.entries(revisionTopicLabels).map(([key, label]) => (
              <label key={key} className="grid gap-1 text-xs font-semibold text-ink">
                {label}
                <input className={inputClass} value={topic[key]} onChange={(event) => onTopic(key, event.target.value)}
                  maxLength={key === 'lokasi_penelitian' ? 5000 : 255} disabled={busy} />
              </label>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

export function AdministrativeAcademicFields({ note, values, busy, onChange }) {
  const heading = useId();
  const hasLowGrade = values.memiliki_nilai_de;
  return (
    <section aria-labelledby={heading} className={sectionClass}>
      <h4 id={heading} className="flex items-center gap-2 text-sm font-bold text-ink">
        <IconAcademicCap className="size-4 shrink-0 text-brand" /> Data akademik yang perlu diperbaiki
      </h4>
      <CorrectionNote label="Catatan Admin Prodi">{note}</CorrectionNote>
      <div className="grid max-w-2xl gap-x-4 gap-y-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs font-semibold text-ink">
          IPK saat pengajuan
          <input className={inputClass} type="number" step="0.01" min="0" max="4" required disabled={busy}
            value={values.ipk_saat_pengajuan} onChange={(event) => onChange('ipk_saat_pengajuan', event.target.value)} />
        </label>
        <label className="grid gap-1 text-xs font-semibold text-ink">
          Jumlah SKS lulus
          <input className={inputClass} type="number" step="1" min="0" max="32767" required disabled={busy}
            value={values.jumlah_sks_saat_pengajuan} onChange={(event) => onChange('jumlah_sks_saat_pengajuan', event.target.value)} />
        </label>
        <fieldset className="sm:col-span-2" disabled={busy}>
          <legend className="text-xs font-semibold text-ink">Memiliki mata kuliah dengan nilai D atau E?</legend>
          <div className="mt-1 flex flex-wrap gap-4">
            {[[false, 'Tidak'], [true, 'Ya']].map(([value, label]) => (
              <label key={label} className="flex items-center gap-2 text-sm text-ink">
                <input type="radio" name={`${heading}-nilai-de`} checked={hasLowGrade === value}
                  className="size-4 accent-brand" onChange={() => onChange('memiliki_nilai_de', value)} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        {hasLowGrade && (
          <label className="grid gap-1 text-xs font-semibold text-ink sm:col-span-2">
            Daftar mata kuliah dengan nilai D atau E
            <textarea className={inputClass} rows={2} required disabled={busy} value={values.daftar_mk_nilai_de}
              onChange={(event) => onChange('daftar_mk_nilai_de', event.target.value)} />
          </label>
        )}
      </div>
    </section>
  );
}
