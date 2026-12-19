import { IconEdit, IconUsers } from '../../common/Icons.jsx';
import ProgressBar from '../../common/ProgressBar.jsx';
import { PanelHeading, PanelLink, PanelMessage, panelClass } from './dashboardUi.jsx';

const unavailable = (loading) => loading ? 'Memuat data…' : 'Data belum dapat ditampilkan.';

/** Beban reviewer: hanya jumlah penugasan aktif (tidak ada batas kuota), dibandingkan antar dosen dengan penanda rata-rata. */
export function ReviewerLoadPanel({ load, loading }) {
  return (
    <section className={panelClass} aria-label="Beban reviewer">
      <PanelHeading icon={IconUsers}>Beban reviewer</PanelHeading>
      {!load ? <PanelMessage>{unavailable(loading)}</PanelMessage> : <>
        <p className="mt-1 text-xs text-muted">Jumlah penugasan aktif periode ini. Tidak ada batas kuota.</p>
        {load.rows.length ? <ul className="mt-2 divide-y divide-line">
          {load.rows.map((row) => (
            <li key={row.id} className="py-2 first:pt-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-sm text-ink">{row.nama}</span>
                <span className="text-sm font-semibold tabular-nums text-ink">{row.jumlah} <span className="text-xs font-normal text-muted">penugasan</span></span>
              </div>
              <div className="relative mt-1.5">
                <ProgressBar value={row.jumlah} max={Math.max(load.max, 1)} label={`Penugasan aktif ${row.nama}`}
                  valueText={`${row.jumlah} penugasan aktif`} className="h-1.5" />
                <span aria-hidden="true" className="absolute -top-1 h-3.5 w-px bg-slate-400"
                  style={{ left: `${Math.min(load.average / Math.max(load.max, 1), 1) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul> : <PanelMessage>Belum ada dosen reviewer aktif.</PanelMessage>}
        <p className="mt-2 flex items-center gap-1.5 text-xs text-secondary">
          <span aria-hidden="true" className="h-3.5 w-px bg-slate-400" />Rata-rata {String(load.average).replace('.', ',')} penugasan per dosen
        </p>
      </>}
      <PanelLink to="/kaprodi/penugasan-reviewer/beban">Lihat semua beban</PanelLink>
    </section>
  );
}

function SlotBar({ used, limit, name }) {
  const full = used >= limit;
  return (
    <div role="img" aria-label={`${name}: ${used} dari ${limit} slot terpakai`} className="mt-1.5 flex gap-1">
      {Array.from({ length: limit }, (_, index) => (
        <span key={index} className={`h-2 min-w-0 flex-1 rounded-sm ${index < used ? (full ? 'bg-amber-500' : 'bg-brand') : 'bg-subtle'}`} />
      ))}
    </div>
  );
}

function QuotaDonut({ percent }) {
  return (
    <div role="img" aria-label={`${percent}% kuota terisi`} className="grid size-16 shrink-0 place-items-center rounded-full"
      style={{ background: `conic-gradient(var(--color-brand) 0 ${percent}%, var(--color-subtle) 0)` }}>
      <div className="grid size-11 place-items-center rounded-full bg-white text-sm font-bold tabular-nums text-ink">{percent}%</div>
    </div>
  );
}

/** Kuota pembimbing: kapasitas terhadap batas yang ditetapkan Kaprodi, dengan ringkasan donut dan slot per dosen. */
export function SupervisorQuotaPanel({ quota, loading }) {
  return (
    <section className={panelClass} aria-label="Kuota pembimbing">
      <PanelHeading icon={IconUsers}>Kuota pembimbing</PanelHeading>
      {!quota ? <PanelMessage>{unavailable(loading)}</PanelMessage> : !quota.capacity
        ? <PanelMessage>Belum ada batas kuota yang diatur untuk periode ini.</PanelMessage> : <>
          <div className="mt-3 flex items-center gap-4">
            <QuotaDonut percent={quota.percent} />
            <div>
              <p className="text-sm font-semibold tabular-nums text-ink">{quota.used} dari {quota.capacity} kuota terisi</p>
              <p className="text-xs text-muted">{quota.free} slot tersedia · {quota.full} dosen penuh</p>
            </div>
          </div>
          <ul className="mt-3 divide-y divide-line border-t border-line pt-1">
            {quota.rows.map((row) => {
              const full = row.terpakai >= row.batas;
              return (
                <li key={row.id} className="py-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm text-ink">{row.nama}</span>
                    <span className={`text-xs tabular-nums ${full ? 'font-semibold text-amber-700' : 'text-secondary'}`}>
                      {row.terpakai}/{row.batas} · {full ? 'Penuh' : `Sisa ${row.batas - row.terpakai}`}
                    </span>
                  </div>
                  <SlotBar used={Math.min(row.terpakai, row.batas)} limit={row.batas} name={row.nama} />
                </li>
              );
            })}
          </ul>
        </>}
      <PanelLink to="/kaprodi/manajemen-pembimbing/kuota">Lihat semua kuota</PanelLink>
    </section>
  );
}

const EXTENSION_SEGMENTS = [
  { key: 'periksa', label: 'Perlu diperiksa', swatch: 'bg-amber-500' },
  { key: 'menunggu', label: 'Menunggu reviewer', swatch: 'bg-slate-400' },
  { key: 'siap', label: 'Siap ACC', swatch: 'bg-emerald-500' },
];

function ExtensionBar({ stage }) {
  const { extension } = stage;
  const total = extension ? extension.periksa + extension.menunggu + extension.siap : 0;
  const text = EXTENSION_SEGMENTS.map(({ key, label }) => `${label} ${extension?.[key] ?? 0}`).join(', ');
  return (
    <li className="py-2.5 first:pt-0">
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-semibold text-ink">{stage.code}</span>
        <span className="tabular-nums text-secondary">{extension ? `${total} permohonan` : 'Data belum tersedia'}</span>
      </div>
      <div role="img" aria-label={`Perpanjangan ${stage.code}: ${text}`} className="mt-1.5 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-subtle">
        {total > 0 && EXTENSION_SEGMENTS.filter(({ key }) => extension[key] > 0).map(({ key, swatch }) => (
          <span key={key} className={swatch} style={{ width: `${(extension[key] / total) * 100}%` }} />
        ))}
      </div>
    </li>
  );
}

/** Perpanjangan: komposisi status permohonan per tahap sebagai bar bertumpuk. */
export function ExtensionStatusPanel({ stages }) {
  const totals = EXTENSION_SEGMENTS.map(({ key, label, swatch }) => ({ key, label, swatch,
    value: stages.reduce((sum, { extension }) => sum + (extension?.[key] ?? 0), 0) }));
  return (
    <section className={panelClass} aria-label="Status perpanjangan">
      <PanelHeading icon={IconEdit}>Perpanjangan</PanelHeading>
      <ul className="mt-3 divide-y divide-line">{stages.map((stage) => <ExtensionBar key={stage.code} stage={stage} />)}</ul>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-secondary">
        {totals.map(({ key, label, swatch, value }) => (
          <li key={key} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-2 rounded-sm ${swatch}`} />{label} <b className="font-semibold text-ink">{value}</b>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted">Semester berikutnya · keputusan di tangan Kaprodi</p>
      <PanelLink to="/kaprodi/perpanjangan">Buka perpanjangan</PanelLink>
    </section>
  );
}
