import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IconSpinner } from '../../common/Icons.jsx';
import { primaryClass } from '../../common/WorkspaceUi.jsx';
import ErrorBanner from '../../common/ErrorBanner.jsx';
import { EXTENSION_CHOICES, extensionErrorMessage, extensionRequirementsQuery } from '../../../services/perpanjangan.js';
import { buildDraftPayload, EXTENSION_INTEGRITY_STATEMENT, extensionChecklist, researchForm, validateResearch } from '../../../utils/perpanjangan.js';
import ApplicationDocumentUploader from '../pengajuan-bersama/ApplicationDocumentUploader.jsx';
import ApplicationEligibilityCard from '../pengajuan-bersama/ApplicationEligibilityCard.jsx';
import { SectionHeader } from '../pengajuan-bersama/ApplicationFormParts.jsx';
import ExtensionFormLayout from './ExtensionFormLayout.jsx';
import ExtensionChoicePicker from './ExtensionChoicePicker.jsx';
import ExtensionPreviousTopic from './ExtensionPreviousTopic.jsx';
import ExtensionResearchForm from './ExtensionResearchForm.jsx';

/** Langkah awal: pilih jalur LANJUT/BARU lalu buat draf pengajuan perpanjangan. */
export default function ExtensionStartPanel({ stage, eligibility, createDraft }) {
  const [choice, setChoice] = useState(eligibility.allowedTopicChoices[0]);
  const [form, setForm] = useState(() => researchForm(null));
  const [errors, setErrors] = useState({});
  const isNew = choice === EXTENSION_CHOICES.BARU;
  const requirements = useQuery(extensionRequirementsQuery(stage, choice));
  const rules = requirements.data?.requirements ?? [];
  const canSave = !requirements.isError && Boolean(requirements.data?.eligible);

  const newTopicChecklist = isNew ? extensionChecklist({
    pilihan_topik: EXTENSION_CHOICES.BARU, requirements: rules,
  }, Object.keys(validateResearch(form)).length === 0) : [];

  const handleChange = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: null }));
  };

  const handleCreate = () => {
    if (!canSave || createDraft.isPending) return;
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
      <div className="rounded-xl border border-line bg-white p-5 shadow-2xs sm:p-7">
        <SectionHeader
          id="perpanjangan-mulai"
          number={1}
          title="Pilih jalur perpanjangan"
          description="Jalur ditetapkan saat draf dibuat. Perpanjangan pertama boleh memakai judul lama atau baru; perpanjangan berikutnya wajib memakai judul dan proposal baru."
        />
        <div className="mt-4" />
        <ExtensionChoicePicker allowed={eligibility.allowedTopicChoices} reasons={eligibility.topicChoiceReasons}
          value={choice} onChange={setChoice} disabled={createDraft.isPending} />
      </div>

      <ErrorBanner title="Persyaratan gagal dimuat" retrying={requirements.isFetching}
        message={requirements.isError ? extensionErrorMessage(requirements.error) : requirements.data?.reasons?.[0]?.message ?? ''}
        onRetry={() => requirements.refetch()} />
      {isNew ? (
        <ExtensionFormLayout sidebar={
          <ApplicationEligibilityCard checklistItems={newTopicChecklist}
            integrityStatement={EXTENSION_INTEGRITY_STATEMENT}
            setujuPernyataan={false} canDeclare={false}
            canSave={canSave} onSaveDraft={handleCreate} isSaving={createDraft.isPending}
            canSubmit={false} submitLabel={`Kirim Perpanjangan ${stage}`} />
        }>
          <ExtensionResearchForm stage={stage} form={form} errors={errors} onChange={handleChange}
            themes={requirements.data?.themes} disabled={createDraft.isPending || !canSave} sectionNumber={2} />
          {requirements.isPending && (
            <p role="status" className="rounded-xl border border-line bg-white p-5 text-sm text-secondary">
              Memuat persyaratan berkas...
            </p>
          )}
          {canSave && (
            <ApplicationDocumentUploader stage={`Perpanjangan ${stage}`} requirements={rules}
              editable disabled sectionNumber={3} />
          )}
        </ExtensionFormLayout>
      ) : (
        <>
          <ExtensionPreviousTopic stage={stage} title={eligibility.previousTopic?.title}
            object={eligibility.previousTopic?.object} proposalName={eligibility.previousProposal?.fileName}
            sectionNumber={2} />

          <div className="flex justify-end">
            <button type="button" onClick={handleCreate} disabled={createDraft.isPending || !canSave}
              className={`${primaryClass} gap-2`}>
              {createDraft.isPending && <IconSpinner className="size-4 animate-spin" />}
              Buat Draf Perpanjangan
            </button>
          </div>
        </>
      )}
    </section>
  );
}
