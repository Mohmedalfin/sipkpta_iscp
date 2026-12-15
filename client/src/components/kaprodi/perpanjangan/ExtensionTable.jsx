import { getAssignmentInitials } from '../assignmentDisplay.js';
import TableSkeletonRows from '../../common/TableSkeletonRows.jsx';
import TableEmptyState, { TableErrorState } from '../../common/TableEmptyState.jsx';
import { IconAcademicCap, IconBriefcase, IconCube, IconDocumentSearch } from '../../common/Icons.jsx';
import AdminPagination from '../../admin-prodi/shared/AdminPagination.jsx';
import { canApproveExtension } from '../../../services/kaprodiPerpanjangan.js';
import { prefetchOnIntent } from '../../../utils/detailQuery.js';
import { reviewState, topicLabel } from '../../../utils/kaprodiPerpanjangan.js';

const COLUMN_COUNT = 7;
const STAGE_ICONS = { KP: IconBriefcase, ISCP: IconCube, TA: IconAcademicCap };

const BADGE = 'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap';
const FILE_BADGES = {
  OK_LENGKAP: { label: 'Berkas Lengkap', style: 'border-emerald-200/80 bg-emerald-50/80 text-emerald-800', dot: 'bg-emerald-500' },
  BELUM_OK: { label: 'Perlu Perbaikan', style: 'border-rose-200/80 bg-rose-50/80 text-rose-700', dot: 'bg-rose-500' },
  BELUM_DIPERIKSA: { label: 'Belum Diperiksa', style: 'border-blue-200/80 bg-blue-50/80 text-blue-700', dot: 'bg-blue-500' },
};
const REVIEW_BADGES = {
  TANPA: 'border-line bg-subtle text-secondary',
  BELUM: 'border-line bg-subtle text-secondary',
  DALAM: 'border-amber-200 bg-amber-50 text-amber-800',
  LAYAK: 'border-emerald-200 bg-emerald-50 text-emerald-800',
};

const formatDate = (iso) => {
  const date = iso ? new Date(iso) : null;
  return date && !Number.isNaN(date.getTime())
    ? new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(date) : '';
};

function FileBadge({ status }) {
  const { label, style, dot } = FILE_BADGES[status] ?? FILE_BADGES.BELUM_DIPERIKSA;
  return <span className={`${BADGE} ${style}`}><span className={`size-1.5 rounded-full shrink-0 ${dot}`} />{label}</span>;
}

function ReviewCell({ row }) {
  const state = reviewState(row);
  return (
    <>
      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${REVIEW_BADGES[state.key]}`}>
        {state.label}
      </span>
      {state.key === 'DALAM' && <p className="mt-1 text-[11px] text-secondary">{row.review.layak} dari {row.review.total} menyatakan layak</p>}
      {row.siap_acc && <p className="mt-1 text-[11px] font-semibold text-emerald-700">Siap ACC</p>}
    </>
  );
}

function ActionButton({ row, onOpen, intent }) {
  const ready = canApproveExtension(row);
  return (
    <button type="button" onClick={() => onOpen(row)} {...intent}
      title={ready ? 'Tinjau berkas dan putuskan' : row.alasan_belum_siap || 'Periksa berkas perpanjangan'}
      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
        ready ? 'bg-brand text-white shadow-xs hover:bg-brand-hover'
          : 'border border-slate-900/[0.12] bg-white/90 text-secondary shadow-none hover:bg-white hover:text-ink'}`}>
      <IconDocumentSearch className="size-3" />
      <span>{ready ? 'Tinjau & Putuskan' : 'Periksa'}</span>
    </button>
  );
}

/** Tabel antrean perpanjangan Kaprodi; hanya baris `siap_acc` yang dapat dicentang untuk ACC massal. */
export default function ExtensionTable({
  items = [], loading = false, error = '', onRetry,
  pagination, onPageChange,
  selectedIds = [], onToggleSelect, onToggleSelectAll,
  onOpen, onPrefetch, onResetFilter, hasActiveFilter = false, stage = 'KP',
}) {
  const StageIcon = STAGE_ICONS[stage] ?? IconBriefcase;
  const selectable = items.filter(canApproveExtension);
  const allSelected = selectable.length > 0 && selectable.every((row) => selectedIds.includes(row.id));
  const someSelected = !allSelected && selectable.some((row) => selectedIds.includes(row.id));

  return (
    <div className="rounded-[18px] border border-slate-900/[0.08] bg-white/75 backdrop-blur-sm shadow-none overflow-hidden flex flex-col relative z-0">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-900/[0.08] bg-slate-50/70 text-secondary uppercase text-[10px] font-bold tracking-wider">
              <th scope="col" className="w-10 px-4 py-3.5 text-center">
                <input type="checkbox" aria-label="Pilih semua yang siap ACC di halaman ini" checked={allSelected}
                  ref={(el) => { if (el) el.indeterminate = someSelected; }} onChange={onToggleSelectAll}
                  disabled={loading || selectable.length === 0}
                  className="rounded border-slate-900/20 text-brand focus:ring-brand/30 size-3.5 cursor-pointer disabled:cursor-not-allowed" />
              </th>
              <th scope="col" className="px-4 py-3.5 min-w-[200px]">Mahasiswa</th>
              <th scope="col" className="px-4 py-3.5 min-w-[260px]">Judul Topik & Periode</th>
              <th scope="col" className="px-4 py-3.5 min-w-[130px] whitespace-nowrap">Jalur</th>
              <th scope="col" className="px-4 py-3.5 min-w-[130px] whitespace-nowrap">Status Berkas</th>
              <th scope="col" className="px-4 py-3.5 min-w-[130px] whitespace-nowrap">Status Review</th>
              <th scope="col" className="px-4 py-3.5 min-w-[130px] text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-900/[0.05] text-ink">
            {loading ? <TableSkeletonRows columns={COLUMN_COUNT} />
              : error ? <TableErrorState colSpan={COLUMN_COUNT} title="Gagal Memuat Antrean Perpanjangan" error={error} onRetry={onRetry} />
              : items.length === 0 ? (
                <TableEmptyState colSpan={COLUMN_COUNT} hasActiveFilter={hasActiveFilter} onResetFilter={onResetFilter}
                  icon={<StageIcon className="size-6 text-muted" />}
                  title={`Belum ada permohonan perpanjangan ${stage}`}
                  filteredTitle="Tidak ada permohonan yang cocok"
                  description={`Belum ada mahasiswa yang mengajukan perpanjangan ${stage} pada periode ini.`}
                  filteredDescription="Coba sesuaikan kata kunci pencarian atau ubah filter yang diterapkan." />
              ) : items.map((row) => {
                const ready = canApproveExtension(row);
                const selected = selectedIds.includes(row.id);
                const name = row.mahasiswa?.nama_lengkap || '-';
                const title = row.versi_topik?.judul_penelitian || 'Judul belum diisi';
                const period = row.periode_akademik ? `${row.periode_akademik.tahun_ajaran} (${row.periode_akademik.semester})` : '';
                const sent = formatDate(row.diajukan_at);
                return (
                  <tr key={row.id} className={`transition-colors duration-150 hover:bg-white/90 ${selected ? 'bg-brand/[0.04]' : ''}`}>
                    <td className="px-4 py-3.5 text-center">
                      <input type="checkbox" aria-label={`Pilih perpanjangan ${name}`} checked={selected} disabled={!ready}
                        title={ready ? undefined : row.alasan_belum_siap || 'Belum memenuhi syarat ACC'}
                        onChange={() => onToggleSelect(row.id)}
                        className="rounded border-slate-900/20 text-brand focus:ring-brand/30 size-3.5 cursor-pointer disabled:cursor-not-allowed" />
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="size-8 rounded-full bg-slate-100 border border-slate-900/[0.08] flex items-center justify-center text-xs font-bold text-slate-700 shrink-0">
                          {getAssignmentInitials(name)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-ink leading-tight truncate">{name}</p>
                          <p className="text-[11px] text-muted font-mono mt-0.5">{row.mahasiswa?.nim || '-'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-ink leading-snug line-clamp-2" title={title}>{title}</p>
                      <div className="mt-1 flex items-center gap-2 text-[11px] text-muted">
                        {period && <span>{period}</span>}
                        {period && sent && <span>•</span>}
                        {sent && <span>Kirim: {sent}</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="inline-flex rounded-full border border-line bg-subtle px-2.5 py-0.5 text-[11px] font-semibold text-secondary">
                        {topicLabel(row.pilihan_topik)}
                      </span>
                      <p className="mt-1 text-[11px] text-muted">Perpanjangan ke-{row.nomor_perpanjangan}</p>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap"><FileBadge status={row.status_pemeriksaan_berkas} /></td>
                    <td className="px-4 py-3.5 whitespace-nowrap"><ReviewCell row={row} /></td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <ActionButton row={row} onOpen={onOpen} intent={prefetchOnIntent(() => onPrefetch?.(row.id))} />
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
      {!loading && items.length > 0 && (
        <div className="px-4 py-2 border-t border-slate-900/[0.06] bg-slate-50/50">
          <AdminPagination pagination={pagination} onPageChange={onPageChange} loading={loading} unit="pengajuan" />
        </div>
      )}
    </div>
  );
}
