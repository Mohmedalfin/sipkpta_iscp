import { useState } from 'react';
import { EXTENSION_CHOICES } from '../services/perpanjangan.js';
import { buildResearchChanges, researchForm, validateResearch } from '../utils/perpanjangan.js';

/**
 * Form topik perpanjangan jalur BARU: isian, galat validasi, daftar tema, dan perubahan yang belum tersimpan.
 * Jalur LANJUT tidak memiliki isian; `changes` selalu kosong.
 */
export default function useExtensionResearchForm(detail) {
  const isNew = detail.pilihan_topik === EXTENSION_CHOICES.BARU;
  const [form, setForm] = useState(() => researchForm(detail));
  const [errors, setErrors] = useState({});
  const changes = isNew ? buildResearchChanges(form, detail) : {};

  return {
    isNew, form, errors, changes,
    themes: detail.themes ?? [],
    hasChanges: Object.keys(changes).length > 0,
    /** Isian saat ini lolos validasi untuk butir kelayakan. */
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
