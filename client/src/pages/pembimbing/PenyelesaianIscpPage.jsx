import { useState } from 'react';
import { ISCP } from '../../services/iscp.js';
import {
  Dialog, Field, inputClass, panelClass, primaryClass, QueryState, Queue, QueueRow, readable, Section,
  secondaryClass, useIscpAction, useIscpQuery,
} from '../../components/iscp/WorkspaceUi.jsx';

const statuses = ['SIAP_ACC', 'SUDAH_ACC', 'BELUM_MEMENUHI', 'KONFIGURASI_BELUM_SIAP'];

function CompletionDetail({ id, onClose }) {
  const path = ISCP.completion + '/' + id;
  const query = useIscpQuery('iscp-completion-detail', path);
  const action = useIscpAction(['iscp-completion-list', 'iscp-completion-detail']);
  return <Dialog title="Penyelesaian ISCP" onClose={onClose} busy={action.busy}>
    <QueryState query={query}>{(detail) => <>
      <div className={panelClass + ' space-y-1 text-sm text-secondary'}>
        <h3 className="font-bold text-ink">{detail.mahasiswa.nama_lengkap} / {detail.mahasiswa.nim}</h3>
        <p>{detail.periode.tahun_ajaran} {detail.periode.semester} / {readable(detail.status)}</p>
        <p>{detail.requirements.bimbingan.tervalidasi} sesi tervalidasi. Target {detail.requirements.bimbingan.minimal ?? 'belum tersedia'}.</p>
        {detail.reasons.map((reason) => <p key={reason.code}>{reason.message}</p>)}
        {detail.penyelesaian && <p>Bukti ACC #{detail.penyelesaian.id}. {detail.penyelesaian.catatan_penyelesaian}</p>}
      </div>
      {detail.is_eligible && <form className="space-y-3" onSubmit={(event) => {
        event.preventDefault();
        const note = new FormData(event.currentTarget).get('note').trim();
        action.run(path + '/acc', { catatan_penyelesaian: note || null });
      }}>
        <Field label="Catatan penyelesaian"><textarea name="note" className={inputClass} maxLength={10000} /></Field>
        <button className={primaryClass} disabled={action.busy}>ACC Penyelesaian</button>
      </form>}
    </>}</QueryState>
  </Dialog>;
}

export default function PenyelesaianIscpPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [selection, setSelection] = useState([]);
  const [id, setId] = useState(null);
  const [bulk, setBulk] = useState(false);
  const list = useIscpQuery('iscp-completion-list', ISCP.completion, { page, limit: 15, status: status || undefined });
  const action = useIscpAction(['iscp-completion-list', 'iscp-completion-detail']);
  const selected = selection.filter((selectedId) =>
    (list.data?.items ?? []).some((item) => item.pengajuan_id === selectedId && item.is_eligible));
  return <Section title="ACC Penyelesaian ISCP" description="Tinjau target dan jumlah bimbingan tervalidasi sebelum memberi ACC penyelesaian.">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <Field label="Status kesiapan"><select className={inputClass} value={status} onChange={(event) => {
        setStatus(event.target.value); setPage(1); setSelection([]);
      }}><option value="">Semua status</option>{statuses.map((value) => <option key={value} value={value}>{readable(value)}</option>)}</select></Field>
      <button type="button" className={primaryClass} disabled={!selected.length} onClick={() => setBulk(true)}>
        ACC terpilih ({selected.length})
      </button>
    </div>
    <Queue query={list} page={page} setPage={(value) => { setSelection([]); setPage(value); }} empty="Belum ada mahasiswa ISCP yang Anda bimbing.">{(row) =>
      <QueueRow key={row.pengajuan_id} title={row.mahasiswa.nama_lengkap}
        meta={row.periode.tahun_ajaran + ' / ' + row.requirements.bimbingan.tervalidasi + ' sesi valid'} status={readable(row.status)}
        action={<div className="flex items-center gap-3">
          {row.is_eligible && <input type="checkbox" aria-label={'Pilih ' + row.mahasiswa.nama_lengkap}
            checked={selected.includes(row.pengajuan_id)} onChange={(e) => setSelection((old) => e.target.checked
              ? [...old, row.pengajuan_id] : old.filter((value) => value !== row.pengajuan_id))} />}
          <button type="button" className={secondaryClass} onClick={() => setId(row.pengajuan_id)}>Lihat</button>
        </div>} />}
    </Queue>
    {id && <CompletionDetail key={id} id={id} onClose={() => setId(null)} />}
    {bulk && <Dialog title="ACC penyelesaian terpilih" busy={action.busy} onClose={() => setBulk(false)}>
      <p className="text-sm text-secondary">{selected.length} pengajuan terpilih. Semua pengajuan harus memenuhi syarat.</p>
      <form className="space-y-3" onSubmit={(event) => {
        event.preventDefault();
        action.run(ISCP.completion + '/acc-bulk', { pengajuan_ids: selected,
          catatan_penyelesaian: new FormData(event.currentTarget).get('note').trim() || null }, undefined, () => {
          setBulk(false); setSelection([]);
        });
      }}>
        <Field label="Catatan penyelesaian"><textarea className={inputClass} name="note" maxLength={10000} /></Field>
        <button disabled={action.busy || !selected.length} className={primaryClass}>Konfirmasi ACC</button>
      </form>
    </Dialog>}
  </Section>;
}
