// Visuals for "How it works". Each one shows only what Conclave actually does:
// the amount is plain only in the signer's browser, votes stay sealed, the count is never
// decrypted by anyone, and the single public output is pass or fail.
import { AnimatePresence, motion, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Cipher } from "../Cipher";
import { CheckIcon, EnvelopeIcon, LockIcon } from "../icons";
import { randomHandle, usePrefersReducedMotion } from "../../lib/cipher";

const EASE = [0.23, 1, 0.32, 1] as const;

/** Steps through `durations` (ms per phase) in a loop while in view. Reduced motion holds the last phase. */
function usePhaseLoop(durations: number[], inView: boolean, reduced: boolean) {
  const last = durations.length - 1;
  const [phase, setPhase] = useState(reduced ? last : 0);
  useEffect(() => {
    if (reduced) return setPhase(last);
    if (!inView) return;
    const t = window.setTimeout(() => setPhase((p) => (p + 1) % durations.length), durations[phase]);
    return () => window.clearTimeout(t);
  }, [phase, inView, reduced, durations, last]);
  return phase;
}

/* ------------------------------------------------------------------ 01 Seal the amount */

const AMOUNT = "12.5";
const SEAL_PHASES = [1500, 1100, 1100, 2600]; // type, encrypt, send, stored (hold)

export function SealFlow() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const reduced = usePrefersReducedMotion();
  const phase = usePhaseLoop(SEAL_PHASES, inView, reduced);
  const [handle] = useState(randomHandle);
  const [typed, setTyped] = useState(reduced ? AMOUNT.length : 0);

  // Type the amount at the start of each loop.
  useEffect(() => {
    if (reduced) return setTyped(AMOUNT.length);
    if (phase !== 0) return setTyped(AMOUNT.length);
    setTyped(0);
    let i = 0;
    const t = window.setInterval(() => {
      i += 1;
      setTyped(i);
      if (i >= AMOUNT.length) window.clearInterval(t);
    }, 220);
    return () => window.clearInterval(t);
  }, [phase, reduced]);

  const lanes = [
    { where: "your browser", who: "plain, this tab", at: 0 },
    { where: "zama relayer", who: "ciphertext only", at: 2 },
    { where: "bsc testnet", who: "stores a handle", at: 3 },
  ];

  return (
    <div ref={ref} className="card p-5 text-left md:p-7">
      <div className="flex items-center justify-between">
        <span className="mono text-[12px] text-text-2">proposal #1 · amount</span>
        <span className="mono text-[12px] text-text-3">who can read it</span>
      </div>

      <ol className="relative mt-5 space-y-3">
        {/* spine */}
        <span className="absolute bottom-6 left-[15px] top-6 w-px bg-white/[0.08]" aria-hidden />
        <motion.span
          className="absolute left-[15px] top-6 w-px origin-top bg-gradient-to-b from-accent-2 to-accent"
          style={{ bottom: 24 }}
          initial={false}
          animate={{ scaleY: phase === 0 ? 0 : phase === 1 ? 0.25 : phase === 2 ? 0.6 : 1 }}
          transition={{ duration: reduced ? 0 : 0.8, ease: EASE }}
          aria-hidden
        />

        {lanes.map((l, i) => {
          const lit = i === 0 || phase >= l.at;
          return (
            <li key={l.where} className="relative grid grid-cols-[32px_minmax(0,1fr)] items-center gap-3">
              <span
                className={`relative z-10 grid h-[31px] w-[31px] place-items-center rounded-full border transition-colors duration-500 ${
                  lit ? "border-accent/60 bg-black text-accent" : "border-line-strong bg-black text-text-3"
                }`}
                aria-hidden
              >
                {i === 0 ? <span className="mono text-[11px]">01</span> : <LockIcon width={12} height={12} />}
              </span>
              <div
                className={`rounded-[14px] border px-4 py-3 transition-colors duration-500 ${
                  lit ? "border-line-strong bg-white/[0.03]" : "border-line bg-transparent"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="mono whitespace-nowrap text-[11.5px] text-text-3">{l.where}</span>
                  <span className={`mono whitespace-nowrap text-right text-[11px] ${i === 0 ? "text-accent" : "text-text-3"}`}>{l.who}</span>
                </div>
                <div className="mt-1.5 min-h-[26px]">
                  {i === 0 && (
                    <p className="flex items-baseline gap-2" aria-label="Amount 12.5 cUSDC, visible only in the signer's browser">
                      <span className="text-[12px] text-text-2">Amount</span>
                      <span className="mono text-[20px] tracking-[-0.3px] text-text-1">
                        {AMOUNT.slice(0, typed)}
                        {!reduced && phase === 0 && <span className="ml-px inline-block h-[18px] w-[2px] translate-y-[2px] animate-pulse bg-accent" />}
                      </span>
                      <span className="mono text-[13px] text-text-2">cUSDC</span>
                    </p>
                  )}
                  {i === 1 &&
                    (phase >= 1 ? (
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <Cipher seed={handle} length={18} active={phase === 1 || phase === 2} className="text-[13px]" />
                        <span className="mono text-[11px] text-text-3">+ input proof</span>
                      </span>
                    ) : (
                      <span className="mono text-[12px] text-text-3">waiting</span>
                    ))}
                  {i === 2 &&
                    (phase >= 3 ? (
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="mono rounded-md border border-accent/30 px-1.5 py-0.5 text-[10.5px] text-accent">euint64</span>
                        <Cipher seed={handle} length={22} active={false} className="text-[13px] text-text-1" />
                      </span>
                    ) : (
                      <span className="mono text-[12px] text-text-3">waiting</span>
                    ))}
                </div>
              </div>
              {i === 0 && (
                <AnimatePresence>
                  {phase === 1 && !reduced && (
                    <motion.span
                      className="mono absolute -bottom-[13px] left-11 z-20 rounded-full border border-accent/40 bg-black px-2.5 py-0.5 text-[10.5px] text-accent"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      encrypting in this tab
                    </motion.span>
                  )}
                </AnimatePresence>
              )}
            </li>
          );
        })}
      </ol>

      <p className="mt-5 border-t border-line pt-4 text-[13px] leading-[20px] text-text-2">
        After this step only the council contract and its signers can decrypt the amount. The relayer and BscScan see ciphertext.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ 03 One bit comes out */

const COUNT_PHASES = [900, 900, 900, 1200, 1100, 2800]; // ana, ben, chen, count, compare, result (hold)
const VOTERS = ["Ana", "Ben", "Chen"];

export function SealedCount() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.4 });
  const reduced = usePrefersReducedMotion();
  const phase = usePhaseLoop(COUNT_PHASES, inView, reduced);
  const [seeds] = useState(() => [randomHandle(), randomHandle(), randomHandle(), randomHandle(), randomHandle()]);
  const counting = phase >= 3;
  const comparing = phase >= 4;
  const out = phase >= 5;

  return (
    <div ref={ref} className="card p-5 text-left md:p-7">
      <div className="flex items-center justify-between">
        <span className="mono text-[12px] text-text-2">proposal #1 · the count</span>
        <span className="mono text-[12px] text-text-1">1 bit out</span>
      </div>

      <div className="mt-6 grid items-center gap-4 md:grid-cols-[minmax(0,1.1fr)_28px_minmax(0,1fr)_28px_minmax(0,0.9fr)] md:gap-2">
        {/* ballots */}
        <ul className="grid grid-cols-3 gap-2 md:grid-cols-1">
          {VOTERS.map((n, i) => {
            const cast = phase >= i;
            return (
              <motion.li
                key={n}
                initial={false}
                animate={{ opacity: cast ? 1 : 0.35, y: cast || reduced ? 0 : -4 }}
                transition={{ duration: reduced ? 0 : 0.4, ease: EASE }}
                className="flex flex-col items-start gap-1 rounded-[12px] border border-line bg-white/[0.02] px-3 py-2.5 md:flex-row md:items-center md:gap-2.5"
              >
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${cast ? "bg-accent/15 text-accent" : "bg-white/[0.06] text-text-3"}`}>
                  <EnvelopeIcon width={13} height={13} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13px] text-text-1">{n}</span>
                  <span className="mono block text-[10.5px] text-text-3">
                    {cast ? (
                      <>
                        <span className="hidden sm:inline">ebool · </span>sealed
                      </>
                    ) : (
                      "not yet"
                    )}
                  </span>
                </span>
              </motion.li>
            );
          })}
        </ul>

        <Connector lit={counting} reduced={reduced} />

        {/* the count, still sealed */}
        <div
          className={`rounded-[16px] border p-4 transition-colors duration-500 ${counting ? "border-line-strong bg-white/[0.035]" : "border-line"}`}
          aria-label="The approve count is added on ciphertext and never decrypted"
        >
          <div className="flex items-center justify-between">
            <span className="text-[13px] text-text-1">Count</span>
            <LockIcon width={13} height={13} className="text-text-2" />
          </div>
          <Cipher seed={seeds[3]} length={12} active={counting && !out} className="mt-1.5 block truncate text-[12.5px]" />
          <p className="mono mt-1 text-[10.5px] text-text-3">euint8 · never decrypted</p>
          <div className={`mt-3 border-t pt-3 transition-colors duration-500 ${comparing ? "border-line-strong" : "border-line"}`}>
            <div className="flex items-center justify-between">
              <span className="text-[13px] text-text-1">At least 2 of 3?</span>
              <LockIcon width={13} height={13} className="text-text-2" />
            </div>
            <p className="mono mt-1 text-[10.5px] text-text-3">checked on ciphertext</p>
          </div>
        </div>

        <Connector lit={out} reduced={reduced} />

        {/* the one public bit */}
        <div className="flex flex-col items-center text-center">
          <motion.span
            initial={false}
            animate={{
              boxShadow: out ? "0 0 46px rgba(0,245,160,0.45)" : "0 0 0 rgba(0,0,0,0)",
              scale: out && !reduced ? [0.92, 1.04, 1] : 1,
            }}
            transition={{ duration: reduced ? 0 : 0.6, ease: EASE }}
            className={`grid h-16 w-16 place-items-center rounded-full transition-colors duration-500 ${
              out ? "bg-gradient-to-br from-accent-2 to-accent text-black" : "border border-line-strong text-text-3"
            }`}
          >
            {out ? <CheckIcon width={24} height={24} /> : <span className="h-2.5 w-2.5 rounded-full bg-white/15" />}
          </motion.span>
          <p className={`mt-3 text-[15px] transition-colors duration-500 ${out ? "text-text-1" : "text-text-3"}`} aria-live="polite">
            {out ? "Approved" : "Waiting"}
          </p>
          <p className="mono mt-0.5 text-[10.5px] text-text-3">public · pass or fail</p>
        </div>
      </div>

      <p className="mt-6 border-t border-line pt-4 text-[13px] leading-[20px] text-text-2">
        Zama's key network decrypts only that answer and signs it. Each vote and the count stay sealed, so nobody learns whether it passed 2 to 1 or 3 to 0.
      </p>
    </div>
  );
}

function Connector({ lit, reduced }: { lit: boolean; reduced: boolean }) {
  return (
    <span className="relative mx-auto block h-6 w-px overflow-hidden bg-white/[0.08] md:h-px md:w-full" aria-hidden>
      <motion.span
        className="absolute inset-0 origin-top bg-gradient-to-b from-accent-2 to-accent md:origin-left md:bg-gradient-to-r"
        initial={false}
        animate={{ scaleX: lit ? 1 : 0, scaleY: lit ? 1 : 0 }}
        transition={{ duration: reduced ? 0 : 0.5, ease: EASE }}
      />
    </span>
  );
}
