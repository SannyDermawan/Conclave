// Replay of the real run on BSC testnet. Every hash links to the explorer, and the
// "Check on chain" panel reads the council contract directly from the browser.
// Votes are never shown here, not even in the replay: only that a sealed vote exists.
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { createPublicClient, http, type Address, type Hex, type PublicClient } from "viem";
import { bscTestnet } from "viem/chains";
import replay from "../data/replay.bscTestnet.json";
import { EXPLORER } from "../data/site";
import { shortHex, usePrefersReducedMotion } from "../lib/cipher";
import { conclaveAbi } from "../lib/chain/abi";
import { readCouncil, readProposal, ZERO_HANDLE, type ChainProposal } from "../lib/chain/client";
import { formatAmount } from "../lib/council";
import { CheckIcon, CrossIcon, EnvelopeIcon, ExternalIcon, LockIcon, ResetIcon } from "./icons";

const EASE = [0.23, 1, 0.32, 1] as const;
const STEP_MS = 1400;
/** Same public endpoint the Zama SDK uses for BSC testnet. It allows browser requests. */
const RPC_URL = "https://bsc-testnet.bnbchain.org";

type SignerKey = "ana" | "ben" | "chen";
const NAMES: Record<SignerKey, string> = { ana: "Ana", ben: "Ben", chen: "Chen" };
const KEYS: SignerKey[] = ["ana", "ben", "chen"];

type Stage = "none" | "voting" | "counted" | "executed" | "rejected";
type View = {
  exists: boolean;
  funded: boolean;
  proposals: Record<number, { stage: Stage; voted: Set<SignerKey> }>;
};

type Step = { label: string; hash: Hex; from: Address; who: string; kind: "tx" } | { label: string; kind: "pause" };

function nameOf(addr: string): string {
  const k = KEYS.find((k) => replay.signers[k].toLowerCase() === addr.toLowerCase());
  return k ? NAMES[k] : shortHex(addr);
}

/** Readable label for a recorded step. */
function prettyLabel(step: string): string {
  if (step.startsWith("create council")) return "Create the council, 2 of 3";
  if (step.startsWith("fund treasury")) return "Fund the treasury, amount sealed";
  let m = step.match(/^propose #(\d+)/);
  if (m) return `Propose payment #${m[1]}`;
  m = step.match(/^vote #(\d+) \((\w+)/);
  if (m) return `${m[2]} votes on #${m[1]}, vote sealed`;
  m = step.match(/^close #(\d+) \(all voted\)/);
  if (m) return `Count #${m[1]} early: all 3 voted`;
  m = step.match(/^close #(\d+)/);
  if (m) return `Count #${m[1]} on ciphertext`;
  m = step.match(/^finalize #(\d+) \((\w+)\)/);
  if (m) return `Finalize #${m[1]}: ${m[2] === "passed" ? "approved and paid" : "rejected, nothing paid"}`;
  return step;
}

const STEPS: Step[] = (() => {
  const out: Step[] = [];
  for (const t of replay.txs) {
    if (t.step.includes("(deadline passed)")) {
      out.push({ kind: "pause", label: "Voting window on #2 closes. Chen never voted, so that counts as Reject." });
    }
    out.push({ kind: "tx", label: t.step, hash: t.hash as Hex, from: t.from as Address, who: t.step.startsWith("close") || t.step.startsWith("finalize") ? "anyone" : nameOf(t.from) });
  }
  return out;
})();

/** State of the council after the first `upto` steps have happened. */
function viewAt(upto: number): View {
  const v: View = { exists: false, funded: false, proposals: {} };
  for (const s of STEPS.slice(0, upto)) {
    if (s.kind !== "tx") continue;
    const l = s.label;
    if (l.startsWith("create council")) v.exists = true;
    else if (l.startsWith("fund treasury")) v.funded = true;
    let m = l.match(/^propose #(\d+)/);
    if (m) v.proposals[+m[1]] = { stage: "voting", voted: new Set() };
    m = l.match(/^vote #(\d+) \((\w+)/);
    if (m) v.proposals[+m[1]]?.voted.add(m[2].toLowerCase() as SignerKey);
    m = l.match(/^close #(\d+)/);
    if (m && v.proposals[+m[1]]) v.proposals[+m[1]].stage = "counted";
    m = l.match(/^finalize #(\d+) \((\w+)\)/);
    if (m && v.proposals[+m[1]]) v.proposals[+m[1]].stage = m[2] === "passed" ? "executed" : "rejected";
  }
  return v;
}

let client: PublicClient | null = null;
function publicClient() {
  client ??= createPublicClient({ chain: bscTestnet, transport: http(RPC_URL, { timeout: 12_000, retryCount: 1 }) }) as PublicClient;
  return client;
}

export function ReplayView() {
  const reduced = usePrefersReducedMotion();
  const [at, setAt] = useState(STEPS.length);
  const [playing, setPlaying] = useState(false);
  const view = useMemo(() => viewAt(at), [at]);

  useEffect(() => {
    if (!playing) return;
    if (at >= STEPS.length) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setAt((a) => a + 1), reduced ? 600 : STEP_MS);
    return () => clearTimeout(t);
  }, [playing, at, reduced]);

  const sv = replay.signerView;
  const recorded = new Date(replay.recordedAt);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="tag-box">replay / bsc testnet</span>
          <h1 className="app-title mt-4">Demo <span className="serif">treasury</span>.</h1>
          <p className="mt-1 text-[15px] text-text-2">
            2 of 3 signers must approve · cUSDC ·{" "}
            <span className="whitespace-nowrap">
              recorded {recorded.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
            </span>
          </p>
        </div>
        <a
          className="btn btn-secondary btn-sm"
          href={`${EXPLORER}/address/${replay.council}`}
          target="_blank"
          rel="noreferrer"
        >
          Council {shortHex(replay.council)} <ExternalIcon />
        </a>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-12">
        {/* Steps */}
        <section className="card min-w-0 self-start p-2 lg:col-span-5" aria-labelledby="steps-title">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2 pt-3">
            <h2 id="steps-title" className="whitespace-nowrap text-[14px] text-text-2">
              {STEPS.filter((s) => s.kind === "tx").length} transactions, in order
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="btn btn-ghost btn-sm h-9"
                onClick={() => {
                  if (playing) return setPlaying(false);
                  if (at >= STEPS.length) setAt(0);
                  setPlaying(true);
                }}
              >
                {playing ? "Pause" : at >= STEPS.length ? "Replay" : "Play"}
              </button>
              <button type="button" className="btn btn-ghost btn-sm h-9" aria-label="Back to start" onClick={() => (setPlaying(false), setAt(0))}>
                <ResetIcon />
              </button>
            </div>
          </div>
          <ol className="pb-1">
            {STEPS.map((s, i) => {
              const done = i < at;
              const current = i === at - 1;
              return (
                <li key={i}>
                  {s.kind === "pause" ? (
                    <button
                      type="button"
                      onClick={() => (setPlaying(false), setAt(i + 1))}
                      className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-2 text-left text-[13px] transition-colors duration-150 ${
                        current ? "bg-surface-3" : "hover:bg-surface-3/60"
                      } ${done ? "text-text-2" : "text-text-3"}`}
                    >
                      <span className="w-5 shrink-0 text-center" aria-hidden>
                        ·
                      </span>
                      {s.label}
                    </button>
                  ) : (
                    <div
                      className={`flex min-h-[52px] items-center gap-3 rounded-[12px] px-3 py-2 transition-colors duration-150 ${
                        current ? "bg-surface-3" : "hover:bg-surface-3/60"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => (setPlaying(false), setAt(i + 1))}
                        aria-current={current ? "step" : undefined}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span
                          className={`mono w-5 shrink-0 text-center text-[12px] ${done ? "text-text-1" : "text-text-3"}`}
                          aria-hidden
                        >
                          {done ? <CheckIcon className="mx-auto" /> : STEPS.slice(0, i + 1).filter((x) => x.kind === "tx").length}
                        </span>
                        <span className="min-w-0">
                          <span className={`block text-[14.5px] leading-[20px] sm:truncate ${done ? "text-text-1" : "text-text-2"}`}>{prettyLabel(s.label)}</span>
                          <span className="block text-[12.5px] text-text-3">sent by {s.who === "anyone" ? `${nameOf(s.from)} (anyone may)` : s.who}</span>
                        </span>
                      </button>
                      <a
                        href={`${EXPLORER}/tx/${s.hash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mono inline-flex shrink-0 items-center gap-1 rounded-md px-1 text-[12px] text-text-2 underline decoration-line-strong underline-offset-4 hover:text-text-1 hover:decoration-text-1"
                        aria-label={`${prettyLabel(s.label)} on BscScan`}
                      >
                        {shortHex(s.hash, 6, 4)}
                        <ExternalIcon />
                      </a>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        {/* State */}
        <div className="min-w-0 space-y-4 lg:col-span-7">
          <section className="card p-5" aria-label="Treasury">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] text-text-2">Treasury balance</h2>
              <LockIcon className="text-text-2" />
            </div>
            <p className="mt-3 text-[15px] text-text-1">
              {!view.exists ? "No council yet." : !view.funded ? "Empty." : "Sealed on chain. Only the three signers can decrypt it."}
            </p>
            {view.funded && (
              <p className="mt-2 text-[13px] leading-[20px] text-text-2">
                After the run, Ana decrypted it as a signer: funded with {formatAmount(BigInt(sv.funded))}, now{" "}
                {formatAmount(BigInt(sv.treasuryAfter))}.
              </p>
            )}
          </section>

          {[1, 2].map((id) => (
            <ReplayProposal key={id} id={id} state={view.proposals[id]} />
          ))}

          <ChainCheck />
        </div>
      </div>
    </>
  );
}

function ReplayProposal({ id, state }: { id: number; state?: { stage: Stage; voted: Set<SignerKey> } }) {
  const meta = replay.proposals.find((p) => p.id === id)!;
  const sv = replay.signerView;
  const stageText: Record<Stage, string> = {
    none: "Not proposed yet",
    voting: "Voting",
    counted: "Counted, result sealed",
    executed: "Approved",
    rejected: "Rejected",
  };
  return (
    <section className="card p-5" aria-label={`Proposal ${id}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-text-2">Proposal #{id}</p>
          <h3 className="mt-1 text-[18px] leading-[26px] text-text-1">{meta.memo}</h3>
        </div>
        <motion.span
          key={state?.stage ?? "none"}
          initial={{ opacity: 0, y: -2 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: EASE }}
          className="chip shrink-0"
        >
          {state?.stage === "executed" && <CheckIcon />}
          {state?.stage === "rejected" && <CrossIcon />}
          {stageText[state?.stage ?? "none"]}
        </motion.span>
      </div>
      <dl className="mt-4 grid grid-cols-[96px_minmax(0,1fr)] sm:grid-cols-[110px_minmax(0,1fr)] gap-y-2 text-[14px]">
        <dt className="text-text-2">Recipient</dt>
        <dd className="mono text-[13px] text-text-1">{shortHex(replay.recipient, 6, 4)}</dd>
        <dt className="text-text-2">Amount</dt>
        <dd className="flex items-center gap-2 text-text-1">
          <LockIcon className="text-text-2" /> sealed on chain
        </dd>
        <dt className="text-text-2">Paid</dt>
        <dd className="text-text-1">
          {state?.stage === "executed"
            ? `Yes. Signers decrypt ${formatAmount(BigInt(sv.proposal1Moved))}.`
            : state?.stage === "rejected"
              ? "Nothing. The transfer never ran."
              : "Not yet"}
        </dd>
      </dl>
      <ul className="mt-4 grid grid-cols-3 gap-2">
        {KEYS.map((k) => {
          const voted = state?.voted.has(k);
          return (
            <li key={k} className="min-w-0 rounded-[12px] border border-line bg-surface-2 px-2.5 py-2.5 sm:px-3">
              <p className="text-[14px] text-text-1">{NAMES[k]}</p>
              <p className={`mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-[12px] sm:text-[12.5px] ${voted ? "text-text-1" : "text-text-3"}`}>
                {voted && <EnvelopeIcon className="shrink-0" />}
                {voted ? "Vote sealed" : state?.stage === "voting" ? "Not voted yet" : state ? "No vote" : "–"}
              </p>
            </li>
          );
        })}
      </ul>
      {state && (state.stage === "executed" || state.stage === "rejected") && (
        <p className="mt-3 text-[12.5px] leading-[19px] text-text-3">
          How each signer voted, and the approve count, were never decrypted. Only the pass or fail bit was.
        </p>
      )}
    </section>
  );
}

type Check =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; name: string; signers: number; threshold: number; proposals: ChainProposal[]; tallies: Hex[]; block: bigint };

function ChainCheck() {
  const [check, setCheck] = useState<Check>({ status: "idle" });
  const council = replay.council as Address;

  const run = async () => {
    setCheck({ status: "loading" });
    try {
      const c = publicClient();
      const [info, p1, p2, t1, t2, block] = await Promise.all([
        readCouncil(c, council),
        readProposal(c, council, 1n),
        readProposal(c, council, 2n),
        c.readContract({ address: council, abi: conclaveAbi, functionName: "tallyHandle", args: [1n] } as never) as Promise<Hex>,
        c.readContract({ address: council, abi: conclaveAbi, functionName: "tallyHandle", args: [2n] } as never) as Promise<Hex>,
        c.getBlockNumber(),
      ]);
      setCheck({ status: "ok", name: info.name, signers: info.signers.length, threshold: info.threshold, proposals: [p1, p2], tallies: [t1, t2], block });
    } catch (e) {
      setCheck({ status: "error", message: e instanceof Error ? e.message.split("\n")[0] : "Could not reach BSC testnet." });
    }
  };

  const stageWord = (s: string) => (s === "executed" ? "Executed" : s === "rejected" ? "Rejected" : s === "decrypting" ? "Counted" : s === "voting" ? "Voting" : "None");

  return (
    <section className="card p-5" aria-labelledby="check-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="check-title" className="text-[15px] text-text-1">
            Check on chain
          </h2>
          <p className="mt-1 text-[13px] text-text-2">Reads the council contract from BSC testnet now, from your browser.</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={run} disabled={check.status === "loading"}>
          {check.status === "loading" ? "Reading…" : check.status === "ok" ? "Read again" : "Read contract"}
        </button>
      </div>
      <div aria-live="polite">
        {check.status === "error" && <p className="mt-4 text-[13px] text-danger">{check.message}</p>}
        {check.status === "ok" && (
          <div className="mt-4 space-y-3 text-[13px]">
            <p className="text-text-2">
              “{check.name}”, {check.threshold} of {check.signers} · block {check.block.toString()}
            </p>
            {check.proposals.map((p, i) => (
              <div key={i} className="rounded-[12px] border border-line bg-surface-2 p-3">
                <p className="text-text-1">
                  #{p.id.toString()} · {stageWord(p.stage)} · {p.voters} sealed votes
                </p>
                <dl className="mono mt-2 grid grid-cols-[112px_minmax(0,1fr)] gap-y-1 text-[12px] text-text-2">
                  <dt>amount</dt>
                  <dd className="truncate">{p.amountHandle}</dd>
                  <dt>approve count</dt>
                  <dd className="truncate">{check.tallies[i] === ZERO_HANDLE ? "none" : check.tallies[i]}</dd>
                  <dt>result bit</dt>
                  <dd className="truncate">{p.passedHandle}</dd>
                </dl>
              </div>
            ))}
            <p className="text-[12.5px] leading-[19px] text-text-3">
              These are ciphertext handles. The amount and the approve count have no public decryption, so they stay sealed. Only the
              result bit was made public, and the stage shows it.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
