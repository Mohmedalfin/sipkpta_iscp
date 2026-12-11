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
  IconClose,
  IconDocumentText,
  IconExclamationTriangle,
  IconInformationCircle,
  IconPaperClip,
  IconPlus,
  IconSpinner,
  IconTrash,
  IconUser,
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
 * @param {object} [props.supervisor] - Informasi Dosen Pembimbing
 * @param {string} [props.topikJudul] - Judul topik penelitian mahasiswa
 */
export default function BimbinganFormModal({
  isOpen,
  onClose,
  pengajuanId,
  initialData = null,
  mode = 'create',
  onSuccess,
  supervisor = null,
  topikJudul = '',
}) {
  const stage = useAcademicStage();
  const stageLabel = guidanceTopicLabel(stage);
  const fileInputRef = useRef(null);
  const modalRef = useRef(null);
  const summaryId = useId();
  const dateId = useId();

  const supervisorData = supervisor?.dosen || supervisor || {};
  const supervisorName = supervisorData.nama_lengkap || supervisorData.nama || null;
  const supervisorCode = supervisorData.kode_dosen || null;
  const supervisorNidn = supervisorData.nidn || null;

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
        <div className="overflow-y-auto p-5 sm:p-6 space-y-5 flex-1">
          {/* Banner Error Validasi Form */}
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-800 flex items-start gap-2.5 shadow-2xs"
            >
              <IconExclamationTriangle className="size-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium leading-relaxed">{formError}</div>
            </div>
          )}

          {/* Konteks Topik & Dosen Pembimbing */}
          {(supervisorName || topikJudul) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80 text-xs">
              {topikJudul && (
                <div className="min-w-0 space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">
                    Topik {stageLabel}
                  </span>
                  <p className="font-bold text-ink truncate" title={topikJudul}>
                    {topikJudul}
                  </p>
                </div>
              )}
              {supervisorName && (
                <div className="min-w-0 space-y-0.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted block">
                    Dosen Pembimbing {stage}
                  </span>
                  <div className="flex items-center gap-1.5 font-bold text-ink truncate" title={supervisorName}>
                    <IconUser className="size-3.5 text-brand shrink-0" />
                    <span className="truncate">{supervisorName}</span>
                    {supervisorCode && (
                      <span className="text-[10px] font-mono font-semibold text-brand bg-brand/10 px-1.5 py-0.2 rounded-md shrink-0">
                        {supervisorCode}
                      </span>
                    )}
                    {supervisorNidn && (
                      <span className="text-[10px] font-mono font-normal text-muted shrink-0">
                        ({supervisorNidn})
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Alert Callout Arahan Pembimbing untuk Mode Revisi */}
          {isRevision && (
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
          )}

          {/* ================= KARTU 1: PELAKSANAAN & TANGGAL ================= */}
          <div className="rounded-2xl border border-slate-900/[0.08] bg-white p-4.5 sm:p-5 shadow-xs space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
              1. Format & Waktu Pelaksanaan Bimbingan
            </h3>

            {/* Pilihan Jenis Bimbingan */}
            <fieldset className="space-y-2">
              <legend className="text-xs font-bold text-ink">
                Jenis Pelaksanaan <span className="text-rose-500">*</span>
              </legend>

              {isEdit ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 flex items-center gap-2.5 text-xs text-secondary">
                  <IconInformationCircle className="size-4 text-indigo-600 shrink-0" />
                  <span>
                    Jenis pelaksanaan terkunci pada mode{' '}
                    <strong className="text-ink font-semibold">
                      {jenisBimbingan === 'OFFLINE' ? 'Tatap Muka (Offline)' : 'Daring (Online)'}
                    </strong>{' '}
                    sesuai draf bimbingan awal.
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Radio Card 1: Tatap Muka */}
                  <label
                    className={`relative flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all shadow-2xs ${
                      jenisBimbingan === 'OFFLINE'
                        ? 'border-brand bg-indigo-50/30 ring-1.5 ring-brand'
                        : 'border-slate-200/90 hover:border-slate-300 bg-white hover:bg-slate-50/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="jenis_bimbingan"
                      value="OFFLINE"
                      checked={jenisBimbingan === 'OFFLINE'}
                      onChange={() => handleJenisChange('OFFLINE')}
                      disabled={isBusy}
                      className="mt-0.5 text-brand focus:ring-brand"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
                        <IconUsers className="size-3.5 text-indigo-600 shrink-0" />
                        <span>Tatap Muka (Offline)</span>
                      </div>
                      <p className="mt-1 text-[11px] text-secondary leading-relaxed">
                        Pertemuan konsultasi langsung di kampus atau lokasi {stageLabel}.
                      </p>
                    </div>
                  </label>

                  {/* Radio Card 2: Daring */}
                  <label
                    className={`relative flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all shadow-2xs ${
                      jenisBimbingan === 'ONLINE'
                        ? 'border-brand bg-sky-50/30 ring-1.5 ring-brand'
                        : 'border-slate-200/90 hover:border-slate-300 bg-white hover:bg-slate-50/60'
                    }`}
                  >
                    <input
                      type="radio"
                      name="jenis_bimbingan"
                      value="ONLINE"
                      checked={jenisBimbingan === 'ONLINE'}
                      onChange={() => handleJenisChange('ONLINE')}
                      disabled={isBusy}
                      className="mt-0.5 text-brand focus:ring-brand"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
                        <IconCalendar className="size-3.5 text-sky-600 shrink-0" />
                        <span>Daring (Online)</span>
                      </div>
                      <p className="mt-1 text-[11px] text-secondary leading-relaxed">
                        Konsultasi via email, aplikasi perpesanan, dokumen bersama, atau video call.
                      </p>
                    </div>
                  </label>
                </div>
              )}
            </fieldset>

            {/* Input Tanggal Bimbingan (Khusus Tatap Muka) */}
            {jenisBimbingan === 'OFFLINE' ? (
              <div className="space-y-1.5 pt-1 border-t border-slate-100">
                <label htmlFor={dateId} className="block text-xs font-bold text-ink">
                  Tanggal Pertemuan Tatap Muka <span className="text-rose-500">*</span>
                </label>
                <div className="relative max-w-xs">
                  <input
                    id={dateId}
                    type="date"
                    max={todayJakarta}
                    value={tanggalBimbingan}
                    onChange={(event) => changeDate(event.target.value)}
                    disabled={isBusy}
                    className="w-full rounded-xl border border-slate-900/[0.12] bg-white px-3.5 py-2 text-xs text-ink focus:border-brand focus:outline-hidden focus:ring-1 focus:ring-brand shadow-2xs disabled:bg-slate-50 disabled:text-muted"
                  />
                </div>
                <p className="text-[11px] text-muted">
                  Pilih tanggal pelaksanaan bimbingan tatap muka (maksimal hari ini, waktu Jakarta).
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 p-3.5 flex items-start gap-2.5 text-xs text-sky-950 pt-1 border-t border-slate-100">
                <IconInformationCircle className="size-4 text-sky-700 shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  Untuk bimbingan daring (online), tanggal pertemuan tidak perlu diinput manual. Waktu pengiriman akan dicatat secara otomatis oleh sistem saat dikirim ke Dosen Pembimbing.
                </span>
              </div>
            )}
          </div>

          {/* ================= KARTU 2: RINGKASAN MATERI ================= */}
          <div className="rounded-2xl border border-slate-900/[0.08] bg-white p-4.5 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                2. Ringkasan Materi & Pokok Pembahasan
              </h3>
              <span
                className={`text-[11px] font-mono ${
                  ringkasan.length > MAX_RINGKASAN_CHARS ? 'text-rose-600 font-bold' : 'text-muted'
                }`}
              >
                {ringkasan.length.toLocaleString('id-ID')} / {MAX_RINGKASAN_CHARS.toLocaleString('id-ID')} karakter
              </span>
            </div>

            <div className="space-y-1.5">
              <label htmlFor={summaryId} className="sr-only">
                Ringkasan Materi & Arahan Pembimbing
              </label>
              <textarea
                id={summaryId}
                rows={5}
                maxLength={MAX_RINGKASAN_CHARS}
                value={ringkasan}
                onChange={(event) => changeSummary(event.target.value)}
                disabled={isBusy}
                placeholder={`Tuliskan poin-poin materi yang dikonsultasikan, progres bab/laporan ${stageLabel} yang telah diselesaikan, kendala yang dihadapi, serta kesepakatan arahan berikutnya dari Dosen Pembimbing...`}
                className="w-full rounded-xl border border-slate-900/[0.12] bg-white p-3.5 text-xs text-ink placeholder:text-muted focus:border-brand focus:outline-hidden focus:ring-1 focus:ring-brand shadow-2xs disabled:bg-slate-50 disabled:text-muted leading-relaxed"
              />
              <p className="text-[11px] text-muted">
                Wajib diisi lengkap sebelum catatan dikirimkan untuk ditelaah oleh Dosen Pembimbing.
              </p>
            </div>
          </div>

          {/* ================= KARTU 3: BERKAS LAMPIRAN PDF ================= */}
          <div className="rounded-2xl border border-slate-900/[0.08] bg-white p-4.5 sm:p-5 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                  3. Berkas Lampiran Dokumen <span className="font-normal lowercase">(opsional)</span>
                </h3>
                <p className="text-[11px] text-secondary">
                  Sertakan naskah laporan, lembar revisi, atau berkas pendukung konsultasi lainnya.
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200 shrink-0">
                {files.length} / {MAX_FILES} Berkas
              </span>
            </div>

            {/* Input File Tersembunyi */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              multiple
              onChange={handleFileChange}
              disabled={isBusy || files.length >= MAX_FILES}
              className="hidden"
            />

            {/* Dropzone Area Unggah Berkas */}
            {files.length < MAX_FILES && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isBusy}
                className="w-full rounded-xl border border-dashed border-slate-300 hover:border-brand/60 bg-slate-50/50 hover:bg-slate-50 p-4 text-center transition-colors flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <IconPaperClip className="size-4.5 text-brand" />
                <div>
                  <p className="text-xs font-semibold text-ink">
                    Pilih dokumen PDF atau lampiran progres
                  </p>
                  <p className="text-[11px] text-muted mt-0.5">
                    Format .pdf (Maks. {MAX_GUIDANCE_FILE_MB} MB per berkas, maksimal {MAX_FILES} berkas)
                  </p>
                </div>
              </button>
            )}

            {/* Daftar Berkas Terpilih */}
            {files.length > 0 && (
              <div className="space-y-2 pt-1" aria-label="Daftar berkas lampiran bimbingan terpilih">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted block">
                  Berkas Terpilih ({files.length}):
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {files.map((file, idx) => (
                    <div
                      key={`${file.name}-${idx}`}
                      className="flex items-center justify-between gap-2.5 p-2.5 rounded-lg border border-slate-200/80 bg-slate-50/30 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <IconDocumentText className="size-4 text-rose-500 shrink-0" />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink max-w-[160px] sm:max-w-[190px]" title={file.name}>
                            {file.name}
                          </p>
                          <p className="text-[10px] text-muted font-mono">
                            {formatFileSize(file.size)}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveFile(idx)}
                        disabled={isBusy}
                        title={`Hapus lampiran ${file.name}`}
                        className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
                      >
                        <IconTrash className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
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
