import { useRef, useState } from 'react';
import CustomSelect from '../../common/CustomSelect.jsx';
import { kaprodiReviewerKpErrorMessage, saveReviewerDraft } from '../../../services/kaprodiReviewerKp.js';

export default function ReviewerDraftEditor({ detail, candidates, unavailable, stage, onSaved, onBusyChange }) {
  const draft = detail.draf_reviewer;
  const recommendation = detail.reviewer_rekomendasi;
  const assigned = draft.aktif.map((row) => row.dosen);
  const initial = draft.pilihan.length ? draft.pilihan.map((row) => row.dosen)
    : assigned.length ? assigned : recommendation ? [recommendation] : [];
  const [selection, setSelection] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const known = new Map([...candidates, ...selection, ...assigned].map((row) => [row.id, row]));

  async function save(next, discard = false) {
    if (pending.current) return;
    pending.current = true;
    onBusyChange(true);
    setSaving(true);
    setError('');
    try {
      const saved = await saveReviewerDraft(stage, detail.id, next.map((row) => row.id), draft.snapshot);
      setSelection(discard ? assigned.length ? assigned : recommendation ? [recommendation] : [] : next);
      onSaved(saved);
    } catch (err) {
      setError(kaprodiReviewerKpErrorMessage(err, 'Draf reviewer gagal disimpan.'));
    } finally {
      pending.current = false;
      setSaving(false);
      onBusyChange(false);
    }
  }

  function choose(value, index) {
    const dosen = known.get(Number(value));
    if (!dosen || selection[index]?.id === dosen.id) return;
    const next = [...selection];
    next[index] = dosen;
    void save(next);
  }

  function options(index) {
    const excluded = new Set(selection.filter((_, position) => position !== index).map((row) => row.id));
    return [...known.values()].filter((row) => !excluded.has(row.id))
      .map((row) => ({ value: String(row.id), label: row.nama_lengkap }));
  }

  return (
    <section className="space-y-3 rounded-xl border border-line bg-white p-4">
      <h3 className="text-sm font-semibold text-ink">Susun draf reviewer</h3>
      <p className="text-xs text-secondary">
        {saving ? 'Menyimpan draf…' : draft.pilihan.length ? 'Draf tersimpan dan siap ditetapkan dari antrean.'
          : 'Pilih dosen untuk menyimpan draf.'}
      </p>
      <fieldset className="space-y-3" disabled={saving || unavailable}>
        {[...selection, null].map((row, index) => (
          <div key={index} className="grid gap-1">
            <label htmlFor={`reviewer-draft-${detail.id}-${index}`} className="text-xs font-medium text-ink">
              Reviewer {index + 1}{index > 0 && !row && ' (opsional)'}
            </label>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <CustomSelect id={`reviewer-draft-${detail.id}-${index}`}
                  value={row ? String(row.id) : ''} options={options(index)}
                  onChange={(value) => choose(value, index)} placeholder="Pilih dosen" searchable
                  disabled={saving || unavailable} />
              </div>
              {row && selection.length > 1 && (
                <button type="button" className="text-xs text-secondary underline"
                  onClick={() => save(selection.filter((_, position) => position !== index))}>
                  Hapus pilihan
                </button>
              )}
            </div>
          </div>
        ))}
        {!assigned.length && recommendation && !draft.pilihan.length && selection[0]?.id === recommendation.id && (
          <button type="button" onClick={() => save(selection)}
            className="text-sm font-semibold text-brand underline">Simpan dosen rekomendasi</button>
        )}
        {draft.pilihan.length > 0 && (
          <button type="button" onClick={() => save([], true)}
            className="text-sm text-secondary underline">Batalkan draf</button>
        )}
      </fieldset>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </section>
  );
}
