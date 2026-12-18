// Live mode: real transactions on BSC testnet from the visitor's own wallet.
// Amounts and votes are encrypted in this tab before they are sent. Nothing here is simulated.
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatEther, getAddress, isAddress, type Address, type Hex } from "viem";
import { EXPLORER } from "../data/site";
import replay from "../data/replay.bscTestnet.json";
import { shortHex } from "../lib/cipher";
import { formatAmount, parseAmount } from "../lib/council";
import * as chain from "../lib/chain/client";
import { connectWallet, explainError, hasWallet, readClient, saveCouncil, savedCouncils, watchWallet, type SavedCouncil } from "../lib/chain/live";
import { CheckIcon, CrossIcon, EnvelopeIcon, ExternalIcon, EyeIcon, LockIcon } from "./icons";

const EASE = [0.23, 1, 0.32, 1] as const;
const FAUCET = "https://www.bnbchain.org/en/testnet-faucet";
const FACTORY = replay.factory as Address;
const TEST_MINT = 100_000_000n; // 100 cUSDC

type Session = { address: Address; ctx: chain.Ctx };
type Activity = { label: string; phase: "working" | "sent" | "done" | "error"; hint?: string; hash?: Hex; error?: string };

type CouncilState = {
  address: Address;
  name: string;
  threshold: number;
  signers: Address[];
  token: Address;
  proposals: (chain.ChainProposal & { iVoted: boolean })[];
  chainNow: number;
  readAt: number;
};

async function loadCouncil(address: Address, me?: Address): Promise<CouncilState> {
  const c = readClient();
  const [info, block] = await Promise.all([chain.readCouncil(c, address), c.getBlock()]);
  const ids = Array.from({ length: Number(info.proposalCount) }, (_, i) => BigInt(i + 1));
  const proposals = await Promise.all(
    ids.map(async (id) => {
      const [p, iVoted] = await Promise.all([
        chain.readProposal(c, address, id),
        me ? chain.hasVoted(c, address, id, me) : Promise.resolve(false),
      ]);
      return { ...p, iVoted };
    }),
  );
  return {
    address,
    name: info.name,
    threshold: info.threshold,
    signers: info.signers,
    token: info.token,
    proposals,
    chainNow: Number(block.timestamp),
    readAt: Date.now(),
  };
}

const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

export function LiveView() {
  const [session, setSession] = useState<Session | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [councilAddr, setCouncilAddr] = useState<Address | null>(null);

  const connect = useCallback(async () => {
    setConnecting(true);
    setConnectError(null);
    try {
      setSession(await connectWallet());
    } catch (e) {
      setConnectError(explainError(e));
    } finally {
      setConnecting(false);
    }
  }, []);

  // A wallet switch invalidates the session: drop it and ask again.
  useEffect(() => watchWallet(() => setSession(null)), []);

  /** Runs one user action, showing what is happening and linking the transaction. */
  const run = useCallback(
    async <T,>(label: string, encrypts: boolean, fn: (ctx: chain.Ctx) => Promise<T>): Promise<T | undefined> => {
      if (!session) return;
      setActivity({ label, phase: "working", hint: encrypts ? "Encrypting in this tab, then confirm in your wallet" : "Confirm in your wallet" });
      const ctx: chain.Ctx = {
        ...session.ctx,
        onSent: (hash) => setActivity({ label, phase: "sent", hash, hint: "Waiting for the block" }),
      };
      try {
        const out = await fn(ctx);
        setActivity((a) => ({ label, phase: "done", hash: a?.hash }));
        return out;
      } catch (e) {
        setActivity((a) => ({ label, phase: "error", hash: a?.hash, error: explainError(e) }));
      }
    },
    [session],
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="chip">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden /> Live · BSC testnet, test tokens only
          </span>
          <h1 className="mt-4 text-[28px] leading-[34px] tracking-[-0.84px] font-medium md:text-[32px] md:leading-[40px]">
            Your own council
          </h1>
          <p className="mt-1 max-w-[560px] text-[15px] text-text-2">
            Create a council with your wallet and the people you choose, then propose and vote for real. Amounts and votes are encrypted
            in this tab before they leave it.
          </p>
        </div>
        {session && <WalletBadge session={session} />}
      </div>

      <ActivityBar activity={activity} onDismiss={() => setActivity(null)} />

      {!session ? (
        <ConnectCard connecting={connecting} error={connectError} onConnect={connect} />
      ) : councilAddr ? (
        <CouncilPanel
          key={councilAddr}
          address={councilAddr}
          session={session}
          run={run}
          busy={activity?.phase === "working" || activity?.phase === "sent"}
          onLeave={() => setCouncilAddr(null)}
        />
      ) : (
        <Lobby session={session} run={run} busy={activity?.phase === "working" || activity?.phase === "sent"} onOpen={setCouncilAddr} />
      )}
    </>
  );
}

type Run = <T>(label: string, encrypts: boolean, fn: (ctx: chain.Ctx) => Promise<T>) => Promise<T | undefined>;

function WalletBadge({ session }: { session: Session }) {
  const [bnb, setBnb] = useState<bigint | null>(null);
  useEffect(() => {
    let live = true;
    const tick = () => readClient().getBalance({ address: session.address }).then((b) => live && setBnb(b)).catch(() => {});
    tick();
    const t = window.setInterval(tick, 20_000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [session.address]);
  return (
    <div className="shrink-0 rounded-[12px] border border-line bg-surface-1 px-4 py-2.5 text-[13px]">
      <p className="text-text-2">Connected</p>
      <p className="mono whitespace-nowrap text-text-1">
        {shortHex(session.address, 6, 4)} · {bnb === null ? "…" : `${Number(formatEther(bnb)).toFixed(4)} tBNB`}
      </p>
    </div>
  );
}

function ActivityBar({ activity, onDismiss }: { activity: Activity | null; onDismiss: () => void }) {
  return (
    <div className="mt-5 min-h-[44px]" role="status" aria-live="polite">
      <AnimatePresence>
        {activity && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[12px] border border-line bg-surface-1 px-4 py-3 text-[14px]"
          >
            <span className="text-text-1">{activity.label}</span>
            <span className="text-text-3">·</span>
            <span className={activity.phase === "error" ? "text-danger" : activity.phase === "done" ? "text-text-1" : "text-text-2"}>
              {activity.phase === "error" ? activity.error : activity.phase === "done" ? "Confirmed" : activity.hint}
            </span>
            {activity.hash && (
              <a
                className="mono inline-flex items-center gap-1 text-[12.5px] text-text-2 underline decoration-line-strong underline-offset-4 hover:text-text-1"
                href={`${EXPLORER}/tx/${activity.hash}`}
                target="_blank"
                rel="noreferrer"
              >
                {shortHex(activity.hash, 6, 4)} <ExternalIcon />
              </a>
            )}
            {(activity.phase === "done" || activity.phase === "error") && (
              <button type="button" className="btn btn-ghost btn-sm ml-auto h-8" onClick={onDismiss}>
                Dismiss
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ConnectCard({ connecting, error, onConnect }: { connecting: boolean; error: string | null; onConnect: () => void }) {
  const wallet = hasWallet();
  return (
    <section className="card mt-3 max-w-[640px] p-6" aria-labelledby="connect-title">
      <h2 id="connect-title" className="text-[18px] text-text-1">
        Connect a wallet on BSC testnet
      </h2>
      <ul className="mt-3 space-y-1.5 text-[14px] leading-[22px] text-text-2">
        <li>You need a browser wallet, like MetaMask, and a little tBNB for gas.</li>
        <li>
          Test cUSDC is free: Zama's test token on BSC testnet has an open mint, and the button for it comes after you connect.
        </li>
        <li>Use a test wallet. Nothing here touches mainnet or real money.</li>
      </ul>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {wallet ? (
          <button type="button" className="btn btn-primary" onClick={onConnect} disabled={connecting}>
            {connecting ? "Connecting…" : "Connect wallet"}
          </button>
        ) : (
          <p className="text-[14px] text-text-1">No browser wallet found in this browser. Replay and Preview work without one.</p>
        )}
        <a className="btn btn-ghost btn-sm" href={FAUCET} target="_blank" rel="noreferrer">
          tBNB faucet <ExternalIcon />
        </a>
      </div>
      {error && <p className="mt-3 text-[13px] text-danger">{error}</p>}
      <p className="mt-5 text-[12.5px] leading-[19px] text-text-3">
        The first encryption downloads Zama's public FHE key, so it can take a little while. Your wallet signs every transaction; this
        page never holds a key.
      </p>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function Lobby({ session, run, busy, onOpen }: { session: Session; run: Run; busy: boolean; onOpen: (a: Address) => void }) {
  const [saved, setSaved] = useState<SavedCouncil[]>(() => savedCouncils());
  const [myBalance, setMyBalance] = useState<bigint | null>(null);

  return (
    <div className="mt-3 grid gap-4 lg:grid-cols-12">
      <div className="min-w-0 space-y-4 lg:col-span-7">
        <CreateCouncil
          me={session.address}
          busy={busy}
          onCreate={async (signers, threshold, name) => {
            const out = await run("Create council", false, (ctx) => chain.createConclave(ctx, FACTORY, signers, threshold, name));
            if (out) {
              saveCouncil({ address: out.address, name });
              setSaved(savedCouncils());
              onOpen(out.address);
            }
          }}
        />
      </div>
      <div className="min-w-0 space-y-4 lg:col-span-5">
        <section className="card p-5" aria-labelledby="mine-title">
          <h2 id="mine-title" className="text-[15px] text-text-1">
            Your test cUSDC
          </h2>
          <p className="mt-1 text-[13px] leading-[20px] text-text-2">Your balance is encrypted. Only you can decrypt it.</p>
          <p className="mono mt-3 text-[18px] text-text-1" aria-live="polite">
            {myBalance === null ? <span className="text-text-3">sealed</span> : formatAmount(myBalance)}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={busy}
              onClick={async () => {
                const v = await run("Decrypt your balance", false, (ctx) => chain.myTokenBalance(ctx, chain.BSC_TESTNET_TOKENS.cusdc));
                if (v !== undefined) setMyBalance(v);
              }}
            >
              <EyeIcon /> Decrypt for me
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={busy}
              onClick={async () => {
                const ok = await run("Get 100 test cUSDC (3 transactions)", false, (ctx) => chain.getTestCusdc(ctx, TEST_MINT));
                if (ok) setMyBalance(null);
              }}
            >
              Get 100 test cUSDC
            </button>
          </div>
          <p className="mt-3 text-[12.5px] leading-[19px] text-text-3">
            Minting and wrapping test tokens is public. Transfers after that are sealed.
          </p>
        </section>

        <OpenCouncil saved={saved} onOpen={onOpen} />
      </div>
    </div>
  );
}

function CreateCouncil({ me, busy, onCreate }: { me: Address; busy: boolean; onCreate: (s: Address[], t: number, name: string) => void }) {
  const [name, setName] = useState("Our treasury");
  const [others, setOthers] = useState<string[]>(["", ""]);
  const [threshold, setThreshold] = useState(2);
  const [error, setError] = useState<string | null>(null);
  const count = 1 + others.length;

  const submit = () => {
    const list = others.map((o) => o.trim());
    if (list.some((o) => !isAddress(o))) return setError("Every signer needs a valid address.");
    const all = [me, ...list.map((o) => getAddress(o))];
    if (new Set(all.map((a) => a.toLowerCase())).size !== all.length) return setError("Each signer can appear only once.");
    if (!name.trim()) return setError("Give the council a name.");
    setError(null);
    onCreate(all, Math.min(threshold, all.length), name.trim());
  };

  return (
    <section className="card p-5" aria-labelledby="create-title">
      <h2 id="create-title" className="text-[15px] text-text-1">
        Create a council
      </h2>
      <p className="mt-1 text-[13px] leading-[20px] text-text-2">
        Members and the rule are fixed once created. Add the wallets of the people who will vote; they open the same council here with
        its address.
      </p>
      <div className="mt-4 space-y-3">
        <label className="block text-[14px] text-text-2">
          Name
          <input className="input mt-1.5" value={name} maxLength={48} onChange={(e) => setName(e.target.value)} />
        </label>
        <div className="text-[14px] text-text-2">
          Signers
          <p className="input mono mt-1.5 flex min-w-0 items-center gap-2 text-text-2"><span className="truncate">{me}</span><span className="shrink-0 font-sans">you</span></p>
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
                <button
                  type="button"
                  className="btn btn-ghost btn-sm h-11 shrink-0"
                  aria-label={`Remove signer ${i + 2}`}
                  onClick={() => setOthers((xs) => xs.filter((_, j) => j !== i))}
                >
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
        <label className="block text-[14px] text-text-2">
          Approvals needed
          <select className="input mt-1.5 block w-auto pr-8" value={Math.min(threshold, count)} onChange={(e) => setThreshold(Number(e.target.value))}>
            {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} of {count}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <p className="mt-3 text-[13px] text-danger">{error}</p>}
      <button type="button" className="btn btn-primary mt-5" disabled={busy} onClick={submit}>
        Create council
      </button>
    </section>
  );
}

function OpenCouncil({ saved, onOpen }: { saved: SavedCouncil[]; onOpen: (a: Address) => void }) {
  const [addr, setAddr] = useState("");
  const valid = isAddress(addr.trim());
  return (
    <section className="card p-5" aria-labelledby="open-title">
      <h2 id="open-title" className="text-[15px] text-text-1">
        Open a council
      </h2>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onOpen(getAddress(addr.trim()));
        }}
      >
        <input className="input mono" placeholder="Council address 0x…" aria-label="Council address" spellCheck={false} value={addr} onChange={(e) => setAddr(e.target.value)} />
        <button type="submit" className="btn btn-secondary btn-sm h-11 shrink-0" disabled={!valid}>
          Open
        </button>
      </form>
      <ul className="mt-3 space-y-1">
        {saved.map((s) => (
          <li key={s.address}>
            <button type="button" className="flex w-full items-center justify-between gap-3 rounded-[10px] px-2 py-2 text-left hover:bg-surface-3/60" onClick={() => onOpen(s.address)}>
              <span className="truncate text-[14px] text-text-1">{s.name}</span>
              <span className="mono shrink-0 text-[12px] text-text-2">{shortHex(s.address)}</span>
            </button>
          </li>
        ))}
        <li>
          <button
            type="button"
            className="flex w-full items-center justify-between gap-3 rounded-[10px] px-2 py-2 text-left hover:bg-surface-3/60"
            onClick={() => onOpen(replay.council as Address)}
          >
            <span className="truncate text-[14px] text-text-2">Demo treasury, read only</span>
            <span className="mono shrink-0 text-[12px] text-text-3">{shortHex(replay.council)}</span>
          </button>
        </li>
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function CouncilPanel({ address, session, run, busy, onLeave }: { address: Address; session: Session; run: Run; busy: boolean; onLeave: () => void }) {
  const [state, setState] = useState<CouncilState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selected, setSelected] = useState<bigint | null>(null);
  const [composing, setComposing] = useState(false);
  const [treasury, setTreasury] = useState<bigint | null>(null);
  const [fundAmount, setFundAmount] = useState("");
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const live = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const s = await loadCouncil(address, session.address);
      if (!live.current) return;
      setState(s);
      setLoadError(null);
      setSelected((cur) => cur ?? (s.proposals.length ? s.proposals[s.proposals.length - 1].id : null));
      saveCouncil({ address, name: s.name });
    } catch (e) {
      if (live.current) setLoadError(explainError(e));
    }
  }, [address, session.address]);

  useEffect(() => {
    live.current = true;
    refresh();
    const t = window.setInterval(refresh, 15_000);
    return () => {
      live.current = false;
      clearInterval(t);
    };
  }, [refresh]);

  const now = useNow();
  const chainNow = state ? state.chainNow + Math.floor((now - state.readAt) / 1000) : 0;
  const isSigner = !!state?.signers.some((s) => same(s, session.address));
  const proposal = state?.proposals.find((p) => p.id === selected) ?? null;

  if (loadError && !state)
    return (
      <section className="card mt-3 p-6">
        <p className="text-[15px] text-text-1">Could not read this council.</p>
        <p className="mt-1 text-[13px] text-danger">{loadError}</p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn btn-secondary btn-sm" onClick={refresh}>
            Try again
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onLeave}>
            Back
          </button>
        </div>
      </section>
    );
  if (!state) return <p className="mt-6 text-[14px] text-text-2">Reading the council from BSC testnet…</p>;

  const reveal = async (key: string, label: string, source: Hex | (() => Promise<Hex>), contract: Address) => {
    let handle: Hex = chain.ZERO_HANDLE;
    const v = await run(label, false, async (ctx) => {
      handle = typeof source === "function" ? await source() : source;
      if (handle === chain.ZERO_HANDLE) throw new Error("Nothing to decrypt yet.");
      return chain.decryptForMe(ctx, [{ handle, contract }]);
    });
    if (v) {
      const raw = (v as Record<string, unknown>)[handle];
      setRevealed((r) => ({ ...r, [key]: typeof raw === "boolean" ? (raw ? "approve" : "reject") : formatAmount(BigInt(raw as bigint)) }));
    }
  };

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[22px] leading-[30px] tracking-[-0.4px] text-text-1">{state.name}</h2>
          <p className="mt-0.5 text-[14px] text-text-2">
            {state.threshold} of {state.signers.length} signers must approve · cUSDC ·{" "}
            <a className="mono underline decoration-line-strong underline-offset-4 hover:text-text-1" href={`${EXPLORER}/address/${address}`} target="_blank" rel="noreferrer">
              {shortHex(address)}
            </a>
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost btn-sm" onClick={refresh}>
            Refresh
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onLeave}>
            Switch council
          </button>
        </div>
      </div>
      {!isSigner && (
        <p className="mt-3 rounded-[12px] border border-line bg-surface-1 px-4 py-3 text-[13.5px] text-text-2">
          This wallet is not a signer here. You can follow the council and count or settle proposals, but not vote or decrypt.
        </p>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 lg:col-span-4">
          <section className="card p-5" aria-labelledby="live-treasury">
            <div className="flex items-center justify-between">
              <h3 id="live-treasury" className="text-[14px] text-text-2">
                Treasury balance
              </h3>
              <LockIcon className="text-text-2" />
            </div>
            <p className="mono mt-3 text-[20px] text-text-1" aria-live="polite">
              {treasury === null ? <span className="text-text-3">sealed</span> : formatAmount(treasury)}
            </p>
            {isSigner && (
              <button
                type="button"
                className="btn btn-secondary btn-sm mt-3 w-full"
                disabled={busy}
                onClick={async () => {
                  const v = await run("Reveal the balance to you", false, (ctx) => chain.revealBalance(ctx, address, state.token));
                  if (v !== undefined) setTreasury(v);
                }}
              >
                <EyeIcon /> {treasury === null ? "Reveal to me" : "Reveal again"}
              </button>
            )}
            <form
              className="mt-4 border-t border-line pt-4"
              onSubmit={async (e) => {
                e.preventDefault();
                const units = parseAmount(fundAmount);
                if (!units) return;
                const ok = await run(`Fund with ${formatAmount(units)}, amount sealed`, true, (ctx) => chain.fundTreasury(ctx, state.token, address, units));
                if (ok) {
                  setFundAmount("");
                  setTreasury(null);
                }
              }}
            >
              <label className="block text-[13px] text-text-2">
                Add cUSDC from your wallet
                <div className="mt-1.5 flex gap-2">
                  <input className="input mono" inputMode="decimal" placeholder="25" value={fundAmount} onChange={(e) => setFundAmount(e.target.value)} />
                  <button type="submit" className="btn btn-secondary btn-sm h-11 shrink-0" disabled={busy || !parseAmount(fundAmount)}>
                    Send
                  </button>
                </div>
              </label>
            </form>
          </section>

          <section className="card p-2" aria-labelledby="live-list">
            <div className="flex items-center justify-between px-3 pb-2 pt-3">
              <h3 id="live-list" className="text-[14px] text-text-2">
                Proposals
              </h3>
              {isSigner && (
                <button type="button" className="btn btn-ghost btn-sm h-9" onClick={() => setComposing(true)}>
                  New
                </button>
              )}
            </div>
            {state.proposals.length === 0 && <p className="px-3 pb-3 text-[13px] text-text-3">No proposals yet.</p>}
            <ul>
              {[...state.proposals].reverse().map((p) => (
                <li key={p.id.toString()}>
                  <button
                    type="button"
                    onClick={() => (setComposing(false), setSelected(p.id))}
                    aria-current={p.id === selected && !composing}
                    className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-[12px] px-3 py-2 text-left transition-colors duration-150 ${
                      p.id === selected && !composing ? "bg-surface-3" : "hover:bg-surface-3/60"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] text-text-1">
                        #{p.id.toString()} · {p.memo || "Payment"}
                      </span>
                      <span className="block text-[13px] text-text-2">
                        {p.voters} of {state.signers.length} voted
                      </span>
                    </span>
                    <StagePill
                      stage={p.stage}
                      open={p.stage === "voting" && chainNow < Number(p.deadline) && p.voters < state.signers.length}
                    />
                  </button>
                </li>
              ))}
            </ul>
          </section>

<SignerList className="hidden lg:block" signers={state.signers} me={session.address} />
        </div>

        <div className="min-w-0 lg:col-span-8">
          {composing ? (
            <ProposeForm
              busy={busy}
              onCancel={() => setComposing(false)}
              onSubmit={async (input) => {
                const out = await run("Propose a payment, amount sealed", true, (ctx) => chain.propose(ctx, address, input));
                if (out) {
                  setComposing(false);
                  await refresh();
                  setSelected(out.id);
                }
              }}
            />
          ) : proposal ? (
            <LiveProposal
              p={proposal}
              state={state}
              chainNow={chainNow}
              isSigner={isSigner}
              busy={busy}
              revealed={revealed}
              onVote={async (approve) => {
                if (await run(`Vote on #${proposal.id}, sealed`, true, (ctx) => chain.vote(ctx, address, proposal.id, approve))) await refresh();
              }}
              onClose={async () => {
                if (await run(`Count #${proposal.id} on ciphertext`, false, (ctx) => chain.close(ctx, address, proposal.id))) await refresh();
              }}
              onFinalize={async () => {
                if (await run(`Decrypt the result of #${proposal.id} and settle`, false, (ctx) => chain.finalize(ctx, address, proposal.id))) await refresh();
              }}
              onReveal={reveal}
              meAddress={session.address}
            />
          ) : (
            <section className="card p-6 text-[14px] text-text-2">
              {isSigner ? "No proposal selected. Use New to propose a payment." : "No proposals yet."}
            </section>
          )}
          <SignerList className="mt-4 lg:hidden" signers={state.signers} me={session.address} />
        </div>
      </div>
    </div>
  );
}

function SignerList({ signers, me, className }: { signers: Address[]; me: Address; className?: string }) {
  return (
    <section className={`card p-5 ${className ?? ""}`} aria-label="Signers">
      <h3 className="text-[14px] text-text-2">Signers</h3>
      <ul className="mt-2 space-y-1.5">
        {signers.map((s) => (
          <li key={s} className="mono text-[12.5px] text-text-1">
            {shortHex(s, 8, 6)}
            {same(s, me) && <span className="ml-2 font-sans text-text-2">you</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function StagePill({ stage, open }: { stage: chain.ChainStage; open: boolean }) {
  const text = stage === "voting" ? (open ? "Voting" : "Ready to count") : stage === "decrypting" ? "Counted" : stage === "executed" ? "Approved" : stage === "rejected" ? "Rejected" : "–";
  return <span className="chip shrink-0">{text}</span>;
}

function formatLeft(seconds: number) {
  if (seconds <= 0) return "ended";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (d) return `${d}d ${h}h left`;
  if (h) return `${h}h ${m}m left`;
  if (m) return `${m}m ${s}s left`;
  return `${s}s left`;
}

function LiveProposal({
  p,
  state,
  chainNow,
  isSigner,
  busy,
  revealed,
  onVote,
  onClose,
  onFinalize,
  onReveal,
  meAddress,
}: {
  p: CouncilState["proposals"][number];
  state: CouncilState;
  chainNow: number;
  isSigner: boolean;
  busy: boolean;
  revealed: Record<string, string>;
  onVote: (approve: boolean) => void;
  onClose: () => void;
  onFinalize: () => void;
  onReveal: (key: string, label: string, source: Hex | (() => Promise<Hex>), contract: Address) => void;
  meAddress: Address;
}) {
  const id = p.id.toString();
  const open = p.stage === "voting" && chainNow < Number(p.deadline);
  const allVoted = p.voters >= state.signers.length;
  const countable = p.stage === "voting" && (!open || allVoted);
  const left = Number(p.deadline) - chainNow;
  const amountKey = `amount-${state.address}-${id}`;
  const paidKey = `paid-${state.address}-${id}`;
  const voteKey = `vote-${state.address}-${id}-${meAddress}`;

  const stageLine =
    p.stage === "voting"
      ? countable
        ? open
          ? "Every signer voted. Anyone can count now."
          : "Voting ended. Anyone can count now."
        : `Voting · ${formatLeft(left)}`
      : p.stage === "decrypting"
        ? "Counted on ciphertext. The result is ready to decrypt and settle."
        : p.stage === "executed"
          ? "Approved and paid."
          : "Rejected. Nothing was paid.";

  return (
    <section className="card p-5 md:p-6" aria-labelledby="live-p-title">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-text-2">Proposal #{id}</p>
          <h3 id="live-p-title" className="mt-1 text-[20px] leading-[28px] text-text-1">
            {p.memo || "Payment"}
          </h3>
        </div>
        <span className="chip shrink-0">
          {p.stage === "executed" && <CheckIcon />}
          {p.stage === "rejected" && <CrossIcon />}
          {p.stage === "voting" ? (countable ? "Ready to count" : "Voting") : p.stage === "decrypting" ? "Counted" : p.stage === "executed" ? "Approved" : "Rejected"}
        </span>
      </div>
      <p className="mt-2 text-[14px] text-text-2" aria-live="polite">
        {stageLine}
      </p>

      <dl className="mt-5 grid grid-cols-[110px_minmax(0,1fr)] gap-y-2.5 text-[14px] md:grid-cols-[150px_minmax(0,1fr)]">
        <dt className="text-text-2">Recipient</dt>
        <dd className="mono truncate text-[13px] text-text-1">{p.to}</dd>
        <dt className="text-text-2">Proposed by</dt>
        <dd className="mono text-[13px] text-text-1">
          {shortHex(p.proposer, 6, 4)}
          {same(p.proposer, meAddress) && <span className="ml-2 font-sans text-text-2">you</span>}
        </dd>
        <dt className="text-text-2">Amount</dt>
        <dd className="flex flex-wrap items-center gap-2 text-text-1">
          {revealed[amountKey] ? (
            <span className="mono">{revealed[amountKey]}</span>
          ) : (
            <>
              <LockIcon className="text-text-2" /> sealed
              {isSigner && (
                <button type="button" className="btn btn-ghost btn-sm h-8" disabled={busy} onClick={() => onReveal(amountKey, `Decrypt the amount of #${id}`, p.amountHandle, state.address)}>
                  Decrypt for me
                </button>
              )}
            </>
          )}
        </dd>
        <dt className="text-text-2">Votes</dt>
        <dd className="text-text-1">
          {p.voters} of {state.signers.length} sealed · the count is never revealed
        </dd>
        {p.stage === "executed" && (
          <>
            <dt className="text-text-2">Paid</dt>
            <dd className="flex flex-wrap items-center gap-2 text-text-1">
              {revealed[paidKey] ? (
                <span className="mono">{revealed[paidKey]}</span>
              ) : (
                <>
                  <LockIcon className="text-text-2" /> sealed
                  {isSigner && (
                    <button type="button" className="btn btn-ghost btn-sm h-8" disabled={busy} onClick={() => onReveal(paidKey, `Decrypt what #${id} paid`, p.transferredHandle, state.address)}>
                      Decrypt for me
                    </button>
                  )}
                </>
              )}
            </dd>
          </>
        )}
      </dl>

      <div className="mt-6 border-t border-line pt-5">
        {p.stage === "voting" && open && isSigner && !p.iVoted && (
          <div>
            <p className="text-[14px] text-text-1">Your vote</p>
            <p className="mt-1 text-[13px] text-text-2">Encrypted in this tab. Nobody, including the other signers, can see which way you voted.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => onVote(true)}>
                <CheckIcon /> Approve
              </button>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => onVote(false)}>
                <CrossIcon /> Reject
              </button>
            </div>
          </div>
        )}
        {isSigner && p.iVoted && (
          <p className="flex flex-wrap items-center gap-2 text-[14px] text-text-1">
            <EnvelopeIcon /> You voted. Your vote is sealed.
            {revealed[voteKey] ? (
              <span className="text-text-2">Only you can see it: {revealed[voteKey]}.</span>
            ) : (
              <button
                type="button"
                className="btn btn-ghost btn-sm h-8"
                disabled={busy}
                onClick={() =>
                  onReveal(voteKey, `See your own vote on #${id}`, () => chain.myVoteHandle(readClient(), state.address, p.id, meAddress), state.address)
                }
              >
                See your own vote
              </button>
            )}
          </p>
        )}
        {countable && (
          <button type="button" className="btn btn-primary mt-3" disabled={busy} onClick={onClose}>
            Count votes
          </button>
        )}
        {p.stage === "decrypting" && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={onFinalize}>
            Decrypt result and settle
          </button>
        )}
        {p.stage === "voting" && !countable && !isSigner && (
          <p className="text-[13px] text-text-2">Counting opens once every signer has voted or the deadline passes.</p>
        )}
        <p className="mt-4 text-[12.5px] leading-[19px] text-text-3">
          Counting opens once every signer has voted or the deadline passes, and signers who did not vote count as no. Settling checks Zama's KMS signature on the
          result, pays only if it passed, and can run once.
        </p>
      </div>
    </section>
  );
}

function ProposeForm({
  busy,
  onCancel,
  onSubmit,
}: {
  busy: boolean;
  onCancel: () => void;
  onSubmit: (input: { to: Address; amount: bigint; memo: string; votingPeriodSeconds: number }) => void;
}) {
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [minutes, setMinutes] = useState("5");
  const [error, setError] = useState<string | null>(null);
  const units = useMemo(() => parseAmount(amount), [amount]);

  return (
    <section className="card p-5 md:p-6" aria-labelledby="propose-title">
      <h3 id="propose-title" className="text-[18px] text-text-1">
        Propose a payment
      </h3>
      <p className="mt-1 text-[13px] text-text-2">The amount is encrypted before it is sent. The recipient and the note are public.</p>
      <form
        className="mt-4 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const mins = Number(minutes);
          if (!isAddress(to.trim())) return setError("Enter a valid recipient address.");
          if (!units) return setError("Enter an amount above zero, up to 6 decimals.");
          if (!Number.isInteger(mins) || mins < 1 || mins > 43_200) return setError("Voting time must be 1 minute to 30 days.");
          setError(null);
          onSubmit({ to: getAddress(to.trim()), amount: units, memo: memo.trim(), votingPeriodSeconds: mins * 60 });
        }}
      >
        <label className="block text-[14px] text-text-2">
          Recipient
          <input className="input mono mt-1.5" placeholder="0x…" spellCheck={false} value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
        <label className="block text-[14px] text-text-2">
          Amount in cUSDC
          <input className="input mono mt-1.5" inputMode="decimal" placeholder="12.5" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="block text-[14px] text-text-2">
          Note, public
          <input className="input mt-1.5" maxLength={80} placeholder="What it's for" value={memo} onChange={(e) => setMemo(e.target.value)} />
        </label>
        <label className="block text-[14px] text-text-2">
          Voting time in minutes
          <input className="input mono mt-1.5 w-32" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </label>
        {error && <p className="text-[13px] text-danger">{error}</p>}
        <div className="flex gap-2 pt-2">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            Encrypt and propose
          </button>
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
