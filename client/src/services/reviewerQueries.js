export const REVIEWER_LIST_FAMILIES = Object.freeze({
  KP: 'reviewer-kp-list',
  ISCP: 'reviewer-iscp-list',
  TA: 'reviewer-ta-list',
});

export const reviewerListKey = (stage) => REVIEWER_LIST_FAMILIES[stage];
export const REVIEWER_DETAIL_FAMILY = 'reviewer-proposal-detail';
export const reviewerDetailKey = (stage, id) => [REVIEWER_DETAIL_FAMILY, stage, id];
export const reviewerPdfKey = (stage, id, proposalId) => ['reviewer-proposal-pdf', stage, id, proposalId];
export const REVIEWER_HISTORY_QUERY = 'reviewer-history';
