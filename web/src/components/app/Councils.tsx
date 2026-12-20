import { Link } from "react-router-dom";
// Councils: the live product on BSC testnet. A list of your councils, a council dashboard with
// its proposals, and a test council you can spin up with one wallet. Every action is a real transaction.
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAddress, isAddress, type Address, type Hex } from "viem";
import replay from "../../data/replay.bscTestnet.json";
import { EXPLORER } from "../../data/site";
import { shortHex } from "../../lib/cipher";
import { formatAmount, parseAmount } from "../../lib/council";
import * as chain from "../../lib/chain/client";
import { explainError, hasWallet, readClient, saveCouncil, savedCouncils, type SavedCouncil } from "../../lib/chain/live";
import { TEST_MINT, TREASURY_FUND } from "../../lib/chain/quick";
import {
  coSignerSettle,
  coSignersVote,
  newTest,
  pendingSetup,
  returnLeftovers,
  runSetup,
  setFactory,
  setupDone,
  SETUP_STEPS,
  testCouncilAt,
  testCouncilsOf,
  type SetupStep,
  type TestCouncil,
} from "../../lib/chain/testCouncil";
import { useWallet, type Session } from "../../lib/wallet";
import { CheckIcon, CrossIcon, EnvelopeIcon, ExternalIcon, EyeIcon, LockIcon } from "../icons";
import { FAUCET, Spinner } from "./AppShell";

const EASE = [0.23, 1, 0.32, 1] as const;
const FACTORY = replay.factory as Address;
const DEMO = replay.council as Address;
setFactory(FACTORY);

const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

type LiveProposal = chain.ChainProposal & { votedBy: Record<string, boolean> };
type CouncilState = {
  address: Address;
  name: string;
  threshold: number;
  signers: Address[];
  token: Address;
  proposals: LiveProposal[];
  chainNow: number;
  readAt: number;
};

async function loadCouncil(address: Address): Promise<CouncilState> {
  const c = readClient();
  const [info, block] = await Promise.all([chain.readCouncil(c, address), c.getBlock()]);
  const ids = Array.from({ length: Number(info.proposalCount) }, (_, i) => BigInt(i + 1));
  const proposals = await Promise.all(
    ids.map(async (id) => {
      const [p, voted] = await Promise.all([
        chain.readProposal(c, address, id),
        Promise.all(info.signers.map((s) => chain.hasVoted(c, address, id, s).catch(() => false))),
      ]);
      return { ...p, votedBy: Object.fromEntries(info.signers.map((s, i) => [s.toLowerCase(), voted[i]])) };
    }),
  );
  return { address, name: info.name, threshold: info.threshold, signers: info.signers, token: info.token, proposals, chainNow: Number(block.timestamp), readAt: Date.now() };
}

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}

/* ========================================================================== root */

export function Councils({ open, onOpen }: { open: Address | null; onOpen: (a: Address | null) => void }) {
  return open ? <Dashboard key={open} address={open} onBack={() => onOpen(null)} /> : <Home onOpen={onOpen} />;
}

/* ========================================================================== home */

type Row = SavedCouncil & { info?: { threshold: number; signers: Address[]; proposals: number } ; error?: boolean };

function Home({ onOpen }: { onOpen: (a: Address) => void }) {
  const { session, connect, connecting } = useWallet();
  const [rows, setRows] = useState<Row[]>([]);
  const [creating, setCreating] = useState(false);
  const [opening, setOpening] = useState(false);
  const pending = session ? pendingSetup(session.address) : null;

  useEffect(() => {
    let live = true;
    const saved = savedCouncils().filter((s) => !same(s.address, DEMO));
    const list: Row[] = [...saved, { address: DEMO, name: "Demo treasury" }];
    setRows(list);
    list.forEach((r, i) =>
      chain
        .readCouncil(readClient(), r.address)
        .then((info) => live && setRows((xs) => xs.map((x, j) => (j === i ? { ...x, name: info.name || x.name, info: { threshold: info.threshold, signers: info.signers, proposals: Number(info.proposalCount) } } : x))))
        .catch(() => live && setRows((xs) => xs.map((x, j) => (j === i ? { ...x, error: true } : x)))),
    );
    return () => {
      live = false;
    };
  }, [session]);

  const mine = rows.filter((r) => !same(r.address, DEMO));
  const startNew = () => (session ? setCreating(true) : connect());

  return (
    <div className="mx-auto max-w-[1180px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[26px] font-medium tracking-[-0.7px] text-text-1">Councils</h2>
          <p className="mt-1 max-w-[560px] text-[14.5px] leading-[22px] text-text-2">
            Shared treasuries where payment amounts and every vote stay encrypted. Only pass or fail is ever made public.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-secondary btn-sm h-10" onClick={() => setOpening(true)}>
            Open by address
          </button>
          <button type="button" className="btn btn-primary btn-sm h-10" onClick={startNew} disabled={connecting || (!session && !hasWallet())}>
            New council
          </button>
        </div>
      </div>

      {!session && <ConnectBanner />}
      {session && pending && <ResumeSetup t={pending} onDone={(a) => onOpen(a)} />}

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="card self-start overflow-hidden" aria-labelledby="list-title">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <h3 id="list-title" className="text-[14px] text-text-1">
              {session ? "Your councils" : "Councils"}
            </h3>
            <span className="text-[12.5px] text-text-3">{rows.length} total</span>
          </div>
          <div className="hidden grid-cols-[minmax(0,1.6fr)_110px_110px_150px] gap-4 border-b border-line px-5 py-2.5 text-[12px] text-text-3 md:grid">
            <span>Name</span>
            <span>Rule</span>
            <span>Proposals</span>
            <span>Your role</span>
          </div>
          <ul>
            {rows.map((r) => (
              <CouncilRow key={r.address} row={r} me={session?.address} onOpen={() => onOpen(r.address)} />
            ))}
          </ul>
          {session && mine.length === 0 && (
            <div className="border-t border-line px-5 py-8 text-center">
              <p className="text-[15px] text-text-1">You have no councils yet</p>
              <p className="mx-auto mt-1 max-w-[440px] text-[13.5px] leading-[20px] text-text-2">
                Create one with the wallets of the people who vote, or start a test council that is ready in about a minute.
              </p>
              <button type="button" className="btn btn-secondary btn-sm mt-4 h-10" onClick={() => setCreating(true)}>
                Create your first council
              </button>
            </div>
          )}
        </section>

        <div className="space-y-4">
          {session ? <WalletCard session={session} /> : <ExploreCard />}
          <HowCard />
        </div>
      </div>

      <AnimatePresence>
        {creating && session && (
          <NewCouncilDialog
            session={session}
            onCancel={() => setCreating(false)}
            onCreated={(a) => {
              setCreating(false);
              onOpen(a);
            }}
          />
        )}
        {opening && (
          <OpenDialog
            onCancel={() => setOpening(false)}
            onOpen={(a) => {
              setOpening(false);
              onOpen(a);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function CouncilRow({ row, me, onOpen }: { row: Row; me?: Address; onOpen: () => void }) {
  const isDemo = same(row.address, DEMO);
  const isTest = !!me && !!testCouncilAt(me, row.address);
  const signer = !!me && !!row.info?.signers.some((s) => same(s, me));
  const role = isDemo ? "Demo, read only" : isTest ? "Signer · test council" : signer ? "Signer" : row.info ? "Viewer" : "…";
  return (
    <li className="border-b border-line last:border-b-0">
      <button
        type="button"
        onClick={onOpen}
        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-3.5 text-left transition-colors hover:bg-white/[0.025] md:grid-cols-[minmax(0,1.6fr)_110px_110px_150px]"
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[10px] text-[14px] font-medium ${isDemo ? "bg-surface-3 text-text-2" : "bg-gradient-to-br from-accent-2 to-accent text-black"}`} aria-hidden>
            {(row.name || "C")[0].toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[14.5px] text-text-1">{row.name}</span>
            <span className="mono block text-[12px] text-text-3">{shortHex(row.address, 6, 4)}</span>
          </span>
        </span>
        <span className="hidden text-[13.5px] text-text-2 md:block">{row.info ? `${row.info.threshold} of ${row.info.signers.length}` : row.error ? "–" : "…"}</span>
        <span className="hidden text-[13.5px] text-text-2 md:block">{row.info ? row.info.proposals : row.error ? "–" : "…"}</span>
        <span className="text-right text-[12.5px] text-text-2 md:text-left">
          <span className={`rounded-full border px-2.5 py-1 ${isDemo ? "border-line text-text-3" : signer ? "border-accent/30 text-accent" : "border-line"}`}>{role}</span>
        </span>
      </button>
    </li>
  );
}

function ConnectBanner() {
  const { connect, connecting, connectError } = useWallet();
  const wallet = hasWallet();
  return (
    <section className="mt-6 flex flex-col gap-4 rounded-[18px] border border-accent/25 bg-gradient-to-r from-accent-2/[0.07] to-accent/[0.05] p-5 md:flex-row md:items-center">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent-2 to-accent text-black" aria-hidden>
        <LockIcon width={16} height={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] text-text-1">Connect a wallet to create a council and vote</p>
        <p className="mt-0.5 text-[13.5px] leading-[20px] text-text-2">
          {wallet
            ? "MetaMask or any browser wallet. It switches to BSC testnet for you. A test wallet with about 0.005 tBNB is enough."
            : "No browser wallet in this browser. You can still open the demo treasury below, watch the recorded run or try the sandbox."}
        </p>
        {connectError && <p className="mt-1 text-[13px] text-danger">{connectError}</p>}
      </div>
      <div className="flex shrink-0 gap-2">
        <a className="btn btn-secondary btn-sm h-10" href={FAUCET} target="_blank" rel="noreferrer">
          Get tBNB <ExternalIcon />
        </a>
        {wallet && (
          <button type="button" className="btn btn-primary btn-sm h-10" onClick={connect} disabled={connecting}>
            {connecting ? "Connecting…" : "Connect wallet"}
          </button>
        )}
      </div>
    </section>
  );
}

function ExploreCard() {
  return (
    <section className="card p-5">
      <h3 className="text-[14px] text-text-1">No wallet at hand?</h3>
      <p className="mt-1 text-[13px] leading-[20px] text-text-2">Open the demo treasury to read a real council on chain, or try one of these.</p>
      <ul className="mt-3 space-y-1 text-[13px]">
        {[
          { to: "/app?mode=replay", t: "Recorded run", d: "every real transaction, replayed" },
          { to: "/app?mode=preview", t: "Sandbox", d: "the same app, simulated in your browser" },
        ].map((x) => (
          <li key={x.to}>
            <Link to={x.to} className="group -mx-2 flex items-start gap-2 rounded-[8px] px-2 py-1.5 text-text-2 transition-colors hover:bg-white/[0.04] hover:text-text-1">
              <CheckIcon width={13} height={13} className="mt-1 shrink-0 text-accent" />
              <span>
                <span className="text-text-1">{x.t}:</span> {x.d}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HowCard() {
  return (
    <section className="card p-5">
      <h3 className="text-[14px] text-text-1">What stays private</h3>
      <dl className="mt-3 space-y-2.5 text-[13px]">
        {[
          ["Amounts", "Encrypted. Signers can decrypt."],
          ["Each vote", "Encrypted. Only its voter can decrypt."],
          ["The count", "Never decrypted, by anyone."],
          ["The result", "Pass or fail, public, with a proof."],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="whitespace-nowrap text-text-2">{k}</dt>
            <dd className="text-right text-text-1">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function WalletCard({ session }: { session: Session }) {
  const { run, busy } = useWallet();
  const [bal, setBal] = useState<bigint | null>(null);
  return (
    <section className="card p-5" aria-labelledby="wallet-title">
      <div className="flex items-center justify-between">
        <h3 id="wallet-title" className="text-[14px] text-text-1">
          Your test cUSDC
        </h3>
        <LockIcon className="text-text-3" />
      </div>
      <p className="mono mt-3 text-[22px] text-text-1" aria-live="polite">
        {bal === null ? <span className="text-[15px] text-text-3">encrypted</span> : formatAmount(bal)}
      </p>
      <p className="mt-1 text-[12.5px] text-text-3">Only you can decrypt your balance.</p>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          className="btn btn-secondary btn-sm h-9"
          disabled={busy}
          onClick={async () => {
            const v = await run("Decrypt your cUSDC balance", false, (ctx) => chain.myTokenBalance(ctx, chain.BSC_TESTNET_TOKENS.cusdc));
            if (v !== undefined) setBal(v);
          }}
        >
          <EyeIcon /> Decrypt
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm h-9"
          disabled={busy}
          onClick={async () => {
            if (await run("Get 100 test cUSDC, 3 transactions", false, (ctx) => chain.getTestCusdc(ctx, TEST_MINT))) setBal(null);
          }}
        >
          Get 100
        </button>
      </div>
      <p className="mono mt-3 truncate text-[11.5px] text-text-3">{session.address}</p>
    </section>
  );
}

/* ---------------------------------------------------------------- dialogs */

function Dialog({ title, sub, wide, children, onCancel, locked }: { title: string; sub?: string; wide?: boolean; children: React.ReactNode; onCancel: () => void; locked?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("input, button:not([data-close])")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !locked && onCancel();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus();
    };
  }, [onCancel, locked]);
  return (
    <motion.div
      className="fixed inset-0 z-[60] grid place-items-end bg-black/70 p-3 backdrop-blur-[2px] sm:place-items-center sm:p-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      onMouseDown={(e) => e.target === e.currentTarget && !locked && onCancel()}
    >
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-[20px] border border-line-strong bg-surface-2 p-5 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] sm:p-6 ${wide ? "max-w-[720px]" : "max-w-[460px]"}`}
        initial={{ y: 14, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 8, opacity: 0 }}
        transition={{ duration: 0.24, ease: EASE }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[19px] font-medium tracking-[-0.4px] text-text-1">{title}</h2>
            {sub && <p className="mt-1 text-[13.5px] leading-[20px] text-text-2">{sub}</p>}
          </div>
          {!locked && (
            <button type="button" data-close className="btn btn-ghost btn-sm -mr-2 -mt-1 h-8 px-2" onClick={onCancel} aria-label="Close">
              <CrossIcon width={12} height={12} />
            </button>
          )}
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}

function OpenDialog({ onCancel, onOpen }: { onCancel: () => void; onOpen: (a: Address) => void }) {
  const [addr, setAddr] = useState("");
  const valid = isAddress(addr.trim());
  return (
    <Dialog title="Open a council" sub="Paste the address of any Conclave council on BSC testnet. Signers can vote; anyone can follow it." onCancel={onCancel}>
      <form
        className="mt-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onOpen(getAddress(addr.trim()));
        }}
      >
        <input className="input mono" placeholder="0x…" aria-label="Council address" spellCheck={false} value={addr} onChange={(e) => setAddr(e.target.value)} />
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className="btn btn-ghost btn-sm h-10" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-sm h-10" disabled={!valid}>
            Open council
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function NewCouncilDialog({ session, onCancel, onCreated }: { session: Session; onCancel: () => void; onCreated: (a: Address) => void }) {
  const [kind, setKind] = useState<"test" | "custom">("custom");
  const [setup, setSetup] = useState<TestCouncil | null>(null);
  return setup ? (
    <SetupDialog t={setup} session={session} onDone={onCreated} onCancel={onCancel} />
  ) : (
    <Dialog title="New council" sub="Members and the approval rule are fixed once the council exists. There is no admin." wide onCancel={onCancel}>
      <div className="mt-5 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Council type">
        <KindCard
          active={kind === "custom"}
          onClick={() => setKind("custom")}
          title="Custom council"
          body="Choose the wallets of the people who vote, 2 to 7, and how many approvals a payment needs. They open it here with its address."
        />
        <KindCard
          active={kind === "test"}
          onClick={() => setKind("test")}
          title="Test council"
          badge="Fastest"
          body="You plus two test co-signers that live in this browser. Ready in about a minute with 50 test cUSDC in the treasury. You sign once to set it up."
        />
      </div>
      {kind === "test" ? (
        <TestForm onStart={(name) => setSetup(newTest(session.address, name))} onCancel={onCancel} />
      ) : (
        <CustomForm me={session.address} onCreated={onCreated} onCancel={onCancel} />
      )}
    </Dialog>
  );
}

function KindCard({ active, onClick, title, badge, body }: { active: boolean; onClick: () => void; title: string; badge?: string; body: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`rounded-[14px] border p-4 text-left transition-colors ${active ? "border-accent/50 bg-accent/[0.06]" : "border-line hover:border-line-strong"}`}
    >
      <span className="flex items-center gap-2">
        <span className={`grid h-4 w-4 place-items-center rounded-full border ${active ? "border-accent" : "border-line-strong"}`} aria-hidden>
          {active && <span className="h-2 w-2 rounded-full bg-accent" />}
        </span>
        <span className="text-[15px] text-text-1">{title}</span>
        {badge && <span className="ml-auto rounded-full bg-accent/15 px-2 py-0.5 text-[11px] text-accent">{badge}</span>}
      </span>
      <span className="mt-2 block text-[13px] leading-[19px] text-text-2">{body}</span>
    </button>
  );
}

function TestForm({ onStart, onCancel }: { onStart: (name: string) => void; onCancel: () => void }) {
  const { tbnb } = useWallet();
  const [name, setName] = useState("Test treasury");
  const low = tbnb !== null && tbnb < 4_500_000_000_000_000n;
  return (
    <form
      className="mt-5 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onStart(name.trim());
      }}
    >
      <label className="block text-[13px] text-text-2">
        Council name
        <input className="input mt-1.5" value={name} maxLength={48} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="grid gap-2 sm:grid-cols-3">
        {[
          ["You", "your wallet"],
          ["Ben", "test co-signer"],
          ["Chen", "test co-signer"],
        ].map(([n, s]) => (
          <div key={n} className="flex items-center gap-2.5 rounded-[12px] border border-line px-3 py-2.5">
            <Avatar name={n} you={n === "You"} />
            <span>
              <span className="block text-[13.5px] text-text-1">{n}</span>
              <span className="block text-[11.5px] text-text-3">{s}</span>
            </span>
          </div>
        ))}
      </div>
      <p className="text-[12.5px] leading-[19px] text-text-3">
        Rule: 2 of 3 approvals. Gas: you send 0.003 tBNB to the co-signers, and you can take back what is left at any time. Their testnet keys stay in this
        browser. {low && <span className="text-danger">Your tBNB looks low for this. </span>}
        {low && (
          <a className="text-accent underline underline-offset-4" href={FAUCET} target="_blank" rel="noreferrer">
            Get tBNB
          </a>
        )}
      </p>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost btn-sm h-10" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary btn-sm h-10">
          Create test council
        </button>
      </div>
    </form>
  );
}

function CustomForm({ me, onCreated, onCancel }: { me: Address; onCreated: (a: Address) => void; onCancel: () => void }) {
  const { run, busy } = useWallet();
  const [name, setName] = useState("Our treasury");
  const [others, setOthers] = useState<string[]>(["", ""]);
  const [threshold, setThreshold] = useState(2);
  const [error, setError] = useState<string | null>(null);
  const count = 1 + others.length;
  const submit = async () => {
    const list = others.map((o) => o.trim());
    if (list.some((o) => !isAddress(o))) return setError("Every signer needs a valid address.");
    const all = [me, ...list.map((o) => getAddress(o))];
    if (new Set(all.map((a) => a.toLowerCase())).size !== all.length) return setError("Each signer can appear only once.");
    if (!name.trim()) return setError("Give the council a name.");
    setError(null);
    const out = await run("Create council", false, (ctx) => chain.createConclave(ctx, FACTORY, all, Math.min(threshold, all.length), name.trim()));
    if (out) {
      saveCouncil({ address: out.address, name: name.trim() });
      onCreated(out.address);
    }
  };
  return (
    <form
      className="mt-5 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <label className="block text-[13px] text-text-2">
        Council name
        <input className="input mt-1.5" value={name} maxLength={48} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="text-[13px] text-text-2">
        Signers
        <p className="input mono mt-1.5 flex min-w-0 items-center gap-2 text-text-2">
          <span className="truncate">{me}</span>
          <span className="shrink-0 font-sans">you</span>
        </p>
        {others.map((o, i) => (
          <div key={i} className="mt-2 flex gap-2">
            <input
              className="input mono"
              aria-label={`Signer ${i + 2} address`}
              placeholder="0x…"
              spellCheck={false}
              value={o}
              onChange={(e) => setOthers((xs) => xs.map((x, j) => (j === i ? e.target.value : x)))}
            />
            {others.length > 1 && (
              <button type="button" className="btn btn-ghost btn-sm h-11 shrink-0" aria-label={`Remove signer ${i + 2}`} onClick={() => setOthers((xs) => xs.filter((_, j) => j !== i))}>
                <CrossIcon />
              </button>
            )}
          </div>
        ))}
        {count < 7 && (
          <button type="button" className="btn btn-ghost btn-sm mt-2" onClick={() => setOthers((xs) => [...xs, ""])}>
            Add signer
          </button>
        )}
      </div>
      <label className="block text-[13px] text-text-2">
        Approvals needed
        <select className="input mt-1.5 block w-auto pr-8" value={Math.min(threshold, count)} onChange={(e) => setThreshold(Number(e.target.value))}>
          {Array.from({ length: count - 1 }, (_, i) => i + 2).map((n) => (
            <option key={n} value={n}>
              {n} of {count}
            </option>
          ))}
        </select>
      </label>
      {error && <p className="text-[13px] text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-ghost btn-sm h-10" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary btn-sm h-10" disabled={busy}>
          Create council
        </button>
      </div>
    </form>
  );
}

function SetupDialog({ t: start, session, onDone, onCancel }: { t: TestCouncil; session: Session; onDone: (a: Address) => void; onCancel: () => void }) {
  const { refreshTbnb } = useWallet();
  const [t, setT] = useState(start);
  const [now, setNow] = useState<SetupStep | null>(null);
  const [hash, setHash] = useState<Hex | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const go = useCallback(async () => {
    setError(null);
    setRunning(true);
    try {
      const done = await runSetup(start, session.ctx, (next, step, h) => {
        setT(next);
        if (step) setNow(step);
        setHash(h);
      });
      saveCouncil({ address: done.council!, name: done.name });
      refreshTbnb();
      onDone(done.council!);
    } catch (e) {
      setError(explainError(e));
    } finally {
      setRunning(false);
      setNow(null);
    }
  }, [start, session.ctx, onDone, refreshTbnb]);

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void go();
  }, [go]);

  const done = setupDone(t);
  return (
    <Dialog title={`Setting up ${t.name}`} sub="Confirm the gas transfer in your wallet. Ben signs the rest from this browser." onCancel={onCancel} locked={running}>
      <ol className="mt-5 space-y-1.5">
        {SETUP_STEPS.map((s) => {
          const isDone = done[s.id];
          const isNow = now === s.id && !isDone;
          return (
            <li key={s.id} className={`flex items-center gap-3 rounded-[12px] px-3 py-2.5 text-[13.5px] ${isNow ? "bg-accent/[0.07] text-text-1" : isDone ? "text-text-1" : "text-text-3"}`}>
              <span className="grid h-6 w-6 shrink-0 place-items-center">
                {isDone ? (
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-accent/15 text-accent">
                    <CheckIcon width={12} height={12} />
                  </span>
                ) : isNow ? (
                  <Spinner />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-line-strong" />
                )}
              </span>
              <span className="min-w-0 flex-1">{s.label}</span>
              <span className="shrink-0 text-[11.5px] text-text-3">{s.by === "you" ? "you sign" : "Ben signs"}</span>
            </li>
          );
        })}
      </ol>
      <div className="mt-4 min-h-[22px] text-[12.5px] text-text-3" aria-live="polite">
        {hash && running && (
          <a className="mono inline-flex items-center gap-1 underline decoration-line-strong underline-offset-4 hover:text-text-1" href={`${EXPLORER}/tx/${hash}`} target="_blank" rel="noreferrer">
            {shortHex(hash, 6, 4)} <ExternalIcon />
          </a>
        )}
      </div>
      {error && (
        <div className="mt-2 rounded-[12px] border border-danger/30 bg-danger/[0.06] px-3.5 py-3 text-[13px] text-text-1">
          <p>{error}</p>
          <p className="mt-1 text-text-2">What is done is saved. Try again to continue from here.</p>
          <div className="mt-3 flex gap-2">
            <button type="button" className="btn btn-primary btn-sm h-9" onClick={() => void go()}>
              Try again
            </button>
            <button type="button" className="btn btn-ghost btn-sm h-9" onClick={onCancel}>
              Later
            </button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

function ResumeSetup({ t, onDone }: { t: TestCouncil; onDone: (a: Address) => void }) {
  const { session } = useWallet();
  const [open, setOpen] = useState(false);
  if (!session) return null;
  return (
    <>
      <section className="mt-6 flex flex-wrap items-center gap-3 rounded-[16px] border border-line-strong bg-surface-1 px-5 py-4">
        <Spinner />
        <p className="min-w-0 flex-1 text-[14px] text-text-1">
          {t.name} is not finished setting up. <span className="text-text-2">What is done is saved.</span>
        </p>
        <button type="button" className="btn btn-primary btn-sm h-9" onClick={() => setOpen(true)}>
          Continue setup
        </button>
      </section>
      <AnimatePresence>{open && <SetupDialog t={t} session={session} onDone={onDone} onCancel={() => setOpen(false)} />}</AnimatePresence>
    </>
  );
}

/* ========================================================================== dashboard */

function Dashboard({ address, onBack }: { address: Address; onBack: () => void }) {
  const { session, run, track, busy, connect } = useWallet();
  const [state, setState] = useState<CouncilState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<bigint | null>(null);
  const [composing, setComposing] = useState(false);
  const [treasury, setTreasury] = useState<bigint | null>(null);
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [auto, setAuto] = useState<string | null>(null);
  const live = useRef(true);
  const detailRef = useRef<HTMLDivElement>(null);

  const refresh = useCallback(async () => {
    try {
      const s = await loadCouncil(address);
      if (!live.current) return s;
      setState(s);
      setLoadError(null);
      setSelected((cur) => cur ?? (s.proposals.length ? s.proposals[s.proposals.length - 1].id : null));
      if (session && s.signers.some((x) => same(x, session.address))) saveCouncil({ address, name: s.name });
      return s;
    } catch (e) {
      if (live.current) setLoadError(explainError(e));
      return null;
    }
  }, [address, session]);

  useEffect(() => {
    live.current = true;
    void refresh();
    const t = window.setInterval(refresh, 15_000);
    return () => {
      live.current = false;
      window.clearInterval(t);
    };
  }, [refresh]);

  const now = useNow();
  const chainNow = state ? state.chainNow + Math.floor((now - state.readAt) / 1000) : 0;
  const me = session?.address;
  const isSigner = !!me && !!state?.signers.some((s) => same(s, me));
  const test = me ? testCouncilAt(me, address) : null;
  const proposal = state?.proposals.find((p) => p.id === selected) ?? null;

  const select = (id: bigint) => {
    setComposing(false);
    setSelected(id);
    if (window.innerWidth < 1024) window.setTimeout(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  /** In a test council, the co-signers take their turn after you: they vote, then Ben counts and settles. */
  const coSigners = useCallback(
    async (id: bigint) => {
      if (!test || !session) return;
      const s = (await refresh()) ?? state;
      const p = s?.proposals.find((x) => x.id === id);
      if (!p || !s) return;
      const pending = test.helpers.filter((h) => !p.votedBy[h.address.toLowerCase()]);
      if (p.stage === "voting" && pending.length) {
        setAuto("Ben and Chen are voting");
        const ok = await coSignersVote(test, session.ctx.sdk, id, pending, track);
        if (!ok) return setAuto(null);
      }
      setAuto("Counting and settling");
      await coSignerSettle(test, session.ctx.sdk, id, p.stage === "voting", track);
      setAuto(null);
      await refresh();
    },
    [test, session, refresh, state, track],
  );

  if (loadError && !state)
    return (
      <div className="mx-auto max-w-[1180px]">
        <BackLink onBack={onBack} />
        <section className="card mt-4 p-6">
          <p className="text-[15px] text-text-1">Could not read this council from BSC testnet.</p>
          <p className="mt-1 text-[13px] text-danger">{loadError}</p>
          <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={() => void refresh()}>
            Try again
          </button>
        </section>
      </div>
    );
  if (!state)
    return (
      <div className="mx-auto max-w-[1180px]">
        <BackLink onBack={onBack} />
        <div className="mt-6 flex items-center gap-3 text-[14px] text-text-2">
          <Spinner /> Reading the council from BSC testnet…
        </div>
      </div>
    );

  const open = state.proposals.filter((p) => p.stage === "voting" || p.stage === "decrypting").length;
  const isDemo = same(address, DEMO);

  const reveal = async (key: string, label: string, source: Hex | (() => Promise<Hex>)) => {
    let handle: Hex = chain.ZERO_HANDLE;
    const v = await run(label, false, async (ctx) => {
      handle = typeof source === "function" ? await source() : source;
      if (handle === chain.ZERO_HANDLE) throw new Error("Nothing to decrypt yet.");
      return chain.decryptForMe(ctx, [{ handle, contract: address }]);
    });
    if (v) {
      const raw = (v as Record<string, unknown>)[handle];
      setRevealed((r) => ({ ...r, [key]: typeof raw === "boolean" ? (raw ? "Approve" : "Reject") : formatAmount(BigInt(raw as bigint)) }));
    }
  };

  return (
    <div className="mx-auto max-w-[1180px]">
      <BackLink onBack={onBack} />

      {/* Header */}
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-gradient-to-br from-accent-2 to-accent text-[19px] font-medium text-black" aria-hidden>
            {(state.name || "C")[0].toUpperCase()}
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[24px] font-medium tracking-[-0.6px] text-text-1">{state.name}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-text-2">
              <a className="mono inline-flex items-center gap-1 underline decoration-line-strong underline-offset-4 hover:text-text-1" href={`${EXPLORER}/address/${address}`} target="_blank" rel="noreferrer">
                {shortHex(address, 6, 4)} <ExternalIcon />
              </a>
              {test && <Badge tone="accent">Test council</Badge>}
              {isDemo && <Badge>Demo</Badge>}
              {!isSigner && <Badge>{session ? "Viewer" : "Read only"}</Badge>}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost btn-sm h-10" onClick={() => void refresh()}>
            Refresh
          </button>
          {isSigner ? (
            <button type="button" className="btn btn-primary btn-sm h-10" onClick={() => setComposing(true)} disabled={busy}>
              New proposal
            </button>
          ) : (
            !session && (
              <button type="button" className="btn btn-primary btn-sm h-10" onClick={connect} disabled={!hasWallet()}>
                Connect to vote
              </button>
            )
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <TreasuryStat state={state} isSigner={isSigner} value={treasury} onValue={setTreasury} />
        <Stat label="Approval rule" value={`${state.threshold} of ${state.signers.length}`} sub="Fixed at creation" />
        <Stat label="Open proposals" value={String(open)} sub={`${state.proposals.length} in total`} />
        <Stat label="Members" value={String(state.signers.length)} sub={isSigner ? "You are a signer" : "Votes stay sealed"} />
      </div>

      {auto && (
        <div className="mt-4 flex items-center gap-3 rounded-[12px] border border-accent/25 bg-accent/[0.05] px-4 py-3 text-[13.5px] text-text-1" role="status">
          <Spinner /> {auto}. Test co-signers sign from this browser, nothing to confirm.
        </div>
      )}

      {/* Proposals + detail */}
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <section className="card self-start overflow-hidden lg:sticky lg:top-20" aria-labelledby="proposals-title">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <h3 id="proposals-title" className="text-[14px] text-text-1">
              Proposals
            </h3>
            <span className="text-[12.5px] text-text-3">{state.proposals.length}</span>
          </div>
          {state.proposals.length === 0 ? (
            <div className="px-5 py-8 text-center">
              <p className="text-[14px] text-text-1">No proposals yet</p>
              <p className="mt-1 text-[13px] text-text-2">{isSigner ? "Propose the first payment from the treasury." : "Signers propose payments here."}</p>
              {isSigner && (
                <button type="button" className="btn btn-primary btn-sm mt-4 h-9" onClick={() => setComposing(true)}>
                  New proposal
                </button>
              )}
            </div>
          ) : (
            <ul>
              {[...state.proposals].reverse().map((p) => (
                <ProposalRow key={p.id.toString()} p={p} state={state} chainNow={chainNow} active={p.id === selected && !composing} onClick={() => select(p.id)} />
              ))}
            </ul>
          )}
        </section>

        <div ref={detailRef} className="min-w-0 scroll-mt-28 space-y-5">
          {composing ? (
            <ProposeForm
              me={me}
              test={!!test}
              busy={busy}
              onCancel={() => setComposing(false)}
              onSubmit={async (input) => {
                const out = await run("Propose a payment, amount encrypted", true, (ctx) => chain.propose(ctx, address, input));
                if (out) {
                  setComposing(false);
                  await refresh();
                  setSelected(out.id);
                }
              }}
            />
          ) : proposal ? (
            <ProposalDetail
              p={proposal}
              state={state}
              chainNow={chainNow}
              me={me}
              isSigner={isSigner}
              test={test}
              busy={busy || !!auto}
              revealed={revealed}
              onVote={async (approve) => {
                const ok = await run(`Vote on #${proposal.id}, encrypted`, true, (ctx) => chain.vote(ctx, address, proposal.id, approve));
                if (!ok) return;
                if (test) await coSigners(proposal.id);
                else await refresh();
              }}
              onCoSigners={() => void coSigners(proposal.id)}
              onClose={async () => {
                if (await run(`Count #${proposal.id} on ciphertext`, false, (ctx) => chain.close(ctx, address, proposal.id))) await refresh();
              }}
              onFinalize={async () => {
                if (await run(`Decrypt the result of #${proposal.id} and settle`, false, (ctx) => chain.finalize(ctx, address, proposal.id))) await refresh();
              }}
              onReveal={reveal}
            />
          ) : (
            <section className="card grid min-h-[240px] place-items-center p-6 text-center text-[14px] text-text-2">
              {isSigner ? "Select a proposal, or create one with New proposal." : "No proposals yet."}
            </section>
          )}

          <Members state={state} me={me} test={test} />
        </div>
      </div>
    </div>
  );
}

function BackLink({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-[13px] text-text-2 hover:text-text-1">
      <span aria-hidden>←</span> Councils
    </button>
  );
}

function Badge({ children, tone }: { children: React.ReactNode; tone?: "accent" }) {
  return <span className={`rounded-full border px-2 py-0.5 text-[11.5px] ${tone === "accent" ? "border-accent/30 text-accent" : "border-line-strong text-text-2"}`}>{children}</span>;
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="card p-4">
      <p className="text-[12.5px] text-text-2">{label}</p>
      <p className="mt-2 text-[22px] font-medium tracking-[-0.5px] text-text-1">{value}</p>
      <p className="mt-0.5 text-[12px] text-text-3">{sub}</p>
    </div>
  );
}

function TreasuryStat({ state, isSigner, value, onValue }: { state: CouncilState; isSigner: boolean; value: bigint | null; onValue: (v: bigint | null) => void }) {
  const { run, busy } = useWallet();
  const [adding, setAdding] = useState(false);
  const [amount, setAmount] = useState("");
  return (
    <div className="card relative col-span-2 p-4 lg:col-span-1">
      <div className="flex items-center justify-between">
        <p className="text-[12.5px] text-text-2">Treasury</p>
        <LockIcon className="text-text-3" width={13} height={13} />
      </div>
      <p className="mono mt-2 text-[22px] tracking-[-0.3px] text-text-1" aria-live="polite">
        {value === null ? <span className="text-[15px] text-text-3">encrypted · cUSDC</span> : formatAmount(value)}
      </p>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12.5px]">
        {isSigner && (
          <button
            type="button"
            className="text-accent hover:underline disabled:opacity-50"
            disabled={busy}
            onClick={async () => {
              const v = await run("Decrypt the treasury balance", false, (ctx) => chain.revealBalance(ctx, state.address, state.token));
              if (v !== undefined) onValue(v);
            }}
          >
            {value === null ? "Decrypt" : "Decrypt again"}
          </button>
        )}
        {isSigner && (
          <button type="button" className="text-text-2 hover:text-text-1" onClick={() => setAdding((a) => !a)}>
            Add funds
          </button>
        )}
        {!isSigner && <span className="text-text-3">Only signers can decrypt</span>}
      </div>
      {adding && (
        <form
          className="mt-3 flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const units = parseAmount(amount);
            if (!units) return;
            if (await run(`Add ${formatAmount(units)} to the treasury, encrypted`, true, (ctx) => chain.fundTreasury(ctx, state.token, state.address, units))) {
              setAmount("");
              setAdding(false);
              onValue(null);
            }
          }}
        >
          <input className="input mono h-9" inputMode="decimal" placeholder="25" aria-label="Amount to add" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <button type="submit" className="btn btn-secondary btn-sm h-9 shrink-0" disabled={busy || !parseAmount(amount)}>
            Add
          </button>
        </form>
      )}
    </div>
  );
}

function stageInfo(p: LiveProposal, state: CouncilState, chainNow: number) {
  const open = p.stage === "voting" && chainNow < Number(p.deadline);
  const allVoted = p.voters >= state.signers.length;
  const countable = p.stage === "voting" && (!open || allVoted);
  const label = p.stage === "voting" ? (countable ? "Ready to count" : "Voting") : p.stage === "decrypting" ? "Counted" : p.stage === "executed" ? "Approved" : p.stage === "rejected" ? "Rejected" : "–";
  const tone: "live" | "wait" | "pass" | "fail" = p.stage === "executed" ? "pass" : p.stage === "rejected" ? "fail" : p.stage === "voting" && !countable ? "live" : "wait";
  return { open, countable, label, tone, left: Number(p.deadline) - chainNow };
}

function StatusPill({ label, tone }: { label: string; tone: "live" | "wait" | "pass" | "fail" }) {
  const cls =
    tone === "pass"
      ? "border-accent/35 bg-accent/10 text-accent"
      : tone === "fail"
        ? "border-line-strong text-text-2"
        : tone === "live"
          ? "border-accent-2/35 text-accent-2"
          : "border-line-strong text-text-1";
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] ${cls}`}>
      {tone === "live" && <span className="h-1.5 w-1.5 rounded-full bg-accent-2" aria-hidden />}
      {tone === "pass" && <CheckIcon width={11} height={11} />}
      {tone === "fail" && <CrossIcon width={10} height={10} />}
      {label}
    </span>
  );
}

function formatLeft(s: number) {
  if (s <= 0) return "voting ended";
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${d}d ${h}h left`;
  if (h) return `${h}h ${m}m left`;
  if (m) return `${m}m ${s % 60}s left`;
  return `${s}s left`;
}

function ProposalRow({ p, state, chainNow, active, onClick }: { p: LiveProposal; state: CouncilState; chainNow: number; active: boolean; onClick: () => void }) {
  const s = stageInfo(p, state, chainNow);
  return (
    <li className="border-b border-line last:border-b-0">
      <button
        type="button"
        onClick={onClick}
        aria-current={active}
        className={`relative flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors ${active ? "bg-white/[0.045]" : "hover:bg-white/[0.025]"}`}
      >
        {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-gradient-to-b from-accent-2 to-accent" aria-hidden />}
        <span className="mono w-8 shrink-0 text-[12.5px] text-text-3">#{p.id.toString()}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14.5px] text-text-1">{p.memo || "Payment"}</span>
          <span className="block text-[12.5px] text-text-2">
            {p.voters} of {state.signers.length} voted{p.stage === "voting" && s.open && !s.countable ? ` · ${formatLeft(s.left)}` : ""}
          </span>
        </span>
        <StatusPill label={s.label} tone={s.tone} />
      </button>
    </li>
  );
}

function ProposalDetail({
  p,
  state,
  chainNow,
  me,
  isSigner,
  test,
  busy,
  revealed,
  onVote,
  onCoSigners,
  onClose,
  onFinalize,
  onReveal,
}: {
  p: LiveProposal;
  state: CouncilState;
  chainNow: number;
  me?: Address;
  isSigner: boolean;
  test: TestCouncil | null;
  busy: boolean;
  revealed: Record<string, string>;
  onVote: (approve: boolean) => void;
  onCoSigners: () => void;
  onClose: () => void;
  onFinalize: () => void;
  onReveal: (key: string, label: string, source: Hex | (() => Promise<Hex>)) => void;
}) {
  const id = p.id.toString();
  const s = stageInfo(p, state, chainNow);
  const iVoted = !!me && !!p.votedBy[me.toLowerCase()];
  const amountKey = `amount-${state.address}-${id}`;
  const paidKey = `paid-${state.address}-${id}`;
  const voteKey = `vote-${state.address}-${id}-${me}`;
  const done = p.stage === "executed" || p.stage === "rejected";
  const coSignersPending = !!test && iVoted && p.stage !== "executed" && p.stage !== "rejected";

  const steps = [
    { label: "Proposed", done: true },
    { label: `Votes ${p.voters}/${state.signers.length}`, done: p.stage !== "voting" || s.countable, now: p.stage === "voting" && !s.countable },
    { label: "Counted", done: p.stage === "decrypting" || done, now: s.countable },
    { label: p.stage === "rejected" ? "Rejected" : "Settled", done, now: p.stage === "decrypting" },
  ];

  return (
    <section className="card overflow-hidden" aria-labelledby="p-title">
      <div className="border-b border-line p-5 md:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12.5px] text-text-3">Proposal #{id}</p>
            <h3 id="p-title" className="mt-1 text-[21px] font-medium tracking-[-0.4px] text-text-1">
              {p.memo || "Payment"}
            </h3>
          </div>
          <StatusPill label={s.label} tone={s.tone} />
        </div>

        <ol className="mt-5 grid grid-cols-4 gap-2" aria-label="Progress">
          {steps.map((st) => (
            <li key={st.label}>
              <span className={`block h-1 rounded-full ${st.done ? "bg-gradient-to-r from-accent-2 to-accent" : st.now ? "bg-accent-2/40" : "bg-white/[0.08]"}`} />
              <span className={`mt-1.5 block text-[11.5px] ${st.done || st.now ? "text-text-1" : "text-text-3"}`}>{st.label}</span>
            </li>
          ))}
        </ol>
      </div>

      <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-y-3 p-5 text-[13.5px] md:grid-cols-[140px_minmax(0,1fr)] md:px-6">
        <dt className="text-text-2">Pay to</dt>
        <dd className="mono truncate text-[12.5px] text-text-1">
          {p.to}
          {me && same(p.to, me) && <span className="ml-2 font-sans text-text-2">you</span>}
        </dd>
        <dt className="text-text-2">Amount</dt>
        <dd className="flex flex-wrap items-center gap-2 text-text-1">
          {revealed[amountKey] ? (
            <span className="mono">{revealed[amountKey]}</span>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5 text-text-2">
                <LockIcon width={12} height={12} /> encrypted
              </span>
              {isSigner && (
                <button type="button" className="text-[12.5px] text-accent hover:underline disabled:opacity-50" disabled={busy} onClick={() => onReveal(amountKey, `Decrypt the amount of #${id}`, p.amountHandle)}>
                  Decrypt for me
                </button>
              )}
            </>
          )}
        </dd>
        <dt className="text-text-2">Proposed by</dt>
        <dd className="text-text-1">{memberName(p.proposer, state, me, test)}</dd>
        <dt className="text-text-2">Voting</dt>
        <dd className="text-text-1">{p.stage === "voting" ? (s.countable ? (s.open ? "Everyone voted" : "Ended") : formatLeft(s.left)) : "Closed"}</dd>
        {p.stage === "executed" && (
          <>
            <dt className="text-text-2">Paid</dt>
            <dd className="flex flex-wrap items-center gap-2 text-text-1">
              {revealed[paidKey] ? (
                <span className="mono">{revealed[paidKey]}</span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5 text-text-2">
                    <LockIcon width={12} height={12} /> encrypted
                  </span>
                  {isSigner && (
                    <button type="button" className="text-[12.5px] text-accent hover:underline disabled:opacity-50" disabled={busy} onClick={() => onReveal(paidKey, `Decrypt what #${id} paid`, p.transferredHandle)}>
                      Decrypt for me
                    </button>
                  )}
                </>
              )}
            </dd>
          </>
        )}
      </dl>

      {/* Ballots: who voted is public, how is not */}
      <div className="border-t border-line px-5 py-4 md:px-6">
        <p className="text-[12.5px] text-text-2">Ballots · who voted is public, how they voted is not</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-3">
          {state.signers.map((a) => {
            const v = p.votedBy[a.toLowerCase()];
            return (
              <li key={a} className="flex items-center gap-2.5 rounded-[12px] border border-line px-3 py-2.5">
                <Avatar name={memberName(a, state, me, test)} you={!!me && same(a, me)} />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] text-text-1">{memberName(a, state, me, test)}</span>
                  <span className={`flex items-center gap-1 text-[11.5px] ${v ? "text-accent" : "text-text-3"}`}>
                    {v ? (
                      <>
                        <EnvelopeIcon width={11} height={11} /> Sealed
                      </>
                    ) : done ? (
                      "Did not vote"
                    ) : (
                      "Waiting"
                    )}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Actions */}
      <div className="border-t border-line bg-white/[0.015] px-5 py-5 md:px-6">
        {done ? (
          <ResultBlock passed={p.stage === "executed"} />
        ) : p.stage === "voting" && s.open && isSigner && !iVoted ? (
          <div>
            <p className="text-[14px] text-text-1">Your vote</p>
            <p className="mt-0.5 text-[12.5px] text-text-2">Encrypted in this tab before it is sent. You can't change it later.</p>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-[380px]">
              <button type="button" className="btn btn-primary h-11" disabled={busy} onClick={() => onVote(true)}>
                <CheckIcon /> Approve
              </button>
              <button type="button" className="btn btn-secondary h-11" disabled={busy} onClick={() => onVote(false)}>
                <CrossIcon /> Reject
              </button>
            </div>
            {test && <p className="mt-3 text-[12.5px] text-text-3">Then Ben and Chen vote on their own, and Ben counts and settles. You only sign your vote.</p>}
          </div>
        ) : coSignersPending ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 text-[13.5px] text-text-1">You voted. Ben and Chen still have to take their turn.</p>
            <button type="button" className="btn btn-primary btn-sm h-10" disabled={busy} onClick={onCoSigners}>
              Let co-signers continue
            </button>
          </div>
        ) : s.countable ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 text-[13.5px] text-text-1">{s.open ? "Everyone voted." : "Voting ended."} Anyone can count the votes now, still encrypted.</p>
            <button type="button" className="btn btn-primary btn-sm h-10" disabled={busy || !me} onClick={onClose}>
              Count votes
            </button>
          </div>
        ) : p.stage === "decrypting" ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="flex-1 text-[13.5px] text-text-1">Counted. Zama's key network can now open pass or fail, with a proof the contract checks.</p>
            <button type="button" className="btn btn-primary btn-sm h-10" disabled={busy || !me} onClick={onFinalize}>
              Reveal result and settle
            </button>
          </div>
        ) : (
          <p className="text-[13.5px] text-text-2">
            {iVoted ? "You voted. " : ""}Counting opens once every signer has voted or the deadline passes. Signers who don't vote count as Reject.
          </p>
        )}

        {isSigner && iVoted && (
          <p className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-[12.5px] text-text-2">
            <EnvelopeIcon width={12} height={12} /> Your ballot is sealed.
            {revealed[voteKey] ? (
              <span className="text-text-1">Only you can see it: {revealed[voteKey]}.</span>
            ) : (
              <button
                type="button"
                className="text-accent hover:underline disabled:opacity-50"
                disabled={busy}
                onClick={() => onReveal(voteKey, `Decrypt your own vote on #${id}`, () => chain.myVoteHandle(readClient(), state.address, p.id, me!))}
              >
                Decrypt my vote
              </button>
            )}
          </p>
        )}
      </div>
    </section>
  );
}

function ResultBlock({ passed }: { passed: boolean }) {
  return (
    <div className="flex items-center gap-4">
      <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-full ${passed ? "bg-gradient-to-br from-accent-2 to-accent text-black shadow-[0_0_32px_rgba(0,245,160,0.35)]" : "border border-line-strong text-text-1"}`}>
        {passed ? <CheckIcon width={20} height={20} /> : <CrossIcon width={17} height={17} />}
      </span>
      <div>
        <p className="text-[17px] text-text-1">{passed ? "Approved and paid" : "Rejected, nothing paid"}</p>
        <p className="mt-0.5 text-[13px] leading-[19px] text-text-2">
          {passed ? "The amount moved in confidential cUSDC and stays encrypted on chain." : "Fewer approvals than the rule needs."} The count and each vote stay sealed.
        </p>
      </div>
    </div>
  );
}

function memberName(a: Address, state: CouncilState, me?: Address, test?: TestCouncil | null) {
  if (me && same(a, me)) return "You";
  const h = test?.helpers.find((x) => same(x.address, a));
  if (h) return h.name;
  const i = state.signers.findIndex((s) => same(s, a));
  return i >= 0 ? `Signer ${i + 1} · ${shortHex(a, 4, 3)}` : shortHex(a, 6, 4);
}

function Avatar({ name, you }: { name: string; you?: boolean }) {
  return (
    <span
      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12.5px] font-medium ${you ? "bg-gradient-to-br from-accent-2 to-accent text-black" : "bg-surface-3 text-text-1"}`}
      aria-hidden
    >
      {name.replace("Signer ", "")[0]?.toUpperCase()}
    </span>
  );
}

function Members({ state, me, test }: { state: CouncilState; me?: Address; test: TestCouncil | null }) {
  const { session, track, busy } = useWallet();
  return (
    <section className="card p-5" aria-labelledby="members-title">
      <div className="flex items-center justify-between">
        <h3 id="members-title" className="text-[14px] text-text-1">
          Members
        </h3>
        <span className="text-[12.5px] text-text-3">
          {state.threshold} of {state.signers.length} must approve
        </span>
      </div>
      <ul className="mt-3 divide-y divide-line">
        {state.signers.map((a) => (
          <li key={a} className="flex items-center gap-3 py-2.5">
            <Avatar name={memberName(a, state, me, test)} you={!!me && same(a, me)} />
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] text-text-1">
                {memberName(a, state, me, test)}
                {test?.helpers.some((h) => same(h.address, a)) && <span className="ml-2 text-[11.5px] text-text-3">test co-signer, this browser</span>}
              </span>
              <span className="mono block truncate text-[11.5px] text-text-3">{a}</span>
            </span>
          </li>
        ))}
      </ul>
      {test && session && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          <p className="text-[12px] text-text-3">Done testing? Take back the co-signers' unused gas.</p>
          <button type="button" className="btn btn-ghost btn-sm h-8 text-[12.5px]" disabled={busy} onClick={() => void returnLeftovers(test, session.ctx.sdk, track)}>
            Return leftover tBNB
          </button>
        </div>
      )}
    </section>
  );
}

function ProposeForm({
  me,
  test,
  busy,
  onCancel,
  onSubmit,
}: {
  me?: Address;
  test: boolean;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (input: { to: Address; amount: bigint; memo: string; votingPeriodSeconds: number }) => void;
}) {
  const [to, setTo] = useState<string>(test && me ? me : "");
  const [amount, setAmount] = useState(test ? "5" : "");
  const [memo, setMemo] = useState(test ? "Design invoice" : "");
  const [minutes, setMinutes] = useState(test ? "15" : "60");
  const [error, setError] = useState<string | null>(null);
  const units = useMemo(() => parseAmount(amount), [amount]);
  const tooMuch = test && units !== null && units > TREASURY_FUND;
  return (
    <section className="card p-5 md:p-6" aria-labelledby="propose-title">
      <h3 id="propose-title" className="text-[18px] font-medium tracking-[-0.3px] text-text-1">
        New proposal
      </h3>
      <p className="mt-1 text-[13px] text-text-2">The amount is encrypted in this tab before it is sent. Recipient and note are public.</p>
      <form
        className="mt-5 grid gap-4 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const mins = Number(minutes);
          if (!isAddress(to.trim())) return setError("Enter a valid recipient address.");
          if (!units) return setError("Enter an amount above zero, up to 6 decimals.");
          if (!memo.trim()) return setError("Add a short note so signers know what it is for.");
          if (!Number.isInteger(mins) || mins < 1 || mins > 43_200) return setError("Voting time must be 1 minute to 30 days.");
          setError(null);
          onSubmit({ to: getAddress(to.trim()), amount: units, memo: memo.trim(), votingPeriodSeconds: mins * 60 });
        }}
      >
        <label className="block text-[13px] text-text-2 md:col-span-2">
          Pay to
          <input className="input mono mt-1.5" placeholder="0x…" spellCheck={false} value={to} onChange={(e) => setTo(e.target.value)} />
          {me && same(to, me) && <span className="mt-1 block text-[12px] text-text-3">That's you, so you can decrypt your balance afterwards and see it arrive.</span>}
        </label>
        <label className="block text-[13px] text-text-2">
          Amount, cUSDC
          <input className="input mono mt-1.5" inputMode="decimal" placeholder="12.5" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <span className={`mt-1 block text-[12px] ${tooMuch ? "text-danger" : "text-text-3"}`}>
            {tooMuch ? "More than the treasury holds: if it passes, 0 moves." : "Encrypted before it leaves this tab."}
          </span>
        </label>
        <label className="block text-[13px] text-text-2">
          Voting time, minutes
          <input className="input mono mt-1.5" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          <span className="mt-1 block text-[12px] text-text-3">Counting can start early once everyone voted.</span>
        </label>
        <label className="block text-[13px] text-text-2 md:col-span-2">
          Note, public
          <input className="input mt-1.5" maxLength={80} placeholder="What it's for" value={memo} onChange={(e) => setMemo(e.target.value)} />
        </label>
        {error && <p className="text-[13px] text-danger md:col-span-2">{error}</p>}
        <div className="flex justify-end gap-2 md:col-span-2">
          <button type="button" className="btn btn-ghost btn-sm h-10" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-sm h-10" disabled={busy}>
            <LockIcon width={12} height={12} /> Encrypt and propose
          </button>
        </div>
      </form>
    </section>
  );
}

export { testCouncilsOf };
