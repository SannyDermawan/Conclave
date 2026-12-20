import { motion } from "motion/react";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Cipher } from "../components/Cipher";
import { CouncilTable, type CouncilTableHandle } from "../components/CouncilTable";
import { RenderedVoteScene } from "../components/RenderedVoteScene";
import { Header, LogoMark } from "../components/Header";
import { CheckIcon, EnvelopeIcon, EyeIcon, GitHubIcon, LockIcon } from "../components/icons";
import { LightStream } from "../components/LightStream";
import { SealedCount, SealFlow } from "../components/landing/HowVisuals";
import { Faq } from "../components/landing/Faq";
import { Pricing } from "../components/landing/Pricing";
import { CountUp, EASE, Reveal, Scramble, SectionHead, TypeIn, WordReveal } from "../components/Reveal";
import { EXPLORER, PITCH_URL, PROOF, REPO_URL, THREAD_URL } from "../data/site";
import replay from "../data/replay.bscTestnet.json";
import { randomHandle, shortHex, usePrefersReducedMotion } from "../lib/cipher";

export default function Landing() {
  const tableRef = useRef<CouncilTableHandle>(null);
  return (
    <>
      <LightStream />
      <div className="page-layer">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface-3 focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        <Header />
        <main id="main">
          <Hero onTry={() => tableRef.current?.focusFirstVote()} />
          <Features />
          <WhatLeaks />
          <ProofBento />
          <Try tableRef={tableRef} />
          <Pricing />
          <Faq />
        </main>
        <Footer />
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ Hero */

function Hero({ onTry }: { onTry: () => void }) {
  return (
    <section className="relative overflow-x-clip" aria-labelledby="hero-title">
      <div className="container-x relative grid grid-cols-[minmax(0,1fr)] items-center gap-12 pb-20 pt-10 md:pt-16 lg:min-h-[calc(100svh-84px)] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14 lg:pb-12 lg:pt-4">
        <div className="text-center lg:text-left">
          <Reveal>
            <span className="tag-box">
              <TypeIn text="zama fhevm / bsc testnet" delay={0.3} />
            </span>
          </Reveal>
          <WordReveal
            as="h1"
            id="hero-title"
            className="display mt-7"
            parts={[{ text: "Decide together." }, { text: " ", br: true }, { text: "Vote alone.", serif: true }]}
          />
          <Reveal delay={0.25}>
            <p className="lede mx-auto mt-6 max-w-[420px] lg:mx-0">
              A shared treasury on BNB Chain where amounts and votes stay encrypted. Only the result comes out.
            </p>
          </Reveal>
          <Reveal delay={0.35}>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
              <Link to="/app" className="btn btn-primary">
                Try it live
              </Link>
              <button type="button" className="btn btn-secondary" onClick={onTry}>
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                  <path d="M2 1.2v7.6L8.6 5 2 1.2Z" fill="currentColor" />
                </svg>
                Try the council, 30 seconds
              </button>
            </div>
            <a
              href={PITCH_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex items-center gap-2 text-[13.5px] text-text-2 transition-colors hover:text-text-1"
            >
              <span aria-hidden className="grid size-6 place-items-center rounded-full border border-line-strong text-accent">
                <svg width="8" height="8" viewBox="0 0 10 10">
                  <path d="M2 1.2v7.6L8.6 5 2 1.2Z" fill="currentColor" />
                </svg>
              </span>
              Watch the pitch, 2:32
              <span aria-hidden className="text-text-3">
                ↗
              </span>
            </a>
            <p className="mono mt-4 text-[12px] text-text-3">testnet only / not audited / no real money</p>
          </Reveal>
        </div>

        <HeroWindow />
      </div>
    </section>
  );
}

/** The glass window swings in from a steep angle, then keeps a slow tilt of its own. */
function HeroWindow() {
  const reduced = usePrefersReducedMotion();
  return (
    <div className="flow-stage relative min-w-0">
      <motion.div
        style={{ transformStyle: "preserve-3d" }}
        initial={
          reduced
            ? false
            : {
                opacity: 0,
                rotateY: -34,
                rotateX: 16,
                x: 120,
                z: -260,
                filter: "blur(24px)",
              }
        }
        animate={{
          opacity: 1,
          rotateY: 0,
          rotateX: 0,
          x: 0,
          z: 0,
          filter: "blur(0px)",
        }}
        transition={{ duration: 2.2, ease: EASE, delay: 0.25 }}
      >
        <RenderedVoteScene />
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ Feature rows */

function FeatureRow({ n, title, body, card, flip = false }: { n: string; title: string; body: string; card: React.ReactNode; flip?: boolean }) {
  return (
    <div className="grid items-center gap-10 border-b border-line py-16 text-center last:border-b-0 md:py-24 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-20 lg:text-left">
      <Reveal className={flip ? "lg:order-2" : ""}>
        <Scramble text={n} className="mono block text-[12px] text-accent" />
        <h3 className="mt-3 text-[24px] leading-[30px] tracking-[-0.6px] font-medium md:text-[28px] md:leading-[34px]">{title}</h3>
        <p className="mx-auto mt-3 max-w-[400px] text-[16px] leading-[25px] text-text-2 lg:mx-0">{body}</p>
      </Reveal>
      <Reveal delay={0.1} className={flip ? "lg:order-1" : ""}>
        {card}
      </Reveal>
    </div>
  );
}

function VoteCard() {
  const [view, setView] = useState<"public" | "signer">("public");
  const [handles] = useState(() => [randomHandle(), randomHandle(), randomHandle(), randomHandle()]);
  const signer = view === "signer";
  const votes = ["Ana", "Ben", "Chen"];
  return (
    <div className="card overflow-hidden text-left">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5 md:px-6">
        <p className="text-[14px] text-text-1">#treasury-council</p>
        <div role="radiogroup" aria-label="Whose view" className="inline-flex rounded-full border border-line-strong p-0.5">
          {(["public", "signer"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={`mono h-8 rounded-full px-3.5 text-[12px] transition-colors duration-150 ${
                view === v ? "bg-white/[0.1] text-text-1" : "text-text-2 hover:text-text-1"
              }`}
            >
              {v === "public" ? "public view" : "ana's view"}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-4 p-5 md:p-6" aria-live="polite">
        <div className="flex gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.08] text-[12px]">A</span>
          <div className="min-w-0">
            <p className="text-[13px] text-text-1">
              Ana <span className="mono text-[11.5px] text-text-3">proposed</span>
            </p>
            <p className="mt-1 text-[14px] leading-[21px] text-text-2">
              Pay Northwind Studio{" "}
              {signer ? <span className="mono text-text-1">12,500 cUSDC</span> : <Cipher seed={handles[0]} length={10} className="text-[12px]" />} for the brand
              refresh.
            </p>
          </div>
        </div>
        <ul className="space-y-2">
          {votes.map((n, i) => (
            <li key={n} className="flex items-center justify-between gap-3 rounded-[12px] border border-line bg-white/[0.02] px-3.5 py-2.5">
              <span className="flex items-center gap-2 text-[13px] text-text-1">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white/[0.08] text-[11px]">{n[0]}</span>
                {n} voted
              </span>
              {signer && i === 0 ? (
                <span className="flex items-center gap-1.5 text-[13px] text-text-1">
                  <CheckIcon width={14} height={14} className="text-accent" /> you approved
                </span>
              ) : (
                <span className="flex items-center gap-2 text-[12px] text-text-2">
                  <EnvelopeIcon width={14} height={14} />
                  <Cipher seed={handles[i + 1]} length={8} className="text-[11.5px]" />
                </span>
              )}
            </li>
          ))}
        </ul>
        <p className="mono text-[12px] text-text-3">{signer ? "you can open your own vote, never anyone else's" : "anyone sees who voted, nobody sees how"}</p>
      </div>
    </div>
  );
}

function Features() {
  return (
    <section id="how-it-works" className="scroll-mt-24 border-b border-line pt-16 md:pt-20" aria-labelledby="how-title">
      <div className="container-x">
        <SectionHead
          tag="how it works"
          id="how-title"
          parts={[{ text: "Most of a vote is " }, { text: "pressure", serif: true }, { text: "." }]}
          body="When every ballot is public, people vote with the loudest signer instead of their own judgement. Conclave keeps the amount and each vote sealed, so the only thing anyone reads is the outcome."
        />
        <FeatureRow
          n="01"
          title="Seal the amount"
          body="A signer types the payment and the browser encrypts it before anything is sent. The chain keeps a handle, never the number."
          card={<SealFlow />}
        />
        <FeatureRow
          n="02"
          title="Votes nobody can read"
          body="Each signer casts Approve or Reject as an encrypted bit. Everyone can see that you voted. Nobody, other signers included, can see how."
          card={<VoteCard />}
          flip
        />
        <FeatureRow
          n="03"
          title="One bit comes out"
          body="When everyone has voted or the deadline passes, the contract adds the votes and checks the threshold on ciphertext. Zama's key network opens only the yes or no, with a proof the contract verifies. If it passed, the sealed amount is paid."
          card={<SealedCount />}
        />
      </div>
    </section>
  );
}

const SEALED = ["amount", "votes", "count", "balance"];

function HubDiagram() {
  const reduced = usePrefersReducedMotion();
  const pts = [
    { x: 70, y: 60 },
    { x: 370, y: 60 },
    { x: 40, y: 170 },
    { x: 400, y: 170 },
  ];
  return (
    <svg viewBox="0 0 440 230" className="w-full" role="img" aria-label="Amount, votes, count and balance are all held as ciphertext by the council contract.">
      {pts.map((p, i) => (
        <g key={i}>
          <line x1={p.x} y1={p.y} x2={220} y2={115} stroke="rgba(255,255,255,0.18)" strokeDasharray="2 5" />
          {!reduced && (
            <motion.circle
              r="2.5"
              fill="var(--color-accent)"
              initial={{ cx: p.x, cy: p.y, opacity: 0 }}
              animate={{ cx: [p.x, 220], cy: [p.y, 115], opacity: [0, 1, 0] }}
              transition={{
                duration: 2.2,
                repeat: Infinity,
                delay: i * 0.55,
                ease: "easeInOut",
              }}
            />
          )}
        </g>
      ))}
      <defs>
        <radialGradient id="hub-glow">
          <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0.25" />
          <stop offset="1" stopColor="var(--color-accent)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hub-tile" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="var(--color-accent-2)" />
          <stop offset="1" stopColor="var(--color-accent)" />
        </linearGradient>
      </defs>
      <circle cx="220" cy="115" r="90" fill="url(#hub-glow)" />
      <rect x="186" y="81" width="68" height="68" rx="18" fill="url(#hub-tile)" />
      <path d="M232 101.5A15 15 0 1 0 232 128.5" transform="translate(-4 0)" fill="none" stroke="#000" strokeWidth="5" strokeLinecap="round" />
      <circle cx="223" cy="115" r="5" fill="#000" />
      {pts.map((p, i) => (
        <g key={SEALED[i]}>
          <circle cx={p.x} cy={p.y} r="17" fill="#0b0c0c" stroke="rgba(255,255,255,0.2)" />
          <path d={`M${p.x - 4.5} ${p.y - 1}v-2.2a4.5 4.5 0 0 1 9 0v2.2`} fill="none" stroke="var(--color-text-1)" strokeWidth="1.4" />
          <rect x={p.x - 6} y={p.y - 1} width="12" height="8" rx="2" fill="none" stroke="var(--color-text-1)" strokeWidth="1.4" />
          <text x={p.x} y={p.y + 34} textAnchor="middle" fontSize="11.5" className="mono" fill="var(--color-text-2)">
            {SEALED[i]}
          </text>
        </g>
      ))}
    </svg>
  );
}

const PUBLIC_ROWS = [
  { k: "recipient, memo", v: "who gets paid and why" },
  { k: "voters, times", v: "who voted and when" },
  { k: "deadline, rule", v: "for example 2 of 3" },
  { k: "result", v: "passed or not" },
  { k: "payout", v: "that a transfer happened" },
  { k: "deposits", v: "amounts wrapped from USDC" },
];

function WhatLeaks() {
  return (
    <section id="what-leaks" className="section-pad scroll-mt-16 border-b border-line" aria-labelledby="leaks-title">
      <div className="container-x">
        <SectionHead
          tag="what leaks"
          id="leaks-title"
          parts={[{ text: "Honest", serif: true }, { text: " about what leaks." }]}
          body="Privacy claims are only useful when they are exact. This is the full list of what stays sealed and what anyone can read on BscScan."
        />
        <div className="mt-12 grid gap-4 md:mt-16 lg:grid-cols-2">
          <Reveal className="card flex flex-col p-6 md:p-8">
            <h3 className="flex items-center gap-2 text-[22px] tracking-[-0.5px] font-medium">
              <LockIcon /> Sealed, start to finish
            </h3>
            <p className="mt-3 max-w-[460px] text-[15px] leading-[23px] text-text-2">
              The amount, each vote, the count and the balance are stored as ciphertext. Signers can open the amount, the balance and their own vote. Nobody can
              open the count.
            </p>
            <div className="mt-6 flex-1">
              <HubDiagram />
            </div>
            <p className="mono mt-4 text-[12px] text-text-3">the recipient learns the amount once paid</p>
          </Reveal>
          <Reveal delay={0.08} className="card flex flex-col p-6 md:p-8">
            <h3 className="flex items-center gap-2 text-[22px] tracking-[-0.5px] font-medium">
              <EyeIcon /> Public, by design
            </h3>
            <p className="mt-3 max-w-[460px] text-[15px] leading-[23px] text-text-2">
              A council has to be auditable, so these facts are plain on chain. None of them says how anyone voted.
            </p>
            <ul className="mt-6 flex-1 divide-y divide-line">
              {PUBLIC_ROWS.map((r) => (
                <li key={r.k} className="grid grid-cols-[1fr_auto] items-center gap-4 py-3.5">
                  <span>
                    <span className="mono block text-[12.5px] text-text-1">{r.k}</span>
                    <span className="block text-[13px] text-text-3">{r.v}</span>
                  </span>
                  <span className="mono text-[11.5px] text-text-2">public</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-[13px] leading-[20px] text-text-3">
              Edge cases: with an all-signers rule, a pass shows everyone approved. With a one-signer rule, a rejection shows nobody did.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Proof bento */

const GROUPS: { label: string; from: number; to: number }[] = [
  { label: "setup", from: 0, to: 2 },
  { label: "#1", from: 2, to: 8 },
  { label: "#2", from: 8, to: 13 },
];

function RunGrid() {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? 7;
  return (
    <div>
      <div className="space-y-2.5">
        {GROUPS.map((g) => (
          <div key={g.label} className="grid grid-cols-[40px_1fr] items-center gap-2.5 sm:grid-cols-[48px_1fr] sm:gap-3">
            <span className="mono text-[11.5px] text-text-3">{g.label}</span>
            <ul className="flex flex-wrap gap-1.5">
              {replay.txs.slice(g.from, g.to).map((t, j) => {
                const i = g.from + j;
                const key = t.step.startsWith("finalize");
                const passed = t.step.includes("passed");
                return (
                  <li key={t.hash}>
                    <a
                      href={`${EXPLORER}/tx/${t.hash}`}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${t.step}, on BscScan`}
                      onMouseEnter={() => setHover(i)}
                      onFocus={() => setHover(i)}
                      onMouseLeave={() => setHover(null)}
                      onBlur={() => setHover(null)}
                      className={`block h-7 w-8 rounded-[6px] border sm:w-10 transition-[background-color,border-color] duration-150 md:w-12 ${
                        passed
                          ? "border-transparent bg-gradient-to-br from-accent-2 to-accent"
                          : key
                          ? "border-white/25 bg-white/[0.16]"
                          : hover === i
                          ? "border-white/30 bg-white/[0.14]"
                          : "border-line bg-white/[0.06]"
                      }`}
                    />
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <p className="mono mt-5 truncate text-[12px] text-text-2" aria-live="polite">
        <span className="text-text-1">{replay.txs[shown].step}</span> · {shortHex(replay.txs[shown].hash, 8, 6)}
      </p>
    </div>
  );
}

function Ring({ value, total }: { value: number; total: number }) {
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid h-[132px] w-[132px] place-items-center">
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden>
        <defs>
          <linearGradient id="ring-accent" x1="0" x2="1">
            <stop offset="0" stopColor="var(--color-accent-2)" />
            <stop offset="1" stopColor="var(--color-accent)" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
        <motion.circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="url(#ring-accent)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          whileInView={{ strokeDashoffset: c * (1 - value / total) }}
          viewport={{ once: true }}
          transition={{ duration: 1.2, ease: EASE }}
        />
      </svg>
      <span className="text-[30px] tracking-[-1px] font-medium">
        <CountUp to={value} />
        <span className="text-text-3">/{total}</span>
      </span>
    </div>
  );
}

function ProofBento() {
  const tests = PROOF.contractTests;
  return (
    <section id="proof" className="section-pad scroll-mt-16 border-b border-line" aria-labelledby="proof-title">
      <div className="container-x">
        <SectionHead
          tag="proof"
          id="proof-title"
          parts={[{ text: "Numbers we can " }, { text: "link to", serif: true }, { text: "." }]}
          body="Every figure here comes from the demo council on BSC testnet or from the contract test suite. Open any of them."
        />
        <div className="mt-12 grid gap-4 md:mt-16 lg:grid-cols-3">
          <Reveal className="card p-6 md:p-7 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="eyebrow">the demo run, transaction by transaction</p>
              <span className="mono inline-flex h-7 items-center gap-2 rounded-[8px] border border-accent/50 px-2.5 text-[11.5px] text-text-1">
                <span className="status-dot" aria-hidden /> <CountUp to={replay.txs.length} /> transactions
              </span>
            </div>
            <div className="mt-6">
              <RunGrid />
            </div>
          </Reveal>
          <Reveal delay={0.06} className="card flex flex-col items-center justify-between gap-4 p-6 md:p-7">
            <p className="eyebrow self-start">contract tests</p>
            <Ring value={tests.passing} total={tests.passing + tests.failing} />
            <p className="self-start text-[13px] leading-[20px] text-text-2">
              {tests.passing} passing, {tests.failing} failing on the latest commit.{" "}
              <a href={`${REPO_URL}/blob/claude/project-thread-kivlyw/contracts/test/Conclave.ts`} target="_blank" rel="noreferrer" className="link-quiet">
                Read the tests
              </a>
            </p>
          </Reveal>
          <Reveal delay={0.04} className="card p-6 md:p-7">
            <p className="eyebrow">signers</p>
            <div className="mt-5 flex -space-x-2" aria-hidden>
              {["A", "B", "C"].map((l) => (
                <span key={l} className="grid h-10 w-10 place-items-center rounded-full border-2 border-black bg-surface-3 text-[13px]">
                  {l}
                </span>
              ))}
            </div>
            <p className="mt-5 text-[22px] tracking-[-0.5px] font-medium">
              <span className="text-gradient">2 of 3</span> must approve
            </p>
            <p className="mt-1 text-[13px] text-text-2">Ana, Ben and Chen. Fixed when the council was created.</p>
          </Reveal>
          <Reveal delay={0.08} className="card p-6 md:p-7">
            <p className="eyebrow">outcomes</p>
            <ul className="mt-5 space-y-3">
              {replay.proposals.map((p) => {
                const tx = p.result === "passed" ? PROOF.passedProposalTx : PROOF.rejectedProposalTx;
                return (
                  <li key={p.id} className="flex items-center justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] text-text-1">
                        #{p.id} {p.memo}
                      </span>
                      <a href={`${EXPLORER}/tx/${tx}`} target="_blank" rel="noreferrer" className="mono link-quiet text-[11.5px] text-text-3">
                        {shortHex(tx, 8, 6)}
                      </a>
                    </span>
                    <span
                      className={`mono shrink-0 rounded-full px-2.5 py-1 text-[11.5px] ${
                        p.result === "passed" ? "bg-accent text-on-accent" : "border border-line-strong text-text-2"
                      }`}
                    >
                      {p.result}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Reveal>
          <Reveal delay={0.12} className="card relative overflow-hidden p-6 md:p-7">
            <div
              className="dot-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:radial-gradient(70%_70%_at_70%_40%,#000,transparent)]"
              aria-hidden
            />
            <div className="relative">
              <p className="eyebrow">where it ran</p>
              <p className="mt-5 text-[22px] tracking-[-0.5px] font-medium">BSC testnet</p>
              <p className="mono text-[12px] text-text-3">chain 97</p>
              <dl className="mt-5 space-y-1.5 text-[13px]">
                <div className="flex justify-between gap-3">
                  <dt className="text-text-2">factory</dt>
                  <dd>
                    <a
                      href={`${EXPLORER}/address/${PROOF.factoryAddress}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mono link-quiet text-[12px] text-text-1"
                    >
                      {shortHex(PROOF.factoryAddress)}
                    </a>
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-text-2">demo council</dt>
                  <dd>
                    <a
                      href={`${EXPLORER}/address/${PROOF.councilAddress}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mono link-quiet text-[12px] text-text-1"
                    >
                      {shortHex(PROOF.councilAddress)}
                    </a>
                  </dd>
                </div>
              </dl>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Who it is for */

const MODES = [
  {
    id: "live",
    to: "/app",
    name: "Councils, live",
    where: "start here",
    points: ["Your wallet on BSC testnet", "A test council in one click", "You sign 3 times, test tokens only"],
    cta: "Open the app",
    main: true,
  },
  {
    id: "replay",
    to: "/app?mode=replay",
    name: "Recorded run",
    where: "no wallet",
    points: ["The real BSC testnet run", `${replay.txs.length} transactions, each linked`, "Switch public and signer views"],
    cta: "Watch the recording",
  },
  {
    id: "preview",
    to: "/app?mode=preview",
    name: "Sandbox",
    where: "no wallet",
    points: ["Runs in your browser", "Encryption is simulated", "Nothing goes on chain"],
    cta: "Open the sandbox",
  },
];

function Try({ tableRef }: { tableRef: React.RefObject<CouncilTableHandle | null> }) {
  return (
    <section id="try" className="section-pad scroll-mt-16" aria-labelledby="try-title">
      <div className="container-x">
        <SectionHead
          tag="try it"
          id="try-title"
          parts={[{ text: "Cast the votes " }, { text: "yourself", serif: true }, { text: "." }]}
          body="This council runs in the page, simulated. Vote for Ana, Ben and Chen, then count. To do it for real on BSC testnet, open the app with your wallet."
        />
        <Reveal className="mt-12 md:mt-16">
          <CouncilTable ref={tableRef} />
        </Reveal>

        <ul className="mt-6 grid gap-4 md:grid-cols-3">
          {MODES.map((m, i) => (
            <Reveal as="li" key={m.id} delay={i * 0.06} className={`card flex flex-col p-6 md:p-7 ${m.main ? "border-white/20 bg-white/[0.06]" : ""}`}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[20px] tracking-[-0.4px] font-medium">{m.name}</p>
                <span className={`mono text-[12px] ${m.main ? "text-accent" : "text-text-3"}`}>{m.where}</span>
              </div>
              <ul className="mt-5 flex-1 space-y-2.5">
                {m.points.map((p) => (
                  <li key={p} className="flex items-center gap-2.5 text-[14px] text-text-2">
                    <CheckIcon width={14} height={14} className={m.main ? "text-accent" : "text-text-3"} />
                    {p}
                  </li>
                ))}
              </ul>
              <Link to={m.to} className={`btn mt-7 w-full ${m.main ? "btn-primary" : "btn-secondary"}`}>
                {m.cta}
              </Link>
            </Reveal>
          ))}
        </ul>

        <Reveal className="card mt-4 grid gap-4 p-6 md:grid-cols-[200px_1fr] md:p-7">
          <p className="eyebrow pt-0.5">limitations</p>
          <ul className="grid gap-x-8 gap-y-2 text-[14px] leading-[21px] text-text-2 md:grid-cols-2">
            <li>Testnet only. Not audited. No real money.</li>
            <li>Signers and threshold are fixed when a council is created.</li>
            <li>One token per council: Zama's cUSDC mock on BSC testnet.</li>
            <li>A passed payment larger than the balance moves zero instead of failing.</li>
            <li>Counting opens only when every signer has voted or the deadline has passed.</li>
            <li>Nothing pays out before the result is finalized on chain.</li>
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ Footer */

const FOOTER_COLS: { h: string; l: { t: string; to?: string; href?: string; ext?: boolean }[] }[] = [
  {
    h: "Product",
    l: [
      { to: "/app", t: "Open the app" },
      { to: "/app?mode=replay", t: "Watch a recorded run" },
      { to: "/app?mode=preview", t: "Sandbox, no wallet" },
    ],
  },
  {
    h: "Learn",
    l: [
      { href: "#how-it-works", t: "How it works" },
      { href: "#what-leaks", t: "What stays private" },
      { href: "#proof", t: "Proof" },
      { href: "#pricing", t: "Pricing, coming soon" },
      { href: "#faq", t: "FAQ" },
      { href: PITCH_URL, t: "Pitch video", ext: true },
      { href: THREAD_URL, t: "Read the thread", ext: true },
    ],
  },
  {
    h: "On chain",
    l: [
      { href: `${EXPLORER}/address/${PROOF.factoryAddress}`, t: "Factory contract", ext: true },
      { href: `${EXPLORER}/address/${PROOF.councilAddress}`, t: "Demo council", ext: true },
      { href: REPO_URL, t: "Source code", ext: true },
    ],
  },
];

function Footer() {
  return (
    <footer className="relative border-t border-line bg-black/40">
      <div className="container-x py-14 md:py-16">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-20">
          <div>
            <Link to="/" className="flex w-fit items-center gap-2.5 text-[17px] font-medium" aria-label="Conclave home">
              <LogoMark size={28} /> Conclave
            </Link>
            <p className="mt-5 max-w-[340px] text-[15px] leading-[23px] text-text-2">
              A confidential multisig on BNB Chain. Signers decide together, each vote stays sealed, and only the result is public.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {["BSC testnet", "Zama FHEVM", "ERC-7984"].map((b) => (
                <span key={b} className="rounded-full border border-line-strong px-3 py-1 text-[12px] text-text-2">
                  {b}
                </span>
              ))}
            </div>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-7 inline-flex items-center gap-2 rounded-full border border-line-strong px-4 py-2 text-[13px] text-text-1 transition-colors hover:border-white/30 hover:bg-white/[0.04]"
            >
              <GitHubIcon width={15} height={15} /> View on GitHub
            </a>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3">
            {FOOTER_COLS.map((col) => (
              <div key={col.h}>
                <p className="text-[13px] font-medium text-text-1">{col.h}</p>
                <ul className="mt-4 space-y-3 text-[14px]">
                  {col.l.map((x) => (
                    <li key={x.t}>
                      {x.to ? (
                        <Link to={x.to} className="text-text-2 transition-colors hover:text-text-1">
                          {x.t}
                        </Link>
                      ) : (
                        <a
                          href={x.href}
                          {...(x.ext ? { target: "_blank", rel: "noreferrer" } : {})}
                          className="inline-flex items-center gap-1.5 text-text-2 transition-colors hover:text-text-1"
                        >
                          {x.t}
                          {x.ext && (
                            <span aria-hidden className="text-text-3">
                              ↗
                            </span>
                          )}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-line pt-6 text-[13px] text-text-3 md:flex-row md:items-center md:justify-between">
          <p>© 2026 Conclave. Built for the BNB Privacy Hackathon, Zama track.</p>
          <p className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span className="flex items-center gap-2">
              <span className="status-dot" aria-hidden /> {PROOF.contractTests.passing} contract tests passing
            </span>
            <span>Testnet only. Not audited. No real money.</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
