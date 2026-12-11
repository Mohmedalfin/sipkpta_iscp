import { useEffect, useState } from 'react';
import { reviewerError } from '../services/reviewerProposal.js';

export default function useReviewerErrorMessage(error) {
  const [resolved, setResolved] = useState(null);
  useEffect(() => {
    if (!error) return undefined;
    let active = true;
    void reviewerError(error).then((message) => { if (active) setResolved({ error, message }); });
    return () => { active = false; };
  }, [error]);
  return !error ? '' : resolved?.error === error ? resolved.message : 'Permintaan gagal. Coba kembali.';
}
