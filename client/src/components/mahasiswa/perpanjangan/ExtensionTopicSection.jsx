import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IconSpinner } from '../../common/Icons.jsx';
import { secondaryClass } from '../../common/WorkspaceUi.jsx';
import { EXTENSION_CHOICES, extensionRequirementsQuery } from '../../../services/perpanjangan.js';
import {
  buildResearchChanges, researchForm, validateResearch,
} from '../../../utils/perpanjangan.js';
import ExtensionPreviousTopic from './ExtensionPreviousTopic.jsx';
import ExtensionResearchForm from './ExtensionResearchForm.jsx';

/** Topik pengajuan: hanya baca untuk LANJUT, dapat diedit untuk BARU selama draf/perbaikan. */
export default function ExtensionTopicSection({ stage, detail, editable, saving, onSave }) {
  const isNew = detail.pilihan_topik === EXTENSION_CHOICES.BARU;
  const [form, setForm] = useState(() => researchForm(detail));
  const [errors, setErrors] = useState({});
  const themes = useQuery(extensionRequirementsQuery(stage, EXTENSION_CHOICES.BARU, isNew && editable));
  const changes = isNew ? buildResearchChanges(form, detail) : {};
  const hasChanges = Object.keys(changes).length > 0;

  if (!isNew) {
    return <ExtensionPreviousTopic stage={stage} title={detail.versi_topik?.judul_penelitian}
      object={detail.versi_topik?.objek_penelitian} proposalName={detail.previousProposal?.dokumen?.nama_file_asli} />;
  }

  const handleChange = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: null }));
  };

  const handleSave = () => {
    const found = validateResearch(form);
    setErrors(found);
    if (!Object.keys(found).length) onSave(changes);
  };

  return (
    <div className="space-y-3">
      <ExtensionResearchForm stage={stage} form={form} errors={errors} onChange={handleChange}
        themes={themes.data?.themes ?? []} disabled={!editable || saving} />
      {editable && (
        <div className="flex justify-end">
          <button type="button" onClick={handleSave} disabled={!hasChanges || saving} className={`${secondaryClass} gap-2`}>
            {saving && <IconSpinner className="size-4 animate-spin" />}
            Simpan Perubahan Topik
          </button>
        </div>
      )}
    </div>
  );
}
