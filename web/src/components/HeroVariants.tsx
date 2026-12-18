// Three directions for the hero window, each telling one story in big, friendly pieces:
// three people vote in private, only the result comes out. Pick one with ?hero=a|b|c.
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

/* ------------------------------------------------------------------ A: ballot box */

export function HeroBallotBox() {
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

/* ------------------------------------------------------------------ B: receipt and stamp */

export function HeroReceipt() {
  const s = useLoop();
  const done = s === LAST;
  return (
    <Frame label="A payment request that three people approve in private, ending in an Approved stamp">
      <div className="relative px-6 pb-7 pt-6 md:px-9 md:pb-8 md:pt-8">
        <p className="text-[13px] text-text-3">Payment request</p>
        <div className="mt-2 flex items-end justify-between gap-4">
          <div>
            <p className="text-[28px] font-medium leading-[32px] tracking-[-0.8px] text-text-1">Northwind Studio</p>
            <p className="mt-1 text-[14px] text-text-3">Design work, invoice 12</p>
          </div>
          <div className="text-right">
            <p className="flex items-center justify-end gap-1.5 text-[28px] font-medium leading-[32px] tracking-[2px] text-text-1">
              <LockIcon width={16} height={16} className="text-accent" />
              ••••
            </p>
            <p className="mt-1 whitespace-nowrap text-[13px] text-text-3">Amount hidden</p>
          </div>
        </div>

        <div className="my-6 border-t border-dashed border-white/15" />

        <p className="text-[13px] text-text-3">2 of 3 must say yes</p>
        <ul className="mt-3 space-y-2.5">
          {PEOPLE.map((p, i) => {
            const voted = s >= i + 1;
            const now = s === i + 1;
            return (
              <li
                key={p.name}
                className={`flex items-center gap-4 rounded-[16px] border px-4 py-3 transition-colors duration-500 ${
                  now ? "border-accent/50 bg-accent/[0.06]" : "border-white/[0.07]"
                }`}
              >
                <Avatar name={p.name} tint={p.tint} size={42} />
                <span className="flex-1 text-[17px] text-text-1">{p.name}</span>
                <AnimatePresence mode="wait">
                  {voted ? (
                    <motion.span
                      key="v"
                      initial={{ opacity: 0, x: 8 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-center gap-2 rounded-full bg-accent/12 px-3 py-1.5 text-[13.5px] text-accent"
                    >
                      <LockIcon width={12} height={12} /> Voted privately
                    </motion.span>
                  ) : (
                    <motion.span key="w" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[13.5px] text-text-3">
                      Not yet
                    </motion.span>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>

        <p className="mt-6 text-[15px] leading-[23px] text-text-2">{LINE}</p>

        <AnimatePresence>
          {done && (
            <motion.div
              initial={{ opacity: 0, scale: 1.8, rotate: -4 }}
              animate={{ opacity: 1, scale: 1, rotate: -9 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.2, 1.4, 0.4, 1] }}
              className="pointer-events-none absolute left-[46%] top-[56%] -translate-x-1/2 -translate-y-1/2 rounded-[14px] border-[3px] border-accent bg-[#0b0e0f]/85 px-5 py-2 text-center text-accent shadow-[0_0_40px_-6px_rgba(0,245,160,0.6)]"
            >
              <span className="block text-[20px] font-semibold uppercase leading-[24px] tracking-[3px] md:text-[26px] md:leading-[30px]">Approved</span>
              <span className="block text-[11.5px] uppercase tracking-[2px] text-accent/80">paid in private</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ C: face-down cards */

export function HeroCards() {
  const s = useLoop(1300, 4);
  const gather = s >= 4;
  const done = s === LAST;
  return (
    <Frame label="Three votes as face-down cards that merge into one face-up result">
      <div className="px-6 pb-7 pt-7 md:px-9 md:pb-9 md:pt-9">
        <p className="text-center text-[24px] font-medium tracking-[-0.6px] text-text-1">
          Three votes, <span className="serif text-[28px]">face down.</span>
        </p>
        <p className="mt-1.5 text-center text-[14px] text-text-3">Should the council pay Northwind Studio?</p>

        <div className="relative mt-8 h-[220px]">
          {PEOPLE.map((p, i) => {
            const voted = s >= i + 1;
            const x = gather ? (i - 1) * 16 : (i - 1) * 132;
            return (
              <motion.div
                key={p.name}
                className="absolute left-1/2 top-0 -ml-[58px]"
                animate={{ x, y: voted ? 0 : 18, opacity: done ? 0 : voted ? 1 : 0.45, rotate: gather ? (i - 1) * 4 : 0 }}
                transition={{ duration: 0.8, ease: EASE }}
              >
                <div
                  className={`flex h-[168px] w-[116px] flex-col items-center justify-between rounded-[18px] border p-3 ${
                    voted
                      ? "border-accent/40 bg-[#0f1415] bg-[repeating-linear-gradient(135deg,rgba(0,245,160,0.08)_0_8px,transparent_8px_16px)]"
                      : "border-dashed border-white/15 bg-[#0b0e0f]"
                  }`}
                >
                  <Avatar name={p.name} tint={p.tint} size={40} />
                  {voted ? <LockIcon width={22} height={22} className="text-accent" /> : <span className="text-[13px] text-text-3">…</span>}
                  <span className={`text-[14px] text-text-1 transition-opacity duration-500 ${gather ? "opacity-0" : ""}`}>{p.name}</span>
                </div>
              </motion.div>
            );
          })}

          <AnimatePresence>
            {done && (
              <motion.div
                className="absolute left-1/2 top-0 -ml-[120px] w-[240px]"
                initial={{ rotateY: 90, opacity: 0 }}
                animate={{ rotateY: 0, opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.7, ease: EASE }}
                style={{ transformPerspective: 800 }}
              >
                <div className="flex h-[168px] flex-col items-center justify-center rounded-[20px] bg-accent text-black shadow-[0_20px_60px_-12px_rgba(0,245,160,0.7)]">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-black/15">
                    <CheckIcon width={22} height={22} />
                  </span>
                  <span className="mt-3 text-[24px] font-medium">Approved</span>
                  <span className="text-[13px] text-black/70">Northwind Studio gets paid</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <p className="absolute inset-x-0 bottom-0 text-center text-[13.5px] text-text-3">
            {done
              ? "Only the result turns over. Each vote stays face down forever."
              : gather
              ? "Counting the cards without turning them over…"
              : `${Math.min(s, 3)} of 3 voted`}
          </p>
        </div>

        <p className="mx-auto mt-6 max-w-[380px] border-t border-white/[0.07] pt-5 text-center text-[15px] leading-[23px] text-text-2">{LINE}</p>
      </div>
    </Frame>
  );
}
