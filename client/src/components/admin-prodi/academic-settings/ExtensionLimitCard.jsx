import { useState } from 'react';
import { useAcademicSettingsChange } from '../../../hooks/useAcademicSettingsList.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { settingsError, updateSetting } from '../../../services/academicSettings.js';
import { inputClass, primaryButton } from './SettingsUi.jsx';
import { IconInformationCircle, IconSpinner } from '../../common/Icons.jsx';
import { parseExtensionLimit } from './continuationRequirement.js';

export default function ExtensionLimitCard({ stage, stageCode }) {
  const publishChange = useAcademicSettingsChange();
  const toast = useToast();
  const saved = stage?.maks_perpanjangan;
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const value = draft ?? (saved == null ? '' : String(saved));
  const parsed = parseExtensionLimit(value);
  const changed = draft !== null && parsed.valid && parsed.value !== (saved ?? null);

  const save = async (event) => {
    event.preventDefault();
    if (!stage || busy || !changed) return;
    setBusy(true);
    setError('');
    try {
      const updated = await updateSetting('stages', stage.id, { maks_perpanjangan: parsed.value });
      toast.success(`Batas perpanjangan ${stageCode} berhasil disimpan.`);
      setDraft(null);
      publishChange('stages', updated);
    } catch (reason) { setError(settingsError(reason)); }
    finally { setBusy(false); }
  };

  return (
    <form onSubmit={save} className="rounded-[18px] border border-slate-900/[0.08] bg-white/75 backdrop-blur-sm p-4 sm:p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted">Batas Perpanjangan {stageCode}</h3>
          <p className="mt-1 text-xs text-secondary max-w-xl leading-relaxed">
            Jumlah maksimum perpanjangan per mahasiswa. Perpanjangan kedua dan seterusnya wajib memakai topik,
            judul, dan proposal baru. Isi 0 untuk menonaktifkan perpanjangan tahap ini.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <input type="number" min={0} max={32767} step={1} value={value} aria-label={`Batas perpanjangan ${stageCode}`}
            disabled={!stage || busy} placeholder="Belum ditetapkan"
            onChange={(event) => { setError(''); setDraft(event.target.value); }}
            className={`${inputClass} w-40`} />
          <span className="text-xs text-muted">kali</span>
          <button type="submit" disabled={!changed || busy} className={primaryButton}>
            {busy ? <IconSpinner className="size-3.5 animate-spin" /> : null}
            <span>Simpan</span>
          </button>
        </div>
      </div>
      {(error || !parsed.valid) && (
        <p role="alert" className="text-[11px] font-medium text-rose-700">
          {error || 'Batas harus bilangan bulat 0 sampai 32767, atau dikosongkan.'}
        </p>
      )}
      {stage && saved == null && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 flex items-start gap-2 text-[11px] text-amber-900">
          <IconInformationCircle className="size-4 shrink-0 text-amber-600" />
          <span>
            Batas <strong>belum ditetapkan</strong>. Mahasiswa tidak dapat mengajukan perpanjangan {stageCode} sampai
            batas ditetapkan; kosong tidak berarti tanpa batas.
          </span>
        </div>
      )}
    </form>
  );
}
