// Illustrated hero: Ana, Ben and Chen each send a sealed envelope into one box.
// Inside, every envelope becomes a scrambled hash that is never opened. The box
// counts the hashes and only one result comes out.
import { AnimatePresence, motion } from "motion/react";
import { createContext, useContext, useEffect, useState } from "react";
import { usePrefersReducedMotion } from "../lib/cipher";

const EASE = [0.23, 1, 0.32, 1] as const;
const TICK = 1500;
const LAST = 6; // 0 idle, 1-3 one envelope each, 4-5 counting, 6 result
const HOLD = 4;

export type Look = "plain" | "glass" | "metal" | "stage" | "clay";
const LookCtx = createContext<Look>("plain");
const useLook = () => useContext(LookCtx);

const W = 440;
const BOX = { x: 70, y: 214, w: 300, h: 92 };
const SLOT = { x: W / 2, y: BOX.y };

type Person = {
  name: string;
  x: number;
  skin: string;
  hair: string;
  shirt: [string, string];
  hairShape: "bob" | "short" | "bun";
  glasses?: boolean;
  hash: string;
};

const PEOPLE: Person[] = [
  { name: "Ana", x: 82, skin: "#f1c7a3", hair: "#2e3d46", shirt: ["#00c8ff", "#0091c2"], hairShape: "bob", hash: "0x9f2c" },
  { name: "Ben", x: 220, skin: "#c98d66", hair: "#5a3a28", shirt: ["#00e0c6", "#00a896"], hairShape: "short", glasses: true, hash: "0x41ae" },
  { name: "Chen", x: 358, skin: "#e7b98c", hair: "#323842", shirt: ["#00f5a0", "#00b877"], hairShape: "bun", hash: "0xd70b" },
];

function useLoop() {
  const reduced = usePrefersReducedMotion();
  const [s, set] = useState(reduced ? LAST : 0);
  useEffect(() => {
    if (reduced) {
      set(LAST);
      return;
    }
    const id = window.setInterval(() => set((n) => (n >= LAST + HOLD ? 0 : n + 1)), TICK);
    return () => window.clearInterval(id);
  }, [reduced]);
  return { stage: Math.min(s, LAST), reduced };
}

const HEX = "0123456789abcdef";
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

/* ------------------------------------------------------------------ characters */

function Hair({ p }: { p: Person }) {
  const x = p.x;
  if (p.hairShape === "bob")
    return (
      <path
        d={`M${x - 27} 92 C${x - 31} 58 ${x - 18} 46 ${x} 46 C${x + 18} 46 ${x + 31} 58 ${x + 27} 92 L${x + 20} 92 C${x + 22} 74 ${x + 14} 64 ${x} 62 C${
          x - 12
        } 66 ${x - 20} 70 ${x - 21} 92 Z`}
        fill={p.hair}
      />
    );
  if (p.hairShape === "short")
    return (
      <path
        d={`M${x - 25} 74 C${x - 26} 54 ${x - 12} 46 ${x + 2} 47 C${x + 18} 48 ${x + 27} 58 ${x + 25} 74 C${x + 14} 64 ${x - 10} 60 ${x - 25} 74 Z`}
        fill={p.hair}
      />
    );
  return (
    <g fill={p.hair}>
      <circle cx={x + 2} cy={40} r={11} />
      <path
        d={`M${x - 26} 86 C${x - 30} 56 ${x - 14} 46 ${x} 46 C${x + 16} 46 ${x + 30} 56 ${x + 26} 86 L${x + 22} 86 C${x + 22} 72 ${x + 14} 64 ${x - 2} 63 C${
          x - 12
        } 66 ${x - 20} 72 ${x - 22} 86 Z`}
      />
    </g>
  );
}

function Character({ p, state, delay }: { p: Person; state: "waiting" | "sending" | "sealed"; delay: number }) {
  const x = p.x;
  const id = `shirt-${p.name}`;
  const look = useLook();
  const shaded = look !== "plain";
  return (
    <motion.g animate={{ y: [0, -2.5, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut", delay }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.shirt[0]} />
          <stop offset="1" stopColor={p.shirt[1]} />
        </linearGradient>
      </defs>
      {look === "stage" && (
        <g>
          <path d={`M${x - 14} -10 L${x + 14} -10 L${x + 62} 150 L${x - 62} 150 Z`} fill="url(#spot)" />
          <ellipse cx={x} cy={150} rx={52} ry={9} fill="rgba(0,0,0,0.55)" />
        </g>
      )}
      {/* portrait plate */}
      <circle
        cx={x}
        cy={88}
        r={52}
        fill={look === "stage" ? "none" : look === "glass" ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.035)"}
        stroke={state === "sending" ? "rgba(0,245,160,0.55)" : "rgba(255,255,255,0.07)"}
        strokeWidth={1.5}
      />
      {/* shoulders */}
      <path d={`M${x - 40} 140 C${x - 40} 118 ${x - 24} 108 ${x} 108 C${x + 24} 108 ${x + 40} 118 ${x + 40} 140 Z`} fill={`url(#${id})`} />
      {shaded && <path d={`M${x - 40} 140 C${x - 40} 118 ${x - 24} 108 ${x} 108 C${x + 24} 108 ${x + 40} 118 ${x + 40} 140 Z`} fill="url(#shade-body)" />}
      <path d={`M${x - 9} 108 L${x} 120 L${x + 9} 108`} fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      {/* neck and head */}
      <rect x={x - 7} y={96} width={14} height={14} rx={5} fill={p.skin} />
      <circle cx={x - 24} cy={82} r={5} fill={p.skin} />
      <circle cx={x + 24} cy={82} r={5} fill={p.skin} />
      <ellipse cx={x} cy={78} rx={24} ry={26} fill={p.skin} />
      {shaded && <ellipse cx={x} cy={78} rx={24} ry={26} fill="url(#shade-head)" />}
      <Hair p={p} />
      <path d={`M${x - 12} 52 Q${x} 47 ${x + 12} 52`} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={2} strokeLinecap="round" />
      {/* face */}
      <circle cx={x - 8.5} cy={81} r={2.4} fill="#141414" />
      <circle cx={x + 8.5} cy={81} r={2.4} fill="#141414" />
      <circle cx={x - 14} cy={89} r={3.6} fill="#ff8a8a" opacity={0.28} />
      <circle cx={x + 14} cy={89} r={3.6} fill="#ff8a8a" opacity={0.28} />
      <path d={`M${x - 6} 91 Q${x} ${state === "waiting" ? 94 : 97} ${x + 6} 91`} fill="none" stroke="#141414" strokeWidth={2} strokeLinecap="round" />
      {p.glasses && (
        <g fill="none" stroke="#141414" strokeWidth={1.6}>
          <circle cx={x - 8.5} cy={81} r={6.5} />
          <circle cx={x + 8.5} cy={81} r={6.5} />
          <path d={`M${x - 2} 81 L${x + 2} 81`} />
        </g>
      )}
      {/* name */}
      <text x={x} y={164} textAnchor="middle" fontSize={16} fontWeight={500} fill="#f4f6f6">
        {p.name}
      </text>
      <AnimatePresence mode="wait">
        <motion.text
          key={state}
          x={x}
          y={184}
          textAnchor="middle"
          fontSize={13}
          fill={state === "waiting" ? "#7d8a8a" : "#00f5a0"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
        >
          {state === "waiting" ? "Thinking…" : state === "sending" ? "Sealing vote" : "Vote sealed"}
        </motion.text>
      </AnimatePresence>
      {state === "sealed" && (
        <motion.g initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 320, damping: 18 }}>
          <circle cx={x + 30} cy={58} r={11} fill="#00f5a0" />
          <path
            d={`M${x + 25} 58 L${x + 29} 62 L${x + 35.5} 54.5`}
            fill="none"
            stroke="#04150f"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </motion.g>
      )}
    </motion.g>
  );
}

/* ------------------------------------------------------------------ envelope and box */

function Envelope() {
  return (
    <g>
      <rect x={-17} y={-12} width={34} height={24} rx={4} fill="#f4f6f6" />
      <path d="M-15 -10 L0 2 L15 -10" fill="none" stroke="#9aa6a6" strokeWidth={1.8} strokeLinejoin="round" />
      <circle cx={0} cy={3} r={5} fill="#00c8a8" />
      <path d="M-2 3 L0 5 L2.8 1.4" fill="none" stroke="#04150f" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function FlyingEnvelope({ from }: { from: number }) {
  return (
    <g>
      <motion.g
        initial={{ x: from, y: 128, scale: 0.4, opacity: 0 }}
        animate={{ x: [from, from, (from + SLOT.x) / 2, SLOT.x], y: [128, 112, 128, SLOT.y - 4], scale: [0.4, 1.3, 1.1, 0.5], opacity: [0, 1, 1, 0] }}
        transition={{ duration: 1.3, times: [0, 0.3, 0.65, 1], ease: "easeInOut" }}
        style={{ filter: "drop-shadow(0 6px 14px rgba(0,245,160,0.45))" }}
      >
        <Envelope />
      </motion.g>
      <motion.circle
        cx={SLOT.x}
        cy={SLOT.y}
        fill="none"
        stroke="#00f5a0"
        strokeWidth={2}
        initial={{ r: 6, opacity: 0 }}
        animate={{ r: [6, 40], opacity: [0.9, 0] }}
        transition={{ duration: 0.7, delay: 1.2, ease: "easeOut" }}
      />
    </g>
  );
}

function HashChip({ p, i, filled, scrambling }: { p: Person; i: number; filled: boolean; scrambling: boolean }) {
  const cx = BOX.x + 62 + i * 88;
  const cy = BOX.y + 56;
  const text = useScramble(p.hash, scrambling);
  return (
    <g>
      <rect
        x={cx - 38}
        y={cy - 15}
        width={76}
        height={30}
        rx={9}
        fill="rgba(255,255,255,0.03)"
        stroke="rgba(255,255,255,0.08)"
        strokeDasharray={filled ? undefined : "3 4"}
      />
      <AnimatePresence>
        {filled && (
          <motion.g
            key="h"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: 0.15 }}
          >
            <rect x={cx - 38} y={cy - 15} width={76} height={30} rx={9} fill="rgba(0,245,160,0.1)" stroke="rgba(0,245,160,0.45)" />
            <text x={cx} y={cy + 5} textAnchor="middle" fontSize={14} fill="#00f5a0" style={{ fontFamily: "var(--font-mono, 'Geist Mono', monospace)" }}>
              {text}
            </text>
          </motion.g>
        )}
      </AnimatePresence>
    </g>
  );
}

function Box({ stage, reduced }: { stage: number; reduced: boolean }) {
  const look = useLook();
  const counting = stage === 4 || stage === 5;
  return (
    <g>
      <defs>
        <linearGradient id="box-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#151c1d" />
          <stop offset="1" stopColor="#0e1314" />
        </linearGradient>
        <linearGradient id="box-ring" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#00c8ff" />
          <stop offset="1" stopColor="#00f5a0" />
        </linearGradient>
      </defs>
      {look !== "plain" && <ellipse cx={W / 2} cy={BOX.y + BOX.h + 14} rx={BOX.w / 2 + 6} ry={12} fill="rgba(0,0,0,0.6)" style={{ filter: "blur(6px)" }} />}
      {(look === "metal" || look === "stage" || look === "clay") && (
        <rect x={BOX.x} y={BOX.y + 9} width={BOX.w} height={BOX.h} rx={22} fill={look === "clay" ? "#0f1415" : "#070a0b"} />
      )}
      <rect
        x={BOX.x}
        y={BOX.y}
        width={BOX.w}
        height={BOX.h}
        rx={22}
        fill={
          look === "metal" || look === "stage"
            ? "url(#box-metal)"
            : look === "clay"
            ? "url(#box-clay)"
            : look === "glass"
            ? "rgba(255,255,255,0.05)"
            : "url(#box-fill)"
        }
        stroke="rgba(255,255,255,0.1)"
        strokeWidth={1.2}
      />
      {look !== "plain" && <rect x={BOX.x + 1} y={BOX.y + 1} width={BOX.w - 2} height={BOX.h * 0.5} rx={21} fill="url(#box-gloss)" />}
      {counting && !reduced && (
        <motion.rect
          x={BOX.x}
          y={BOX.y}
          width={BOX.w}
          height={BOX.h}
          rx={22}
          fill="none"
          stroke="url(#box-ring)"
          strokeWidth={2.2}
          strokeDasharray="120 660"
          animate={{ strokeDashoffset: [0, -780] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
        />
      )}
      {/* slot on the lid */}
      <rect x={SLOT.x - 30} y={SLOT.y - 3} width={60} height={6} rx={3} fill="#050707" stroke="rgba(0,245,160,0.35)" />
      {/* label and lock */}
      <g transform={`translate(${BOX.x + 20} ${BOX.y + 22})`}>
        <rect x={-1} y={-8} width={11} height={9} rx={2} fill="none" stroke="#00f5a0" strokeWidth={1.6} />
        <path d="M1.5 -8 V-11 a3 3 0 0 1 6 0 V-8" fill="none" stroke="#00f5a0" strokeWidth={1.6} />
      </g>
      <text x={BOX.x + 38} y={BOX.y + 24} fontSize={13} fill="#a9b4b4">
        {counting ? "Counting without opening…" : "Sealed box"}
      </text>
      <text x={BOX.x + BOX.w - 20} y={BOX.y + 24} textAnchor="end" fontSize={12} fill="#5f6b6b">
        {Math.min(stage, 3)} of 3 inside
      </text>
      {PEOPLE.map((p, i) => (
        <HashChip key={p.name} p={p} i={i} filled={stage >= i + 1} scrambling={!reduced && (counting || stage === i + 1)} />
      ))}
    </g>
  );
}

function Result({ show }: { show: boolean }) {
  const cy = 352;
  return (
    <g>
      {/* chute from the box to the result */}
      <path d={`M${W / 2} ${BOX.y + BOX.h} V${cy - 27}`} stroke={show ? "#00f5a0" : "rgba(255,255,255,0.12)"} strokeWidth={2} strokeDasharray="3 5" />
      <AnimatePresence mode="wait">
        {show ? (
          <motion.g
            key="yes"
            initial={{ opacity: 0, y: -18, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
            style={{ transformOrigin: `${W / 2}px ${cy}px` }}
          >
            <rect
              x={W / 2 - 132}
              y={cy - 27}
              width={264}
              height={54}
              rx={27}
              fill="#00f5a0"
              style={{ filter: "drop-shadow(0 10px 28px rgba(0,245,160,0.45))" }}
            />
            <circle cx={W / 2 - 104} cy={cy} r={17} fill="rgba(0,0,0,0.14)" />
            <path
              d={`M${W / 2 - 111} ${cy} L${W / 2 - 106} ${cy + 5} L${W / 2 - 97} ${cy - 5}`}
              fill="none"
              stroke="#04150f"
              strokeWidth={2.6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text x={W / 2 - 78} y={cy - 3} fontSize={19} fontWeight={600} fill="#04150f">
              Approved
            </text>
            <text x={W / 2 - 78} y={cy + 15} fontSize={12.5} fill="rgba(4,21,15,0.72)">
              Northwind Studio gets paid
            </text>
          </motion.g>
        ) : (
          <motion.text
            key="wait"
            x={W / 2}
            y={cy + 5}
            textAnchor="middle"
            fontSize={13}
            fill="#5f6b6b"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            The result will appear here
          </motion.text>
        )}
      </AnimatePresence>
    </g>
  );
}

const FRAME: Record<Look, string> = {
  plain: "border border-white/10 bg-[#0b0e0f]",
  glass: "border border-white/15 bg-[rgba(14,20,22,0.55)] backdrop-blur-2xl backdrop-saturate-150",
  metal: "border border-white/[0.09] bg-[linear-gradient(180deg,#1c2325_0%,#111617_45%,#0b0f10_100%)]",
  stage: "border border-white/[0.07] bg-[radial-gradient(120%_70%_at_50%_0%,#1a2224_0%,#0a0d0e_55%,#050707_100%)]",
  clay: "border border-white/[0.05] bg-[#141a1c]",
};

function Layers({ look }: { look: Look }) {
  if (look === "plain") return null;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {look === "glass" && (
        <>
          <div className="absolute inset-0 bg-[linear-gradient(118deg,rgba(255,255,255,0.16)_0%,rgba(255,255,255,0.03)_28%,transparent_42%)]" />
          <div className="absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-[radial-gradient(closest-side,rgba(0,200,255,0.22),transparent)]" />
          <div className="absolute -right-10 -top-20 h-60 w-60 rounded-full bg-[radial-gradient(closest-side,rgba(0,245,160,0.14),transparent)]" />
          <div className="absolute inset-0 rounded-[28px] shadow-[inset_0_1px_0_rgba(255,255,255,0.35),inset_0_-1px_0_rgba(255,255,255,0.06),inset_1px_0_0_rgba(255,255,255,0.1)]" />
        </>
      )}
      {look === "metal" && (
        <>
          <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.022)_0_1px,transparent_1px_3px)]" />
          <div className="absolute inset-x-0 top-0 h-1/2 bg-[radial-gradient(70%_60%_at_50%_0%,rgba(255,255,255,0.09),transparent)]" />
          <div className="absolute inset-0 rounded-[28px] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),inset_0_-2px_0_rgba(0,0,0,0.6),inset_0_0_0_1px_rgba(255,255,255,0.03)]" />
        </>
      )}
      {look === "stage" && (
        <>
          <div className="absolute inset-x-0 bottom-0 h-[38%] bg-[linear-gradient(180deg,transparent,rgba(0,245,160,0.05)_40%,rgba(0,200,255,0.06))]" />
          <div className="absolute inset-x-[-10%] bottom-[33%] h-px bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.12),transparent)]" />
          <div className="absolute inset-0 shadow-[inset_0_0_120px_rgba(0,0,0,0.85)]" />
        </>
      )}
      {look === "clay" && (
        <>
          <div className="absolute inset-0 rounded-[28px] shadow-[inset_10px_10px_30px_rgba(0,0,0,0.55),inset_-8px_-8px_26px_rgba(255,255,255,0.035)]" />
          <div className="absolute inset-x-0 top-0 h-2/3 bg-[radial-gradient(60%_60%_at_30%_0%,rgba(255,255,255,0.06),transparent)]" />
        </>
      )}
      <div className="grain absolute inset-0 opacity-[0.09] mix-blend-overlay" />
    </div>
  );
}

function SceneDefs() {
  return (
    <defs>
      <radialGradient id="shade-head" cx="0.36" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#fff" stopOpacity="0.38" />
        <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.38" />
      </radialGradient>
      <linearGradient id="shade-body" x1="0.2" y1="0" x2="0.8" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.32" />
        <stop offset="0.4" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.45" />
      </linearGradient>
      <linearGradient id="spot" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#bffcff" stopOpacity="0.16" />
        <stop offset="1" stopColor="#bffcff" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="box-metal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2a3335" />
        <stop offset="0.5" stopColor="#161c1d" />
        <stop offset="1" stopColor="#0d1112" />
      </linearGradient>
      <linearGradient id="box-clay" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#222a2c" />
        <stop offset="1" stopColor="#141a1b" />
      </linearGradient>
      <linearGradient id="box-gloss" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0.1" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
    </defs>
  );
}

export function SealedVoteScene({ look: forced }: { look?: Look }) {
  const { stage, reduced } = useLoop();
  const param = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("look");
  const look: Look = forced ?? (param === "glass" || param === "metal" || param === "stage" || param === "clay" ? param : "plain");
  return (
    <LookCtx.Provider value={look}>
      <div
        role="group"
        aria-label="Ana, Ben and Chen each send a sealed envelope into one box. Each vote becomes a hash that is never opened, and only the result, Approved, comes out."
        className={`relative overflow-hidden rounded-[28px] shadow-[0_40px_120px_-24px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.06)] ${FRAME[look]}`}
      >
        <Layers look={look} />
        <div className="relative px-5 pb-6 pt-6 md:px-8 md:pb-7 md:pt-7">
          <p className="text-center text-[15px] text-text-2">
            Should we pay <span className="text-text-1">Northwind Studio</span>?
          </p>
          <svg viewBox={`0 0 ${W} 384`} className="mt-2 block h-auto w-full overflow-visible" style={{ fontFamily: "inherit" }} aria-hidden>
            <SceneDefs />
            {PEOPLE.map((p, i) => (
              <Character key={p.name} p={p} delay={i * 0.4} state={stage > i + 1 || stage >= LAST ? "sealed" : stage === i + 1 ? "sending" : "waiting"} />
            ))}
            <Box stage={stage} reduced={reduced} />
            {!reduced && PEOPLE.map((p, i) => <AnimatePresence key={p.name}>{stage === i + 1 && <FlyingEnvelope from={p.x} />}</AnimatePresence>)}
            <Result show={stage === LAST} />
          </svg>
          <p className="mx-auto mt-4 max-w-[400px] border-t border-white/[0.07] pt-4 text-center text-[15px] leading-[23px] text-text-2">
            3 people vote. No one sees how the others voted. Only the result comes out.
          </p>
        </div>
      </div>
    </LookCtx.Provider>
  );
}
