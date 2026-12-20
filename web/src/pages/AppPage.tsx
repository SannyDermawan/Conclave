import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Cipher } from "../components/Cipher";
import { ChainStrip, HERO_SIGNERS } from "../components/CouncilTable";
import { CheckIcon, CrossIcon, EnvelopeIcon, EyeIcon, LockIcon } from "../components/icons";
import { Smoke } from "../components/Smoke";
import { ReplayView } from "../components/ReplayView";
import { AppShell, Spinner, type Section } from "../components/app/AppShell";
import { Councils } from "../components/app/Councils";
import { WalletProvider } from "../lib/wallet";
import { getAddress, isAddress, type Address } from "viem";
import { useSearchParams } from "react-router-dom";
import { randomHandle, shortHex, usePrefersReducedMotion } from "../lib/cipher";
import { close, createCouncil, finalize, formatAmount, parseAmount, propose, vote, votedCount, type Choice, type Council, type Proposal } from "../lib/council";

const EASE = [0.23, 1, 0.32, 1] as const;


export default function AppPage() {
  return (
    <WalletProvider>
      <AppRoutes />
    </WalletProvider>
  );
}

const TITLES: Record<Section, string> = { councils: "Councils", replay: "Recorded run", preview: "Sandbox" };

function AppRoutes() {
  const [params, setParams] = useSearchParams();
  const asked = params.get("mode");
  const section: Section = asked === "preview" || asked === "replay" ? asked : "councils";
  const raw = params.get("c");
  const open = raw && isAddress(raw) ? getAddress(raw) : null;
  const go = (s: Section) => {
    setParams(s === "councils" ? {} : { mode: s });
    window.scrollTo({ top: 0 });
  };
  const openCouncil = (a: Address | null) => {
    setParams(a ? { c: a } : {});
    window.scrollTo({ top: 0 });
  };
  return (
    <AppShell section={section} onSection={go} title={TITLES[section]}>
      {section === "councils" ? (
        <Councils open={open} onOpen={openCouncil} />
      ) : section === "replay" ? (
        <div className="mx-auto max-w-[1180px]">
          <ReplayView />
        </div>
      ) : (
        <div className="mx-auto max-w-[1180px]">
          <PreviewView />
        </div>
      )}
    </AppShell>
  );
}

type TxStatus = "encrypting" | "waiting" | "sent" | "confirmed" | "decrypting" | "failed";
const TX_LABEL: Record<TxStatus, string> = {
  encrypting: "Encrypting",
  waiting: "Waiting for signature",
  sent: "Sent",
  confirmed: "Confirmed",
  decrypting: "Decrypting",
  failed: "Failed",
};

function demoCouncil(): Council {
  let c = createCouncil("Treasury council", HERO_SIGNERS, 2, 48_200_000_000n);
  c = propose(c, HERO_SIGNERS[1].address, {
    to: "0x5d1C9e07b2A4f3E86c0D1a2B9e7F4c3A6b8D2e51",
    toLabel: "Lighthouse Audits",
    memo: "Security review, milestone 1",
    amount: 8_000_000_000n,
    votingMinutes: 60 * 48,
  });
  return c;
}

/** Runs a simulated transaction through the same states a real one goes through. Preview only. */
function useSimulatedTx() {
  const [status, setStatus] = useState<TxStatus | null>(null);
  const [label, setLabel] = useState("");
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const run = (what: string, steps: TxStatus[], onDone: () => void) => {
    timers.current.forEach(clearTimeout);
    setLabel(what);
    steps.forEach((s, i) => timers.current.push(window.setTimeout(() => setStatus(s), i * 450)));
    timers.current.push(
      window.setTimeout(() => {
        onDone();
        setStatus("confirmed");
      }, steps.length * 450)
    );
    timers.current.push(window.setTimeout(() => setStatus(null), steps.length * 450 + 4000));
  };
  return { status, label, run, busy: status !== null && status !== "confirmed" && status !== "failed" };
}

function PreviewView() {
  const [council, setCouncil] = useState<Council>(demoCouncil);
  const [actingAs, setActingAs] = useState(HERO_SIGNERS[0].id);
  const [selected, setSelected] = useState<number>(1);
  const [composeOpen, setComposeOpen] = useState(false);
  const [balanceShown, setBalanceShown] = useState(false);
  const tx = useSimulatedTx();

  const me = council.signers.find((s) => s.id === actingAs)!;
  const proposal = council.proposals.find((p) => p.id === selected) ?? council.proposals[0];

  return (
    <>
      <div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="tag-box">preview / simulated, nothing sent on chain</span>
            </div>
            <h1 className="app-title mt-4">{council.name}</h1>
            <p className="mt-1 text-[15px] text-text-2">
              {council.threshold} of {council.signers.length} signers must approve · cUSDC
            </p>
          </div>
          <label className="flex items-center gap-3 text-[14px] text-text-2">
            Acting as
            <select
              className="input h-11 w-auto pr-8"
              value={actingAs}
              onChange={(e) => {
                setActingAs(e.target.value);
                setBalanceShown(false);
              }}
            >
              {council.signers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {shortHex(s.address, 5, 3)}
                </option>
              ))}
            </select>
          </label>
        </div>

        <TxBanner status={tx.status} label={tx.label} />

        <div className="mt-8 grid gap-4 lg:grid-cols-12">
          {/* Left column */}
          <div className="min-w-0 space-y-4 lg:col-span-4">
            <section className="card p-5" aria-labelledby="balance-title">
              <div className="flex items-center justify-between">
                <h2 id="balance-title" className="text-[14px] text-text-2">
                  Treasury balance
                </h2>
                <LockIcon className="text-text-2" />
              </div>
              <div className="mt-3 min-h-[32px] text-[24px] leading-[32px] tracking-[-0.6px]" aria-live="polite">
                {balanceShown ? (
                  <span className="mono text-[22px] text-text-1">{formatAmount(council.balance)}</span>
                ) : (
                  <Cipher seed={council.balanceHandle} length={16} className="text-[18px]" />
                )}
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm mt-4 w-full"
                disabled={tx.busy}
                onClick={() => {
                  if (balanceShown) return setBalanceShown(false);
                  tx.run("Reveal balance to " + me.name, ["waiting", "sent", "decrypting"], () => setBalanceShown(true));
                }}
              >
                <EyeIcon /> {balanceShown ? "Hide balance" : `Reveal to ${me.name}`}
              </button>
              <p className="mt-3 text-[12.5px] leading-[19px] text-text-3">Only signers can decrypt the balance. It is never public.</p>
            </section>

            <section className="card p-2" aria-labelledby="list-title">
              <div className="flex items-center justify-between px-3 pb-2 pt-3">
                <h2 id="list-title" className="text-[14px] text-text-2">
                  Proposals
                </h2>
                <button type="button" className="btn btn-ghost btn-sm h-9" onClick={() => setComposeOpen(true)}>
                  New
                </button>
              </div>
              <ul>
                {[...council.proposals].reverse().map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(p.id)}
                      aria-current={p.id === proposal.id}
                      className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-[12px] px-3 py-2 text-left transition-colors duration-150 ${
                        p.id === proposal.id ? "bg-surface-3" : "hover:bg-surface-3/60"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] text-text-1">
                          #{p.id} · Pay {p.toLabel}
                        </span>
                        <span className="block text-[13px] text-text-2">
                          {votedCount(p)} of {council.signers.length} voted
                        </span>
                      </span>
                      <StageChip p={p} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Detail */}
          <div className="min-w-0 lg:col-span-8">
            <ProposalDetail
              council={council}
              proposal={proposal}
              meId={actingAs}
              busy={tx.busy}
              onVote={(choice) =>
                tx.run(`${me.name} votes on #${proposal.id}`, ["encrypting", "waiting", "sent"], () =>
                  setCouncil((c) => vote(c, proposal.id, actingAs, choice))
                )
              }
              onClose={() => tx.run(`Count #${proposal.id}`, ["waiting", "sent"], () => setCouncil((c) => close(c, proposal.id)))}
              onFinalize={() => tx.run(`Finalize #${proposal.id}`, ["decrypting", "waiting", "sent"], () => setCouncil((c) => finalize(c, proposal.id)))}
            />
          </div>
        </div>
      </div>

      <AnimatePresence>
        {composeOpen && (
          <ComposeDialog
            onCancel={() => setComposeOpen(false)}
            onSubmit={(input) => {
              setComposeOpen(false);
              tx.run(`${me.name} proposes a payment`, ["encrypting", "waiting", "sent"], () => {
                setCouncil((c) => {
                  const next = propose(c, me.address, input);
                  setSelected(next.proposals.length);
                  return next;
                });
              });
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function StageChip({ p }: { p: Proposal }) {
  const text =
    p.stage === "voting"
      ? "Voting"
      : p.stage === "decrypting"
      ? "Counted"
      : p.stage === "executed"
      ? "Approved"
      : p.stage === "rejected"
      ? "Rejected"
      : "Counting";
  return <span className="chip shrink-0">{text}</span>;
}

/** A simulated transaction shows in the same corner, and the same style, as a real one in the live app. */
function TxBanner({ status, label }: { status: TxStatus | null; label: string }) {
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-50 flex justify-end sm:inset-x-auto sm:right-5 sm:bottom-5" role="status" aria-live="polite">
      <AnimatePresence>
        {status && (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.24, ease: EASE }}
            className="pointer-events-auto flex w-full items-start gap-3 rounded-[14px] border border-line-strong bg-surface-2 px-4 py-3 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.9)] sm:w-[340px]"
          >
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center">
              {status === "confirmed" ? (
                <span className="grid h-6 w-6 place-items-center rounded-full bg-accent/15 text-accent">
                  <CheckIcon width={12} height={12} />
                </span>
              ) : status === "failed" ? (
                <span className="grid h-6 w-6 place-items-center rounded-full bg-danger/15 text-danger">
                  <CrossIcon width={11} height={11} />
                </span>
              ) : (
                <Spinner />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] leading-[20px] text-text-1">{label}</span>
              <span className={`block text-[12.5px] leading-[18px] ${status === "failed" ? "text-danger" : "text-text-2"}`}>
                {TX_LABEL[status]} · simulated, nothing sent on chain
              </span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ProposalDetail({
  council,
  proposal: p,
  meId,
  busy,
  onVote,
  onClose,
  onFinalize,
}: {
  council: Council;
  proposal: Proposal;
  meId: string;
  busy: boolean;
  onVote: (c: Choice) => void;
  onClose: () => void;
  onFinalize: () => void;
}) {
  const reduced = usePrefersReducedMotion();
  const [voteOpen, setVoteOpen] = useState(false);
  const [ownVoteShown, setOwnVoteShown] = useState(false);
  useEffect(() => setOwnVoteShown(false), [meId, p.id]);
  const myVote = p.votes[meId];
  const done = p.stage === "executed" || p.stage === "rejected";

  const timeline = useMemo(
    () => [
      { label: "Proposed", done: true },
      { label: `Voting · ${votedCount(p)} of ${council.signers.length}`, done: p.stage !== "voting" },
      { label: "Counted on ciphertext", done: p.stage !== "voting" },
      { label: "Result decrypted and checked", done },
      { label: p.stage === "rejected" ? "Not paid" : "Paid privately", done },
    ],
    [p, council.signers.length, done]
  );

  return (
    <section className="panel relative p-5 md:p-8" aria-labelledby="detail-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[13px] text-text-2">Proposal #{p.id}</p>
          <h2 id="detail-title" className="mt-1 text-[24px] leading-[30px] tracking-[-0.72px] font-medium">
            Pay {p.toLabel}
          </h2>
          <p className="mt-1 text-[15px] text-text-2">{p.memo}</p>
        </div>
        <div className="relative pt-2">
          {done && p.passed !== undefined && (
            <div className="absolute left-1/2 top-0">
              <Smoke passed={p.passed} />
            </div>
          )}
          {done ? (
            <span className="chip h-9 px-4 text-[14px] text-text-1" role="status">
              {p.passed ? <CheckIcon /> : <CrossIcon />} {p.passed ? "Approved" : "Rejected"}
            </span>
          ) : (
            <StageChip p={p} />
          )}
        </div>
      </div>

      <dl className="mt-6 grid gap-x-8 gap-y-3 text-[15px] sm:grid-cols-[140px_1fr]">
        <dt className="text-text-2">Recipient</dt>
        <dd className="mono min-w-0 truncate">{p.to}</dd>
        <dt className="text-text-2">Amount</dt>
        <dd className="flex min-w-0 items-center gap-2">
          <span className="mono text-text-1">{formatAmount(p.amount)}</span>
          <span className="text-[12.5px] text-text-3">visible to signers only</span>
        </dd>
        <dt className="text-text-2">On chain</dt>
        <dd className="min-w-0">
          <Cipher seed={p.amountHandle} length={24} className="truncate" />
        </dd>
        <dt className="text-text-2">Approve count</dt>
        <dd className="text-text-2">Never revealed, to anyone</dd>
      </dl>

      <ol className="mt-8 grid gap-2 sm:grid-cols-5" aria-label="Timeline">
        {timeline.map((t) => (
          <li key={t.label} className={`border-t-2 pt-2 text-[13px] leading-[18px] ${t.done ? "border-text-1 text-text-1" : "border-line text-text-3"}`}>
            {t.label}
          </li>
        ))}
      </ol>

      <div className="mt-8 grid gap-3 sm:grid-cols-3" aria-label="Signer votes">
        {council.signers.map((s) => {
          const v = p.votes[s.id];
          return (
            <div key={s.id} className="flex min-h-[64px] items-center gap-3 rounded-[12px] border border-line px-4 py-3">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-surface-3 text-[12px]" aria-hidden>
                {s.name[0]}
              </span>
              <span className="min-w-0">
                <span className="block text-[14px] text-text-1">
                  {s.name}
                  {s.id === meId && <span className="text-text-3"> · you</span>}
                </span>
                <span className="flex items-center gap-1.5 text-[13px] text-text-2">
                  {v ? (
                    <>
                      <EnvelopeIcon /> Sealed
                    </>
                  ) : (
                    "Not voted"
                  )}
                </span>
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        {p.stage === "voting" && !myVote && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => setVoteOpen(true)}>
            Cast your vote
          </button>
        )}
        {p.stage === "voting" && myVote && (
          <button type="button" className="btn btn-secondary" onClick={() => setOwnVoteShown((x) => !x)} aria-live="polite">
            <EyeIcon />
            {ownVoteShown ? (myVote.choice === "approve" ? "You approved" : "You rejected") : "See your own vote"}
          </button>
        )}
        {p.stage === "voting" && (
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={onClose}>
            Skip to deadline and count
          </button>
        )}
        {p.stage === "decrypting" && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={onFinalize}>
            Decrypt result and settle
          </button>
        )}
        {done && (
          <p className="text-[14px] text-text-2">
            {p.passed
              ? p.paid && p.paid > 0n
                ? "The recipient was paid. The amount stays sealed on chain."
                : "Passed. The treasury could not cover it, so zero moved."
              : "Nothing was paid. Nobody can see who voted which way."}
          </p>
        )}
        {p.stage === "voting" && (
          <p className="w-full text-[12.5px] text-text-3">
            In the sandbox you can skip the deadline. On chain, counting opens once every signer has voted or the deadline passes, and signers who did not vote
            count as Reject.
          </p>
        )}
      </div>

      <ChainStrip council={council} title="What BscScan sees for this council" inWindow={false} />

      <AnimatePresence>
        {voteOpen && (
          <VoteDialog
            name={council.signers.find((s) => s.id === meId)!.name}
            reduced={reduced}
            onCancel={() => setVoteOpen(false)}
            onVote={(c) => {
              setVoteOpen(false);
              onVote(c);
            }}
          />
        )}
      </AnimatePresence>
    </section>
  );
}

function Dialog({ title, children, onCancel }: { title: string; children: React.ReactNode; onCancel: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button, input, select")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus();
    };
  }, [onCancel]);
  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-end bg-black/70 p-4 sm:place-items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="panel w-full max-w-[440px] p-6"
        initial={{ y: 12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 8, opacity: 0 }}
        transition={{ duration: 0.22, ease: EASE }}
      >
        <h2 className="text-[20px] leading-[26px] tracking-[-0.4px] font-medium">{title}</h2>
        {children}
      </motion.div>
    </motion.div>
  );
}

function VoteDialog({ name, onCancel, onVote }: { name: string; reduced: boolean; onCancel: () => void; onVote: (c: Choice) => void }) {
  const [handle] = useState(randomHandle);
  return (
    <Dialog title={`Vote as ${name}`} onCancel={onCancel}>
      <p className="mt-2 text-[15px] leading-[23px] text-text-2">
        Your choice is encrypted in this browser before it is sent. Others will only see that you voted. You can't change it later.
      </p>
      <div className="mt-4 rounded-[12px] border border-line px-4 py-3">
        <p className="text-[12.5px] text-text-3">What the chain will store</p>
        <Cipher seed={handle} length={24} className="mt-1 block truncate" />
      </div>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button type="button" className="btn btn-secondary" onClick={() => onVote("approve")}>
          <CheckIcon /> Approve
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => onVote("reject")}>
          <CrossIcon /> Reject
        </button>
      </div>
      <button type="button" className="btn btn-ghost mt-3 w-full" onClick={onCancel}>
        Cancel
      </button>
    </Dialog>
  );
}

function ComposeDialog({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (input: { to: string; toLabel: string; memo: string; amount: bigint; votingMinutes: number }) => void;
}) {
  const [label, setLabel] = useState("");
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [error, setError] = useState("");
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^0x[0-9a-fA-F]{40}$/.test(to)) return setError("Enter a full 0x address for the recipient.");
    const units = parseAmount(amount);
    if (!units || units === 0n) return setError("Enter an amount above zero, up to 6 decimals.");
    onSubmit({ to, toLabel: label.trim() || shortHex(to, 6, 4), memo: memo.trim(), amount: units, votingMinutes: 60 * 24 });
  };
  return (
    <Dialog title="Propose a payment" onCancel={onCancel}>
      <form className="mt-4 space-y-4" onSubmit={submit} noValidate>
        <label className="block text-[14px] text-text-2">
          Recipient name
          <input className="input mt-1.5" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Northwind Studio" />
        </label>
        <label className="block text-[14px] text-text-2">
          Recipient address
          <input className="input mono mt-1.5" value={to} onChange={(e) => setTo(e.target.value)} placeholder="0x…" spellCheck={false} />
        </label>
        <label className="block text-[14px] text-text-2">
          Amount (cUSDC), sealed before sending
          <input className="input mono mt-1.5" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1250" />
        </label>
        <label className="block text-[14px] text-text-2">
          Memo, public
          <input className="input mt-1.5" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="What it's for" maxLength={80} />
        </label>
        <p className="min-h-[20px] text-[13px] text-danger" role="alert">
          {error}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary">
            Seal and propose
          </button>
        </div>
      </form>
    </Dialog>
  );
}
