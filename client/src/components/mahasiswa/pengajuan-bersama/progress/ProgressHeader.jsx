import applicationIllustration from '../../../../assets/enterprise-search-hero.webp';
import {
  IconAcademicCap, IconArrowUpTray, IconBriefcase, IconCalendarClock,
} from '../../../common/Icons.jsx';
import { formatDateTime } from '../../../../utils/bimbinganFormat.js';

/**
 * Kartu ringkasan pengajuan: pembimbing atau status di kiri, judul dan objek di kanan.
 *
 * @param {object} props
 * @param {string} props.ariaLabel
 * @param {string} props.eyebrow Label kecil di atas judul kartu.
 * @param {{label: string, badgeClass?: string, desc?: string}} props.statusConfig
 * @param {string} [props.tag] Penanda tambahan, mis. "Perpanjangan".
 * @param {string} [props.route] Jalur topik (LANJUT/BARU).
 * @param {string} props.heading Nama pembimbing, atau label status bila belum ada.
 * @param {number|string} props.number
 * @param {string} [props.submittedAt]
 * @param {{label: string, title: string, object?: string}} props.topic
 * @param {Function} [props.onRevisionClick] Tombol revisi proposal tampil bila diberikan.
 * @param {import('react').ReactNode} [props.actions] Tombol/tautan tambahan di baris aksi.
 */
export default function ProgressHeader({
  ariaLabel, eyebrow, statusConfig, route, heading, number, submittedAt, topic, onRevisionClick, actions, tag,
}) {
  return (
    <section
      aria-label={ariaLabel}
      className="group relative mt-3 sm:mt-4 overflow-visible rounded-xl border border-line bg-white p-4 sm:p-5 shadow-2xs transition-colors duration-150 hover:border-slate-300"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-1">
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">{eyebrow}</span>
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.2 text-[10px] font-semibold ${
                  statusConfig.badgeClass || 'border-line bg-subtle text-secondary'
                }`}
              >
                {statusConfig.label}
              </span>
              {tag && (
                <span className="inline-flex items-center rounded-full border border-indigo-200/80 bg-indigo-50/70 px-2 py-0.2 text-[10px] font-semibold text-indigo-800">
                  {tag}
                </span>
              )}
              {route && (
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.2 text-[10px] font-medium text-secondary">
                  Jalur {route}
                </span>
              )}
            </div>

            <h2 className="mt-0.5 text-base sm:text-lg font-bold text-ink truncate" title={heading}>
              {heading}
            </h2>

            <p className="mt-0.5 text-xs text-secondary leading-relaxed line-clamp-1 empty:hidden">
              {statusConfig.desc}
            </p>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-secondary">
              <span className="flex items-center gap-1.5">
                <IconBriefcase className="size-3.5 text-muted shrink-0" />
                Nomor Pengajuan: <code className="font-mono text-ink font-semibold">#{number}</code>
              </span>
              {submittedAt && (
                <span className="flex items-center gap-1.5">
                  <IconCalendarClock className="size-3.5 text-muted shrink-0" />
                  Diajukan: {formatDateTime(submittedAt)}
                </span>
              )}
            </div>

            {(onRevisionClick || actions) && (
              <div className={actions ? 'mt-2.5 flex flex-wrap items-center gap-2' : 'mt-2.5'}>
                {onRevisionClick && (
                  <button
                    type="button"
                    onClick={onRevisionClick}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-amber-600 focus:outline-hidden"
                  >
                    <IconArrowUpTray className="size-3.5" />
                    Unggah Revisi Proposal
                  </button>
                )}
                {actions}
              </div>
            )}
          </div>
        </div>

        <div className="relative w-full lg:max-w-md rounded-xl border border-slate-900/[0.06] bg-slate-50/75 p-3.5 sm:p-4 text-xs transition-colors group-hover:bg-slate-50">
          <div className="pr-14 sm:pr-16 md:pr-20">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted flex items-center gap-1">
              <IconAcademicCap className="size-3 text-muted shrink-0" />
              <span>{topic.label}</span>
            </p>
            <p className="mt-1 font-semibold text-ink leading-relaxed line-clamp-2" title={topic.title}>
              &ldquo;{topic.title}&rdquo;
            </p>
            {topic.object && (
              <p className="mt-1 text-[11px] text-muted flex items-center gap-1 truncate" title={topic.object}>
                <IconBriefcase className="size-3 shrink-0" />
                <span>{topic.object}</span>
              </p>
            )}
          </div>

          <div className="absolute -top-4 -right-2 sm:-top-5 sm:-right-3 md:-top-6 md:-right-3.5 pointer-events-none select-none z-10">
            <img
              src={applicationIllustration}
              alt=""
              aria-hidden="true"
              width="2048"
              height="1248"
              decoding="async"
              className="w-16 sm:w-20 md:w-24 object-contain drop-shadow-xs motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:-translate-y-1"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
