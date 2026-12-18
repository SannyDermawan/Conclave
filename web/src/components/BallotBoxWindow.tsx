// The hero window: three people drop sealed votes into one locked box,
// the box counts them without opening, and only the result comes out.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { usePrefersReducedMotion } from "../lib/cipher";
import { CheckIcon, LockIcon } from "./icons";

const EASE = [0.23, 1, 0.32, 1] as const;
const LAST = 5; // 0 idle, 1-3 one person votes each, 4 counting, 5 result

const PEOPLE = [
  { name: "Ana", tint: "from-accent-2 to-accent-2/55" },
  { name: "Ben", tint: "from-accent-2 to-accent" },
  { name: "Chen", tint: "from-accent to-accent/55" },
];

function useLoop(tick = 1250, hold = 4) {
  const reduced = usePrefersReducedMotion();
  const [s, set] = useState(reduced ? LAST : 0);
  useEffect(() => {
    if (reduced) {
      set(LAST);
      return;
    }
    const id = window.setInterval(() => set((n) => (n >= LAST + hold ? 0 : n + 1)), tick);
    return () => window.clearInterval(id);
  }, [reduced, tick, hold]);
  return Math.min(s, LAST);
}

function Frame({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#0b0e0f] shadow-[0_40px_120px_-24px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.06)]"
    >
      {children}
    </div>
  );
}

function Avatar({ name, tint, size }: { name: string; tint: string; size: number }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br ${tint} font-medium text-black shadow-[0_8px_24px_-8px_rgba(0,245,160,0.45)]`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {name[0]}
    </span>
  );
}

function Envelope({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.75} viewBox="0 0 24 18" aria-hidden>
      <rect x="1" y="1" width="22" height="16" rx="3" fill="#0b0e0f" stroke="currentColor" strokeWidth="1.6" />
      <path d="M2 3l10 7 10-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

const LINE = "3 people vote. No one sees how the others voted. Only the result comes out.";

export function BallotBoxWindow() {
  const s = useLoop();
  const counting = s === 4;
  const done = s === LAST;
  return (
    <Frame label="Three people drop sealed votes into a locked box, and only the result comes out">
      <div className="px-6 pb-7 pt-6 md:px-9 md:pb-9 md:pt-8">
        <p className="text-center text-[13px] text-text-3">Should we pay Northwind Studio?</p>

        <div className="mt-6 grid grid-cols-3 gap-3">
          {PEOPLE.map((p, i) => {
            const voted = s >= i + 1;
            return (
              <div key={p.name} className="relative flex flex-col items-center">
                <Avatar name={p.name} tint={p.tint} size={60} />
                <p className="mt-2.5 text-[16px] text-text-1">{p.name}</p>
                <p className={`mt-0.5 flex items-center gap-1.5 text-[13px] ${voted ? "text-accent" : "text-text-3"}`}>
                  {voted ? (
                    <>
                      <LockIcon width={11} height={11} /> Voted
                    </>
                  ) : (
                    "Thinking…"
                  )}
                </p>
                <AnimatePresence>
                  {s === i + 1 && (
                    <motion.span
                      className="absolute top-[104px] text-accent"
                      initial={{ y: -14, opacity: 0, scale: 0.8 }}
                      animate={{ y: 34, opacity: [0, 1, 1, 0], scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 1.1, ease: EASE }}
                    >
                      <Envelope size={26} />
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex justify-center">
          <motion.div
            animate={counting ? { scale: [1, 1.04, 1], rotate: [0, -1.5, 1.5, 0] } : { scale: 1, rotate: 0 }}
            transition={{ duration: 0.9, repeat: counting ? Infinity : 0 }}
            className={`flex w-full max-w-[300px] items-center gap-4 rounded-[20px] border px-5 py-4 transition-colors duration-500 ${
              counting ? "border-accent/60 bg-accent/[0.08] shadow-[0_0_48px_-8px_rgba(0,245,160,0.5)]" : "border-white/12 bg-white/[0.03]"
            }`}
          >
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[14px] bg-white/[0.06] text-accent">
              <LockIcon width={22} height={22} />
            </span>
            <span>
              <span className="block text-[17px] text-text-1">Locked ballot box</span>
              <span className="block text-[13px] text-text-3">{counting ? "Counting without opening…" : `${Math.min(s, 3)} of 3 votes inside`}</span>
            </span>
          </motion.div>
        </div>

        <div className="mt-5 flex h-[76px] items-center justify-center">
          <AnimatePresence mode="wait">
            {done ? (
              <motion.div
                key="yes"
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.6, ease: EASE }}
                className="flex items-center gap-3 rounded-full bg-accent py-3 pl-3 pr-6 text-black shadow-[0_12px_48px_-10px_rgba(0,245,160,0.7)]"
              >
                <span className="grid h-10 w-10 place-items-center rounded-full bg-black/15">
                  <CheckIcon width={20} height={20} />
                </span>
                <span>
                  <span className="block text-[20px] font-medium leading-[24px]">Approved</span>
                  <span className="block text-[13px] leading-[17px] text-black/70">Northwind Studio gets paid</span>
                </span>
              </motion.div>
            ) : (
              <motion.p key="wait" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-[14px] text-text-3">
                The result appears here
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <p className="mx-auto mt-6 max-w-[380px] border-t border-white/[0.07] pt-5 text-center text-[15px] leading-[23px] text-text-2">{LINE}</p>
      </div>
    </Frame>
  );
}
