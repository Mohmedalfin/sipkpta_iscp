import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchReviewerPdf, fetchReviewerTask } from '../services/reviewerProposal.js';
import { reviewerDetailKey, reviewerPdfKey } from '../services/reviewerQueries.js';
import useReviewerErrorMessage from './useReviewerErrorMessage.js';

function useObjectUrl(blob) {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!blob) return undefined;
    const url = URL.createObjectURL(blob);
    setPreview({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return blob && preview?.blob === blob ? preview.url : '';
}

export default function useReviewWorkspace({ id, stage, queuedProposalId }) {
  const task = useQuery({
    queryKey: reviewerDetailKey(stage, id),
    queryFn: ({ signal }) => fetchReviewerTask(id, { stage, signal }),
    staleTime: 0,
  });
  const { refetch: refreshDetail } = task;
  const proposalId = task.data?.versi_proposal?.id;
  // Recheck the active assignment on reopen before using a cached PDF.
  const waitingForDetail = task.isPending || (!task.isError && (!task.isFetchedAfterMount || queuedProposalId > proposalId));
  const queuedBefore = useRef(queuedProposalId);
  useEffect(() => {
    const previous = queuedBefore.current;
    queuedBefore.current = queuedProposalId;
    if (queuedProposalId && queuedProposalId !== previous && queuedProposalId > proposalId) {
      void refreshDetail({ cancelRefetch: false });
    }
  }, [queuedProposalId, proposalId, refreshDetail]);

  const pdf = useQuery({
    queryKey: reviewerPdfKey(stage, id, proposalId),
    queryFn: ({ signal }) => fetchReviewerPdf(id, { stage, signal, proposalId }),
    enabled: Boolean(proposalId && !task.isError && !waitingForDetail),
    staleTime: Infinity,
    gcTime: 60_000,
  });
  const blob = waitingForDetail || task.isError ? null : pdf.data;
  const url = useObjectUrl(blob);
  const error = useReviewerErrorMessage(task.error);
  const pdfError = useReviewerErrorMessage(pdf.error);

  async function retryPdf() {
    if (pdf.error?.response?.status === 409) {
      const refreshed = await refreshDetail({ cancelRefetch: false });
      if (refreshed.isError || refreshed.data?.versi_proposal?.id !== proposalId) return;
    }
    await pdf.refetch({ cancelRefetch: false });
  }

  return {
    state: {
      detail: task.data, loading: waitingForDetail,
      error, blob, url, pdfError, pdfLoading: pdf.isPending || Boolean(blob && !url),
    },
    reloadDetail: () => refreshDetail({ cancelRefetch: false }),
    retryPdf,
  };
}
