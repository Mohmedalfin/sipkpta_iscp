import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Field, QueryState, inputClass, panelClass, primaryClass, secondaryClass, useIscpAction, useIscpQuery,
} from '../../iscp/WorkspaceUi.jsx';

const root = '/api/admin-prodi/konfigurasi';
const rulePath = root + '/aturan-penyelesaian';
const requirementPath = root + '/persyaratan-pengajuan';

function CompletionForm({ row, scope, action }) {
  return <form className={panelClass + ' space-y-3'} onSubmit={(event) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const payload = { minimal_bimbingan: Number(fields.get('minimum')), is_aktif: fields.has('active') };
    if (row) action.run(rulePath + '/' + row.id, payload, { method: 'PATCH' });
    else action.run(rulePath, { ...scope, ...payload });
  }}>
    <h3 className="font-bold text-ink">Target penyelesaian</h3>
    {row?.dipakai_oleh_penyelesaian && <p className="text-sm text-secondary">Aturan sudah digunakan untuk ACC penyelesaian.</p>}
    <fieldset className="space-y-2" disabled={action.busy || row?.dipakai_oleh_penyelesaian}>
      <Field label="Minimal sesi bimbingan tervalidasi">
        <input className={inputClass} type="number" min={1} max={32767} name="minimum" required defaultValue={row?.minimal_bimbingan ?? ''} />
      </Field>
      <label className="flex gap-2 text-sm text-secondary"><input type="checkbox" name="active" defaultChecked={row?.is_aktif ?? true} /> Aktif</label>
      <button className={primaryClass}>Simpan target</button>
    </fieldset>
  </form>;
}

function RequirementForm({ row, scope, types, action, onSaved }) {
  return <form className="space-y-3 border-t border-line pt-3" onSubmit={(event) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const payload = {
      is_wajib: fields.has('required'), boleh_gunakan_dokumen_sebelumnya: fields.has('reuse'),
      is_aktif: fields.has('active'), petunjuk: fields.get('instructions').trim() || null,
      urutan_tampil: Number(fields.get('order')),
    };
    if (row) action.run(requirementPath + '/' + row.id, payload, { method: 'PATCH' }, onSaved);
    else action.run(requirementPath, { ...scope, ...payload, jenis_pengajuan: 'REGULER',
      pilihan_topik: fields.get('path'), jenis_dokumen_id: Number(fields.get('type')) }, undefined, onSaved);
  }}>
    {!row && <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Jalur"><select className={inputClass} name="path"><option>BARU</option><option>LANJUT</option></select></Field>
      <Field label="Jenis dokumen"><select className={inputClass} name="type" required defaultValue="">
        <option value="">Pilih jenis dokumen</option>
        {types.map((item) => <option key={item.id} value={item.id}>{item.nama_jenis}</option>)}
      </select></Field>
    </div>}
    <Field label="Petunjuk unggah"><textarea className={inputClass} name="instructions" maxLength={2000} defaultValue={row?.petunjuk ?? ''} /></Field>
    <Field label="Urutan tampil"><input className={inputClass} name="order" type="number" min={1} max={32767} required defaultValue={row?.urutan_tampil ?? 1} /></Field>
    <div className="flex flex-wrap gap-3 text-sm text-secondary">
      <label className="flex gap-2"><input type="checkbox" name="required" defaultChecked={row?.is_wajib ?? true} /> Wajib</label>
      <label className="flex gap-2"><input type="checkbox" name="reuse" defaultChecked={row?.boleh_gunakan_dokumen_sebelumnya ?? false} /> Boleh guna ulang</label>
      <label className="flex gap-2"><input type="checkbox" name="active" defaultChecked={row?.is_aktif ?? true} /> Aktif</label>
    </div>
    <button className={primaryClass} disabled={action.busy}>Simpan persyaratan</button>
  </form>;
}

function Requirements({ scope, params, action }) {
  const [editor, setEditor] = useState(null);
  const list = useIscpQuery('iscp-settings-requirements', requirementPath, params);
  const types = useIscpQuery('iscp-settings-types', root + '/jenis-dokumen', { limit: 100 }, editor === 'new');
  return <section className={panelClass + ' space-y-3'}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-bold text-ink">Persyaratan ISCP</h3>
      <button type="button" className={secondaryClass} onClick={() => setEditor(editor === 'new' ? null : 'new')}>
        {editor === 'new' ? 'Batal' : 'Tambah persyaratan'}
      </button>
    </div>
    <p className="text-sm text-secondary">Atur proposal ISCP resmi sebagai PDF wajib dan unggah baru untuk setiap jalur.</p>
    {editor === 'new' && <QueryState query={types}>{({ data }) => <RequirementForm scope={scope} action={action}
      types={data.filter((row) => row.is_aktif && row.kategori_dokumen === 'PENGAJUAN' && row.kode_jenis !== 'PROPOSAL_KP')}
      onSaved={() => setEditor(null)} />}</QueryState>}
    <QueryState query={list}>{({ data }) => !data.length ? <p className="text-sm text-secondary">Belum ada persyaratan.</p>
      : data.map((row) => <article className="space-y-2 border-t border-line pt-3" key={row.id}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-secondary">
          <p><strong>{row.jenis_dokumen.nama_jenis}</strong> / {row.pilihan_topik} / {row.is_wajib ? 'Wajib' : 'Opsional'} / {row.is_aktif ? 'Aktif' : 'Nonaktif'}</p>
          <button type="button" className={secondaryClass} onClick={() => setEditor(editor === row.id ? null : row.id)}>{editor === row.id ? 'Batal' : 'Ubah'}</button>
        </div>
        {editor === row.id && <RequirementForm row={row} action={action} onSaved={() => setEditor(null)} />}
      </article>)}</QueryState>
  </section>;
}

function PeriodSettings({ stage, period }) {
  const scope = { tahap_akademik_id: stage, periode_akademik_id: period };
  const params = { tahap: stage, periode: period, limit: 100 };
  const rules = useIscpQuery('iscp-settings-rules', rulePath, params);
  const action = useIscpAction(['iscp-settings-rules', 'iscp-settings-requirements', 'iscp-eligibility']);
  return <div className="space-y-4">
    <QueryState query={rules}>{({ items }) => {
      const row = items[0];
      return <CompletionForm key={JSON.stringify([row?.id, row?.minimal_bimbingan, row?.is_aktif])} row={row} scope={scope} action={action} />;
    }}</QueryState>
    <Requirements scope={scope} params={params} action={action} />
  </div>;
}

export default function IscpSettingsPanel() {
  const [period, setPeriod] = useState('');
  const stages = useIscpQuery('iscp-settings-stages', root + '/tahap-akademik');
  const periods = useIscpQuery('iscp-periods', root + '/periode-akademik', { limit: 100 });
  return <div className="space-y-4">
    <QueryState query={stages}>{(data) => {
      const stage = data.find((row) => row.kode_tahap === 'ISCP');
      if (!stage?.is_aktif) return <p className="text-sm text-secondary">Aktifkan ISCP dari <Link className="text-brand underline" to="?tab=tahap">Tahap Akademik</Link>.</p>;
      return <>
        <QueryState query={periods}>{({ data: options }) => <div className={panelClass + ' max-w-2xl space-y-2'}>
          <Field label="Periode ISCP"><select className={inputClass} value={period} onChange={(event) => setPeriod(event.target.value)}>
            <option value="">Pilih periode</option>
            {options.map((row) => <option value={row.id} key={row.id}>{row.tahun_ajaran} {row.semester}</option>)}
          </select></Field>
          <p className="text-sm text-secondary">Tanggal pendaftaran diatur di <Link className="text-brand underline" to="?tab=jadwal">Jadwal Proses</Link>.</p>
        </div>}</QueryState>
        {period && <PeriodSettings key={period} stage={stage.id} period={Number(period)} />}
      </>;
    }}</QueryState>
  </div>;
}
