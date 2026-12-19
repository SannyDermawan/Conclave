// One wallet session for the whole app: the header shows it, every screen uses it.
// Also owns the activity toast, so any action can say what it is doing and link its transaction.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Address, Hex } from "viem";
import * as chain from "./chain/client";
import { connectWallet, explainError, readClient, watchWallet } from "./chain/live";

export type Session = { address: Address; ctx: chain.Ctx };
export type Activity = { id: number; label: string; phase: "working" | "sent" | "done" | "error"; hint?: string; hash?: Hex; error?: string; by?: string };
export type Run = <T>(label: string, encrypts: boolean, fn: (ctx: chain.Ctx) => Promise<T>) => Promise<T | undefined>;

type WalletApi = {
  session: Session | null;
  connecting: boolean;
  connectError: string | null;
  connect: () => Promise<void>;
  /** Forgets the wallet here, and asks the wallet to drop this site's access where it supports that. */
  disconnect: () => Promise<void>;
  /** Opens the wallet's account picker, then reconnects with the chosen account. */
  switchAccount: () => Promise<void>;
  tbnb: bigint | null;
  refreshTbnb: () => void;
  activity: Activity | null;
  busy: boolean;
  dismiss: () => void;
  /** Runs one action signed by the connected wallet. */
  run: Run;
  /** Runs one action signed by someone else (a test co-signer), with the same toast. */
  track: <T>(label: string, by: string, fn: (onSent: (hash: Hex) => void) => Promise<T>) => Promise<T | undefined>;
};

const Ctx = createContext<WalletApi | null>(null);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [tbnb, setTbnb] = useState<bigint | null>(null);
  const [activity, setActivity] = useState<Activity | null>(null);
  const seq = useRef(0);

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

  const disconnect = useCallback(async () => {
    setSession(null);
    setTbnb(null);
    setActivity(null);
    try {
      await window.ethereum?.request({ method: "wallet_revokePermissions" as never, params: [{ eth_accounts: {} }] as never });
    } catch {
      // Older wallets have no revoke call. The app still forgets the session.
    }
  }, []);

  const switchAccount = useCallback(async () => {
    setConnectError(null);
    try {
      await window.ethereum?.request({ method: "wallet_requestPermissions" as never, params: [{ eth_accounts: {} }] as never });
    } catch (e) {
      const code = (e as { code?: number }).code;
      if (code === 4001) return; // Closed the picker: keep the current account.
    }
    await connect();
  }, [connect]);

  // A wallet switch invalidates the session.
  useEffect(() => watchWallet(() => setSession(null)), []);

  const refreshTbnb = useCallback(() => {
    if (!session) return setTbnb(null);
    readClient()
      .getBalance({ address: session.address })
      .then(setTbnb)
      .catch(() => {});
  }, [session]);

  useEffect(() => {
    refreshTbnb();
    if (!session) return;
    const t = window.setInterval(refreshTbnb, 20_000);
    return () => window.clearInterval(t);
  }, [session, refreshTbnb]);

  const track = useCallback(
    async <T,>(label: string, by: string, fn: (onSent: (hash: Hex) => void) => Promise<T>): Promise<T | undefined> => {
      const id = ++seq.current;
      setActivity({ id, label, by, phase: "working", hint: by === "you" ? "Confirm in your wallet" : "Signed in this browser, no action needed" });
      try {
        const out = await fn((hash) => setActivity({ id, label, by, phase: "sent", hash, hint: "Waiting for BSC testnet" }));
        setActivity((a) => ({ id, label, by, phase: "done", hash: a?.id === id ? a.hash : undefined }));
        return out;
      } catch (e) {
        setActivity((a) => ({ id, label, by, phase: "error", hash: a?.id === id ? a.hash : undefined, error: explainError(e) }));
      }
    },
    [],
  );

  const run = useCallback<Run>(
    async (label, encrypts, fn) => {
      if (!session) return;
      const id = ++seq.current;
      setActivity({ id, label, by: "you", phase: "working", hint: encrypts ? "Encrypting in this tab, then confirm in your wallet" : "Confirm in your wallet" });
      const ctx: chain.Ctx = { ...session.ctx, onSent: (hash) => setActivity({ id, label, by: "you", phase: "sent", hash, hint: "Waiting for BSC testnet" }) };
      try {
        const out = await fn(ctx);
        setActivity((a) => ({ id, label, by: "you", phase: "done", hash: a?.id === id ? a.hash : undefined }));
        refreshTbnb();
        return out;
      } catch (e) {
        setActivity((a) => ({ id, label, by: "you", phase: "error", hash: a?.id === id ? a.hash : undefined, error: explainError(e) }));
      }
    },
    [session, refreshTbnb],
  );

  // A confirmed toast fades on its own; an error stays until dismissed.
  useEffect(() => {
    if (activity?.phase !== "done") return;
    const id = activity.id;
    const t = window.setTimeout(() => setActivity((a) => (a?.id === id ? null : a)), 6000);
    return () => window.clearTimeout(t);
  }, [activity]);

  const value = useMemo<WalletApi>(
    () => ({
      session,
      connecting,
      connectError,
      connect,
      disconnect,
      switchAccount,
      tbnb,
      refreshTbnb,
      activity,
      busy: activity?.phase === "working" || activity?.phase === "sent",
      dismiss: () => setActivity(null),
      run,
      track,
    }),
    [session, connecting, connectError, connect, disconnect, switchAccount, tbnb, refreshTbnb, activity, run, track],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWallet() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useWallet outside WalletProvider");
  return v;
}
