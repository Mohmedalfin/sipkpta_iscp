import { Link, useSearchParams } from 'react-router-dom';
import AcademicStageTab from '../../components/common/AcademicStageTab.jsx';
import { Section } from '../../components/common/WorkspaceUi.jsx';
import StageCompletionWorkspace from '../../components/pembimbing/penyelesaian/StageCompletionWorkspace.jsx';
import { SUPERVISOR_COMPLETION_STAGES } from '../../services/penyelesaianPembimbing.js';

export default function PenyelesaianPembimbingPage() {
  const [params] = useSearchParams();
  const requestedStage = params.get('tahap');
  const stage = SUPERVISOR_COMPLETION_STAGES.includes(requestedStage) ? requestedStage : 'KP';
  return <Section wide title={'ACC Penyelesaian ' + stage}
    description="Tinjau target dan jumlah bimbingan tervalidasi sebelum memberi ACC penyelesaian.">
    <nav aria-label="Tahap akademik" className="flex gap-1 overflow-x-auto border-b border-line">
      {SUPERVISOR_COMPLETION_STAGES.map((option) => <AcademicStageTab key={option} as={Link} to={'?tahap=' + option}
        stage={option} active={stage === option} preventScrollReset aria-current={stage === option ? 'page' : undefined} />)}
    </nav>
    <StageCompletionWorkspace key={stage} stage={stage} />
  </Section>;
}
