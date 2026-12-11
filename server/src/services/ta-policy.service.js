export const TA_POLICY = Object.freeze({
  stage: "TA",
  minimumGuidanceSessions: 10,
  prerequisiteStage: "ISCP",
  proposalEnvironment: "SIPKITA_TA_PROPOSAL_CODE",
  forbiddenProposalCodes: Object.freeze(["PROPOSAL_KP", "PROPOSAL_ISCP"]),
  forbiddenProposalEnvironment: 'SIPKITA_ISCP_PROPOSAL_CODE',
  prerequisiteFlag: 'basic_prerequisite_met',
  eligibilitySourceKey: 'eligible_iscp_pengajuan_id',
  eligibilityPeriodsKey: 'periode_ta'
});
