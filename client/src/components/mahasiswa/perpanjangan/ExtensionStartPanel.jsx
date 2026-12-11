import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IconSpinner } from '../../common/Icons.jsx';
import { primaryClass } from '../../common/WorkspaceUi.jsx';
import ErrorBanner from '../../common/ErrorBanner.jsx';
import { EXTENSION_CHOICES, extensionErrorMessage, extensionRequirementsQuery } from '../../../services/perpanjangan.js';
import { buildDraftPayload, researchForm, validateResearch } from '../../../utils/perpanjangan.js';
import ExtensionChoicePicker from './ExtensionChoicePicker.jsx';
import ExtensionPreviousTopic from './ExtensionPreviousTopic.jsx';
import ExtensionResearchForm from './ExtensionResearchForm.jsx';

/** Langkah awal: pilih jalur LANJUT/BARU lalu buat draf pengajuan perpanjangan. */
export default function ExtensionStartPanel({ stage, eligibility, createDraft }) {
  const [choice, setChoice] = useState(eligibility.allowedTopicChoices[0]);
  const [form, setForm] = useState(() => researchForm(null));
  const [errors, setErrors] = useState({});
  const isNew = choice === EXTENSION_CHOICES.BARU;
  const requirements = useQuery(extensionRequirementsQuery(stage, EXTENSION_CHOICES.BARU, isNew));

  const handleChange = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: null }));
  };

  const handleCreate = () => {
    if (isNew) {
      const found = validateResearch(form);
      setErrors(found);
      if (Object.keys(found).length) return;
    }
    createDraft.mutate(buildDraftPayload({
      previousApplicationId: eligibility.previousApplicationId, topicChoice: choice, form }));
  };

  return (
    <section aria-labelledby="perpanjangan-mulai" className="space-y-5">
      <div className="rounded-xl border border-line bg-white p-5 shadow-2xs">
        <h2 id="perpanjangan-mulai" className="text-sm font-bold text-ink sm:text-base">Pilih Jalur Perpanjangan</h2>
        <p className="mt-1 mb-4 text-xs text-secondary">
          Jalur ditetapkan saat draf dibuat. Perpanjangan pertama boleh memakai judul lama atau baru; perpanjangan
          berikutnya wajib memakai judul dan proposal baru.
        </p>
        <ExtensionChoicePicker allowed={eligibility.allowedTopicChoices} reasons={eligibility.topicChoiceReasons}
          value={choice} onChange={setChoice} disabled={createDraft.isPending} />
      </div>

      {isNew ? (
        <>
          <ErrorBanner title="Daftar tema gagal dimuat" retrying={requirements.isFetching}
            message={requirements.isError ? extensionErrorMessage(requirements.error) : ''}
            onRetry={() => requirements.refetch()} />
          <ExtensionResearchForm stage={stage} form={form} errors={errors} onChange={handleChange}
            themes={requirements.data?.themes} disabled={createDraft.isPending || requirements.isPending} />
        </>
      ) : (
        <ExtensionPreviousTopic stage={stage} title={eligibility.previousTopic?.title}
          object={eligibility.previousTopic?.object} proposalName={eligibility.previousProposal?.fileName} />
      )}

      <div className="flex justify-end">
        <button type="button" onClick={handleCreate} disabled={createDraft.isPending || (isNew && requirements.isPending)}
          className={`${primaryClass} gap-2`}>
          {createDraft.isPending && <IconSpinner className="size-4 animate-spin" />}
          Buat Draf Perpanjangan
        </button>
      </div>
    </section>
  );
}
