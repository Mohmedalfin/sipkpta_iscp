import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '../../src/context/ToastContext.jsx';
import ExtensionStagePanel from '../../src/components/mahasiswa/perpanjangan/ExtensionStagePanel.jsx';
import { extensionDetailQuery, extensionEligibilityQuery, extensionListQuery,
  extensionRequirementsQuery } from '../../src/services/perpanjangan.js';

export default function ExtensionDraftFixture({ stage, eligibility, requirements, detail }) {
  const client = new QueryClient();
  client.setQueryData(extensionEligibilityQuery(stage).queryKey, eligibility);
  client.setQueryData(extensionListQuery(stage).queryKey, { items: [] });
  if (requirements) client.setQueryData(extensionRequirementsQuery(stage, eligibility.allowedTopicChoices?.[0]).queryKey, requirements);
  if (detail) client.setQueryData(extensionDetailQuery(detail.id).queryKey, detail);
  return (
    <QueryClientProvider client={client}>
      <ToastProvider><ExtensionStagePanel stage={stage} /></ToastProvider>
    </QueryClientProvider>
  );
}
