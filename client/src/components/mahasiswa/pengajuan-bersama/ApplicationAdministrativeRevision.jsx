import { useEffect, useId, useRef, useState } from 'react';
import { useToast } from '../../../context/ToastContext.jsx';
import {
  academicRevisionPayload, academicRevisionValues, changedFields, revisionDocuments,
  revisionTopicValues, submitAdministrativeRevision, validateRevisionPdf,
} from '../../../utils/administrativeRevision.js';
import { CorrectionHeading, CorrectionSubmit } from '../../common/CorrectionUi.jsx';
import { IconClipboardCheck, IconClock } from '../../common/Icons.jsx';
import { AdministrativeAcademicFields, AdministrativeDocumentFields } from './AdministrativeRevisionFields.jsx';

const REVISION_REQUIRED = 'BELUM_OK';

export default function ApplicationAdministrativeRevision({ stage, detail, requirements, api, errorMessage, onRefresh }) {
  const toast = useToast();
  const heading = useId();
  const instructions = useId();
  const [academic, setAcademic] = useState(() => academicRevisionValues(detail));
  const [topic, setTopic] = useState(() => revisionTopicValues(detail.versi_topik));
  const [files, setFiles] = useState({});
  const [fileErrors, setFileErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState([]);
  const progress = useRef({ uploaded: new Map(), saved: {}, sent: new Set() });
  const isSending = useRef(false);
  const statusBerkas = detail.status_pemeriksaan_berkas;
  const statusNilai = detail.status_pemeriksaan_akademik;
  const previousStatus = useRef({ BERKAS: statusBerkas, NILAI: statusNilai });

  useEffect(() => {
    const statuses = { BERKAS: statusBerkas, NILAI: statusNilai };
    const reopened = Object.keys(statuses).filter((category) =>
      statuses[category] === REVISION_REQUIRED && previousStatus.current[category] !== REVISION_REQUIRED);
    previousStatus.current = statuses;
    if (!reopened.length) return;
    for (const category of reopened) {
      progress.current.sent.delete(category);
      delete progress.current.saved[category];
    }
    if (reopened.includes('BERKAS')) {
      progress.current.uploaded.clear();
      setFiles({});
      setFileErrors({});
      setTopic(revisionTopicValues(detail.versi_topik));
    }
    if (reopened.includes('NILAI')) setAcademic(academicRevisionValues(detail));
    setSent((current) => current.filter((category) => !reopened.includes(category)));
    setFailure('');
  }, [detail, statusBerkas, statusNilai]);

  const isSubmitted = detail.status_pengajuan === 'DIAJUKAN';
  const mayCorrectDocuments = isSubmitted || (stage !== 'KP' && detail.status_pengajuan === 'ACC' &&
    !detail.finalisasi?.pembimbing && !['SELESAI', 'DITUTUP'].includes(detail.status_pengerjaan));
  const openBerkas = mayCorrectDocuments && statusBerkas === REVISION_REQUIRED && !sent.includes('BERKAS');
  const openNilai = isSubmitted && statusNilai === REVISION_REQUIRED && !sent.includes('NILAI');
  const pendingReview = (status) => ['BELUM_OK', 'BELUM_DIPERIKSA'].includes(status);
  const isWaiting = !openBerkas && !openNilai && mayCorrectDocuments &&
    ((sent.includes('BERKAS') && pendingReview(statusBerkas)) || (sent.includes('NILAI') && pendingReview(statusNilai)));
  if ((detail.jenis_pengajuan && detail.jenis_pengajuan !== 'REGULER') || (!openBerkas && !openNilai && !isWaiting)) return null;

  const rows = openBerkas ? revisionDocuments(detail, requirements ?? detail.persyaratan ?? [], stage) : [];
  const fileEntries = rows.filter((row) => files[row.code]).map((row) => [row.code, files[row.code]]);
  const academicPayload = academicRevisionPayload(academic, stage);
  const topicPayload = Object.fromEntries(Object.entries(topic).map(([key, value]) => [key, value.trim()]));
  const initialTopic = revisionTopicValues(detail.versi_topik);
  const hasTopicChanges = stage === 'KP' && Object.keys(changedFields(topicPayload, initialTopic)).length > 0;
  const fields = {
    BERKAS: stage === 'KP' ? changedFields(topicPayload, { ...initialTopic, ...progress.current.saved.BERKAS }) : {},
    NILAI: changedFields(academicPayload, { ...detail, ...progress.current.saved.NILAI }),
  };
  const pendingDocuments = openBerkas && (
    rows.some((row) => fileErrors[row.code]) ? 'Pilih berkas PDF yang valid.'
      : rows.some((row) => row.needsReplacement && !files[row.code]) ? 'Ganti atau unggah berkas yang ditandai.'
      : hasTopicChanges && Object.values(topicPayload).some((value) => !value) ? 'Lengkapi data usulan KP.'
      : !fileEntries.length && !Object.keys(fields.BERKAS).length && !progress.current.saved.BERKAS
        ? 'Perbaiki berkas atau data usulan sesuai catatan Admin Prodi.' : ''
  );
  const pendingAcademic = openNilai && (
    !academicPayload ? 'Lengkapi data akademik dengan benar.'
      : !Object.keys(fields.NILAI).length && !progress.current.saved.NILAI ? 'Perbarui data akademik.' : ''
  );
  const pending = [pendingDocuments, pendingAcademic].filter(Boolean);

  function selectFile(row, file) {
    const error = validateRevisionPdf(file, row.maxMb);
    setFileErrors((current) => ({ ...current, [row.code]: error }));
    setFiles((current) => ({ ...current, [row.code]: error ? null : file }));
    setFailure('');
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.length || isSending.current) return;
    const categories = [openBerkas && 'BERKAS', openNilai && 'NILAI'].filter(Boolean);
    if (!categories.length) return;
    isSending.current = true;
    setBusy(true);
    setFailure('');
    try {
      await submitAdministrativeRevision({ id: detail.id, fileEntries, fields, categories, api, progress: progress.current });
      toast.success('Perbaikan berhasil dikirim ke Admin Prodi.');
    } catch (error) {
      setFailure(errorMessage(error, 'Perbaikan belum dapat dikirim. Coba lagi.'));
    } finally {
      if (progress.current.sent.size) setSent([...progress.current.sent]);
      try {
        await onRefresh();
      } finally {
        isSending.current = false;
        setBusy(false);
      }
    }
  }

  // Ruang gulir di akhir halaman menjaga tombol kirim di atas widget Bantuan Admin Prodi.
  return (
    <form aria-labelledby={heading} onSubmit={submit}
      className={`overflow-hidden rounded-xl border border-line bg-white shadow-2xs ${isWaiting ? '' : 'mb-20'}`}>
      <CorrectionHeading icon={IconClipboardCheck} id={heading} title="Perbaikan administrasi"
        description={isWaiting ? undefined : 'Ikuti catatan Admin Prodi pada bagian yang perlu diperbaiki.'}
        badge={<span className={isWaiting
          ? 'rounded-md bg-white px-2 py-1 text-xs font-medium text-brand-pressed'
          : 'rounded-md bg-amber-100 px-2 py-1 text-xs font-medium text-amber-900'}>
          {isWaiting ? 'Menunggu pemeriksaan ulang' : 'Perlu perbaikan'}
        </span>} />
      {isWaiting ? (
        <p role="status" className="flex items-start gap-2 px-4 py-4 text-sm text-secondary sm:px-6">
          <IconClock className="mt-0.5 size-4 shrink-0 text-brand" />
          Perbaikan sudah dikirim. Admin Prodi akan memeriksa kembali pengajuan Anda.
        </p>
      ) : (
        <>
          {openBerkas && <AdministrativeDocumentFields note={detail.catatan_pemeriksaan_berkas} documents={rows}
            files={files} errors={fileErrors} uploaded={progress.current.uploaded} busy={busy} onSelect={selectFile}
            topic={stage === 'KP' ? topic : null} onTopic={(key, value) => setTopic((current) => ({ ...current, [key]: value }))} />}
          {openNilai && <AdministrativeAcademicFields note={detail.catatan_pemeriksaan_akademik}
            values={academic} busy={busy} onChange={(key, value) => setAcademic((current) => ({ ...current, [key]: value }))} />}
          <div className="space-y-2 px-4 py-4 sm:px-6">
            {failure && <p role="alert" className="text-sm text-danger">{failure}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p id={instructions} className="text-xs text-secondary">{pending.join(' ') || 'Perbaikan siap dikirim ke Admin Prodi.'}</p>
              <div className="ml-auto"><CorrectionSubmit busy={busy} disabled={pending.length > 0}
                describedBy={instructions}>Kirim perbaikan</CorrectionSubmit></div>
            </div>
          </div>
        </>
      )}
    </form>
  );
}
