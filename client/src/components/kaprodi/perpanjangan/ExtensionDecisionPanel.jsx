import { useState } from 'react';
import ConfirmDialog from '../../common/ConfirmDialog.jsx';
import ExtensionSection from './ExtensionSection.jsx';
import { IconCheckCircle, IconExclamationCircle } from '../../common/Icons.jsx';
import {
  currentSupervisor, decisionChecklist, inheritedSupervisor, isAwaitingDecision, reviewRecap,
} from '../../../utils/kaprodiPerpanjangan.js';

const DECISIONS = {
  ACC: { title: 'Setujui Perpanjangan', description: 'Perpanjangan disetujui dan pembimbing sebelumnya diteruskan.',
    confirmLabel: 'Setujui (ACC)', variant: 'primary' },
  TIDAK_ACC: { title: 'Tidak Menyetujui Perpanjangan', description: 'Mahasiswa akan menerima keputusan beserta catatan Anda.',
    confirmLabel: 'Tidak Disetujui', variant: 'warning' },
};
const STATUS_TEXT = { ACC: 'Disetujui', TIDAK_ACC: 'Tidak Disetujui' };

function Checklist({ items }) {
  return (
    <ul className="space-y-1.5">
      {items.map(({ ok, label }) => (
        <li key={label} className={`flex items-center gap-2 text-xs ${ok ? 'text-emerald-800' : 'text-secondary'}`}>
          {ok ? <IconCheckCircle className="size-4 text-emerald-600" /> : <IconExclamationCircle className="size-4 text-amber-600" />}
          {label}
        </li>
      ))}
    </ul>
  );
}

/** Syarat keputusan, pembimbing yang diteruskan, dan keputusan akhir Kaprodi dengan konfirmasi. */
export default function ExtensionDecisionPanel({ detail, busy, onDecide }) {
  const [note, setNote] = useState('');
  const [pending, setPending] = useState(null);
  const checklist = decisionChecklist(detail, reviewRecap(detail));
  const supervisor = currentSupervisor(detail) ?? inheritedSupervisor(detail);
  const awaiting = isAwaitingDecision(detail);
  const canApprove = awaiting && checklist.every((item) => item.ok);
  const needsNote = pending === 'TIDAK_ACC';
  const dialog = DECISIONS[pending] ?? DECISIONS.ACC;

  async function confirm() {
    if (await onDecide(pending, note.trim())) { setPending(null); setNote(''); }
  }

  return (
    <>
      <ExtensionSection title="Syarat Keputusan"><Checklist items={checklist} /></ExtensionSection>
      <ExtensionSection title="Pembimbing">
        <p className="text-xs font-semibold text-ink">{supervisor?.nama_lengkap ?? 'Pembimbing sebelumnya tidak ditemukan'}</p>
        <p className="text-[11px] text-muted">Diteruskan dari pengajuan sebelumnya saat ACC.</p>
      </ExtensionSection>
      <ExtensionSection title="Keputusan Kaprodi">
        {awaiting ? (
          <>
            <label htmlFor="extension-decision-note" className="block text-[11px] text-muted">Catatan (wajib bila tidak disetujui)</label>
            <textarea id="extension-decision-note" value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={2000}
              className="w-full rounded-lg border border-line p-2 text-xs" />
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" disabled={busy || !note.trim()} onClick={() => setPending('TIDAK_ACC')}
                className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50 cursor-pointer">
                Tidak Disetujui
              </button>
              <button type="button" disabled={busy || !canApprove} onClick={() => setPending('ACC')}
                className="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-50 cursor-pointer">
                Setujui (ACC)
              </button>
            </div>
          </>
        ) : (
          <div className="text-xs">
            <p className="font-semibold text-ink">{STATUS_TEXT[detail.status_pengajuan] ?? detail.status_pengajuan}</p>
            {detail.catatan_keputusan && <p className="mt-1 text-secondary">{detail.catatan_keputusan}</p>}
          </div>
        )}
      </ExtensionSection>
      <ConfirmDialog open={Boolean(pending)} onClose={() => setPending(null)} onConfirm={confirm} loading={busy}
        confirmDisabled={needsNote && !note.trim()} badge="" title={dialog.title} description={dialog.description}
        confirmLabel={dialog.confirmLabel} variant={dialog.variant}>
        {note.trim() && <p className="mt-3 w-full rounded-lg border border-line p-2 text-left text-xs text-secondary">{note.trim()}</p>}
      </ConfirmDialog>
    </>
  );
}
