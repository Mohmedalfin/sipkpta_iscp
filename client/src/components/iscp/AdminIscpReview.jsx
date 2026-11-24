import { useState } from 'react';
import { ISCP } from '../../services/iscp.js';
import { Field, inputClass, panelClass, primaryClass, readable, secondaryClass } from './WorkspaceUi.jsx';
import PrivatePdf from './PrivatePdf.jsx';

const results = { OK_LENGKAP: 'Lengkap', BELUM_OK: 'Perlu perbaikan' };

function statusOptions() {
  return <><option value="">Pilih hasil</option>
    {Object.entries(results).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</>;
}

function makePayload(snapshot, form) {
  const status = form.get('status');
  return { expected_snapshot: snapshot, ...(status ? { status } : {}),
    ...(form.get('catatan')?.trim() ? { catatan: form.get('catatan').trim() } : {}) };
}

export function AdminFiles({ detail, action, disabled }) {
  const [changes, setChanges] = useState({});
  const root = ISCP.admin + '/' + detail.id;
  const amend = (id, key, value) => setChanges((old) => ({ ...old, [id]: { ...old[id], [key]: value } }));
  const files = Object.entries(changes).filter(([, item]) => item.status).map(([id, item]) => ({
    id: Number(id), status: item.status, ...(item.catatan?.trim() ? { catatan: item.catatan.trim() } : {}),
  }));
  return <form className={panelClass + ' space-y-4'} onSubmit={(event) => {
    event.preventDefault();
    action.run(root + '/pemeriksaan-berkas', {
      ...makePayload(detail.snapshot, new FormData(event.currentTarget)), dokumen: files,
    }, { method: 'PATCH' }, () => setChanges({}));
  }}>
    <h3 className="font-bold text-ink">Pemeriksaan berkas</h3>
    {detail.requirements.map((requirement) => {
      const doc = detail.dokumen_pengajuan.find((item) => item.persyaratan_pengajuan_id === requirement.id);
      const pending = changes[doc?.id];
      return <article className="space-y-2 rounded-xl border border-line p-3" key={requirement.id}>
        <p className="text-sm font-semibold text-ink">{requirement.jenis_dokumen.nama_jenis} {requirement.is_wajib ? '(wajib)' : '(opsional)'}</p>
        <p className="text-xs text-secondary">{doc ? 'Versi ' + doc.nomor_versi + ' / ' + readable(doc.status_pemeriksaan) : 'Berkas belum diunggah.'}</p>
        {doc?.catatan_pemeriksaan && <p className="text-sm text-secondary">{doc.catatan_pemeriksaan}</p>}
        {doc && <PrivatePdf path={root + '/dokumen/' + doc.id + '/file'} name={doc.dokumen.nama_file_asli} />}
        {doc && !disabled && !(detail.status_pengajuan === 'ACC' && doc.status_pemeriksaan === 'OK_LENGKAP') &&
          <div className="grid gap-2 sm:grid-cols-2">
            <Field label="Hasil berkas"><select className={inputClass} value={pending?.status ?? ''} onChange={(e) => amend(doc.id, 'status', e.target.value)}>
              {statusOptions()}
            </select></Field>
            <Field label="Catatan koreksi"><input className={inputClass} maxLength={2000} value={pending?.catatan ?? ''}
              required={pending?.status === 'BELUM_OK'} onChange={(e) => amend(doc.id, 'catatan', e.target.value)} /></Field>
          </div>}
      </article>;
    })}
    {!disabled && <div className="grid gap-2 sm:grid-cols-2">
      <Field label="Hasil keseluruhan berkas"><select className={inputClass} name="status">{statusOptions()}</select></Field>
      <Field label="Catatan pemeriksaan"><textarea className={inputClass} name="catatan" maxLength={2000} /></Field>
      <button className={primaryClass + ' justify-self-start'} disabled={action.busy}>Simpan pemeriksaan berkas</button>
    </div>}
  </form>;
}

export function AdminDecision({ detail, action, category }) {
  const [value, setValue] = useState('');
  const marks = category === 'NILAI';
  const root = ISCP.admin + '/' + detail.id;
  const canApprove = detail.status_pemeriksaan_berkas === 'OK_LENGKAP' && detail.status_pemeriksaan_akademik === 'OK_LENGKAP';
  return <form className={panelClass + ' space-y-3'} onSubmit={(event) => {
    event.preventDefault();
    action.run(root + (marks ? '/pemeriksaan-nilai' : '/keputusan'),
      makePayload(detail.snapshot, new FormData(event.currentTarget)), marks ? { method: 'PATCH' } : undefined,
      () => setValue(''));
  }}>
    <h3 className="font-bold text-ink">{marks ? 'Pemeriksaan nilai' : 'Keputusan administratif'}</h3>
    {marks && <p className="text-sm text-secondary">IPK {detail.ipk_saat_pengajuan ?? '-'} / SKS {detail.jumlah_sks_saat_pengajuan ?? '-'} / D/E {detail.memiliki_nilai_de == null ? '-' : detail.memiliki_nilai_de ? 'Ya' : 'Tidak'} {detail.daftar_mk_nilai_de}</p>}
    {marks && detail.status_pemeriksaan_akademik === 'BELUM_OK' ? <p className="text-sm text-secondary">Menunggu pengiriman perbaikan nilai.</p> :
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Hasil"><select className={inputClass} name="status" required value={value} onChange={(e) => setValue(e.target.value)}>
          {marks ? statusOptions() : <><option value="">Pilih keputusan</option>
            <option value="ACC" disabled={!canApprove}>ACC administratif</option><option value="TIDAK_ACC">Tidak ACC</option></>}
        </select></Field>
        <Field label="Catatan"><textarea className={inputClass} name="catatan" maxLength={2000} required={['BELUM_OK', 'TIDAK_ACC'].includes(value)} /></Field>
        <button className={secondaryClass + ' justify-self-start'} disabled={action.busy}>Simpan {marks ? 'nilai' : 'keputusan'}</button>
      </div>}
  </form>;
}
