import { Link, useSearchParams } from 'react-router-dom';
import { Section } from '../../components/common/WorkspaceUi.jsx';
import StageCompletionWorkspace from '../../components/pembimbing/penyelesaian/StageCompletionWorkspace.jsx';
import { SUPERVISOR_COMPLETION_STAGES } from '../../services/penyelesaianPembimbing.js';

export default function PenyelesaianPembimbingPage() {
  const [params] = useSearchParams();
  const requestedStage = params.get('tahap');
  const stage = SUPERVISOR_COMPLETION_STAGES.includes(requestedStage) ? requestedStage : 'KP';
  return <Section wide title={'ACC Penyelesaian ' + stage}
    description="Tinjau target dan jumlah bimbingan tervalidasi sebelum memberi ACC penyelesaian.">
    <nav aria-label="Tahap akademik" className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-line bg-white p-1">
      {SUPERVISOR_COMPLETION_STAGES.map((option) => <Link key={option} to={'?tahap=' + option}
        preventScrollReset aria-current={stage === option ? 'page' : undefined}
        className={'rounded-lg px-4 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-brand ' +
          (stage === option ? 'bg-brand text-white' : 'text-secondary hover:bg-subtle')}>{option}</Link>)}
    </nav>
    <StageCompletionWorkspace key={stage} stage={stage} />
  </Section>;
}
