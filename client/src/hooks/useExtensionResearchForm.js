import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { EXTENSION_CHOICES, extensionRequirementsQuery } from '../services/perpanjangan.js';
import { buildResearchChanges, researchForm, validateResearch } from '../utils/perpanjangan.js';

/**
 * Form topik perpanjangan jalur BARU: isian, galat validasi, daftar tema, dan perubahan yang belum tersimpan.
 * Jalur LANJUT tidak memiliki isian; `changes` selalu kosong.
 */
export default function useExtensionResearchForm(stage, detail, editable) {
  const isNew = detail.pilihan_topik === EXTENSION_CHOICES.BARU;
  const [form, setForm] = useState(() => researchForm(detail));
  const [errors, setErrors] = useState({});
  const themes = useQuery(extensionRequirementsQuery(stage, EXTENSION_CHOICES.BARU, isNew && editable));
  const changes = isNew ? buildResearchChanges(form, detail) : {};

  return {
    isNew, form, errors, changes,
    themes: themes.data?.themes ?? [],
    hasChanges: Object.keys(changes).length > 0,
    /** Isian saat ini lolos validasi (dasar butir kelayakan); simpan otomatis dilakukan saat kirim. */
    isValid: isNew && Object.keys(validateResearch(form)).length === 0,
    change(name, value) {
      setForm((current) => ({ ...current, [name]: value }));
      setErrors((current) => ({ ...current, [name]: null }));
    },
    /** Memvalidasi isian; mengembalikan true bila boleh disimpan. */
    validate() {
      const found = validateResearch(form);
      setErrors(found);
      return Object.keys(found).length === 0;
    },
  };
}
