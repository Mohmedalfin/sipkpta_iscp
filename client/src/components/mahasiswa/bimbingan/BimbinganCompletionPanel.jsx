import { panelClass } from '../../common/WorkspaceUi.jsx';

export default function BimbinganCompletionPanel({ stage, completion }) {
  const proof = completion.proof.data?.penyelesaian;
  const eligibility = stage === 'ISCP' ? completion.eligibility.data : null;

  return <section aria-busy={completion.loading} className={panelClass + ' space-y-2 text-sm text-secondary'}>
    <h2 className="font-bold text-ink">{stage} selesai</h2>
    {proof && <p>Bukti ACC #{proof.id}. {proof.jumlah_bimbingan_saat_acc} sesi tervalidasi saat ACC.</p>}
    {eligibility && <p>{eligibility.basic_prerequisite_met
      ? 'Prasyarat dasar TA terpenuhi. Kelayakan akhir mengikuti aturan pengajuan TA.'
      : 'Prasyarat dasar TA belum terpenuhi.'}</p>}
    {completion.loading && (
      <div role="status" aria-label="Memuat informasi penyelesaian" className="h-4 w-48 max-w-full rounded bg-subtle motion-safe:animate-pulse" />
    )}
  </section>;
}
