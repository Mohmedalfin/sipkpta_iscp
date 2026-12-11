import { IconExclamationCircle, IconInformationCircle } from '../../common/Icons.jsx';

/** Catatan Kaprodi: perbaikan berkas dan keputusan akhir. */
export default function ExtensionNotes({ detail }) {
  const decided = ['ACC', 'TIDAK_ACC'].includes(detail.status_pengajuan);
  const notes = [
    detail.status_pemeriksaan_berkas === 'BELUM_OK' && detail.catatan_pemeriksaan_berkas && {
      key: 'berkas', tone: 'warning', title: 'Catatan perbaikan berkas', text: detail.catatan_pemeriksaan_berkas },
    decided && detail.catatan_keputusan && {
      key: 'keputusan', tone: detail.status_pengajuan === 'ACC' ? 'info' : 'danger',
      title: 'Catatan keputusan Kaprodi', text: detail.catatan_keputusan },
  ].filter(Boolean);

  return notes.map(({ key, tone, title, text }) => (
    <div key={key} role={tone === 'info' ? 'status' : 'alert'}
      className={`flex items-start gap-2 rounded-xl border p-4 text-xs ${tone === 'warning'
        ? 'border-amber-200 bg-amber-50 text-amber-900' : tone === 'danger'
          ? 'border-rose-200 bg-rose-50 text-rose-900' : 'border-blue-200 bg-brand-soft text-blue-900'}`}>
      {tone === 'info' ? <IconInformationCircle className="mt-0.5 size-4 shrink-0" /> :
        <IconExclamationCircle className="mt-0.5 size-4 shrink-0" />}
      <div><p className="font-semibold">{title}</p><p className="mt-0.5 whitespace-pre-line">{text}</p></div>
    </div>
  ));
}
