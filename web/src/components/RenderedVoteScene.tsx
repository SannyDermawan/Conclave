// Rendered hero: a still 3D render (made in Blender for this project) with the
// moving parts drawn on top. Ana, Ben and Chen each drop a sealed envelope into
// the box, every envelope turns into a scrambled hash on the front of the box,
// and only one result comes out.
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "../lib/cipher";

const EASE = [0.23, 1, 0.32, 1] as const;
const TICK = 1500;
const LAST = 6; // 0 idle, 1-3 one envelope each, 4-5 counting, 6 result
const HOLD = 4;
const HEX = "0123456789abcdef";

// Marks are projected from the Blender camera, in % of the image box (1100 x 940).
const RATIO = 940 / 1100;
const SLOT = { x: 50, y: 51.9 };
const PEOPLE = [
  { name: "Ana", x: 16.96, hand: { x: 15.9, y: 44.2 }, chip: 31.79, hash: "0x9f2c" },
  { name: "Ben", x: 50, hand: { x: 50, y: 44.2 }, chip: 50, hash: "0x41ae" },
  { name: "Chen", x: 83.04, hand: { x: 84.1, y: 44.2 }, chip: 68.21, hash: "0xd70b" },
];
const CHIP_Y = 72.5;
const PILL_Y = 81.5; // top edge of the result, just under the box

function useLoop(ref: React.RefObject<HTMLElement | null>) {
  const reduced = usePrefersReducedMotion();
  const [s, set] = useState(reduced ? LAST : 0);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  useEffect(() => {
    if (reduced) {
      set(LAST);
      return;
    }
    if (!visible) return;
    const id = window.setInterval(() => set((n) => (n >= LAST + HOLD ? 0 : n + 1)), TICK);
    return () => window.clearInterval(id);
  }, [reduced, visible]);
  return { stage: Math.min(s, LAST), reduced };
}

function useScramble(final: string, active: boolean) {
  const [text, setText] = useState(final);
  useEffect(() => {
    if (!active) {
      setText(final);
      return;
    }
    const id = window.setInterval(() => {
      setText("0x" + Array.from({ length: final.length - 2 }, () => HEX[Math.floor(Math.random() * 16)]).join(""));
    }, 70);
    return () => window.clearInterval(id);
  }, [final, active]);
  return text;
}

const pct = (n: number) => `${n}%`;

function Badge({ name, x, state }: { name: string; x: number; state: "waiting" | "sending" | "sealed" }) {
  const label = state === "sealed" ? "Sealed" : state === "sending" ? "Sealing" : "Thinking";
  return (
    <div className="absolute -translate-x-1/2" style={{ left: pct(x), top: "3.4%" }}>
      <div
        className={`flex items-center gap-[0.6em] whitespace-nowrap rounded-full border px-[0.85em] py-[0.42em] leading-none backdrop-blur-md transition-colors duration-300 ${
          state === "sealed" ? "border-accent/40 bg-[#04140e]/80 text-text-1" : "border-white/10 bg-black/55 text-text-2"
        }`}
        style={{ fontSize: "clamp(11px, 1.9cqw, 15px)" }}
      >
        <span className="font-medium text-text-1">{name}</span>
        <span className="relative grid h-[1.05em] w-[1.05em] place-items-center">
          {state === "sealed" ? (
            <motion.svg
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35, ease: EASE }}
              viewBox="0 0 16 16"
              className="h-full w-full"
            >
              <circle cx="8" cy="8" r="8" fill="var(--color-accent)" />
              <path d="M4.6 8.3 7 10.6l4.4-5" fill="none" stroke="#03140d" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
            </motion.svg>
          ) : (
            <span className={`h-[0.5em] w-[0.5em] rounded-full ${state === "sending" ? "animate-pulse bg-accent-2" : "bg-white/35"}`} />
          )}
        </span>
        <span className={state === "sealed" ? "text-accent" : undefined}>{label}</span>
      </div>
    </div>
  );
}

function Envelope({ from }: { from: { x: number; y: number } }) {
  const midX = (from.x + SLOT.x) / 2;
  return (
    <motion.img
      src="/hero-envelope.webp"
      alt=""
      width={286}
      height={185}
      draggable={false}
      className="pointer-events-none absolute w-[12.5%] -translate-x-1/2 -translate-y-1/2 select-none drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)]"
      initial={{ left: pct(from.x), top: pct(from.y), scale: 0.5, opacity: 0, rotate: from.x < 50 ? -14 : from.x > 50 ? 14 : -6 }}
      animate={{
        left: [pct(from.x), pct(from.x), pct(midX), pct(SLOT.x), pct(SLOT.x)],
        top: [pct(from.y), pct(from.y - 12), pct(16), pct(SLOT.y - 12), pct(SLOT.y)],
        scale: [0.5, 1, 1.05, 0.9, 0.42],
        opacity: [0, 1, 1, 1, 0],
        rotate: [from.x < 50 ? -14 : 10, -6, 0, 0, 0],
      }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1.3, times: [0, 0.18, 0.52, 0.8, 1], ease: "easeInOut" }}
    />
  );
}

function SlotFlash({ k }: { k: number }) {
  return (
    <motion.div
      key={k}
      aria-hidden
      className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-[50%]"
      style={{
        left: pct(SLOT.x),
        top: pct(SLOT.y),
        width: "40%",
        height: `${40 * RATIO * 0.5}%`,
        background: "radial-gradient(closest-side, rgba(0,245,160,0.75), rgba(0,245,160,0.18) 55%, transparent)",
        mixBlendMode: "screen",
      }}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: [0, 1, 0], scale: [0.6, 1.1, 1.25] }}
      transition={{ duration: 0.9, delay: 1.05, ease: "easeOut" }}
    />
  );
}

function Chip({ x, hash, sealed, scrambling }: { x: number; hash: string; sealed: boolean; scrambling: boolean }) {
  const text = useScramble(hash, scrambling);
  return (
    <div
      className="absolute -translate-x-1/2 -translate-y-1/2 font-mono leading-none"
      style={{ left: pct(x), top: pct(CHIP_Y), fontSize: "clamp(9px, 2.35cqw, 21px)" }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {sealed ? (
          <motion.span
            key="hash"
            className="block font-medium tracking-[0.02em] text-[#7dffcf]"
            style={{ textShadow: "0 0 0.5em rgba(0,245,160,0.85), 0 0 1.4em rgba(0,245,160,0.45)" }}
            initial={{ opacity: 0, filter: "blur(4px)" }}
            animate={{ opacity: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            {text}
          </motion.span>
        ) : (
          <motion.span key="empty" className="block tracking-[0.3em] text-white/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            ····
          </motion.span>
        )}
      </AnimatePresence>
    </div>
  );
}

function Outcome({ stage }: { stage: number }) {
  return (
    <div className="absolute left-1/2 -translate-x-1/2" style={{ top: pct(PILL_Y), fontSize: "clamp(11px, 2.4cqw, 20px)" }}>
      <AnimatePresence mode="wait">
        {stage === 4 || stage === 5 ? (
          <motion.div
            key="count"
            className="flex items-center gap-[0.6em] whitespace-nowrap rounded-full border border-white/10 bg-black/60 px-[1em] py-[0.55em] text-text-2 backdrop-blur-md"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.3, ease: EASE }}
          >
            <motion.span
              className="block h-[1em] w-[1em] rounded-full border-2 border-accent/25 border-t-accent"
              animate={{ rotate: 360 }}
              transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
            />
            Counting sealed votes
          </motion.div>
        ) : stage === LAST ? (
          <motion.div
            key="result"
            className="flex flex-col items-center"
            initial={{ opacity: 0, scale: 0.85, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
          >
            <div
              className="flex items-center gap-[0.5em] rounded-full px-[1.15em] py-[0.55em] text-[1.25em] font-semibold tracking-[-0.01em] text-[#03140d]"
              style={{
                background: "linear-gradient(180deg, #7dffcf 0%, #00f5a0 45%, #00c98a 100%)",
                boxShadow:
                  "inset 0 1px 0 rgba(255,255,255,0.7), inset 0 -3px 6px rgba(0,80,50,0.35), 0 12px 32px -6px rgba(0,245,160,0.55), 0 2px 6px rgba(0,0,0,0.5)",
              }}
            >
              <svg viewBox="0 0 16 16" className="h-[0.9em] w-[0.9em]" aria-hidden>
                <path d="M3 8.4 6.4 11.6 13 4.6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Approved
            </div>
            <span className="mt-[0.45em] whitespace-nowrap text-[0.85em] text-text-2">Northwind Studio gets paid</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export function RenderedVoteScene() {
  const ref = useRef<HTMLDivElement>(null);
  const { stage, reduced } = useLoop(ref);
  return (
    <div
      ref={ref}
      role="group"
      aria-label="Ana, Ben and Chen each drop a sealed envelope into one black box. Each vote becomes a hash on the box that is never opened, and only the result, Approved, comes out."
      className="relative mx-auto w-full overflow-hidden rounded-[28px] border border-white/[0.09] lg:ml-auto lg:mr-0"
      style={{
        maxWidth: "min(100%, 600px, calc((100svh - 290px) * 1.17))",
        background:
          "radial-gradient(70% 46% at 50% 34%, rgba(0,200,255,0.13), transparent 70%), radial-gradient(60% 36% at 50% 74%, rgba(0,245,160,0.10), transparent 72%), linear-gradient(180deg, #0c1416 0%, #080c0d 55%, #050707 100%)",
        boxShadow: "0 40px 120px -24px rgba(0,0,0,0.95), 0 0 0 1px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.08)",
      }}
    >
      {/* soft floor under the box, and fine grain so the panel doesn't read as flat */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] bg-[radial-gradient(60%_55%_at_50%_30%,rgba(255,255,255,0.05),transparent_70%)]"
      />
      <div aria-hidden className="grain pointer-events-none absolute inset-0 opacity-[0.05] mix-blend-overlay" />
      <div className="relative w-full select-none" style={{ aspectRatio: "1100 / 940", containerType: "inline-size" }}>
        <img src="/hero-render.webp" alt="" width={1100} height={940} fetchPriority="high" draggable={false} className="absolute inset-0 h-full w-full" />
        <div aria-hidden className="absolute inset-0">
          {PEOPLE.map((p, i) => (
            <Badge key={p.name} name={p.name} x={p.x} state={stage > i + 1 || stage >= LAST ? "sealed" : stage === i + 1 ? "sending" : "waiting"} />
          ))}
          {!reduced && PEOPLE.map((p, i) => <AnimatePresence key={p.name}>{stage === i + 1 && <Envelope from={p.hand} />}</AnimatePresence>)}
          {!reduced && stage >= 1 && stage <= 3 && <SlotFlash k={stage} />}
          {PEOPLE.map((p, i) => (
            <Chip
              key={p.name}
              x={p.chip}
              hash={p.hash}
              sealed={stage > i + 1 || stage >= LAST}
              scrambling={!reduced && (stage === i + 2 || stage === 4 || stage === 5)}
            />
          ))}
          <Outcome stage={stage} />
        </div>
      </div>
      <p className="relative mx-5 border-t border-white/[0.07] pb-5 pt-4 text-center text-[14px] leading-[22px] text-text-2 md:mx-8">
        3 people vote on paying Northwind Studio. No one sees how the others voted. Only the result comes out.
      </p>
    </div>
  );
}
