import ExtensionSection from './ExtensionSection.jsx';
import { formatDateTime } from '../../../utils/bimbinganFormat.js';

/** Riwayat perubahan status pengajuan perpanjangan (terbaru di atas). */
export default function ExtensionStatusHistory({ history = [] }) {
  return (
    <ExtensionSection title="Riwayat Status">
      {history.length === 0 ? <p className="text-xs text-muted">Belum ada riwayat.</p> : (
        <ul className="space-y-2">
          {history.map((item) => (
            <li key={item.id} className="text-xs">
              <p className="font-semibold text-ink">{item.status_sebelum ? `${item.status_sebelum} → ` : ''}{item.status_sesudah}</p>
              <p className="text-[11px] text-muted">{formatDateTime(item.created_at)}</p>
              {item.catatan && <p className="text-[11px] text-secondary">{item.catatan}</p>}
            </li>
          ))}
        </ul>
      )}
    </ExtensionSection>
  );
}
