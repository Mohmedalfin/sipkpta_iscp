import { useRef, useState } from 'react';
import { useToast } from '../context/ToastContext.jsx';
import {
  BIMBINGAN_STATUS,
  bimbinganErrorMessage,
  createBimbinganDraft,
  submitBimbinganWithDraft,
  submitBimbinganRevision,
  updateBimbinganDraft,
} from '../services/bimbinganMahasiswa.js';
import { getTodayJakartaString } from '../utils/bimbinganFormat.js';
import {
  MAX_GUIDANCE_FILES as MAX_FILES,
  MAX_GUIDANCE_FILE_BYTES as MAX_FILE_BYTES,
  MAX_GUIDANCE_FILE_MB,
  MAX_GUIDANCE_SUMMARY_CHARS as MAX_RINGKASAN_CHARS,
} from '../utils/bimbinganLimits.js';

export default function useStudentGuidanceForm({ stage, pengajuanId, initialData, mode, onSuccess, onClose }) {
  const toast = useToast();
  const isRevision = mode === 'revision' || initialData?.status_bimbingan === BIMBINGAN_STATUS.REVISI;
  const todayJakarta = getTodayJakartaString();

  const [draftId, setDraftId] = useState(initialData?.id);
  const isEdit = Boolean(draftId) && !isRevision;
  const actionInFlight = useRef(false);
  const [jenisBimbingan, setJenisBimbingan] = useState(initialData?.jenis_bimbingan ?? 'OFFLINE');
  const [tanggalBimbingan, setTanggalBimbingan] = useState(() => {
    if (initialData?.jenis_bimbingan === 'ONLINE') return '';
    return initialData?.tanggal_bimbingan?.slice(0, 10) || todayJakarta;
  });
  const [ringkasan, setRingkasan] = useState(initialData?.ringkasan ?? '');
  const [files, setFiles] = useState([]);

  const [formError, setFormError] = useState('');
  const [pendingAction, setPendingAction] = useState(null);

  function changeDate(value) {
    setTanggalBimbingan(value);
    setFormError('');
  }

  function changeSummary(value) {
    setRingkasan(value);
    setFormError('');
  }

  // Handler pemilihan file PDF
  function addFiles(selectedFiles) {
    if (!selectedFiles.length) return;

    setFormError('');

    const newFileList = [...files];
    for (const file of selectedFiles) {
      if (newFileList.length >= MAX_FILES) {
        setFormError(`Maksimal ${MAX_FILES} berkas lampiran PDF yang dapat diunggah.`);
        break;
      }

      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        setFormError(`Berkas "${file.name}" ditolak. Hanya dokumen berformat PDF yang diperbolehkan.`);
        continue;
      }

      if (file.size > MAX_FILE_BYTES) {
        setFormError(`Berkas "${file.name}" melebihi ukuran batas maksimal ${MAX_GUIDANCE_FILE_MB} MB.`);
        continue;
      }

      // Cegah duplikasi file berdasarkan nama dan ukuran
      const isDuplicate = newFileList.some(
        (existing) => existing.name === file.name && existing.size === file.size
      );
      if (!isDuplicate) {
        newFileList.push(file);
      }
    }

    setFiles(newFileList);
  }

  const handleRemoveFile = (indexToRemove) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleJenisChange = (nextJenis) => {
    if (isEdit) return; // Jenis bimbingan terkunci jika edit draf
    setJenisBimbingan(nextJenis);
    if (nextJenis === 'ONLINE') {
      setTanggalBimbingan('');
    } else {
      setTanggalBimbingan(todayJakarta);
    }
    setFormError('');
  };

  // Validasi lokal sebelum kirim
  const validateForSubmit = () => {
    if (jenisBimbingan === 'OFFLINE') {
      if (!tanggalBimbingan) {
        return 'Tanggal bimbingan tatap muka wajib diisi.';
      }
      if (tanggalBimbingan > todayJakarta) {
        return 'Tanggal bimbingan tatap muka tidak boleh berada di masa depan.';
      }
    }

    const trimmedSummary = ringkasan.trim();
    if (!trimmedSummary) {
      return 'Ringkasan materi bimbingan wajib diisi sebelum dikirim ke Dosen Pembimbing.';
    }
    if (trimmedSummary.length > MAX_RINGKASAN_CHARS) {
      return `Ringkasan materi melebihi batas maksimal ${MAX_RINGKASAN_CHARS.toLocaleString('id-ID')} karakter.`;
    }

    return null;
  };

  // Aksi 1: Simpan sebagai Draf
  const handleSaveDraft = async () => {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setFormError('');
    setPendingAction('draft');

    try {
      const payload = {
        tanggal_bimbingan: jenisBimbingan === 'OFFLINE' ? (tanggalBimbingan || null) : null,
        ringkasan: ringkasan.trim() || null,
      };

      if (isEdit) {
        await updateBimbinganDraft(pengajuanId, draftId, payload, stage);
        toast.success('Draf bimbingan berhasil diperbarui.');
      } else {
        await createBimbinganDraft(pengajuanId, { ...payload, jenis_bimbingan: jenisBimbingan }, stage);
        toast.success('Draf bimbingan berhasil disimpan.');
      }

      if (files.length > 0) {
        toast.info('Catatan: Berkas lampiran PDF akan disertakan saat Anda menekan "Kirim ke Pembimbing".');
      }

      onSuccess?.('bimbingan.draft.updated');
      onClose();
    } catch (err) {
      setFormError(bimbinganErrorMessage(err, 'Gagal menyimpan draf bimbingan.', stage));
    } finally {
      actionInFlight.current = false;
      setPendingAction(null);
    }
  };

  // Aksi 2: Kirim ke Dosen Pembimbing
  const handleSubmitToSupervisor = async () => {
    if (actionInFlight.current) return;
    const validationError = validateForSubmit();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    actionInFlight.current = true;
    setFormError('');
    setPendingAction('submit');
    let createdDraft = false;
    const payload = {
      ringkasan: ringkasan.trim(),
      ...(jenisBimbingan === 'OFFLINE' && { tanggal_bimbingan: tanggalBimbingan }),
    };

    try {
      if (isRevision) {
        await submitBimbinganRevision(pengajuanId, initialData.id, payload, files, stage);
        toast.success('Revisi catatan bimbingan berhasil dikirim ke Dosen Pembimbing.');
      } else {
        await submitBimbinganWithDraft(pengajuanId, {
          draftId, jenisBimbingan, payload, files,
          stage,
          onDraftCreated: (id) => {
            createdDraft = true;
            setDraftId(id);
          },
        });
        toast.success('Catatan bimbingan berhasil dikirim ke Dosen Pembimbing.');
      }

      onSuccess?.();
      onClose();
    } catch (err) {
      if (createdDraft) onSuccess?.('bimbingan.draft.updated');
      setFormError(bimbinganErrorMessage(err, 'Gagal mengirim catatan bimbingan ke pembimbing.', stage));
    } finally {
      actionInFlight.current = false;
      setPendingAction(null);
    }
  };

  function dismiss() {
    if (!actionInFlight.current) onClose();
  }

  return {
    isRevision, isEdit, todayJakarta, jenisBimbingan, tanggalBimbingan, changeDate,
    ringkasan, changeSummary, files, formError, addFiles, handleRemoveFile, handleJenisChange,
    isBusy: pendingAction !== null, savingDraft: pendingAction === 'draft', submitting: pendingAction === 'submit',
    handleSaveDraft, handleSubmitToSupervisor, dismiss,
  };
}
