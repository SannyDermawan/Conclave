// Values shown on the site. Proof figures must come from real results only.
export const REPO_URL = "https://github.com/SannyDermawan/Conclave";

export const PROOF = {
  /** From `npm test` on the latest commit. Update when the suite changes. */
  contractTests: { passing: 21, failing: 0 },
  /** Filled in after the first BSC testnet deployment. Empty means nothing is claimed yet. */
  network: "BSC testnet (chain 97)",
  factoryAddress: "0x8E78eE3385bd57B0415a03B9f6bf39a70f6B8E93" as string,
  passedProposalTx: "" as string,
  rejectedProposalTx: "" as string,
};

export const EXPLORER = "https://testnet.bscscan.com";
