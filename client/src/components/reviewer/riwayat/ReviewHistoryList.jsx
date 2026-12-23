import { IconChevronDown } from '../../common/Icons.jsx';
import ReviewStatus from '../review-proposal/ReviewStatus.jsx';
import ReviewHistoryDetail from './ReviewHistoryDetail.jsx';
import { formatShortDate } from '../../../utils/bimbinganFormat.js';
import { applicationStatus, followUpText, stageAndType } from '../../../utils/riwayatReview.js';

const COLUMNS = '@4xl/riwayat:grid-cols-[150px_minmax(0,1fr)_190px_120px_90px_20px]';

function HistoryRow({ item, open, onToggle }) {
  const status = applicationStatus(item.status_pengajuan);
  return (
    <li className="border-b border-line last:border-0">
      <button type="button" onClick={onToggle} aria-expanded={open}
        className={`grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_20px] items-center gap-x-4 gap-y-1.5 px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${COLUMNS} ${
          open ? 'bg-brand-soft' : 'hover:bg-slate-50'}`}>
        <span className="min-w-0">
          <span className="block text-[13px] font-semibold text-ink">{item.mahasiswa.nama_lengkap}</span>
          <span className="block text-xs tabular-nums text-muted">{item.mahasiswa.nim}</span>
        </span>
        <IconChevronDown className={`size-4 text-muted transition-transform @4xl/riwayat:order-last ${open ? 'rotate-180' : ''}`} />
        <span className="col-span-2 min-w-0 @4xl/riwayat:col-span-1">
          <span className="line-clamp-2 text-[13px] text-ink @4xl/riwayat:line-clamp-1">{item.judul}</span>
          <span className="block text-xs text-muted">{stageAndType(item)}</span>
        </span>
        <span className="col-span-2 @4xl/riwayat:col-span-1">
          <ReviewStatus value={item.hasil_saya} />
          <span className="mt-1 block text-xs text-muted">{followUpText(item)}</span>
        </span>
        <span className="col-span-2 flex items-center justify-between gap-3 @4xl/riwayat:contents">
          <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-secondary">
            <span aria-hidden="true" className={`size-2 rounded-full ${status.dot}`} />{status.label}
          </span>
          <span className="text-xs whitespace-nowrap tabular-nums text-secondary">
            <span className="sr-only">Dinilai </span>{formatShortDate(item.dinilai_at)}
          </span>
        </span>
      </button>
      {open && <div className="bg-linear-to-b from-brand-soft to-white to-10%"><ReviewHistoryDetail item={item} /></div>}
    </li>
  );
}

export default function ReviewHistoryList({ items, openId, onToggle }) {
  return (
    <>
      <div aria-hidden="true"
        className={`hidden gap-x-4 border-b border-line bg-slate-50/70 px-4 py-2.5 text-xs text-muted @4xl/riwayat:grid ${COLUMNS}`}>
        <span>Mahasiswa</span><span>Proposal</span><span>Hasil Anda</span>
        <span>Status pengajuan</span><span>Dinilai</span><span />
      </div>
      <ul>
        {items.map((item) => (
          <HistoryRow key={item.pengajuan_id} item={item} open={openId === item.pengajuan_id}
            onToggle={() => onToggle(openId === item.pengajuan_id ? null : item.pengajuan_id)} />
        ))}
      </ul>
    </>
  );
}
