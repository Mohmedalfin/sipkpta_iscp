import PageTitle from '../../common/PageTitle.jsx';
import { useState } from 'react';
import { EXTENSION_STAGES } from '../../../services/perpanjangan.js';
import ExtensionStagePanel from './ExtensionStagePanel.jsx';
import ExtensionStageTabs from './ExtensionStageTabs.jsx';

export default function ExtensionWorkspace() {
  const [stage, setStage] = useState(EXTENSION_STAGES[0]);
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 2xl:max-w-screen-2xl">
      <header className="border-b border-line pb-5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted">Portal Akademik Mahasiswa</span>
        <PageTitle className="mt-1">Perpanjangan Tahap Akademik</PageTitle>
        <p className="mt-1 text-xs text-secondary sm:text-sm">
          Ajukan perpanjangan KP, Capstone Project, atau Tugas Akhir untuk semester berikutnya.
        </p>
      </header>
      <ExtensionStageTabs value={stage} onChange={setStage} />
      <div id="perpanjangan-panel" role="tabpanel" aria-labelledby={`perpanjangan-tab-${stage}`}>
        <ExtensionStagePanel key={stage} stage={stage} />
      </div>
    </div>
  );
}
