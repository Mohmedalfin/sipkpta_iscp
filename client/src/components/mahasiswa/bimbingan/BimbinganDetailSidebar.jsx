import {
  IconArrowDownTray, IconCalendar, IconDocumentText, IconMapPin, IconPaperClip, IconSpinner, IconSquaresStack, IconUser,
} from '../../common/Icons.jsx';
import { formatFileSize } from '../../../utils/bimbinganFormat.js';
import { DetailCard } from '../../common/BimbinganDetailParts.jsx';

function InfoRow({ icon: Icon, label, children, hint }) {
  return (
    <div className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
      <Icon className="size-4.5 shrink-0 text-secondary" />
      <div className="min-w-0">
        <dt className="text-[11px] text-muted">{label}</dt>
        <dd className="text-sm font-medium leading-snug text-ink wrap-break-word">{children}</dd>
        {hint && <dd className="text-[11px] tabular-nums text-muted">{hint}</dd>}
      </div>
    </div>
  );
}

export function BimbinganSessionInfo({ mode, dateLabel, version, supervisorName, supervisorCode }) {
  return (
    <DetailCard icon={IconSquaresStack} title="Informasi sesi">
      <dl className="mt-3 divide-y divide-line">
        <InfoRow icon={IconMapPin} label="Pelaksanaan">{mode}</InfoRow>
        <InfoRow icon={IconCalendar} label={dateLabel.label}>{dateLabel.value}</InfoRow>
        <InfoRow icon={IconDocumentText} label="Versi terakhir">Kirim ke-{version}</InfoRow>
        <InfoRow icon={IconUser} label="Dosen pembimbing" hint={supervisorCode}>{supervisorName}</InfoRow>
      </dl>
    </DetailCard>
  );
}

export function BimbinganAttachmentList({ files, downloadingId, onDownload }) {
  return (
    <DetailCard icon={IconPaperClip} title="Lampiran terkini" meta={files.length > 0 ? `${files.length} berkas` : null}>
      {files.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-line px-3 py-4 text-center text-xs text-muted">
          Tidak ada lampiran pada pengiriman ini.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {files.map((file) => (
            <li key={file.id} className="flex items-center gap-2.5 rounded-lg border border-line bg-subtle/40 p-2">
              <IconDocumentText className="ml-1 size-4.5 shrink-0 text-secondary" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-ink" title={file.nama_file_asli}>{file.nama_file_asli}</p>
                <p className="text-[11px] tabular-nums text-muted">{formatFileSize(file.ukuran_bytes)} · PDF</p>
              </div>
              <button type="button" onClick={() => onDownload(file)} disabled={downloadingId === file.id}
                aria-label={`Unduh berkas ${file.nama_file_asli}`} title={`Unduh berkas ${file.nama_file_asli}`}
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg border border-line bg-white text-secondary
                  hover:text-ink disabled:cursor-not-allowed disabled:opacity-50">
                {downloadingId === file.id ? <IconSpinner className="size-3.5 animate-spin" /> : <IconArrowDownTray className="size-3.5" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </DetailCard>
  );
}
