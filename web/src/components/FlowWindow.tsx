import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import replay from "../data/replay.bscTestnet.json";
import { EXPLORER } from "../data/site";
import { randomHandle, shortHex, usePrefersReducedMotion } from "../lib/cipher";
import { Cipher } from "./Cipher";
import { EnvelopeIcon, LockIcon } from "./icons";
import { EASE } from "./Reveal";

/**
 * The hero window: one proposal moving through Conclave, drawn as a flow.
 * It is an illustration that loops; the run list at the bottom links to real BSC testnet transactions.
 */

const STAGES = ["sealing amount", "Ana voting", "Ben voting", "Chen voting", "counting in the dark", "one bit public"] as const;
const LAST = STAGES.length - 1;
const VOTERS = ["Ana", "Ben", "Chen"];

function useStage() {
  const reduced = usePrefersReducedMotion();
  const [stage, setStage] = useState(reduced ? LAST : 0);
  useEffect(() => {
    if (reduced) {
      setStage(LAST);
      return;
    }
    const id = window.setInterval(() => setStage((s) => (s >= LAST + 2 ? 0 : s + 1)), 1300);
    return () => window.clearInterval(id);
  }, [reduced]);
  return Math.min(stage, LAST);
}

function Edge({ d, on }: { d: string; on: boolean }) {
  return (
    <>
      <path d={d} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />
      <motion.path
        d={d}
        fill="none"
        stroke="url(#flow-accent)"
        strokeWidth="1.4"
        initial={false}
        animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }}
        transition={{ duration: 0.7, ease: EASE }}
      />
    </>
  );
}

function VoteNode({ name, sealed, active }: { name: string; sealed: boolean; active: boolean }) {
  return (
    <div className={`node flex h-full items-center gap-2.5 px-3 transition-[border-color] duration-300 ${active ? "border-white/30" : ""}`}>
      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.08] text-[11px] text-text-1">{name[0]}</span>
      <span className="min-w-0">
        <span className="block text-[13px] leading-[16px] text-text-1">{name}</span>
        <span className="mono block text-[11px] leading-[15px] text-text-3">{sealed ? "vote sealed" : active ? "voting…" : "waiting"}</span>
      </span>
      {sealed && <EnvelopeIcon width={14} height={14} className="ml-auto hidden shrink-0 text-accent sm:block" />}
    </div>
  );
}

function ResultChip({ show }: { show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.span
          initial={{ opacity: 0, y: 6, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: EASE }}
          className="mono inline-flex h-7 items-center gap-2 rounded-full border border-line-strong bg-black/50 px-3 text-[11.5px] text-text-1"
        >
          <span className="status-dot" /> passed = true
        </motion.span>
      )}
    </AnimatePresence>
  );
}

export function FlowWindow() {
  const stage = useStage();
  const [h] = useState(() => [randomHandle(), randomHandle()]);
  const runs = [replay.txs[7], replay.txs[12], replay.txs[0]];
  const counting = stage >= 4;
  const done = stage >= LAST;

  return (
    <div className="window-frame overflow-hidden" role="group" aria-label="Illustration of one Conclave proposal">
      {/* Title row */}
      <div className="flex h-12 items-center gap-3 border-b border-line px-4 text-[13px] md:px-5">
        <span className="truncate text-text-2">Pay Northwind Studio</span>
        <span className="hidden h-4 w-px bg-line-strong sm:block" aria-hidden />
        <span className="mono hidden truncate text-[12px] text-text-1 sm:block">3 signers / 2 to pass</span>
        <span className="mono ml-auto shrink-0 text-[12px] text-accent" aria-live="off">
          {STAGES[stage]}
        </span>
      </div>

      <div className="flex">
        {/* Step rail: shows which part of the flow is running. */}
        <ol className="hidden w-12 shrink-0 flex-col items-center gap-2 border-r border-line py-4 sm:flex" aria-hidden>
          {["seal", "vote", "count", "out"].map((s, i) => {
            const on = (i === 0 && stage === 0) || (i === 1 && stage >= 1 && stage <= 3) || (i === 2 && stage === 4) || (i === 3 && done);
            return (
              <li
                key={s}
                className={`mono grid h-7 w-7 place-items-center rounded-[8px] border text-[10.5px] transition-colors duration-300 ${
                  on ? "border-white/30 bg-white/[0.08] text-text-1" : "border-line text-text-3"
                }`}
              >
                {i + 1}
              </li>
            );
          })}
        </ol>

        <div className="min-w-0 flex-1 p-4 md:p-5">
          {/* Wide graph */}
          <div className="relative hidden h-[262px] sm:block">
            <svg className="absolute inset-0 h-full w-full" viewBox="0 0 580 262" preserveAspectRatio="none" aria-hidden>
              <defs>
                <linearGradient id="flow-accent" x1="0" x2="1">
                  <stop offset="0" stopColor="var(--color-accent-2)" />
                  <stop offset="1" stopColor="var(--color-accent)" />
                </linearGradient>
              </defs>
              {[34, 128, 222].map((y, i) => (
                <Edge key={`a${y}`} d={`M150 128 C 180 128, 175 ${y}, 205 ${y}`} on={stage >= i + 1} />
              ))}
              {[34, 128, 222].map((y) => (
                <Edge key={`b${y}`} d={`M335 ${y} C 360 ${y}, 355 128, 382 128`} on={stage >= 4} />
              ))}
            </svg>

            <div className="node absolute left-0 top-[100px] h-[56px] w-[150px] px-3 py-2">
              <p className="flex items-center gap-1.5 text-[13px] text-text-1">
                <LockIcon width={12} height={12} /> Proposal #1
              </p>
              <Cipher seed={h[0]} length={12} className="block text-[11px] leading-[16px]" />
            </div>

            {VOTERS.map((n, i) => (
              <div key={n} className="absolute h-[50px] w-[130px]" style={{ left: 205, top: [9, 103, 197][i] }}>
                <VoteNode name={n} sealed={stage >= i + 2} active={stage === i + 1} />
              </div>
            ))}

            <div className={`node absolute left-[382px] top-[98px] h-[60px] w-[196px] px-3 py-2 transition-[border-color] duration-300 ${counting && !done ? "border-white/30" : ""}`}>
              <p className="text-[13px] text-text-1">Count in the dark</p>
              <p className="mono text-[11px] leading-[16px] text-text-3">add votes · compare ≥ 2</p>
            </div>
            <div className="absolute left-[392px] top-[176px]">
              <ResultChip show={done} />
            </div>
            <span className="mono absolute left-[392px] top-[214px] text-[11px] text-text-3">{done ? "score stays sealed" : counting ? <Cipher seed={h[1]} length={10} className="text-[11px]" /> : ""}</span>
          </div>

          {/* Tall graph for phones */}
          <div className="flex flex-col items-center gap-3 sm:hidden">
            <div className="node w-[170px] px-3 py-2 text-center">
              <p className="flex items-center justify-center gap-1.5 text-[13px] text-text-1">
                <LockIcon width={12} height={12} /> Proposal #1
              </p>
              <Cipher seed={h[0]} length={12} className="block text-[11px] leading-[16px]" />
            </div>
            <span className="h-4 w-px bg-line-strong" aria-hidden />
            <div className="grid w-full grid-cols-3 gap-2">
              {VOTERS.map((n, i) => (
                <div key={n} className="h-[50px]">
                  <VoteNode name={n} sealed={stage >= i + 2} active={stage === i + 1} />
                </div>
              ))}
            </div>
            <span className="h-4 w-px bg-line-strong" aria-hidden />
            <div className="node w-[190px] px-3 py-2 text-center">
              <p className="text-[13px] text-text-1">Count in the dark</p>
              <p className="mono text-[11px] leading-[16px] text-text-3">add votes · compare ≥ 2</p>
            </div>
            <div className="h-7">
              <ResultChip show={done} />
            </div>
          </div>

          {/* Real runs */}
          <div className="mt-3 border-t border-line pt-3">
            <p className="eyebrow">last runs on bsc testnet</p>
            <ul className="mt-2 space-y-1">
              {runs.map((t) => (
                <li key={t.hash}>
                  <a
                    href={`${EXPLORER}/tx/${t.hash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mono grid grid-cols-[1fr_auto] items-center gap-3 rounded-[8px] px-1.5 py-1 text-[12px] text-text-2 transition-colors duration-150 hover:bg-white/[0.04] hover:text-text-1"
                  >
                    <span className="flex min-w-0 items-center gap-2 truncate">
                      <span className="status-dot shrink-0" aria-hidden />
                      <span className="truncate">{t.step}</span>
                    </span>
                    <span className="text-text-3">{shortHex(t.hash, 6, 4)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
