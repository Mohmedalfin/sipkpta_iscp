import { supervisorSourceStage } from '../../../services/academicStage.js';
import { useRef, useState } from 'react';
import CustomSelect from '../../common/CustomSelect.jsx';
import { kaprodiFinalisasiKpErrorMessage, retrySupervisorInheritance, saveSupervisorDraft } from '../../../services/kaprodiFinalisasiKp.js';

const inheritanceMessages = {
  SUPERVISOR_DISPOSITION_CLOSED: 'Pewarisan menunggu jadwal disposisi dibuka.',
  QUOTA_PERIOD_CLOSED: 'Periode akademik belum mengizinkan penugasan.',
  SUPERVISOR_DRAFT_PENDING: 'Terbitkan atau batalkan draf sebelum melanjutkan pewarisan.',
  PEMBIMBING_AKTIF_TIDAK_VALID: 'Penugasan pembimbing aktif perlu diperiksa.',
};

export default function SupervisorDraftEditor({
  detail, candidates, unavailable, candidatesError, onRetryCandidates, stage, canEdit, onSaved, onInherited, onBusyChange,
  publishing, modalRef,
}) {
  const draft = detail.draf_pembimbing;
  const inherited = detail.pembimbing_warisan;
  const current = draft.pilihan?.dosen;
  const [processing, setProcessing] = useState(null);
  const saving = processing !== null;
  const disabled = saving || publishing;
  const [error, setError] = useState('');
  const pending = useRef(false);
  const options = new Map(candidates.filter((row) => row.id !== detail.pembimbing?.dosen_id)
    .map((row) => [row.id, row.nama_lengkap]));
  if (current) options.set(current.id, current.nama_lengkap);

  async function runAction(action, execute, fallback) {
    if (pending.current || publishing) return;
    pending.current = true;
    onBusyChange(true);
    setProcessing(action);
    setError('');
    try {
      await execute();
    } catch (err) {
      setError(kaprodiFinalisasiKpErrorMessage(err, fallback));
    } finally {
      pending.current = false;
      setProcessing(null);
      onBusyChange(false);
    }
  }

  function save(dosenId) {
    if (dosenId !== null && (!canEdit || dosenId === current?.id)) return;
    return runAction('draft', async () => {
      onSaved(await saveSupervisorDraft(stage, detail.id, dosenId, draft.snapshot));
    }, 'Draf pembimbing gagal disimpan.');
  }

  function retryInheritance() {
    if (!detail.can_retry_inheritance) return;
    return runAction('inheritance', async () => {
      const result = await retrySupervisorInheritance(detail.id, stage);
      if (['created', 'already_assigned'].includes(result?.result)) {
        await onInherited();
      } else {
        setError(inheritanceMessages[result?.reason_code] ?? 'Pewarisan belum bisa diproses. Muat ulang rincian pengajuan.');
      }
    }, 'Pewarisan pembimbing gagal diproses.');
  }

  return (
    <section className="space-y-3 rounded-xl border border-line bg-white p-4">
      <h3 className="text-sm font-semibold text-ink">Draf pembimbing</h3>
      <p role="status" className="text-xs text-secondary">
        {processing === 'inheritance' ? 'Memproses pewarisan…' : saving ? 'Menyimpan draf…' : draft.siap_ditetapkan ? 'Draf siap ditetapkan.'
          : draft.pilihan ? `Draf tersimpan · ${current.nama_lengkap}`
            : draft.jadwal_disposisi === 'DIBUKA' ? 'Pilih dosen untuk menyimpan draf.'
              : 'Draf dapat disiapkan sebelum masa disposisi dibuka.'}
      </p>
      {canEdit && (inherited ? (
        <div className="space-y-2">
          <p className="text-sm text-ink">{inherited.nama_lengkap} · Pembimbing warisan {supervisorSourceStage(stage)}</p>
          <p className="text-xs text-secondary">Pewarisan tidak memerlukan batas kuota manual.</p>
          {draft.alasan_warisan_tertunda && <p className="text-xs text-secondary">
            {inheritanceMessages[draft.alasan_warisan_tertunda] ?? 'Pewarisan belum dapat diproses.'}
          </p>}
          {detail.can_retry_inheritance && !current && !draft.alasan_warisan_tertunda && draft.jadwal_disposisi === 'DIBUKA' &&
            <button type="button" disabled={disabled} onClick={retryInheritance}
              className="text-sm font-semibold text-brand underline disabled:opacity-50">Wariskan Ulang</button>}
          {!current && <button type="button" disabled={disabled} onClick={() => save(inherited.id)}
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
            disabled={unavailable || disabled} searchable portalContainerRef={modalRef} />
          {candidatesError ? (
            <p role="alert" className="text-xs text-danger">{candidatesError}{' '}
              <button type="button" className="font-semibold underline" disabled={disabled} onClick={() => onRetryCandidates()}>Coba lagi</button>
            </p>
          ) : !unavailable && !options.size && (
            <p className="text-xs text-secondary">Belum ada kandidat pembimbing yang memenuhi syarat.</p>
          )}
        </div>
      ))}
      {current && <button type="button" onClick={() => save(null)} disabled={disabled}
        className="text-xs text-secondary underline disabled:opacity-50">Batalkan draf</button>}
      {!inherited && draft.jadwal_disposisi !== 'DIBUKA' && <p className="text-xs text-secondary">Penetapan tersedia saat jadwal disposisi dibuka.</p>}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </section>
  );
}
