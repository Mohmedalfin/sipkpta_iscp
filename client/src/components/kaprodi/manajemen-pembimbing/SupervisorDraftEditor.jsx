import { useRef, useState } from 'react';
import CustomSelect from '../../common/CustomSelect.jsx';
import { kaprodiFinalisasiKpErrorMessage, saveSupervisorDraft } from '../../../services/kaprodiFinalisasiKp.js';

export default function SupervisorDraftEditor({
  detail, candidates, unavailable, stage, canEdit, onSaved, onBusyChange,
}) {
  const draft = detail.draf_pembimbing;
  const inherited = detail.pembimbing_warisan;
  const current = draft.pilihan?.dosen;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const options = new Map(candidates.filter((row) => row.id !== detail.pembimbing?.dosen_id)
    .map((row) => [row.id, row.nama_lengkap]));
  if (current) options.set(current.id, current.nama_lengkap);

  async function save(dosenId) {
    if (pending.current || (dosenId !== null && dosenId === current?.id)) return;
    pending.current = true;
    onBusyChange(true);
    setSaving(true);
    setError('');
    try {
      onSaved(await saveSupervisorDraft(stage, detail.id, dosenId, draft.snapshot));
    } catch (err) {
      setError(kaprodiFinalisasiKpErrorMessage(err, 'Draf pembimbing gagal disimpan.'));
    } finally {
      pending.current = false;
      setSaving(false);
      onBusyChange(false);
    }
  }

  return (
    <section className="space-y-3 rounded-xl border border-line bg-white p-4">
      <h3 className="text-sm font-semibold text-ink">Draf pembimbing</h3>
      <p role="status" className="text-xs text-secondary">
        {saving ? 'Menyimpan draf…' : draft.siap_ditetapkan ? 'Draf siap ditetapkan dari antrean.'
          : draft.pilihan ? `Draf tersimpan · ${current.nama_lengkap}`
            : draft.jadwal_disposisi === 'DIBUKA' ? 'Pilih dosen untuk menyimpan draf.'
              : 'Draf dapat disiapkan sebelum masa disposisi dibuka.'}
      </p>
      {canEdit && (inherited ? (
        <div className="space-y-2">
          <p className="text-sm text-ink">{inherited.nama_lengkap} · Pembimbing warisan KP</p>
          {!current && <button type="button" disabled={saving} onClick={() => save(inherited.id)}
            className="text-sm font-semibold text-brand underline disabled:opacity-50">Simpan draf pembimbing warisan</button>}
        </div>
      ) : (
        <div className="grid gap-1">
          <label htmlFor={`supervisor-draft-${detail.id}`} className="text-xs font-medium text-ink">
            {detail.pembimbing ? 'Pilih pembimbing pengganti' : 'Pilih dosen pembimbing'}
          </label>
          <CustomSelect id={`supervisor-draft-${detail.id}`} value={current ? String(current.id) : ''}
            options={[...options].map(([id, label]) => ({ value: String(id), label }))}
            onChange={(value) => { if (value) void save(Number(value)); }}
            disabled={unavailable || saving} searchable />
        </div>
      ))}
      {current && <button type="button" onClick={() => save(null)} disabled={saving}
        className="text-xs text-secondary underline disabled:opacity-50">Batalkan draf</button>}
      {draft.jadwal_disposisi !== 'DIBUKA' && <p className="text-xs text-secondary">Penetapan tersedia saat jadwal disposisi dibuka.</p>}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </section>
  );
}
