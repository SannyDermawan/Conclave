// A local simulation of the Conclave contract rules, used by Preview mode and the hero.
// It mirrors the contract: votes are sealed when cast, the tally is never exposed,
// and only a pass/fail bit comes out after counting. Nothing here touches a chain.
import { randomHandle } from "./cipher";

export type Choice = "approve" | "reject";

export type Signer = { id: string; name: string; address: string };

export type ChainEvent = {
  id: string;
  method: "propose" | "vote" | "close" | "finalize" | "transfer";
  from?: string;
  /** What a block explorer can show: addresses, handles and flags. Never a vote or an amount. */
  detail: string;
  handle?: string;
};

export type Stage = "voting" | "counting" | "decrypting" | "executed" | "rejected";

export type Proposal = {
  id: number;
  to: string;
  toLabel: string;
  memo: string;
  /** Clear amount in token base units. Only shown in Signer view. */
  amount: bigint;
  amountHandle: string;
  /** Sealed choices. The UI must not render these except to the voter in Signer view. */
  votes: Record<string, { choice: Choice; handle: string } | undefined>;
  stage: Stage;
  passed?: boolean;
  /** Amount actually moved by finalize. Zero when it failed or the balance was too low. */
  paid?: bigint;
  passedHandle?: string;
  createdAt: number;
  deadline: number;
};

export type Council = {
  name: string;
  signers: Signer[];
  threshold: number;
  /** Clear balance, signers only. */
  balance: bigint;
  balanceHandle: string;
  proposals: Proposal[];
  events: ChainEvent[];
};

let eventSeq = 0;
const evt = (e: Omit<ChainEvent, "id">): ChainEvent => ({ ...e, id: `e${++eventSeq}` });

export const TOKEN = { symbol: "cUSDC", decimals: 6 };

export function formatAmount(units: bigint): string {
  const whole = units / 10n ** BigInt(TOKEN.decimals);
  const frac = units % 10n ** BigInt(TOKEN.decimals);
  const fracStr = frac === 0n ? "" : "." + frac.toString().padStart(TOKEN.decimals, "0").replace(/0+$/, "").slice(0, 2);
  return `${whole.toLocaleString("en-US")}${fracStr} ${TOKEN.symbol}`;
}

export function parseAmount(input: string): bigint | null {
  const m = input.trim().replace(/,/g, "").match(/^(\d{1,12})(?:\.(\d{1,6}))?$/);
  if (!m) return null;
  return BigInt(m[1]) * 10n ** 6n + BigInt((m[2] ?? "").padEnd(6, "0"));
}

export function createCouncil(name: string, signers: Signer[], threshold: number, balance: bigint): Council {
  if (signers.length < 2 || signers.length > 7) throw new Error("A council needs 2 to 7 signers.");
  if (threshold < 1 || threshold > signers.length) throw new Error("Threshold must be between 1 and the number of signers.");
  return { name, signers, threshold, balance, balanceHandle: randomHandle(), proposals: [], events: [] };
}

export function propose(
  c: Council,
  by: string,
  input: { to: string; toLabel: string; memo: string; amount: bigint; votingMinutes: number },
): Council {
  const amountHandle = randomHandle();
  const id = c.proposals.length + 1;
  const now = Date.now();
  const p: Proposal = {
    id,
    to: input.to,
    toLabel: input.toLabel,
    memo: input.memo,
    amount: input.amount,
    amountHandle,
    votes: {},
    stage: "voting",
    createdAt: now,
    deadline: now + input.votingMinutes * 60_000,
  };
  return {
    ...c,
    proposals: [...c.proposals, p],
    events: [...c.events, evt({ method: "propose", from: by, detail: `to ${input.to} · amount sealed`, handle: amountHandle })],
  };
}

export function vote(c: Council, proposalId: number, signerId: string, choice: Choice): Council {
  const p = c.proposals.find((x) => x.id === proposalId);
  if (!p || p.stage !== "voting") throw new Error("Voting is closed for this proposal.");
  if (p.votes[signerId]) throw new Error("This signer already voted. Votes can't be changed.");
  const signer = c.signers.find((s) => s.id === signerId);
  if (!signer) throw new Error("Only signers can vote.");
  const handle = randomHandle();
  return {
    ...c,
    proposals: c.proposals.map((x) => (x.id === proposalId ? { ...x, votes: { ...x.votes, [signerId]: { choice, handle } } } : x)),
    events: [...c.events, evt({ method: "vote", from: signer.address, detail: "ballot sealed", handle })],
  };
}

/** Counting compares the sealed tally with the threshold. Signers who did not vote count as Reject. */
export function close(c: Council, proposalId: number): Council {
  const p = c.proposals.find((x) => x.id === proposalId);
  if (!p || p.stage !== "voting") throw new Error("Only an open proposal can be counted.");
  const passedHandle = randomHandle();
  return {
    ...c,
    proposals: c.proposals.map((x) => (x.id === proposalId ? { ...x, stage: "decrypting", passedHandle } : x)),
    events: [...c.events, evt({ method: "close", detail: "tally compared on ciphertext · result bit marked public", handle: passedHandle })],
  };
}

export function finalize(c: Council, proposalId: number): Council {
  const p = c.proposals.find((x) => x.id === proposalId);
  if (!p || p.stage !== "decrypting") throw new Error("Finalize runs once, after counting.");
  const yes = Object.values(p.votes).filter((v) => v?.choice === "approve").length;
  const passed = yes >= c.threshold;
  // A passed payment larger than the balance moves zero, like the ERC-7984 token does.
  const paid = passed && p.amount <= c.balance ? p.amount : 0n;
  const events = [...c.events, evt({ method: "finalize", detail: `passed = ${passed} · KMS proof checked` })];
  if (passed) events.push(evt({ method: "transfer", detail: `to ${p.to} · amount sealed`, handle: randomHandle() }));
  return {
    ...c,
    balance: c.balance - paid,
    balanceHandle: paid > 0n ? randomHandle() : c.balanceHandle,
    proposals: c.proposals.map((x) => (x.id === proposalId ? { ...x, stage: passed ? "executed" : "rejected", passed, paid } : x)),
    events,
  };
}

export function votedCount(p: Proposal): number {
  return Object.values(p.votes).filter(Boolean).length;
}
