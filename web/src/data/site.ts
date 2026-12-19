// Values shown on the site. Proof figures must come from real results only.
export const REPO_URL = "https://github.com/SannyDermawan/Conclave";
export const THREAD_URL = "https://x.com/saypotsan/status/2134318321671795181";
export const PITCH_URL = "https://www.youtube.com/watch?v=qHjzFK7-Td8";

export const PROOF = {
  /** From `npm test` on the latest commit. Update when the suite changes. */
  contractTests: { passing: 22, failing: 0 },
  /** Filled in after the first BSC testnet deployment. Empty means nothing is claimed yet. */
  network: "BSC testnet (chain 97)",
  councilAddress: "0x08eaDCe87f5CFb03349773Eb869360147DAac576" as string,
  factoryAddress: "0xc694C672a1d4cFC3EEeaA23979f75B1941a369DF" as string,
  passedProposalTx: "0xaf0dceb24decce6637ec75fe9fbce24661f5705624da236e69774a6d63bcac48" as string,
  rejectedProposalTx: "0x526c463eb6d772a1a8f6456cd4b4ac238a45a1807371fec586419e0133fff085" as string,
};

export const EXPLORER = "https://testnet.bscscan.com";
