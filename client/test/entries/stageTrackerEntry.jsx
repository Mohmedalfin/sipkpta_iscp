import { MemoryRouter } from 'react-router-dom';
import ApplicationTracker from '../../src/components/mahasiswa/pengajuan-bersama/ApplicationTracker.jsx';

export default function StageTrackerFixture(props) {
  return <MemoryRouter><ApplicationTracker {...props} /></MemoryRouter>;
}
