// Product chrome for /app: a sidebar on desktop, a compact top bar and tab row on mobile,
// the wallet in the corner, and one activity toast for every transaction.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { formatEther } from "viem";
import { EXPLORER, REPO_URL } from "../../data/site";
import { shortHex } from "../../lib/cipher";
import { hasWallet } from "../../lib/chain/live";
import { useWallet } from "../../lib/wallet";
import { LogoMark } from "../Header";
import { CheckIcon, CrossIcon, ExternalIcon, GitHubIcon } from "../icons";

export type Section = "councils" | "replay" | "preview";

const EASE = [0.23, 1, 0.32, 1] as const;
export const FAUCET = "https://www.bnbchain.org/en/testnet-faucet";

const NAV: { id: Section; label: string; sub: string; Icon: (p: { className?: string }) => React.ReactElement }[] = [
  { id: "councils", label: "Councils", sub: "Live on BSC testnet", Icon: CouncilsIcon },
  { id: "replay", label: "Recorded run", sub: "No wallet needed", Icon: PlayIcon },
  { id: "preview", label: "Sandbox", sub: "Simulated, no wallet", Icon: SandboxIcon },
];

export function AppShell({ section, onSection, title, children }: { section: Section; onSection: (s: Section) => void; title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      {/* Sidebar, desktop */}
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-line bg-surface-1 px-3 py-4 lg:flex" aria-label="App">
        <Link to="/" className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-1.5" aria-label="Conclave home">
          <LogoMark size={26} />
          <span className="text-[16px] font-medium tracking-[-0.3px] text-text-1">Conclave</span>
          <span className="ml-auto rounded-full border border-line-strong px-2 py-0.5 text-[10.5px] uppercase tracking-[0.06em] text-text-2">MVP</span>
        </Link>
        <nav className="mt-7 space-y-0.5" aria-label="Sections">
          <p className="px-3 pb-1.5 text-[11px] uppercase tracking-[0.08em] text-text-3">Workspace</p>
          <NavItem item={NAV[0]} active={section === NAV[0].id} onClick={() => onSection(NAV[0].id)} />
          <p className="px-3 pb-1.5 pt-5 text-[11px] uppercase tracking-[0.08em] text-text-3">Explore without a wallet</p>
          {NAV.slice(1).map((n) => (
            <NavItem key={n.id} item={n} active={section === n.id} onClick={() => onSection(n.id)} />
          ))}
        </nav>
        <div className="mt-auto space-y-2">
          <Link
            to="/#pricing"
            className="flex items-center justify-between rounded-[12px] border border-line px-3 py-2.5 text-[12.5px] text-text-2 transition-colors hover:text-text-1"
          >
            Plans and pricing
            <span className="rounded-full border border-line-strong px-2 py-0.5 text-[10.5px] uppercase tracking-[0.06em] text-text-2">Soon</span>
          </Link>
          <NetworkCard />
          <div className="flex items-center gap-1 px-1">
            <a className="btn btn-ghost btn-sm h-8 px-2.5 text-[12.5px]" href={REPO_URL} target="_blank" rel="noreferrer">
              <GitHubIcon width={14} height={14} /> Source
            </a>
            <Link className="btn btn-ghost btn-sm h-8 px-2.5 text-[12.5px]" to="/">
              About Conclave
            </Link>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
          <div className="flex h-14 items-center gap-3 px-4 md:px-6 lg:px-8">
            <Link to="/" className="flex items-center gap-2 lg:hidden" aria-label="Conclave home">
              <LogoMark size={26} />
              <span className="text-[15px] font-medium text-text-1">Conclave</span>
            </Link>
            <h1 className="hidden text-[15px] font-medium text-text-1 lg:block">{title}</h1>
            <span className="hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[12px] text-text-2 md:inline-flex lg:hidden">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden /> BSC testnet
            </span>
            <div className="ml-auto">
              <WalletButton />
            </div>
          </div>
          {/* Section tabs, mobile and tablet */}
          <nav className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden" aria-label="Sections">
            {NAV.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onSection(n.id)}
                aria-current={section === n.id ? "page" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-[10px] px-3 py-2 text-[13.5px] transition-colors ${
                  section === n.id ? "bg-surface-3 text-text-1" : "text-text-2 hover:text-text-1"
                }`}
              >
                <n.Icon className="h-4 w-4" /> {n.label}
              </button>
            ))}
          </nav>
        </header>

        <main id="main" className="px-4 pb-24 pt-6 md:px-6 lg:px-8 lg:pt-8">
          {children}
        </main>
      </div>
      <Toast />
    </div>
  );
}

function NavItem({ item, active, onClick }: { item: (typeof NAV)[number]; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-left transition-colors duration-150 ${
        active ? "bg-surface-3 text-text-1" : "text-text-2 hover:bg-white/[0.03] hover:text-text-1"
      }`}
    >
      <item.Icon className={`h-[18px] w-[18px] shrink-0 ${active ? "text-accent" : ""}`} />
      <span className="min-w-0">
        <span className="block text-[14px] leading-[19px]">{item.label}</span>
        <span className="block text-[11.5px] leading-[15px] text-text-3">{item.sub}</span>
      </span>
    </button>
  );
}

function NetworkCard() {
  return (
    <div className="rounded-[12px] border border-line bg-bg/40 px-3 py-2.5">
      <p className="flex items-center gap-2 text-[12.5px] text-text-1">
        <span className="status-dot" aria-hidden /> BSC testnet · chain 97
      </p>
      <p className="mt-1 text-[11.5px] leading-[16px] text-text-3">Test tokens only. Amounts and votes are encrypted with Zama FHEVM.</p>
    </div>
  );
}

function WalletButton() {
  const { session, connect, connecting, connectError, tbnb, disconnect, switchAccount } = useWallet();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (!session)
    return (
      <div className="flex items-center gap-2">
        {connectError && <span className="hidden max-w-[260px] truncate text-[12.5px] text-danger md:inline">{connectError}</span>}
        {hasWallet() ? (
          <button type="button" className="btn btn-primary btn-sm h-9" onClick={connect} disabled={connecting}>
            {connecting ? "Connecting…" : "Connect wallet"}
          </button>
        ) : (
          <a className="btn btn-secondary btn-sm h-9" href="https://metamask.io/download/" target="_blank" rel="noreferrer">
            Get a wallet <ExternalIcon />
          </a>
        )}
      </div>
    );

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex h-9 items-center gap-2 rounded-full border border-line-strong bg-surface-1 pl-1.5 pr-3 text-[13px] text-text-1 hover:bg-surface-3"
      >
        <span className="h-6 w-6 rounded-full bg-gradient-to-br from-accent-2 to-accent" aria-hidden />
        <span className="mono">{shortHex(session.address, 4, 4)}</span>
        <span className="hidden text-text-2 sm:inline">· {tbnb === null ? "…" : `${Number(formatEther(tbnb)).toFixed(3)} tBNB`}</span>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE }}
            className="absolute right-0 top-11 z-50 w-[290px] rounded-[14px] border border-line-strong bg-surface-2 p-3 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.9)]"
          >
            <p className="text-[12px] text-text-3">Connected on BSC testnet</p>
            <p className="mono mt-1 break-all text-[12.5px] text-text-1">{session.address}</p>
            <p className="mt-2 text-[13px] text-text-2">
              Gas balance: <span className="text-text-1">{tbnb === null ? "…" : `${Number(formatEther(tbnb)).toFixed(4)} tBNB`}</span>
            </p>
            <div className="mt-3 grid gap-1.5">
              <a className="btn btn-secondary btn-sm h-9 justify-start" href={`${EXPLORER}/address/${session.address}`} target="_blank" rel="noreferrer">
                View on BscScan <ExternalIcon />
              </a>
              <a className="btn btn-secondary btn-sm h-9 justify-start" href={FAUCET} target="_blank" rel="noreferrer">
                Get test tBNB <ExternalIcon />
              </a>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-1.5 border-t border-line pt-3">
              <button
                type="button"
                className="btn btn-secondary btn-sm h-9"
                disabled={connecting}
                onClick={() => {
                  setOpen(false);
                  void switchAccount();
                }}
              >
                Switch account
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm h-9 hover:text-danger"
                onClick={() => {
                  setOpen(false);
                  void disconnect();
                }}
              >
                Disconnect
              </button>
            </div>
            <p className="mt-3 text-[11.5px] leading-[16px] text-text-3">This page never holds your key. Every transaction is signed in your wallet.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Toast() {
  const { activity, dismiss } = useWallet();
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-50 flex justify-end sm:inset-x-auto sm:right-5 sm:bottom-5" role="status" aria-live="polite">
      <AnimatePresence>
        {activity && (
          <motion.div
            key={activity.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.24, ease: EASE }}
            className="pointer-events-auto flex w-full items-start gap-3 rounded-[14px] border border-line-strong bg-surface-2 px-4 py-3 shadow-[0_20px_60px_-20px_rgba(0,0,0,0.9)] sm:w-[380px]"
          >
            <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center">
              {activity.phase === "done" ? (
                <span className="grid h-6 w-6 place-items-center rounded-full bg-accent/15 text-accent">
                  <CheckIcon width={12} height={12} />
                </span>
              ) : activity.phase === "error" ? (
                <span className="grid h-6 w-6 place-items-center rounded-full bg-danger/15 text-danger">
                  <CrossIcon width={11} height={11} />
                </span>
              ) : (
                <Spinner />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] leading-[20px] text-text-1">{activity.label}</span>
              <span className={`block text-[12.5px] leading-[18px] ${activity.phase === "error" ? "text-danger" : "text-text-2"}`}>
                {activity.phase === "error" ? activity.error : activity.phase === "done" ? "Confirmed on BSC testnet" : activity.hint}
                {activity.by && activity.by !== "you" && activity.phase !== "error" ? ` · signed by ${activity.by}` : ""}
              </span>
              {activity.hash && (
                <a
                  className="mono mt-1 inline-flex items-center gap-1 text-[12px] text-text-2 underline decoration-line-strong underline-offset-4 hover:text-text-1"
                  href={`${EXPLORER}/tx/${activity.hash}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {shortHex(activity.hash, 6, 4)} <ExternalIcon />
                </a>
              )}
            </span>
            {(activity.phase === "done" || activity.phase === "error") && (
              <button type="button" className="btn btn-ghost btn-sm -mr-1 h-7 px-2" onClick={dismiss} aria-label="Dismiss">
                <CrossIcon width={11} height={11} />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <motion.span
      className={`block h-4 w-4 rounded-full border-2 border-accent/30 border-t-accent ${className}`}
      animate={{ rotate: 360 }}
      transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
      aria-hidden
    />
  );
}

function CouncilsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" className={className} aria-hidden>
      <circle cx="6" cy="6.5" r="2.3" />
      <circle cx="12.5" cy="6.5" r="2.3" />
      <path d="M2 14.5c.6-2.2 2.1-3.3 4-3.3s3.4 1.1 4 3.3M9.6 12c.7-.6 1.7-.9 2.9-.9 1.9 0 3.4 1.1 4 3.3" strokeLinecap="round" />
    </svg>
  );
}
function PlayIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" className={className} aria-hidden>
      <circle cx="9" cy="9" r="6.8" />
      <path d="M7.6 6.4v5.2l4.2-2.6-4.2-2.6Z" strokeLinejoin="round" />
    </svg>
  );
}
function SandboxIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" className={className} aria-hidden>
      <rect x="2.5" y="2.5" width="13" height="13" rx="3" strokeDasharray="2.4 2" />
      <path d="M6.5 9h5M9 6.5v5" strokeLinecap="round" />
    </svg>
  );
}
