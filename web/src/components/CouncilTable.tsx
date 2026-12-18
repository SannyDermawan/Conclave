import { AnimatePresence, motion } from "motion/react";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { shortHex, usePrefersReducedMotion } from "../lib/cipher";
import { close, createCouncil, finalize, propose, vote, votedCount, type Choice, type Council } from "../lib/council";
import { Cipher } from "./Cipher";
import { CheckIcon, CrossIcon, EnvelopeIcon, LockIcon, ResetIcon } from "./icons";
import { Smoke } from "./Smoke";

const EASE = [0.23, 1, 0.32, 1] as const;

export const HERO_SIGNERS = [
  { id: "ana", name: "Ana", address: "0xA11ce5c0a7e2d1b9f3c84e6d27b0915fe4c2a3d1" },
  { id: "ben", name: "Ben", address: "0xB0b2e8d47c1a95f3e06b2d8c4a7f1e39d5c0b6e2" },
  { id: "chen", name: "Chen", address: "0xC4e1a7f3d92b05c8e6a1f4d7b3c90e2a58f6d1b4" },
];

const RECIPIENT = { label: "Northwind Studio", address: "0x8F3a6c1e5b9d24f07a3c8e1b6d5f2a90c7e49a91" };

function freshCouncil(): Council {
  const c = createCouncil("Treasury council", HERO_SIGNERS, 2, 48_200_000_000n);
  return propose(c, HERO_SIGNERS[0].address, {
    to: RECIPIENT.address,
    toLabel: RECIPIENT.label,
    memo: "Brand refresh, phase 2",
    amount: 12_500_000_000n,
    votingMinutes: 60 * 24,
  });
}

type Phase = "voting" | "counting" | "decrypting" | "done";

export type CouncilTableHandle = { focusFirstVote: () => void };

export const CouncilTable = forwardRef<CouncilTableHandle, { compact?: boolean }>(function CouncilTable(_, ref) {
  const [council, setCouncil] = useState<Council>(freshCouncil);
  const [phase, setPhase] = useState<Phase>("voting");
  const reduced = usePrefersReducedMotion();
  const firstVoteRef = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);

  useImperativeHandle(ref, () => ({
    focusFirstVote: () => {
      firstVoteRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
      firstVoteRef.current?.focus({ preventScroll: true });
    },
  }));

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const proposal = council.proposals[0];
  const voted = votedCount(proposal);
  const allVoted = voted === council.signers.length;

  const onVote = (signerId: string, choice: Choice) => setCouncil((c) => vote(c, proposal.id, signerId, choice));

  const onCount = () => {
    setPhase("counting");
    setCouncil((c) => close(c, proposal.id));
    const t1 = window.setTimeout(() => setPhase("decrypting"), reduced ? 300 : 1400);
    const t2 = window.setTimeout(
      () => {
        setCouncil((c) => finalize(c, proposal.id));
        setPhase("done");
      },
      reduced ? 600 : 2500,
    );
    timers.current.push(t1, t2);
  };

  const onReset = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    setCouncil(freshCouncil());
    setPhase("voting");
  };

  const status = useMemo(() => {
    if (phase === "counting") return "Counting on ciphertext";
    if (phase === "decrypting") return "Decrypting one bit";
    if (phase === "done") return proposal.passed ? "Approved" : "Rejected";
    if (allVoted) return "All votes sealed. Ready to count";
    const left = council.signers.length - voted;
    return `${left} vote${left === 1 ? "" : "s"} to go`;
  }, [phase, proposal.passed, allVoted, council.signers.length, voted]);

  const statusIcon =
    phase === "done" ? proposal.passed ? <CheckIcon className="text-text-1" /> : <CrossIcon className="text-text-1" /> : <LockIcon />;

  return (
    <div className="hero-stage relative">
      {/* Light behind the window */}
      <div className="hero-glow pointer-events-none absolute -inset-x-24 -inset-y-16" aria-hidden />

      <div className="hero-window relative">
        {/* Chimney: the result leaves here as white or gray smoke */}
        <div className="absolute left-1/2 top-0 z-10 h-14 w-10 -translate-x-1/2 -translate-y-full lg:left-[calc(50%+110px)]" aria-hidden>
          <div className="absolute bottom-0 left-1/2 h-11 w-7 -translate-x-1/2 rounded-t-[6px] border border-b-0 border-line-strong bg-[#111113]" />
          <div className="absolute left-1/2 top-[6px] h-2 w-10 -translate-x-1/2 rounded-[3px] border border-line-strong bg-surface-3" />
          {phase === "done" && proposal.passed !== undefined && <Smoke passed={proposal.passed} />}
          {(phase === "counting" || phase === "decrypting") && !reduced && (
            <motion.div
              className="absolute left-1/2 top-[-6px] h-3 w-3 -translate-x-1/2 rounded-full bg-text-3"
              animate={{ opacity: [0.2, 0.7, 0.2] }}
              transition={{ duration: 1, repeat: Infinity }}
            />
          )}
        </div>

        <div className="window-frame overflow-hidden">
          {/* Window bar */}
          <div className="flex h-11 items-center gap-3 border-b border-line px-4">
            <span className="flex gap-1.5" aria-hidden>
              <span className="h-2.5 w-2.5 rounded-full bg-[#2a2a2e]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#2a2a2e]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#2a2a2e]" />
            </span>
            <span className="mx-auto hidden h-7 items-center rounded-[8px] bg-white/[0.04] px-3 text-[12px] text-text-2 sm:flex">
              Conclave · Treasury council
            </span>
            <span className="ml-auto inline-flex h-6 items-center gap-1.5 rounded-full border border-line-strong px-2.5 text-[11.5px] text-text-2 sm:ml-0">
              <span className="h-1.5 w-1.5 rounded-full bg-text-2" aria-hidden />
              Preview · simulated, nothing on-chain
            </span>
          </div>

          <div className="grid lg:grid-cols-[208px_1fr]">
            {/* Sidebar */}
            <aside className="hidden border-r border-line p-4 lg:block" aria-label="Council">
              <p className="text-[13px] font-medium text-text-1">{council.name}</p>
              <p className="text-[12px] text-text-3">
                {council.threshold} of {council.signers.length} · cUSDC
              </p>
              <div className="mt-5 rounded-[12px] border border-line bg-white/[0.02] p-3">
                <p className="flex items-center gap-1.5 text-[11.5px] text-text-2">
                  <LockIcon width={12} height={12} /> Treasury balance
                </p>
                <Cipher seed={council.balanceHandle} length={12} className="mt-1 block text-[12px]" active={phase !== "done"} />
              </div>
              <nav className="mt-5 space-y-0.5 text-[13px]" aria-hidden>
                <p className="flex items-center justify-between rounded-[8px] bg-white/[0.06] px-2.5 py-1.5 text-text-1">
                  Proposals <span className="text-text-3">1</span>
                </p>
                <p className="flex items-center justify-between px-2.5 py-1.5 text-text-2">
                  Signers <span className="text-text-3">{council.signers.length}</span>
                </p>
                <p className="px-2.5 py-1.5 text-text-2">Activity</p>
              </nav>
              <div className="mt-5 border-t border-line pt-4">
                <p className="text-[11.5px] text-text-3">Open</p>
                <p className="mt-1.5 truncate text-[13px] text-text-1">#1 · Pay {proposal.toLabel}</p>
                <p className="text-[12px] text-text-3">
                  {voted} of {council.signers.length} voted
                </p>
              </div>
            </aside>

            {/* Proposal */}
            <div className="min-w-0 p-5 md:p-7">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] text-text-2">Proposal #{proposal.id}</span>
                <span className="chip" role="status" aria-live="polite">
                  {statusIcon}
                  <span className={phase === "done" ? "text-text-1" : ""}>{status}</span>
                </span>
              </div>
              <p className="mt-3 text-[24px] leading-[28px] tracking-[-0.72px] font-medium">Pay {proposal.toLabel}</p>
              <p className="mt-1 text-[14px] text-text-2">{proposal.memo}</p>

              <dl className="mt-5 grid grid-cols-3 gap-px overflow-hidden rounded-[12px] border border-line bg-line">
                <div className="min-w-0 bg-[#0c0c0d] p-3">
                  <dt className="text-[11.5px] text-text-3">Recipient</dt>
                  <dd className="mono mt-1 truncate text-[12.5px] text-text-1">{shortHex(proposal.to, 6, 4)}</dd>
                </div>
                <div className="min-w-0 bg-[#0c0c0d] p-3">
                  <dt className="flex items-center gap-1 text-[11.5px] text-text-3">
                    <LockIcon width={12} height={12} /> Amount
                  </dt>
                  <dd className="mt-1 min-w-0 truncate">
                    <Cipher seed={proposal.amountHandle} length={10} className="text-[12.5px]" />
                  </dd>
                </div>
                <div className="min-w-0 bg-[#0c0c0d] p-3">
                  <dt className="text-[11.5px] text-text-3">Rule</dt>
                  <dd className="mt-1 truncate text-[13px] text-text-1">
                    {council.threshold} of {council.signers.length} approve
                  </dd>
                </div>
              </dl>

              {/* Signers */}
              <ul className="mt-4 grid grid-cols-3 gap-2 md:gap-3" aria-label="Signers">
                {council.signers.map((s, i) => {
                  const sealed = proposal.votes[s.id];
                  return (
                    <li key={s.id} className="min-h-[142px] rounded-[14px] border border-line bg-white/[0.02] p-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-surface-3 text-[12px] font-medium text-text-1"
                          aria-hidden
                        >
                          {s.name[0]}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px] leading-[18px] font-medium">{s.name}</p>
                          <p className="mono truncate text-[11px] leading-[16px] text-text-3">{shortHex(s.address, 5, 3)}</p>
                        </div>
                      </div>
                      <AnimatePresence mode="wait" initial={false}>
                        {sealed ? (
                          <motion.div
                            key="sealed"
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: 0.22, ease: EASE }}
                            className="mt-4 flex flex-col items-start gap-2"
                          >
                            <span className="flex items-center gap-1.5 whitespace-nowrap text-[13px] text-text-1">
                              <EnvelopeIcon width={16} height={16} className="shrink-0" />
                              <span className="min-[400px]:hidden">Sealed</span>
                              <span className="hidden min-[400px]:inline">Vote sealed</span>
                            </span>
                            <Cipher seed={sealed.handle} length={8} active={phase !== "done"} className="text-[11.5px]" />
                            <span className="sr-only">{s.name}'s vote is encrypted. Nobody can see which way it went.</span>
                          </motion.div>
                        ) : (
                          <motion.div
                            key="buttons"
                            exit={{ opacity: 0, scale: 0.96 }}
                            transition={{ duration: 0.15, ease: EASE }}
                            className="mt-4 flex flex-col gap-2 xl:flex-row"
                          >
                            <button
                              ref={i === 0 ? firstVoteRef : undefined}
                              type="button"
                              className="btn btn-secondary btn-sm min-h-[44px] w-full xl:flex-1 xl:px-2"
                              onClick={() => onVote(s.id, "approve")}
                              aria-label={`${s.name}: approve`}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm min-h-[44px] w-full xl:flex-1 xl:px-2"
                              onClick={() => onVote(s.id, "reject")}
                              aria-label={`${s.name}: reject`}
                            >
                              Reject
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </li>
                  );
                })}
              </ul>

              {/* Count */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="max-w-[300px] text-[13px] leading-[19px] text-text-2" aria-live="polite">
                  {phase === "done"
                    ? proposal.passed
                      ? "Paid privately. The amount stays sealed, and the score is never shown."
                      : "Nothing was paid. Nobody learns who voted which way."
                    : "On chain, counting opens once everyone has voted or the deadline passes."}
                </p>
                {phase === "done" ? (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={onReset}>
                    <ResetIcon /> Run again
                  </button>
                ) : (
                  <button type="button" className="btn btn-inverse btn-sm" disabled={!allVoted || phase !== "voting"} onClick={onCount}>
                    {phase === "voting" ? "Count votes" : "Counting…"}
                  </button>
                )}
              </div>
            </div>
          </div>

          <ChainStrip council={council} />
        </div>
      </div>
    </div>
  );
});

export function ChainStrip({ council, title = "What BscScan sees", inWindow = true }: { council: Council; title?: string; inWindow?: boolean }) {
  const nameOf = (address?: string) => council.signers.find((s) => s.address === address)?.name;
  const rows = council.events.slice(-5);
  return (
    <section aria-label={title} className={inWindow ? "border-t border-line bg-black/40 px-5 py-4 md:px-7" : "mt-6 border-t border-line pt-4"}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[12.5px] font-medium text-text-1">{title}</h3>
        <span className="text-[11.5px] text-text-3">public data only</span>
      </div>
      <ol className="mt-2.5 space-y-1">
        <AnimatePresence initial={false}>
          {rows.map((e) => (
            <motion.li
              key={e.id}
              layout="position"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="grid grid-cols-[64px_1fr] items-baseline gap-3 text-[12px] leading-[18px] md:grid-cols-[72px_112px_1fr]"
            >
              <span className="mono text-[11.5px] text-text-1">{e.method}</span>
              <span className="mono hidden truncate text-[11.5px] text-text-3 md:block">
                {e.from ? shortHex(e.from, 5, 3) : "anyone"}
              </span>
              <span className="min-w-0 truncate text-text-2">
                {e.method === "vote" ? `${nameOf(e.from) ?? "signer"} voted · ` : ""}
                {e.detail}
                {e.handle && <span className="mono text-text-3"> · {shortHex(e.handle, 8, 4)}</span>}
              </span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </section>
  );
}
