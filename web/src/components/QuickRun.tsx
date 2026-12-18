// The guided live run: one visitor, one wallet, a whole council on BSC testnet in a few minutes.
// Every transaction is real. The visitor signs three; two labelled test signers in this tab sign the rest.
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatEther, getAddress, isAddress, type Address, type Hex } from "viem";
import replay from "../data/replay.bscTestnet.json";
import { EXPLORER } from "../data/site";
import { shortHex } from "../lib/cipher";
import { formatAmount, parseAmount } from "../lib/council";
import * as chain from "../lib/chain/client";
import { connectWallet, explainError, hasWallet, saveCouncil, watchWallet } from "../lib/chain/live";
import {
  CHEN_SHARE,
  FUND_HELPERS,
  helperCtx,
  loadQuick,
  mintAndFund,
  newQuick,
  refund,
  saveQuick,
  sendTbnb,
  tbnbBalance,
  TREASURY_FUND,
  type QuickState,
  type QuickTx,
} from "../lib/chain/quick";
import { CheckIcon, CrossIcon, ExternalIcon, LockIcon } from "./icons";

const EASE = [0.23, 1, 0.32, 1] as const;
const FAUCET = "https://www.bnbchain.org/en/testnet-faucet";
const FACTORY = replay.factory as Address;
const VOTING_SECONDS = 15 * 60;

type Session = { address: Address; ctx: chain.Ctx };
type Busy = { title: string; detail: string };
type StepId = "connect" | "fund" | "setup" | "propose" | "vote" | "count" | "done";

const STEPS: { id: Exclude<StepId, "done">; title: string; sub: string }[] = [
  { id: "connect", title: "Connect your wallet", sub: "Switches to BSC testnet for you" },
  { id: "fund", title: "Add test gas", sub: "0.003 tBNB, the rest comes back" },
  { id: "setup", title: "Set up the council", sub: "Automatic, about a minute" },
  { id: "propose", title: "Propose a payment", sub: "The amount is encrypted" },
  { id: "vote", title: "Cast your vote", sub: "Your choice is encrypted" },
  { id: "count", title: "See the result", sub: "Only pass or fail is revealed" },
];

function stageOf(session: Session | null, q: QuickState | null): StepId {
  if (!session) return "connect";
  if (!q?.funded) return "fund";
  if (!(q.chenFunded && q.council && q.minted && q.treasuryFunded)) return "setup";
  if (!q.proposalId) return "propose";
  if (!q.iVoted) return "vote";
  if (q.passed === undefined) return "count";
  return "done";
}

function useTick(on: boolean) {
  const [, set] = useState(0);
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => set((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [on]);
}

function elapsed(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function QuickRun({ onReplay, onPreview, onOwn }: { onReplay: () => void; onPreview: () => void; onOwn: () => void }) {
  const [session, setSession] = useState<Session | null>(null);
  const [q, setQ] = useState<QuickState | null>(null);
  const qRef = useRef<QuickState | null>(null);
  const [busy, setBusy] = useState<Busy | null>(null);
  const [error, setError] = useState<{ msg: string; retry: () => void } | null>(null);
  const [tbnb, setTbnb] = useState<bigint | null>(null);
  const [received, setReceived] = useState<bigint | null>(null);
  const label = useRef<{ text: string; by: QuickTx["by"] }>({ text: "", by: "you" });

  const stage = stageOf(session, q);
  useTick(!!q && !q.finishedAt);

  const commit = useCallback((patch: Partial<QuickState> | QuickState) => {
    const next = { ...(qRef.current ?? {}), ...patch } as QuickState;
    qRef.current = next;
    saveQuick(next);
    setQ(next);
    return next;
  }, []);

  const onSent = useCallback(
    (hash: Hex) => {
      const cur = qRef.current;
      if (cur) commit({ txs: [...cur.txs, { label: label.current.text, by: label.current.by, hash }] });
      setBusy((b) => (b ? { ...b, detail: "Sent. Waiting for BSC testnet to confirm, usually a few seconds." } : b));
    },
    [commit]
  );

  const step = (text: string, by: QuickTx["by"], detail: string) => {
    label.current = { text, by };
    setBusy({ title: text, detail });
  };

  /** Runs one stage; on failure keeps what is done and offers to try again from there. */
  const guard = useCallback(async (fn: () => Promise<void>, retry: () => void) => {
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError({ msg: explainError(e), retry });
    } finally {
      setBusy(null);
    }
  }, []);

  const refreshBalance = useCallback(async (a: Address) => setTbnb(await tbnbBalance(a).catch(() => null)), []);

  // A wallet switch invalidates the session.
  useEffect(() => watchWallet(() => setSession(null)), []);

  /* ---------------------------------------------------------------- actions */

  const connect = () =>
    guard(async () => {
      setBusy({ title: "Connecting", detail: "Approve in your wallet. We switch it to BSC testnet if needed." });
      const s = await connectWallet();
      setSession(s);
      const saved = loadQuick(s.address);
      qRef.current = saved;
      setQ(saved);
      void refreshBalance(s.address);
    }, connect);

  const helpers = () => {
    const cur = qRef.current!;
    const [ben, chen] = cur.helpers;
    return {
      ben: helperCtx(ben, session!.ctx.sdk, onSent),
      chen: helperCtx(chen, session!.ctx.sdk, onSent),
      benH: ben,
      chenH: chen,
    };
  };

  const setup = () =>
    guard(async () => {
      const { ben, chenH } = helpers();
      let cur = qRef.current!;
      if (!cur.chenFunded) {
        step("Ben passes some gas to Chen", "Ben", "Automatic. No action needed.");
        await sendTbnb(ben, chenH.address, CHEN_SHARE);
        cur = commit({ chenFunded: true });
      }
      if (!cur.council) {
        step("Ben creates your council, 2 of 3 must approve", "Ben", "Automatic. You, Ben and Chen are the signers.");
        const { address } = await chain.createConclave(ben, FACTORY, [cur.owner, cur.helpers[0].address, cur.helpers[1].address], 2, "Quick test council");
        cur = commit({ council: address });
        saveCouncil({ address, name: "Quick test council" });
      }
      await mintAndFund(
        ben,
        cur.council!,
        (t) => step(t, "Ben", t.includes("encrypted") ? "Automatic. The amount is encrypted in this tab first." : "Automatic. No action needed."),
        cur,
        (s) => commit({ minted: s.minted, treasuryFunded: s.treasuryFunded })
      );
    }, setup);

  const fund = () =>
    guard(async () => {
      if (!qRef.current) commit(newQuick(session!.address));
      const cur = qRef.current!;
      step("You send test gas to Ben and Chen", "you", "Confirm the transfer of 0.003 tBNB in your wallet.");
      await sendTbnb({ ...session!.ctx, onSent }, cur.helpers[0].address, FUND_HELPERS);
      commit({ funded: true });
      void refreshBalance(session!.address);
      await setup();
    }, fund);

  const propose = (to: Address, amount: bigint, memo: string) =>
    guard(
      async () => {
        const cur = qRef.current!;
        step("You propose a payment", "you", "Encrypting the amount in your browser, then confirm in your wallet.");
        const { id } = await chain.propose({ ...session!.ctx, onSent }, cur.council!, { to, amount, memo, votingPeriodSeconds: VOTING_SECONDS });
        commit({ proposalId: id.toString(), payTo: to, amount: amount.toString() });
      },
      () => propose(to, amount, memo)
    );

  const count = () =>
    guard(async () => {
      const { ben, chen } = helpers();
      const cur = qRef.current!;
      const id = BigInt(cur.proposalId!);
      // Ben and Chen choose at random. Their choices are encrypted here and never shown on this page.
      if (!cur.benVoted) {
        step("Ben votes", "Ben", "Automatic. Encrypted in this tab, nobody sees how.");
        await chain.vote(ben, cur.council!, id, Math.random() < 0.65);
        commit({ benVoted: true });
      }
      if (!qRef.current!.chenVoted) {
        step("Chen votes", "Chen", "Automatic. Encrypted in this tab, nobody sees how.");
        await chain.vote(chen, cur.council!, id, Math.random() < 0.65);
        commit({ chenVoted: true });
      }
      if (!qRef.current!.closed) {
        step("Everyone voted, counting opens", "Ben", "The contract adds the encrypted votes and checks 2 of 3.");
        await chain.close(ben, cur.council!, id);
        commit({ closed: true });
      }
      step("Zama opens the result", "Ben", "Zama's key network decrypts only pass or fail, with a proof. Usually 10 to 30 seconds.");
      const { passed } = await chain.finalize(ben, cur.council!, id);
      commit({ passed, finishedAt: Date.now() });
      void giveBack();
    }, count);

  const vote = (approve: boolean) =>
    guard(
      async () => {
        const cur = qRef.current!;
        step("You vote", "you", "Encrypting your choice in your browser, then confirm in your wallet.");
        await chain.vote({ ...session!.ctx, onSent }, cur.council!, BigInt(cur.proposalId!), approve);
        commit({ iVoted: true });
        await count();
      },
      () => vote(approve)
    );

  const giveBack = async () => {
    const cur = qRef.current;
    if (!cur || cur.refunded || !session) return;
    try {
      for (const h of cur.helpers) {
        label.current = { text: `${h.name} returns leftover tBNB to you`, by: h.name };
        await refund(h, cur.owner, session.ctx.sdk, onSent);
      }
      commit({ refunded: true });
      void refreshBalance(cur.owner);
    } catch {
      // Not critical: the button on the result card can try again.
    }
  };

  const seeReceived = () =>
    guard(async () => {
      setBusy({ title: "Decrypting your balance", detail: "Sign the request in your wallet. It costs no gas and only you can read the result." });
      setReceived(await chain.myTokenBalance(session!.ctx, chain.BSC_TESTNET_TOKENS.cusdc));
    }, seeReceived);

  const startOver = () => {
    localStorage.removeItem("conclave.quick.v1");
    qRef.current = null;
    setQ(null);
    setReceived(null);
    setError(null);
  };

  // Picks the run up where it stopped, for example after a reload in the middle of setup.
  const resume = stage === "setup" ? setup : stage === "count" ? count : null;

  /* ---------------------------------------------------------------- view */

  const started = q?.startedAt;
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="tag-box">live / bsc testnet / test tokens only</span>
          <h1 className="app-title mt-4">
            Try it live in <span className="serif">three minutes</span>.
          </h1>
          <p className="mt-2 max-w-[600px] text-[15.5px] leading-[24px] text-text-2">
            Run a real council on BSC testnet. You sign three times. Two test signers in this tab, Ben and Chen, do the rest so you can see the whole flow on
            your own.
          </p>
        </div>
        {started && (
          <span className="flex items-center gap-2 rounded-full border border-line-strong px-3.5 py-1.5 text-[13px] text-text-2">
            <span className="status-dot" aria-hidden /> {q?.finishedAt ? "Finished in" : "Elapsed"} {elapsed((q?.finishedAt ?? Date.now()) - started)}
          </span>
        )}
      </div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <Stepper stage={stage} />

        <div className="min-w-0 space-y-4">
          <AnimatePresence mode="wait" initial={false}>
            <motion.section
              key={stage}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.3, ease: EASE }}
              className="card p-6 md:p-8"
              aria-live="polite"
            >
              {stage === "connect" && <ConnectStep busy={!!busy} onConnect={connect} onReplay={onReplay} onPreview={onPreview} />}
              {stage === "fund" && session && <FundStep q={q} me={session.address} tbnb={tbnb} busy={!!busy} onFund={fund} />}
              {stage === "setup" && q && <SetupStep q={q} busy={!!busy} onResume={setup} />}
              {stage === "propose" && session && <ProposeStep me={session.address} busy={!!busy} onPropose={propose} />}
              {stage === "vote" && q && <VoteStep q={q} busy={!!busy} onVote={vote} />}
              {stage === "count" && q && <CountStep q={q} busy={!!busy} onResume={count} />}
              {stage === "done" && q && (
                <DoneStep q={q} received={received} busy={!!busy} onSee={seeReceived} onGiveBack={giveBack} onAgain={startOver} onOwn={onOwn} />
              )}
            </motion.section>
          </AnimatePresence>

          <StatusBar busy={busy} error={error} onDismiss={() => setError(null)} resume={!busy && !error && resume ? resume : null} />

          {q && q.txs.length > 0 && <Activity txs={q.txs} />}
          {q && stage !== "done" && (
            <p className="px-1 text-[12.5px] leading-[19px] text-text-3">
              Ben and Chen are test wallets made in this browser for this run, testnet only. Their keys stay in this tab's storage.{" "}
              <button type="button" className="underline decoration-line-strong underline-offset-4 hover:text-text-1" onClick={startOver}>
                Start over
              </button>
            </p>
          )}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ pieces */

function Stepper({ stage }: { stage: StepId }) {
  const at = stage === "done" ? STEPS.length : STEPS.findIndex((s) => s.id === stage);
  return (
    <ol className="card flex flex-col gap-1 p-3 lg:sticky lg:top-24 lg:self-start" aria-label="Progress">
      {STEPS.map((s, i) => {
        const done = i < at;
        const now = i === at;
        return (
          <li
            key={s.id}
            aria-current={now ? "step" : undefined}
            className={`flex items-center gap-3 rounded-[12px] px-3 py-2.5 transition-colors duration-300 ${now ? "bg-white/[0.06]" : ""}`}
          >
            <span
              className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] font-medium ${
                done ? "bg-accent text-black" : now ? "bg-white text-black" : "border border-line-strong text-text-3"
              }`}
            >
              {done ? <CheckIcon width={13} height={13} /> : i + 1}
            </span>
            <span className="min-w-0">
              <span className={`block text-[14px] leading-[19px] ${done || now ? "text-text-1" : "text-text-2"}`}>{s.title}</span>
              <span className="block text-[12px] leading-[17px] text-text-3">{s.sub}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function StepHead({ n, title, body }: { n: number; title: string; body: React.ReactNode }) {
  return (
    <>
      <p className="text-[13px] text-accent">Step {n} of 6</p>
      <h2 className="mt-1.5 text-[24px] font-medium tracking-[-0.6px] text-text-1 md:text-[28px]">{title}</h2>
      <div className="mt-2 max-w-[560px] text-[15px] leading-[23px] text-text-2">{body}</div>
    </>
  );
}

function ConnectStep({ busy, onConnect, onReplay, onPreview }: { busy: boolean; onConnect: () => void; onReplay: () => void; onPreview: () => void }) {
  const wallet = hasWallet();
  return (
    <>
      <StepHead
        n={1}
        title="Connect your wallet"
        body="Use MetaMask or any browser wallet. We switch it to BSC testnet for you. A test wallet is best; nothing here touches mainnet."
      />
      <ul className="mt-5 grid gap-2 text-[14px] text-text-2 sm:grid-cols-3">
        {["About 0.005 tBNB is enough", "Test cUSDC is free, made for you", "No real money anywhere"].map((t) => (
          <li key={t} className="flex items-center gap-2 rounded-[12px] border border-line px-3 py-2.5">
            <CheckIcon width={14} height={14} className="shrink-0 text-accent" /> {t}
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {wallet ? (
          <button type="button" className="btn btn-primary" onClick={onConnect} disabled={busy}>
            {busy ? "Connecting…" : "Connect wallet"}
          </button>
        ) : (
          <p className="text-[14px] text-text-1">No browser wallet found here. Install MetaMask, or use one of the options below.</p>
        )}
        <a className="btn btn-secondary" href={FAUCET} target="_blank" rel="noreferrer">
          Get tBNB from the faucet <ExternalIcon />
        </a>
      </div>
      <p className="mt-6 border-t border-line pt-4 text-[13.5px] text-text-3">
        No wallet at hand?{" "}
        <button type="button" className="text-text-1 underline decoration-line-strong underline-offset-4 hover:decoration-white" onClick={onReplay}>
          Watch a recorded run
        </button>{" "}
        or{" "}
        <button type="button" className="text-text-1 underline decoration-line-strong underline-offset-4 hover:decoration-white" onClick={onPreview}>
          try the simulated preview
        </button>
        .
      </p>
    </>
  );
}

function FundStep({ q, me, tbnb, busy, onFund }: { q: QuickState | null; me: Address; tbnb: bigint | null; busy: boolean; onFund: () => void }) {
  const low = tbnb !== null && tbnb < FUND_HELPERS + 1_500_000_000_000_000n;
  return (
    <>
      <StepHead
        n={2}
        title="Add test gas for your co-signers"
        body="A council needs at least two signers. This tab makes two test signers for you, Ben and Chen. Send them 0.003 tBNB for gas; what they don't use comes back to you at the end."
      />
      <div className="mt-5 grid gap-2 sm:grid-cols-3">
        <Person name="You" sub={shortHex(me, 6, 4)} tint="from-white to-white/60" />
        <Person name="Ben" sub="test signer, this tab" tint="from-accent-2 to-accent" />
        <Person name="Chen" sub="test signer, this tab" tint="from-accent to-accent/55" />
      </div>
      <p className="mt-4 text-[13.5px] text-text-3">
        Your balance: <span className="text-text-1">{tbnb === null ? "checking…" : `${Number(formatEther(tbnb)).toFixed(4)} tBNB`}</span>
        {low && (
          <>
            {" "}
            · that's a bit low.{" "}
            <a className="text-accent underline underline-offset-4" href={FAUCET} target="_blank" rel="noreferrer">
              Get tBNB
            </a>
          </>
        )}
      </p>
      <button type="button" className="btn btn-primary mt-5" onClick={onFund} disabled={busy}>
        {busy ? "Waiting for your wallet…" : q ? "Send 0.003 tBNB and continue" : "Send 0.003 tBNB"}
      </button>
    </>
  );
}

function Person({ name, sub, tint }: { name: string; sub: string; tint: string }) {
  return (
    <div className="flex items-center gap-3 rounded-[14px] border border-line bg-white/[0.02] px-3 py-2.5">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br ${tint} text-[14px] font-medium text-black`}>{name[0]}</span>
      <span className="min-w-0">
        <span className="block text-[14px] text-text-1">{name}</span>
        <span className="block truncate text-[12px] text-text-3">{sub}</span>
      </span>
    </div>
  );
}

function Checklist({ items }: { items: { text: string; done: boolean; now: boolean }[] }) {
  return (
    <ul className="mt-5 space-y-2">
      {items.map((it) => (
        <li
          key={it.text}
          className={`flex items-center gap-3 rounded-[12px] border px-3.5 py-3 text-[14px] transition-colors duration-300 ${
            it.now ? "border-accent/40 bg-accent/[0.06] text-text-1" : it.done ? "border-line text-text-1" : "border-line text-text-3"
          }`}
        >
          <span
            className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${
              it.done ? "bg-accent/15 text-accent" : it.now ? "text-accent" : "border border-line-strong"
            }`}
          >
            {it.done ? <CheckIcon width={12} height={12} /> : it.now ? <Spinner /> : null}
          </span>
          {it.text}
        </li>
      ))}
    </ul>
  );
}

function Spinner() {
  return (
    <motion.span
      className="block h-3.5 w-3.5 rounded-full border-2 border-accent/30 border-t-accent"
      animate={{ rotate: 360 }}
      transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
    />
  );
}

function firstOpen(flags: boolean[], busy: boolean) {
  const i = flags.findIndex((f) => !f);
  return flags.map((f, j) => ({ done: f, now: busy && j === i }));
}

function SetupStep({ q, busy }: { q: QuickState; busy: boolean; onResume: () => void }) {
  const s = firstOpen([!!q.chenFunded, !!q.council, !!q.minted, !!q.treasuryFunded], busy);
  const texts = [
    "Ben passes some gas to Chen",
    "Ben creates your council: you, Ben and Chen, 2 of 3 must approve",
    "Ben gets free test cUSDC",
    "Ben puts 50 cUSDC in the treasury, amount encrypted",
  ];
  return (
    <>
      <StepHead
        n={3}
        title="Setting up your council"
        body="Nothing to do here. Ben handles the setup with his own test wallet. This usually takes under a minute."
      />
      <Checklist items={texts.map((text, i) => ({ text, ...s[i] }))} />
    </>
  );
}

function ProposeStep({ me, busy, onPropose }: { me: Address; busy: boolean; onPropose: (to: Address, amount: bigint, memo: string) => void }) {
  const [to, setTo] = useState<string>(me);
  const [amount, setAmount] = useState("5");
  const [memo, setMemo] = useState("Test payment");
  const units = parseAmount(amount);
  const okTo = isAddress(to);
  const tooMuch = units !== null && units > TREASURY_FUND;
  const ok = okTo && units !== null && units > 0n && memo.trim().length > 0;
  return (
    <>
      <StepHead
        n={4}
        title="Propose a payment"
        body="Ask the council to pay someone from its treasury. The amount is encrypted in your browser, so the chain only stores a sealed number."
      />
      <form
        className="mt-6 grid gap-4 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onPropose(getAddress(to), units!, memo.trim());
        }}
      >
        <label className="md:col-span-2">
          <span className="mb-1.5 block text-[13px] text-text-2">Pay to</span>
          <input className="input w-full" value={to} onChange={(e) => setTo(e.target.value.trim())} spellCheck={false} />
          <span className={`mt-1.5 block text-[12.5px] ${okTo ? "text-text-3" : "text-danger"}`}>
            {!okTo
              ? "That doesn't look like a wallet address."
              : to.toLowerCase() === me.toLowerCase()
              ? "That's you, so you can check the payment arrives."
              : "Any BSC testnet address."}
          </span>
        </label>
        <label>
          <span className="mb-1.5 block text-[13px] text-text-2">Amount in cUSDC</span>
          <input className="input w-full" value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" />
          <span className={`mt-1.5 block text-[12.5px] ${units === null ? "text-danger" : "text-text-3"}`}>
            {units === null
              ? "Use a number like 5 or 2.5."
              : tooMuch
              ? "More than the 50 in the treasury: if it passes, 0 moves."
              : "The treasury holds 50 test cUSDC."}
          </span>
        </label>
        <label>
          <span className="mb-1.5 block text-[13px] text-text-2">What it's for</span>
          <input className="input w-full" value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={80} />
          <span className="mt-1.5 block text-[12.5px] text-text-3">Public, like a memo line.</span>
        </label>
        <div className="md:col-span-2">
          <button type="submit" className="btn btn-primary" disabled={!ok || busy}>
            <LockIcon width={13} height={13} /> {busy ? "Encrypting and sending…" : "Encrypt and propose"}
          </button>
        </div>
      </form>
    </>
  );
}

function VoteStep({ q, busy, onVote }: { q: QuickState; busy: boolean; onVote: (approve: boolean) => void }) {
  return (
    <>
      <StepHead
        n={5}
        title="How do you vote?"
        body={
          <>
            Pay <span className="text-text-1">{formatAmount(BigInt(q.amount!))}</span> to{" "}
            <span className="text-text-1">{q.payTo?.toLowerCase() === q.owner.toLowerCase() ? "you" : shortHex(q.payTo!, 6, 4)}</span>. Your choice is encrypted
            in this tab. Everyone can see that you voted, nobody can see how. 2 of 3 approvals are needed.
          </>
        }
      />
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => onVote(true)}
          className="group flex items-center gap-4 rounded-[18px] border border-accent/40 bg-accent/[0.07] p-5 text-left transition-colors hover:bg-accent/[0.12] disabled:opacity-50"
        >
          <span className="grid h-11 w-11 place-items-center rounded-full bg-accent text-black">
            <CheckIcon width={18} height={18} />
          </span>
          <span>
            <span className="block text-[17px] text-text-1">Approve</span>
            <span className="block text-[13px] text-text-3">Sealed before it leaves this tab</span>
          </span>
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => onVote(false)}
          className="flex items-center gap-4 rounded-[18px] border border-line-strong bg-white/[0.02] p-5 text-left transition-colors hover:bg-white/[0.05] disabled:opacity-50"
        >
          <span className="grid h-11 w-11 place-items-center rounded-full border border-line-strong text-text-1">
            <CrossIcon width={16} height={16} />
          </span>
          <span>
            <span className="block text-[17px] text-text-1">Reject</span>
            <span className="block text-[13px] text-text-3">Sealed before it leaves this tab</span>
          </span>
        </button>
      </div>
      <p className="mt-4 text-[13px] text-text-3">After your vote, Ben and Chen vote on their own at random. This page never shows their choices.</p>
    </>
  );
}

function CountStep({ q, busy }: { q: QuickState; busy: boolean; onResume: () => void }) {
  const s = firstOpen([!!q.iVoted, !!q.benVoted, !!q.chenVoted, !!q.closed, q.passed !== undefined], busy);
  const texts = [
    "You voted, sealed",
    "Ben votes, sealed",
    "Chen votes, sealed",
    "Everyone voted, the contract counts in the dark",
    "Zama's key network opens only pass or fail",
  ];
  return (
    <>
      <StepHead
        n={6}
        title="Counting the votes"
        body="Nothing to do here. The votes are added up while they are still encrypted. The last step usually takes 10 to 30 seconds."
      />
      <Checklist items={texts.map((text, i) => ({ text, ...s[i] }))} />
    </>
  );
}

function DoneStep({
  q,
  received,
  busy,
  onSee,
  onGiveBack,
  onAgain,
  onOwn,
}: {
  q: QuickState;
  received: bigint | null;
  busy: boolean;
  onSee: () => void;
  onGiveBack: () => void;
  onAgain: () => void;
  onOwn: () => void;
}) {
  const toMe = q.payTo?.toLowerCase() === q.owner.toLowerCase();
  const amount = formatAmount(BigInt(q.amount!));
  return (
    <>
      <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
        <span
          className={`grid h-16 w-16 shrink-0 place-items-center rounded-full ${
            q.passed ? "bg-accent text-black shadow-[0_0_40px_rgba(0,245,160,0.4)]" : "border border-line-strong text-text-1"
          }`}
        >
          {q.passed ? <CheckIcon width={28} height={28} /> : <CrossIcon width={24} height={24} />}
        </span>
        <div>
          <p className="text-[13px] text-accent">Done in {elapsed((q.finishedAt ?? Date.now()) - q.startedAt)}</p>
          <h2 className="mt-1 text-[30px] font-medium tracking-[-0.8px] text-text-1">{q.passed ? "Approved and paid" : "Rejected, nothing paid"}</h2>
          <p className="mt-1 max-w-[560px] text-[15px] leading-[23px] text-text-2">
            {q.passed
              ? `${amount} went to ${toMe ? "you" : shortHex(q.payTo!, 6, 4)}. On chain the amount is still encrypted, and nobody can see who voted which way.`
              : "Fewer than 2 of 3 approved. Only that one result is public; each vote and the count stay sealed."}
          </p>
        </div>
      </div>

      {q.passed && toMe && (
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-[16px] border border-line bg-white/[0.02] p-4">
          {received === null ? (
            <>
              <p className="text-[14px] text-text-2">Want proof it arrived? Decrypt your cUSDC balance. It costs no gas, and only you can read it.</p>
              <button type="button" className="btn btn-secondary btn-sm ml-auto" onClick={onSee} disabled={busy}>
                <LockIcon width={12} height={12} /> Decrypt my balance
              </button>
            </>
          ) : (
            <p className="text-[14px] text-text-1">
              Your cUSDC balance is now <span className="text-accent">{formatAmount(received)}</span>, decrypted for your eyes only.
            </p>
          )}
        </div>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn btn-primary" onClick={onAgain}>
          Run it again
        </button>
        <button type="button" className="btn btn-secondary" onClick={onOwn}>
          Open the council in full
        </button>
        <a className="btn btn-ghost" href={`${EXPLORER}/address/${q.council}`} target="_blank" rel="noreferrer">
          Council on BscScan <ExternalIcon />
        </a>
      </div>
      <p className="mt-4 text-[12.5px] text-text-3">
        {q.refunded ? "Ben and Chen sent their leftover tBNB back to you." : "Ben and Chen are sending their leftover tBNB back to you."}
        {!q.refunded && !busy && (
          <>
            {" "}
            <button type="button" className="underline underline-offset-4 hover:text-text-1" onClick={onGiveBack}>
              Try again
            </button>
          </>
        )}
      </p>
    </>
  );
}

function StatusBar({
  busy,
  error,
  onDismiss,
  resume,
}: {
  busy: Busy | null;
  error: { msg: string; retry: () => void } | null;
  onDismiss: () => void;
  resume: (() => void) | null;
}) {
  return (
    <div role="status" aria-live="polite" className="min-h-0">
      <AnimatePresence mode="wait">
        {busy ? (
          <motion.div
            key="busy"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-3 rounded-[14px] border border-accent/30 bg-accent/[0.05] px-4 py-3"
          >
            <Spinner />
            <span className="min-w-0">
              <span className="block text-[14px] text-text-1">{busy.title}</span>
              <span className="block text-[13px] text-text-2">{busy.detail}</span>
            </span>
          </motion.div>
        ) : error ? (
          <motion.div
            key="err"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-wrap items-center gap-3 rounded-[14px] border border-danger/40 bg-danger/[0.06] px-4 py-3"
          >
            <span className="min-w-0 flex-1 text-[14px] text-text-1">
              {error.msg} <span className="text-text-2">What is already done stays done.</span>
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={error.retry}>
              Try again
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onDismiss}>
              Dismiss
            </button>
          </motion.div>
        ) : resume ? (
          <motion.div
            key="resume"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex flex-wrap items-center gap-3 rounded-[14px] border border-line px-4 py-3"
          >
            <span className="flex-1 text-[14px] text-text-2">This run stopped part way, for example after a reload.</span>
            <button type="button" className="btn btn-primary btn-sm" onClick={resume}>
              Continue
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function Activity({ txs }: { txs: QuickTx[] }) {
  return (
    <section className="card p-5" aria-label="Transactions in this run">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[15px] text-text-1">Every transaction in this run</h3>
        <span className="text-[12.5px] text-text-3">{txs.length} on BSC testnet</span>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {txs.map((t) => (
          <li key={t.hash}>
            <a
              href={`${EXPLORER}/tx/${t.hash}`}
              target="_blank"
              rel="noreferrer"
              className="group grid grid-cols-[1fr_auto] items-center gap-3 py-2.5 text-[13.5px] text-text-2 hover:text-text-1"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11.5px] ${t.by === "you" ? "bg-white text-black" : "bg-white/[0.07] text-text-2"}`}>
                  {t.by}
                </span>
                <span className="truncate">{t.label}</span>
              </span>
              <span className="flex items-center gap-1.5 text-[12.5px] text-text-3 group-hover:text-accent">
                <span className="mono hidden sm:inline">{shortHex(t.hash, 6, 4)}</span> BscScan <ExternalIcon width={11} height={11} />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
