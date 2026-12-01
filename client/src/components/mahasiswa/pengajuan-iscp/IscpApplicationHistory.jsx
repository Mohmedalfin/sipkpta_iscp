import { useQuery } from '@tanstack/react-query';
import ContentState from '../../common/ContentState.jsx';
import ErrorBanner from '../../common/ErrorBanner.jsx';
import ModalHeader from '../../common/ModalHeader.jsx';
import {
  IconCheckCircle,
  IconClock,
  IconClose,
  IconDocumentText,
  IconExclamationCircle,
  IconSpinner,
  IconUser,
} from '../../common/Icons.jsx';
import { getIscpApplicationHistory, pengajuanIscpErrorMessage } from '../../../services/pengajuanIscp.js';

function formatTimestamp(isoString) {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    }).format(d) + ' WIB';
  } catch {
    return '-';
  }
}

/**
 * Modal Riwayat Status & Log Audit Pengajuan ISCP
 * 
 * @param {object} props
 * @param {boolean} props.open - Status modal
 * @param {number|string} props.pengajuanId - ID pengajuan ISCP
 * @param {Function} props.onClose - Handler menutup modal
 */
export default function IscpApplicationHistory({ open, pengajuanId, onClose }) {
  const query = useQuery({
    queryKey: ['iscp-history', pengajuanId],
    enabled: Boolean(open && pengajuanId),
    queryFn: ({ signal }) => getIscpApplicationHistory(pengajuanId, { signal }),
  });
  const { data: historyData, isPending: loading, isFetching } = query;
  const error = query.error ? pengajuanIscpErrorMessage(query.error, 'Gagal memuat riwayat status.') : '';
  const retry = () => query.refetch({ cancelRefetch: false });

  if (!open) return null;

  const events = historyData?.riwayat_status || [];
  const assignments = historyData?.penugasan_dosen || [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="iscp-history-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        aria-hidden="true"
      />

      {/* Modal Card */}
      <div className="relative w-full max-w-lg max-h-[85vh] rounded-[22px] bg-white shadow-2xl overflow-hidden flex flex-col transition-all">
        <ModalHeader
          title="Riwayat Status & Catatan Reviewer"
          titleId="iscp-history-title"
          subtitle={`Audit Trail Pengajuan ISCP #${pengajuanId}`}
          onClose={onClose}
        />

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {query.isRefetchError && <ErrorBanner title="Gagal Menyegarkan Riwayat" message={error} onRetry={retry} retrying={isFetching} />}
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2 text-secondary text-xs">
              <IconSpinner className="size-6 animate-spin text-brand" />
              <span>Memuat data riwayat...</span>
            </div>
          ) : query.isLoadingError ? (
            <div className="py-6"><ContentState error title="Gagal Memuat Riwayat" description={error} onAction={retry} busy={isFetching} /></div>
          ) : (
            <>
              {/* Seksi A: Hasil Penilaian Reviewer */}
              {assignments.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-ink uppercase tracking-wider mb-2.5">
                    Hasil Penilaian Reviewer
                  </h4>
                  <div className="space-y-2.5">
                    {assignments.map((item) => {
                      const reviews = item.review_proposal?.riwayat_review || [];
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl border border-line bg-subtle/30 p-3 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-ink">
                              {item.dosen?.nama_lengkap || 'Dosen Reviewer'}
                            </span>
                            <span className="text-[11px] text-muted capitalize">
                              {item.jenis_penugasan?.toLowerCase()}
                            </span>
                          </div>

                          {reviews.length === 0 ? (
                            <p className="text-[11px] text-muted italic">
                              Belum memberikan lembar penilaian.
                            </p>
                          ) : (
                            reviews.map((rev) => (
                              <div
                                key={rev.id}
                                className="rounded-lg border border-line bg-white p-2.5 space-y-1"
                              >
                                <div className="flex items-center justify-between">
                                  <span
                                    className={`inline-flex items-center gap-1 font-bold ${
                                      rev.hasil_review === 'LAYAK'
                                        ? 'text-emerald-700'
                                        : 'text-amber-700'
                                    }`}
                                  >
                                    {rev.hasil_review === 'LAYAK' ? (
                                      <IconCheckCircle className="size-3.5" />
                                    ) : (
                                      <IconExclamationCircle className="size-3.5" />
                                    )}
                                    {rev.hasil_review === 'LAYAK'
                                      ? 'Proposal Layak'
                                      : 'Perlu Revisi'}
                                  </span>
                                  <span className="text-[10px] text-muted">
                                    {formatTimestamp(rev.reviewed_at)}
                                  </span>
                                </div>
                                {rev.catatan_reviewer && (
                                  <p className="text-[11px] text-secondary leading-relaxed">
                                    {rev.catatan_reviewer}
                                  </p>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Seksi B: Timeline Riwayat Status */}
              <div>
                <h4 className="text-xs font-bold text-ink uppercase tracking-wider mb-2.5">
                  Linimasa Perubahan Status
                </h4>
                {events.length === 0 ? (
                  <div className="py-6"><ContentState title="Belum Ada Perubahan Status" description="Riwayat perubahan pengajuan akan muncul di sini." /></div>
                ) : (
                  <ol className="relative border-l border-line ml-2 space-y-3.5">
                    {events.map((event) => (
                      <li key={event.id} className="ml-4">
                        <div className="absolute -left-1.5 mt-1 size-3 rounded-full border border-white bg-brand" />
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="text-xs font-bold text-ink">
                            {event.jenis_status}: {event.status_sesudah}
                          </span>
                          <span className="text-[10px] text-muted">
                            {formatTimestamp(event.created_at)}
                          </span>
                        </div>
                        {event.catatan && (
                          <p className="mt-0.5 text-xs text-secondary leading-relaxed">
                            {event.catatan}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
