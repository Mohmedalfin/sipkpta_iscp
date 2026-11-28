export const ISCP_POLICY = Object.freeze({
  stage: "ISCP",
  prerequisiteStage: "KP",
  proposalEnvironment: "SIPKITA_ISCP_PROPOSAL_CODE",
  forbiddenProposalCodes: Object.freeze(["PROPOSAL_KP"]),
  forbiddenProposalEnvironment: null,
  prerequisiteFlag: 'is_prasyarat_kp_terpenuhi',
  eligibilitySourceKey: 'eligible_kp_pengajuan_id',
  eligibilityPeriodsKey: 'periode_iscp'
});
