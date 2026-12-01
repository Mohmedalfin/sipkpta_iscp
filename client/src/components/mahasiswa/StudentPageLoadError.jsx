import { ContentStatePanel } from '../common/ContentState.jsx';

export default function StudentPageLoadError({ header, title, description, onRetry, retrying = false }) {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 2xl:max-w-screen-2xl">
      {header}
      <ContentStatePanel error title={title} description={description} onAction={onRetry} busy={retrying} />
    </div>
  );
}
