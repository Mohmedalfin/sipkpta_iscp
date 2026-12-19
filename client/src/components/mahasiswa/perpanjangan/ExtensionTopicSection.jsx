import ExtensionPreviousTopic from './ExtensionPreviousTopic.jsx';
import ExtensionResearchForm from './ExtensionResearchForm.jsx';

/** Topik pengajuan: hanya baca untuk LANJUT, dapat diedit untuk BARU selama draf/perbaikan. */
export default function ExtensionTopicSection({ stage, detail, research, editable, saving, sectionNumber }) {
  if (!research.isNew) {
    return <ExtensionPreviousTopic stage={stage} title={detail.versi_topik?.judul_penelitian}
      object={detail.versi_topik?.objek_penelitian} proposalName={detail.previousProposal?.dokumen?.nama_file_asli} sectionNumber={sectionNumber} />;
  }
  return <ExtensionResearchForm stage={stage} form={research.form} errors={research.errors} onChange={research.change}
    themes={research.themes} disabled={!editable || saving} sectionNumber={sectionNumber} />;
}
