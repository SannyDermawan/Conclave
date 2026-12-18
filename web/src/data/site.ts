// Values shown on the site. Proof figures must come from real results only.
export const REPO_URL = "https://github.com/SannyDermawan/Conclave";

export const PROOF = {
  /** From `npm test` on the latest commit. Update when the suite changes. */
  contractTests: { passing: 21, failing: 0 },
  /** Filled in after the first BSC testnet deployment. Empty means nothing is claimed yet. */
  network: "BSC testnet (chain 97)",
  councilAddress: "0xb9975Be57D744aBE81CE158e67AFE7eDCeAFd351" as string,
  factoryAddress: "0x8E78eE3385bd57B0415a03B9f6bf39a70f6B8E93" as string,
  passedProposalTx: "0x4ddb99445d826c1457ab1446dd147ce7b77a4eda46abb15f1b318593126966a0" as string,
  rejectedProposalTx: "0x293f8087aca10b38b37770c5edc19cea1ec8f2c58303a2284c531db7464af789" as string,
};

export const EXPLORER = "https://testnet.bscscan.com";
