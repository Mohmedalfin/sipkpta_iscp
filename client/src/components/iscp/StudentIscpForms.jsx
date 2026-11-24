import { useId, useState } from 'react';
import { ISCP, iscpPdfPayload } from '../../services/iscp.js';
import PrivatePdf from './PrivatePdf.jsx';
import { Field, inputClass, panelClass, primaryClass, readable, secondaryClass } from './WorkspaceUi.jsx';

const topicFields = { judul_penelitian: 'Judul', objek_penelitian: 'Objek penelitian', lokasi_penelitian: 'Lokasi' };

export function TopicFields({ initial = {} }) {
  return Object.entries(topicFields).map(([name, label]) => <Field key={name} label={label}>
    <input className={inputClass} name={name} maxLength={name === 'lokasi_penelitian' ? 2000 : 255} defaultValue={initial[name] ?? ''} required />
  </Field>);
}

function themePicker(themes, initial) {
  return <Field label="Tema penelitian">
    <select name="tema_penelitian_id" className={inputClass} defaultValue={initial ?? ''} required>
      <option value="" disabled>Pilih tema</option>
      {themes.map((theme) => <option key={theme.id} value={theme.id}>{theme.nama_tema}</option>)}
    </select>
  </Field>;
}

function topicPayload(form, theme) {
  return { ...Object.fromEntries(Object.keys(topicFields).map((key) => [key, form.get(key).trim()])),
    ...(theme ? { tema_penelitian_id: Number(form.get('tema_penelitian_id')) } : {}) };
}

export function CreateIscpForm({ eligibility, periods, action, onOpen }) {
  const [period, setPeriod] = useState('');
  const [path, setPath] = useState('');
  const available = periods.find((row) => String(row.periode.id) === period);
  const prefill = path === 'LANJUT' ? eligibility.prefill_lanjut : undefined;
  return <form className={panelClass + ' space-y-4'} onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    action.run(ISCP.student, { ...topicPayload(data, path === 'BARU'), pilihan_topik: path,
      periode_akademik_id: Number(period), pengajuan_prasyarat_id: eligibility.eligible_kp_pengajuan_id },
    undefined, (result) => onOpen(result.id));
  }}>
    <h2 className="font-bold text-ink">Buat draf pengajuan</h2>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Periode akademik">
        <select className={inputClass} value={period} required onChange={(event) => { setPeriod(event.target.value); setPath(''); }}>
          <option value="">Pilih periode</option>
          {periods.map(({ periode }) => <option key={periode.id} value={periode.id}>{periode.tahun_ajaran} {periode.semester}</option>)}
        </select>
      </Field>
      <Field label="Jalur topik">
        <select className={inputClass} value={path} required disabled={!available} onChange={(event) => setPath(event.target.value)}>
          <option value="">Pilih jalur</option>
          {['BARU', 'LANJUT'].filter((value) => available?.can_create_jalur[value]).map((value) => <option key={value}>{value}</option>)}
        </select>
      </Field>
    </div>
    {path && <div key={path} className="grid gap-3 sm:grid-cols-2">
      {path === 'BARU' && themePicker(eligibility.tema_penelitian)}
      <TopicFields initial={prefill} />
    </div>}
    {path === 'LANJUT' && <p className="text-sm text-secondary">Isian awal diambil dari pengajuan KP yang telah selesai.</p>}
    <button className={primaryClass} disabled={!path || action.busy || path === 'BARU' && !eligibility.tema_penelitian.length}>Buat draf</button>
  </form>;
}

export function EditIscpForm({ detail, themes, action, adminCorrection }) {
  const editTheme = detail.pilihan_topik === 'BARU' && !adminCorrection;
  const root = ISCP.student + '/' + detail.id;
  return <form className={panelClass + ' space-y-3'} onSubmit={(event) => {
    event.preventDefault();
    const fields = topicPayload(new FormData(event.currentTarget), editTheme);
    if (adminCorrection) action.run(root + '/revisi', { aksi: 'SIMPAN', kategori: 'BERKAS', fields });
    else action.run(root, fields, { method: 'PATCH' });
  }}>
    <h3 className="font-semibold text-ink">Rincian topik</h3>
    <div className="grid gap-3 sm:grid-cols-2">
      {editTheme && themePicker(themes, detail.topik_penelitian?.tema_penelitian_id)}
      <TopicFields initial={detail.versi_topik} />
    </div>
    <button className={secondaryClass} disabled={action.busy}>Simpan topik</button>
  </form>;
}

export function AcademicIscpForm({ detail, action }) {
  const isCorrection = detail.status_pemeriksaan_akademik === 'BELUM_OK';
  const path = ISCP.student + '/' + detail.id;
  return <form className={panelClass + ' space-y-3'} onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const fields = {
      ipk_saat_pengajuan: data.get('ipk') === '' ? null : Number(data.get('ipk')),
      jumlah_sks_saat_pengajuan: data.get('sks') === '' ? null : Number(data.get('sks')),
      memiliki_nilai_de: data.get('de') === '' ? null : data.get('de') === 'true',
      daftar_mk_nilai_de: data.get('daftar').trim() || null,
    };
    if (isCorrection) action.run(path + '/revisi', { aksi: 'SIMPAN', kategori: 'NILAI', fields });
    else action.run(path, fields, { method: 'PATCH' });
  }}>
    <h3 className="font-semibold text-ink">Informasi akademik</h3>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="IPK"><input className={inputClass} name="ipk" type="number" min="0" max="4" step="0.01" defaultValue={detail.ipk_saat_pengajuan ?? ''} /></Field>
      <Field label="SKS"><input className={inputClass} name="sks" type="number" min="0" max="32767" defaultValue={detail.jumlah_sks_saat_pengajuan ?? ''} /></Field>
      <Field label="Memiliki nilai D/E"><select className={inputClass} name="de" defaultValue={detail.memiliki_nilai_de == null ? '' : String(detail.memiliki_nilai_de)}>
        <option value="">Pilih</option><option value="true">Ya</option><option value="false">Tidak</option>
      </select></Field>
      <Field label="Mata kuliah bernilai D/E"><textarea className={inputClass} name="daftar" defaultValue={detail.daftar_mk_nilai_de ?? ''} /></Field>
    </div>
    <button className={secondaryClass} disabled={action.busy}>Simpan informasi akademik</button>
  </form>;
}

export function StudentDocument({ detail, requirement, action, editable }) {
  const id = useId();
  const code = requirement.jenis_dokumen.kode_jenis;
  const doc = detail.dokumen_pengajuan.find((item) => item.persyaratan_pengajuan.id === requirement.id);
  const root = ISCP.student + '/' + detail.id + '/dokumen';
  return <article className="space-y-2 rounded-xl border border-line p-3">
    <div className="flex flex-wrap items-center justify-between gap-1">
      <h4 className="text-sm font-semibold text-ink">{requirement.jenis_dokumen.nama_jenis}</h4>
      <span className="text-xs text-secondary">{requirement.is_wajib ? 'Wajib' : 'Opsional'} / {readable(doc?.status_pemeriksaan)}</span>
    </div>
    {requirement.petunjuk && <p className="text-xs text-secondary">{requirement.petunjuk}</p>}
    {doc?.catatan_pemeriksaan && <p className="text-sm text-secondary">{doc.catatan_pemeriksaan}</p>}
    {doc && <PrivatePdf path={root + '/' + doc.id + '/file'} name={doc.dokumen.nama_file_asli} />}
    {editable && (detail.status_pengajuan !== 'ACC' || doc) && (detail.status_pengajuan === 'DRAFT' || doc?.status_pemeriksaan !== 'OK_LENGKAP') && <>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const file = new FormData(form).get('file');
        if (file?.size) action.run(root, iscpPdfPayload(file, { kode_jenis: code }), undefined, () => form.reset());
      }}>
        <div className="min-w-0 flex-1">
          <label htmlFor={id} className="text-xs text-secondary">PDF maks. {requirement.jenis_dokumen.maks_ukuran_mb} MB</label>
          <input id={id} type="file" className={inputClass} name="file" accept=".pdf,application/pdf" required />
        </div>
        <button className={secondaryClass} disabled={action.busy}>Unggah</button>
      </form>
      {(requirement.sumber_guna_ulang ?? []).map((source) => <button key={source.id} type="button" className={secondaryClass}
        disabled={action.busy} onClick={() => action.run(root, { kode_jenis: code, sumber_dokumen_pengajuan_id: source.id })}>
        Gunakan berkas KP {source.nama_file_asli}</button>)}
    </>}
  </article>;
}

export function ProposalIscpRevision({ detail, action }) {
  const proposal = detail.finalisasi?.proposal_terkini;
  if (!proposal) return null;
  return <form className={panelClass + ' space-y-3'} onSubmit={(event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get('file');
    if (file?.size) action.run(ISCP.student + '/' + detail.id + '/revisi', iscpPdfPayload(file, {
      ...topicPayload(data, false), catatan: data.get('catatan'),
      expected_dokumen_pengajuan_id: proposal.id, expected_versi_topik_id: proposal.versi_topik_id,
    }), undefined, () => form.reset());
  }}>
    <h3 className="font-semibold text-ink">Perbaikan proposal Reviewer</h3>
    <TopicFields initial={detail.versi_topik} />
    <Field label="Catatan perbaikan"><textarea name="catatan" className={inputClass} maxLength={5000} /></Field>
    <Field label="Proposal PDF baru"><input name="file" type="file" className={inputClass} accept=".pdf,application/pdf" required /></Field>
    <button className={primaryClass} disabled={action.busy}>Kirim revisi proposal</button>
  </form>;
}
