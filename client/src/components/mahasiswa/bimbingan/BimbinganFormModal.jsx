import { useAcademicStage } from '../../../context/AcademicStageContext.jsx';
import { useId, useRef } from 'react';
import { useFocusTrap } from '../../../hooks/useFocusTrap.js';
import useStudentGuidanceForm from '../../../hooks/useStudentGuidanceForm.js';
import { guidanceTopicLabel } from '../../../services/bimbinganMahasiswa.js';
import { formatFileSize } from '../../../utils/bimbinganFormat.js';
import {
  MAX_GUIDANCE_FILES as MAX_FILES,
  MAX_GUIDANCE_FILE_MB,
  MAX_GUIDANCE_SUMMARY_CHARS as MAX_RINGKASAN_CHARS,
} from '../../../utils/bimbinganLimits.js';
import BimbinganStatusBadge from '../../common/BimbinganStatusBadge.jsx';
import ModalHeader from '../../common/ModalHeader.jsx';
import {
  IconArrowUpTray,
  IconCalendar,
  IconDocumentText,
  IconExclamationTriangle,
  IconInformationCircle,
  IconPaperClip,
  IconSpinner,
  IconTrash,
  IconUsers,
} from '../../common/Icons.jsx';

/**
 * Modal Formulir Input & Revisi Bimbingan Mahasiswa
 * Didesain selaras dengan Modal Rincian Bimbingan (Modern Academic Administration)
 *
 * @param {object} props
 * @param {boolean} props.isOpen - Status visibilitas modal
 * @param {Function} props.onClose - Handler menutup modal
 * @param {number|string} props.pengajuanId - ID pengajuan aktif
 * @param {object|null} [props.initialData] - Data draf jika dalam mode edit atau data bimbingan jika revisi
 * @param {'create'|'edit_draft'|'revision'|string} [props.mode='create'] - Mode operasional modal
 * @param {Function} [props.onSuccess] - Callback setelah aksi simpan/kirim sukses
 */
const JENIS_OPTIONS = (stageLabel) => [
  { value: 'OFFLINE', label: 'Tatap muka (offline)', Icon: IconUsers,
    description: `Pertemuan langsung di kampus atau lokasi ${stageLabel}.` },
  { value: 'ONLINE', label: 'Daring (online)', Icon: IconCalendar,
    description: 'Via email, aplikasi perpesanan, dokumen bersama, atau video call.' },
];

export default function BimbinganFormModal({
  isOpen,
  onClose,
  pengajuanId,
  initialData = null,
  mode = 'create',
  onSuccess,
}) {
  const stage = useAcademicStage();
  const stageLabel = guidanceTopicLabel(stage);
  const fileInputRef = useRef(null);
  const modalRef = useRef(null);
  const summaryId = useId();
  const dateId = useId();
  const summaryHintId = useId();

  const {
    isRevision, isEdit, todayJakarta, jenisBimbingan, tanggalBimbingan, changeDate,
    ringkasan, changeSummary, files, formError, addFiles, handleRemoveFile, handleJenisChange,
    isBusy, savingDraft, submitting, handleSaveDraft, handleSubmitToSupervisor, dismiss,
  } = useStudentGuidanceForm({ stage, pengajuanId, initialData, mode, onSuccess, onClose });

  useFocusTrap(modalRef, isOpen, dismiss);

  if (!isOpen) return null;

  function handleFileChange(event) {
    addFiles(Array.from(event.currentTarget.files ?? []));
    event.currentTarget.value = '';
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/50 backdrop-blur-xs animate-modal-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bimbingan-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div
        ref={modalRef}
        className="relative w-full max-w-4xl max-h-[90vh] rounded-[22px] bg-white flex flex-col overflow-hidden shadow-2xl text-ink"
      >
        {/* ================= 1. HEADER MODAL ================= */}
        <ModalHeader
          titleId="bimbingan-modal-title"
          title={
            isRevision
              ? `Kirim Revisi Sesi Bimbingan #${initialData?.nomor_sesi || initialData?.id}`
              : isEdit
              ? 'Lanjutkan Draf Bimbingan'
              : 'Catat Sesi Bimbingan Baru'
          }
          badge={
            isRevision ? (
              <BimbinganStatusBadge status="PERLU_PERBAIKAN" />
            ) : isEdit ? (
              <BimbinganStatusBadge status="DRAFT" />
            ) : null
          }
          subtitle={
            isRevision
              ? 'Perbarui ringkasan materi dan berkas lampiran sesuai arahan perbaikan pembimbing'
              : `Isi ringkasan konsultasi bimbingan ${stageLabel} dan lampirkan berkas bila ada`
          }
          onClose={dismiss}
          disabled={isBusy}
        />

        {/* ================= 2. BODY FORMULIR (SCROLLABLE) ================= */}
        <div className="flex-1 overflow-y-auto">
          {formError && (
            <div className="px-5 pt-5 sm:px-6">
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-800 flex items-start gap-2.5"
              >
                <IconExclamationTriangle className="size-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1 font-medium leading-relaxed">{formError}</div>
              </div>
            </div>
          )}

          {isRevision && (
            <div className="px-5 pt-5 sm:px-6">
              <div className="rounded-xl border border-line bg-amber-50/60 p-4 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <IconExclamationTriangle className="size-4.5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-bold text-amber-900">
                      Arahan & Catatan Perbaikan dari Dosen Pembimbing
                    </h3>
                    <p className="text-[11px] text-amber-700 mt-0.5">
                      Silakan perbaiki ringkasan materi atau lampiran sesuai arahan pembimbing di bawah ini.
                    </p>
                  </div>
                </div>

                {initialData?.catatan_pembimbing_terakhir && (
                  <div className="rounded-lg bg-white border border-line p-3 text-xs leading-relaxed text-amber-950 whitespace-pre-wrap">
                    <span className="font-semibold block text-amber-900 mb-0.5 text-[11px]">Catatan Pembimbing:</span>
                    &ldquo;{initialData.catatan_pembimbing_terakhir}&rdquo;
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="grid divide-y divide-line lg:grid-cols-[5fr_7fr] lg:divide-x lg:divide-y-0">
            {/* ===== KOLOM KIRI: PELAKSANAAN & TANGGAL ===== */}
            <section className="space-y-4 p-5 sm:p-6">
              <h3 className="text-sm font-bold text-ink">Pelaksanaan bimbingan</h3>

              <fieldset className="space-y-2.5">
                <legend className="mb-2 text-xs font-semibold text-secondary">
                  Jenis pelaksanaan <span className="text-rose-500">*</span>
                </legend>

                {isEdit ? (
                  <div className="rounded-xl border border-line bg-subtle/60 p-3.5 flex items-center gap-2.5 text-xs text-secondary">
                    <IconInformationCircle className="size-4 text-brand shrink-0" />
                    <span>
                      Jenis pelaksanaan terkunci pada mode{' '}
                      <strong className="text-ink font-semibold">
                        {jenisBimbingan === 'OFFLINE' ? 'Tatap Muka (Offline)' : 'Daring (Online)'}
                      </strong>{' '}
                      sesuai draf bimbingan awal.
                    </span>
                  </div>
                ) : (
                  JENIS_OPTIONS(stageLabel).map(({ value, label, Icon, description }) => {
                    const selected = jenisBimbingan === value;
                    return (
                      <label
                        key={value}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                          selected ? 'border-brand bg-brand-soft' : 'border-line bg-white hover:bg-subtle/60'
                        }`}
                      >
                        <input
                          type="radio"
                          name="jenis_bimbingan"
                          value={value}
                          checked={selected}
                          onChange={() => handleJenisChange(value)}
                          disabled={isBusy}
                          className="mt-0.5 text-brand focus:ring-brand"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                            <Icon className="size-4 text-brand shrink-0" aria-hidden="true" />
                            <span>{label}</span>
                          </div>
                          <p className="mt-1 text-xs text-secondary leading-relaxed">{description}</p>
                        </div>
                      </label>
                    );
                  })
                )}
              </fieldset>

              {jenisBimbingan === 'OFFLINE' ? (
                <div>
                  <label htmlFor={dateId} className="block text-xs font-semibold text-secondary">
                    Tanggal pertemuan <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id={dateId}
                    type="date"
                    max={todayJakarta}
                    value={tanggalBimbingan}
                    onChange={(event) => changeDate(event.target.value)}
                    disabled={isBusy}
                    className="mt-1.5 w-full rounded-xl border border-slate-900/[0.12] bg-white px-3.5 py-2 text-sm text-ink focus:border-brand focus:outline-hidden focus:ring-1 focus:ring-brand shadow-2xs disabled:bg-slate-50 disabled:text-muted"
                  />
                  <p className="mt-1.5 text-xs text-muted">Maksimal hari ini, waktu Jakarta.</p>
                </div>
              ) : (
                <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 p-3.5 flex items-start gap-2.5 text-xs text-sky-950">
                  <IconInformationCircle className="size-4 text-sky-700 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    Untuk bimbingan daring (online), tanggal pertemuan tidak perlu diinput manual. Waktu pengiriman akan dicatat secara otomatis oleh sistem saat dikirim ke Dosen Pembimbing.
                  </span>
                </div>
              )}
            </section>

            {/* ===== KOLOM KANAN: RINGKASAN & LAMPIRAN ===== */}
            <section className="flex flex-col p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <label htmlFor={summaryId} className="text-sm font-bold text-ink">
                  Ringkasan materi & pokok pembahasan <span className="text-rose-500">*</span>
                </label>
                <span
                  className={`shrink-0 font-mono text-xs ${
                    ringkasan.length > MAX_RINGKASAN_CHARS ? 'font-bold text-rose-600' : 'text-muted'
                  }`}
                >
                  {ringkasan.length.toLocaleString('id-ID')} / {MAX_RINGKASAN_CHARS.toLocaleString('id-ID')}
                </span>
              </div>
              <textarea
                id={summaryId}
                rows={8}
                maxLength={MAX_RINGKASAN_CHARS}
                value={ringkasan}
                onChange={(event) => changeSummary(event.target.value)}
                disabled={isBusy}
                aria-describedby={summaryHintId}
                placeholder={`Tuliskan materi yang dikonsultasikan, progres bab/laporan ${stageLabel}, kendala yang dihadapi, serta kesepakatan arahan berikutnya dari Dosen Pembimbing…`}
                className="mt-3 w-full rounded-xl border border-slate-900/[0.12] bg-white p-3.5 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-hidden focus:ring-1 focus:ring-brand shadow-2xs disabled:bg-slate-50 disabled:text-muted leading-relaxed"
              />
              <p id={summaryHintId} className="mt-1.5 text-xs text-muted">
                Wajib diisi sebelum catatan dikirim untuk ditelaah Dosen Pembimbing.
              </p>

              <div className="mt-5 flex items-center justify-between gap-3">
                <h3 className="text-sm font-bold text-ink">
                  Lampiran <span className="font-normal text-secondary">(opsional)</span>
                </h3>
                <span className="shrink-0 rounded-full bg-subtle px-2 py-0.5 font-mono text-xs text-secondary">
                  {files.length} / {MAX_FILES} berkas
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                multiple
                onChange={handleFileChange}
                disabled={isBusy || files.length >= MAX_FILES}
                className="hidden"
              />

              {files.length < MAX_FILES && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isBusy}
                  className="mt-3 flex w-full cursor-pointer items-center gap-3 rounded-xl border border-dashed border-brand/40 bg-brand-soft/40 px-4 py-3 text-left transition-colors hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <IconPaperClip className="size-5 shrink-0 text-brand" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">Pilih dokumen PDF atau lampiran progres</span>
                    <span className="block text-xs text-secondary">
                      Format .pdf, maks. {MAX_GUIDANCE_FILE_MB} MB per berkas, maksimal {MAX_FILES} berkas
                    </span>
                  </span>
                  <span className="hidden shrink-0 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-secondary sm:block">
                    Pilih berkas
                  </span>
                </button>
              )}

              {files.length > 0 && (
                <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label="Daftar berkas lampiran bimbingan terpilih">
                  {files.map((file, idx) => (
                    <li
                      key={`${file.name}-${idx}`}
                      className="flex items-center justify-between gap-2.5 rounded-lg border border-line bg-subtle/40 p-2.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <IconDocumentText className="size-4 shrink-0 text-rose-500" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink" title={file.name}>{file.name}</p>
                          <p className="font-mono text-[10px] text-muted">{formatFileSize(file.size)}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(idx)}
                        disabled={isBusy}
                        title={`Hapus lampiran ${file.name}`}
                        className="shrink-0 cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                      >
                        <IconTrash className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        {/* ================= 3. FOOTER MODAL ================= */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 px-5 sm:px-6 py-3 bg-white border-t border-slate-200/80 shrink-0">
          <button
            type="button"
            onClick={dismiss}
            disabled={isBusy}
            className="w-full sm:w-auto rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-secondary hover:text-ink transition-colors disabled:opacity-50 cursor-pointer"
          >
            Batal
          </button>

          <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
            {/* Aksi Simpan Draf (Hanya untuk Pencatatan Baru atau Edit Draf) */}
            {!isRevision && (
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={isBusy}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-900/[0.12] bg-white hover:bg-slate-50 active:bg-slate-100 px-4 py-2 text-xs font-semibold text-secondary hover:text-ink shadow-2xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {savingDraft ? (
                  <>
                    <IconSpinner className="size-3.5 animate-spin" />
                    <span>Menyimpan Draf...</span>
                  </>
                ) : (
                  <span>Simpan sebagai Draf</span>
                )}
              </button>
            )}

            {/* Aksi Kirim ke Dosen Pembimbing */}
            <button
              type="button"
              onClick={handleSubmitToSupervisor}
              disabled={isBusy}
              className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl px-4.5 py-2 text-xs font-bold text-white shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${
                isRevision
                  ? 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800'
                  : 'bg-brand hover:bg-brand-hover active:bg-brand-pressed'
              }`}
            >
              {submitting ? (
                <>
                  <IconSpinner className="size-3.5 animate-spin" />
                  <span>{isRevision ? 'Mengirimkan Revisi...' : 'Mengirimkan Catatan...'}</span>
                </>
              ) : isRevision ? (
                <>
                  <IconArrowUpTray className="size-3.5" />
                  <span>Kirim Revisi ke Pembimbing</span>
                </>
              ) : (
                <>
                  <IconDocumentText className="size-3.5" />
                  <span>Kirim ke Pembimbing</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
