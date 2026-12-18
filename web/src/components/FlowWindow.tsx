import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import replay from "../data/replay.bscTestnet.json";
import { EXPLORER } from "../data/site";
import { shortHex, usePrefersReducedMotion } from "../lib/cipher";
import { CheckIcon, ExternalIcon, LockIcon } from "./icons";
import { EASE } from "./Reveal";

/**
 * The hero window: one payment moving through a Conclave council, told in plain words.
 * It is an illustration that loops; the list at the bottom links to real BSC testnet transactions.
 */

// 0 propose, 1-3 one signer voting each, 4 counting, 5 result
const LAST = 5;
const STEPS = ["Propose", "Vote", "Count", "Result"] as const;
const VOTERS = [
  { name: "Ana", tint: "from-accent-2 to-accent-2/55" },
  { name: "Ben", tint: "from-accent-2 to-accent" },
  { name: "Chen", tint: "from-accent to-accent/55" },
];

const HEADLINE = ["Ana asks to pay Northwind Studio", "Ana is voting", "Ben is voting", "Chen is voting", "Counting the votes privately", "Payment approved"];

const RUNS = [
  { i: 7, text: "Payment #1 approved and paid" },
  { i: 12, text: "Payment #2 rejected, nothing paid" },
  { i: 0, text: "Council created, 2 of 3 must approve" },
];

function useStage() {
  const reduced = usePrefersReducedMotion();
  const [stage, setStage] = useState(reduced ? LAST : 0);
  useEffect(() => {
    if (reduced) {
      setStage(LAST);
      return;
    }
    const id = window.setInterval(() => setStage((s) => (s >= LAST + 2 ? 0 : s + 1)), 1400);
    return () => window.clearInterval(id);
  }, [reduced]);
  return Math.min(stage, LAST);
}

function stepOf(stage: number) {
  if (stage === 0) return 0;
  if (stage <= 3) return 1;
  if (stage === 4) return 2;
  return 3;
}

function Stepper({ stage }: { stage: number }) {
  const at = stepOf(stage);
  return (
    <ol className="flex items-center gap-1 sm:gap-1.5" aria-hidden>
      {STEPS.map((s, i) => {
        const done = i < at || stage === LAST;
        const now = i === at && stage !== LAST;
        return (
          <li key={s} className="flex min-w-0 flex-1 items-center gap-1.5">
            <span
              className={`flex h-8 min-w-0 flex-1 items-center justify-center gap-2 rounded-full border px-2 text-[12px] sm:justify-start sm:px-2.5 sm:text-[12.5px] transition-colors duration-300 ${
                now ? "border-accent/50 bg-accent/10 text-text-1" : done ? "border-white/10 bg-white/[0.04] text-text-1" : "border-line text-text-3"
              }`}
            >
              <span
                className={`hidden h-[18px] w-[18px] shrink-0 place-items-center rounded-full sm:grid text-[10px] font-medium ${
                  done ? "bg-accent text-black" : now ? "bg-white text-black" : "bg-white/[0.08] text-text-2"
                }`}
              >
                {done ? <CheckIcon width={10} height={10} /> : i + 1}
              </span>
              <span className="truncate">{s}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Avatar({ name, tint, size = 30 }: { name: string; tint: string; size?: number }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br ${tint} font-medium text-black`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {name[0]}
    </span>
  );
}

function Dots() {
  return (
    <span className="inline-flex gap-0.5" aria-hidden>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1 w-1 rounded-full bg-accent"
          animate={{ opacity: [0.25, 1, 0.25] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.18 }}
        />
      ))}
    </span>
  );
}

function VoterRow({ name, tint, state }: { name: string; tint: string; state: "waiting" | "voting" | "voted" }) {
  return (
    <div
      className={`flex items-center gap-3 rounded-[14px] border px-3 py-2.5 transition-colors duration-300 ${
        state === "voting" ? "border-accent/40 bg-accent/[0.06]" : "border-line bg-white/[0.02]"
      }`}
    >
      <Avatar name={name} tint={tint} />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] leading-[18px] text-text-1">{name}</span>
        <span className="flex items-center gap-1.5 text-[12.5px] leading-[17px] text-text-3">
          {state === "voted" ? (
            <>
              <LockIcon width={11} height={11} className="text-accent" /> Voted privately
            </>
          ) : state === "voting" ? (
            <>
              Choosing <Dots />
            </>
          ) : (
            "Waiting"
          )}
        </span>
      </span>
      {state === "voted" && (
        <span className="grid h-6 w-6 place-items-center rounded-full bg-accent/15 text-accent">
          <CheckIcon width={12} height={12} />
        </span>
      )}
    </div>
  );
}

function ResultPanel({ stage }: { stage: number }) {
  const counting = stage === 4;
  const done = stage === LAST;
  return (
    <div className="flex h-full flex-col justify-center rounded-[16px] border border-line bg-white/[0.02] p-4 text-center">
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.92, filter: "blur(6px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="flex flex-col items-center"
          >
            <span className="grid h-12 w-12 place-items-center rounded-full bg-accent text-black shadow-[0_0_32px_rgba(0,245,160,0.45)]">
              <CheckIcon width={22} height={22} />
            </span>
            <p className="mt-3 text-[20px] font-medium tracking-[-0.4px] text-text-1">Approved</p>
            <p className="mt-1 text-[12.5px] leading-[18px] text-text-2">Only the result is public. Nobody sees who voted what.</p>
          </motion.div>
        ) : counting ? (
          <motion.div key="count" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center">
            <span className="grid h-12 w-12 place-items-center rounded-full border border-accent/40 bg-accent/10 text-accent">
              <LockIcon width={18} height={18} />
            </span>
            <p className="mt-3 text-[16px] text-text-1">Counting privately</p>
            <p className="mt-1 text-[12.5px] leading-[18px] text-text-3">The votes are added up while still encrypted.</p>
          </motion.div>
        ) : (
          <motion.div key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-col items-center">
            <span className="grid h-12 w-12 place-items-center rounded-full border border-line-strong text-text-3">
              <LockIcon width={18} height={18} />
            </span>
            <p className="mt-3 text-[16px] text-text-2">Result</p>
            <p className="mt-1 text-[12.5px] leading-[18px] text-text-3">Shown once everyone has voted.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function FlowWindow() {
  const stage = useStage();
  const voterState = (i: number) => (stage >= i + 2 ? "voted" : stage === i + 1 ? "voting" : "waiting");

  return (
    <div className="window-frame overflow-hidden" role="group" aria-label="Illustration of one Conclave payment being approved">
      {/* Title row */}
      <div className="flex h-12 items-center gap-3 border-b border-line px-4 md:px-5">
        <span className="flex gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
        </span>
        <span className="ml-2 truncate text-[13px] text-text-2">Studio treasury</span>
        <span className="ml-auto shrink-0 rounded-full border border-line-strong px-2.5 py-0.5 text-[12px] text-text-2">2 of 3 must approve</span>
      </div>

      <div className="space-y-4 p-4 md:p-5">
        <Stepper stage={stage} />

        {/* The payment being decided */}
        <div className="flex flex-col items-start gap-3 rounded-[16px] border border-line bg-white/[0.03] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <div className="min-w-0">
            <p className="text-[16px] font-medium tracking-[-0.2px] text-text-1">Pay Northwind Studio</p>
            <p className="mt-0.5 text-[13px] text-text-3">Design work, invoice 12</p>
          </div>
          <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/[0.06] px-3 py-1.5 text-[12.5px] text-text-2">
            <LockIcon width={12} height={12} className="text-accent" /> Amount hidden
          </span>
        </div>

        <p className="text-[13px] text-text-2" aria-live="off">
          {HEADLINE[stage]}
          {stage > 0 && stage < 4 && "…"}
        </p>

        <div className="grid gap-3 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="space-y-2">
            {VOTERS.map((v, i) => (
              <VoterRow key={v.name} name={v.name} tint={v.tint} state={voterState(i)} />
            ))}
          </div>
          <ResultPanel stage={stage} />
        </div>

        {/* Real runs */}
        <div className="border-t border-line pt-3">
          <p className="text-[12.5px] text-text-3">Real runs on BSC testnet</p>
          <ul className="mt-1.5 space-y-0.5">
            {RUNS.map(({ i, text }) => {
              const t = replay.txs[i];
              return (
                <li key={t.hash}>
                  <a
                    href={`${EXPLORER}/tx/${t.hash}`}
                    target="_blank"
                    rel="noreferrer"
                    className="group grid grid-cols-[1fr_auto] items-center gap-3 rounded-[10px] px-2 py-1.5 text-[13px] text-text-2 transition-colors duration-150 hover:bg-white/[0.04] hover:text-text-1"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="status-dot shrink-0" aria-hidden />
                      <span className="truncate">{text}</span>
                    </span>
                    <span className="flex items-center gap-1.5 text-[12px] text-text-3 group-hover:text-accent">
                      <span className="mono hidden sm:inline">{shortHex(t.hash, 4, 4)}</span>
                      View
                      <ExternalIcon width={11} height={11} />
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}
