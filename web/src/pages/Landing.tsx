import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Cipher } from "../components/Cipher";
import { CouncilTable, type CouncilTableHandle } from "../components/CouncilTable";
import { Header, Wordmark } from "../components/Header";
import { ArrowRightIcon, CheckIcon, EyeIcon, GitHubIcon, LockIcon } from "../components/icons";
import { randomHandle, shortHex, usePrefersReducedMotion } from "../lib/cipher";
import { EXPLORER, PROOF, REPO_URL } from "../data/site";

const EASE = [0.23, 1, 0.32, 1] as const;

function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const reduced = usePrefersReducedMotion();
  if (reduced) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.6, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}

function SectionTitle({ lead, rest, id }: { lead: string; rest: string; id?: string }) {
  return (
    <h2 id={id} className="h2 max-w-[720px]">
      <span className="text-text-1">{lead}</span> <span className="text-text-2">{rest}</span>
    </h2>
  );
}

export default function Landing() {
  const tableRef = useRef<CouncilTableHandle>(null);
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface-3 focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Header />
      <main id="main">
        {/* Hero */}
        <section className="container-x pb-20 pt-10 md:pb-32 md:pt-20" aria-labelledby="hero-title">
          <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-5 lg:pt-24">
              <h1 id="hero-title" className="h1">
                <span className="text-text-1">Decide together.</span>
                <br />
                <span className="text-text-2">Vote alone.</span>
              </h1>
              <p className="lede mt-6 max-w-[440px]">
                A shared treasury on BNB Chain. Amounts sealed. Votes sealed. Only the result comes out.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button type="button" className="btn btn-primary" onClick={() => tableRef.current?.focusFirstVote()}>
                  Try the council
                </button>
                <Link to="/app" className="btn btn-ghost">
                  Open app <ArrowRightIcon />
                </Link>
              </div>
              <p className="mt-6 max-w-[440px] text-[13px] leading-[20px] text-text-3">
                The council here is a simulated Preview. The contracts run on BSC testnet, and the app replays a real run.
              </p>
            </div>
            <div className="lg:col-span-7" id="council">
              <p className="chip mb-3 w-fit">Preview · simulated, nothing on-chain</p>
              <CouncilTable ref={tableRef} />
            </div>
          </div>
        </section>

        <TwoViews />
        <HowItWorks />
        <WhySecret />
        <WhatLeaks />
        <Proof />
        <Closing />
      </main>
      <Footer />
    </>
  );
}

/* ------------------------------------------------------------------ */

function TwoViews() {
  const [view, setView] = useState<"public" | "signer">("public");
  const [handles] = useState(() => ({ amount: randomHandle(), balance: randomHandle(), vote: randomHandle() }));
  const signer = view === "signer";
  const rows: { label: string; pub: React.ReactNode; sig: React.ReactNode }[] = [
    { label: "Recipient", pub: <span className="mono">0x8F3a…9a91</span>, sig: <span className="mono">0x8F3a…9a91</span> },
    {
      label: "Amount",
      pub: <Cipher seed={handles.amount} length={14} />,
      sig: <span className="mono text-text-1">12,500 cUSDC</span>,
    },
    {
      label: "Your vote",
      pub: <span className="text-text-2">Ana voted</span>,
      sig: (
        <span className="flex items-center gap-1.5 text-text-1">
          <CheckIcon /> You approved
        </span>
      ),
    },
    {
      label: "Treasury balance",
      pub: <Cipher seed={handles.balance} length={14} />,
      sig: <span className="mono text-text-1">48,200 cUSDC</span>,
    },
    { label: "Approve count", pub: <span className="text-text-2">Never revealed</span>, sig: <span className="text-text-2">Never revealed</span> },
    {
      label: "Result",
      pub: <span className="text-text-1">Approved</span>,
      sig: <span className="text-text-1">Approved</span>,
    },
  ];
  return (
    <section className="section-pad border-t border-line" aria-labelledby="views-title">
      <div className="container-x grid gap-12 lg:grid-cols-12">
        <Reveal className="lg:col-span-5">
          <SectionTitle id="views-title" lead="Two views of one proposal." rest="Switch to see what each side can read." />
          <p className="mt-5 max-w-[440px] text-[16px] leading-[24px] text-text-2">
            Anyone can see that a payment was proposed, who voted and whether it passed. Only signers can open the amount,
            their own vote and the balance. Nobody, not even a signer, can see the count.
          </p>
        </Reveal>
        <Reveal className="lg:col-span-7" delay={0.05}>
          <div className="panel p-5 md:p-8">
            <div role="radiogroup" aria-label="Viewer" className="inline-flex rounded-[12px] border border-line-strong p-1">
              {(["public", "signer"] as const).map((v) => (
                <button
                  key={v}
                  role="radio"
                  aria-checked={view === v}
                  onClick={() => setView(v)}
                  className={`h-10 rounded-[9px] px-4 text-[14px] font-medium transition-colors duration-150 ${
                    view === v ? "bg-surface-3 text-text-1" : "text-text-2 hover:text-text-1"
                  }`}
                >
                  {v === "public" ? "Public" : "Signer (Ana)"}
                </button>
              ))}
            </div>
            <dl className="mt-6 divide-y divide-line" aria-live="polite">
              {rows.map((r) => (
                <div key={r.label} className="grid min-h-[52px] grid-cols-[140px_1fr] items-center gap-4 py-3 text-[15px] md:grid-cols-[180px_1fr]">
                  <dt className="text-text-2">{r.label}</dt>
                  <dd className="min-w-0 truncate">{signer ? r.sig : r.pub}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const STEPS = [
  {
    title: "Seal the amount",
    body: "A signer encrypts the payment amount in the browser before it is sent. The chain stores a handle, not a number.",
  },
  {
    title: "Seal the votes",
    body: "Each signer casts Approve or Reject as an encrypted bit. Everyone sees that you voted, nobody sees how.",
  },
  {
    title: "Count in the dark",
    body: "Once everyone has voted, or the deadline passes, the contract adds the encrypted votes and compares the total with the threshold, all on ciphertext.",
  },
  {
    title: "Reveal one bit",
    body: "Only the yes or no answer is marked public. Zama's key network decrypts it and signs a proof the contract checks.",
  },
  {
    title: "Pay privately",
    body: "If it passed, the treasury sends the sealed amount as a confidential token transfer. The amount stays hidden.",
  },
];

function HowItWorks() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <section id="how-it-works" className="section-pad border-t border-line" aria-labelledby="how-title">
      <div className="container-x">
        <Reveal>
          <SectionTitle id="how-title" lead="How it works." rest="Five steps, and only one bit ever leaves the dark." />
        </Reveal>
        <div className="mt-12 grid gap-10 lg:grid-cols-12">
          <ol className="lg:col-span-6">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                data-index={i}
                className={`border-l py-6 pl-6 transition-colors duration-200 lg:min-h-[38vh] ${
                  active === i ? "border-text-1" : "border-line"
                }`}
              >
                <p className="mono text-[12px] text-text-3">0{i + 1}</p>
                <h3 className={`mt-2 text-[22px] leading-[28px] tracking-[-0.5px] font-medium ${active === i ? "text-text-1" : "text-text-2"}`}>
                  {s.title}
                </h3>
                <p className="mt-2 max-w-[440px] text-[16px] leading-[24px] text-text-2">{s.body}</p>
              </li>
            ))}
          </ol>
          <div className="hidden lg:col-span-6 lg:block">
            <div className="sticky top-28">
              <StepPanel index={active} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function StepPanel({ index }: { index: number }) {
  const [h] = useState(() => Array.from({ length: 6 }, randomHandle));
  const lines: { k: string; v: React.ReactNode }[][] = [
    [
      { k: "you type", v: <span className="mono text-text-1">12,500 cUSDC</span> },
      { k: "chain stores", v: <Cipher seed={h[0]} length={20} /> },
    ],
    [
      { k: "Ana", v: <Cipher seed={h[1]} length={20} /> },
      { k: "Ben", v: <Cipher seed={h[2]} length={20} /> },
      { k: "Chen", v: <Cipher seed={h[3]} length={20} /> },
    ],
    [
      { k: "tally", v: <Cipher seed={h[4]} length={20} /> },
      { k: "tally ≥ 2", v: <Cipher seed={h[5]} length={20} /> },
    ],
    [
      { k: "public bit", v: <span className="text-text-1">passed = true</span> },
      { k: "proof", v: <span className="text-text-2">KMS signature checked on chain</span> },
    ],
    [
      { k: "transfer", v: <span className="text-text-2">to 0x8F3a…9a91</span> },
      { k: "amount", v: <Cipher seed={h[0]} length={20} /> },
    ],
  ];
  return (
    <div className="panel p-8" aria-hidden>
      <p className="text-[13px] text-text-2">
        Step {index + 1} of 5 · {STEPS[index].title}
      </p>
      <motion.dl
        key={index}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: EASE }}
        className="mt-6 divide-y divide-line"
      >
        {lines[index].map((l) => (
          <div key={l.k} className="grid grid-cols-[120px_1fr] items-center gap-4 py-4 text-[15px]">
            <dt className="text-text-2">{l.k}</dt>
            <dd className="min-w-0 truncate">{l.v}</dd>
          </div>
        ))}
      </motion.dl>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function WhySecret() {
  const cases = [
    { who: "A DAO council", line: "Delegates stop voting with the loudest whale, because nobody can check how they voted." },
    { who: "A startup finance team", line: "The junior signer can reject the founder's payment without a hard conversation afterwards." },
    { who: "A family office", line: "Siblings decide on a payout without the vote turning into a family argument." },
  ];
  return (
    <section className="section-pad border-t border-line" aria-labelledby="why-title">
      <div className="container-x">
        <Reveal>
          <SectionTitle id="why-title" lead="Why secret votes." rest="Open ballots push people to follow, not to judge." />
        </Reveal>
        <ul className="mt-12 grid gap-3 md:grid-cols-3">
          {cases.map((c, i) => (
            <Reveal key={c.who} delay={i * 0.05}>
              <li className="card h-full p-6">
                <p className="text-[20px] leading-[26px] tracking-[-0.5px] font-medium">{c.who}</p>
                <p className="mt-3 text-[15px] leading-[23px] text-text-2">{c.line}</p>
              </li>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function WhatLeaks() {
  const sealed = [
    "Payment amount",
    "Each signer's Approve or Reject",
    "The Approve count, even after the vote",
    "Treasury balance",
    "Amount actually paid",
  ];
  const pub = [
    "That a proposal exists, its recipient and memo",
    "Who proposed it and who voted, and when",
    "The deadline and the threshold rule",
    "The final result: passed or not",
    "That a payment went to the recipient",
    "Deposit amounts when cUSDC is wrapped from USDC",
  ];
  return (
    <section id="what-leaks" className="section-pad border-t border-line" aria-labelledby="leaks-title">
      <div className="container-x">
        <Reveal>
          <SectionTitle id="leaks-title" lead="What leaks." rest="An honest list of what stays sealed and what is public." />
        </Reveal>
        <div className="mt-12 grid gap-3 md:grid-cols-2">
          <Reveal>
            <div className="card h-full p-6 md:p-8">
              <p className="flex items-center gap-2 text-[15px] font-medium">
                <LockIcon /> Sealed
              </p>
              <ul className="mt-4 divide-y divide-line">
                {sealed.map((s) => (
                  <li key={s} className="py-3 text-[15px] leading-[22px] text-text-1">
                    {s}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[13px] leading-[20px] text-text-2">
                Signers can decrypt the amount, the balance and their own vote. The recipient learns the amount once paid.
              </p>
            </div>
          </Reveal>
          <Reveal delay={0.05}>
            <div className="card h-full p-6 md:p-8">
              <p className="flex items-center gap-2 text-[15px] font-medium">
                <EyeIcon /> Public
              </p>
              <ul className="mt-4 divide-y divide-line">
                {pub.map((s) => (
                  <li key={s} className="py-3 text-[15px] leading-[22px] text-text-1">
                    {s}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[13px] leading-[20px] text-text-2">
                When the rule is all signers, a pass shows that everyone approved. When the rule is one signer, a rejection shows that nobody did.
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function Proof() {
  const items: { k: string; v: React.ReactNode }[] = [
    { k: "Contract tests", v: `${PROOF.contractTests.passing} passing, ${PROOF.contractTests.failing} failing` },
    { k: "Network", v: PROOF.network },
  ];
  if (PROOF.factoryAddress)
    items.push({
      k: "Factory",
      v: (
        <a className="mono underline decoration-line-strong underline-offset-4 hover:decoration-text-1" href={`${EXPLORER}/address/${PROOF.factoryAddress}`} target="_blank" rel="noreferrer">
          {shortHex(PROOF.factoryAddress)}
        </a>
      ),
    });
  if (PROOF.councilAddress)
    items.push({
      k: "Demo council",
      v: (
        <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <a className="mono underline decoration-line-strong underline-offset-4 hover:decoration-text-1" href={`${EXPLORER}/address/${PROOF.councilAddress}`} target="_blank" rel="noreferrer">
            {shortHex(PROOF.councilAddress)}
          </a>
          <Link to="/app" className="text-text-2 underline decoration-line-strong underline-offset-4 hover:text-text-1 hover:decoration-text-1">
            Replay every transaction
          </Link>
        </span>
      ),
    });
  for (const [k, tx] of [
    ["Passed proposal", PROOF.passedProposalTx],
    ["Rejected proposal", PROOF.rejectedProposalTx],
  ] as const) {
    if (tx)
      items.push({
        k,
        v: (
          <a className="mono underline decoration-line-strong underline-offset-4 hover:decoration-text-1" href={`${EXPLORER}/tx/${tx}`} target="_blank" rel="noreferrer">
            {shortHex(tx, 8, 6)}
          </a>
        ),
      });
  }
  items.push({
    k: "Source",
    v: (
      <a className="underline decoration-line-strong underline-offset-4 hover:decoration-text-1" href={REPO_URL} target="_blank" rel="noreferrer">
        github.com/SannyDermawan/Conclave
      </a>
    ),
  });
  return (
    <section className="section-pad border-t border-line" aria-labelledby="proof-title">
      <div className="container-x">
        <Reveal>
          <SectionTitle id="proof-title" lead="Proof." rest="Numbers from real runs, nothing made up." />
        </Reveal>
        <Reveal>
          <dl className="mt-12 divide-y divide-line border-y border-line">
            {items.map((i) => (
              <div key={i.k} className="grid gap-1 py-5 text-[15px] md:grid-cols-[240px_1fr] md:gap-6">
                <dt className="text-text-2">{i.k}</dt>
                <dd className="min-w-0 truncate text-text-1">{i.v}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}

function Closing() {
  return (
    <section className="section-pad border-t border-line" aria-labelledby="close-title">
      <div className="container-x grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <h2 id="close-title" className="h1">
            <span className="text-text-1">Amounts sealed. Votes sealed.</span>
            <br />
            <span className="text-text-2">Only the result comes out.</span>
          </h2>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/app" className="btn btn-primary">
              Open app
            </Link>
            <a href={REPO_URL} className="btn btn-secondary" target="_blank" rel="noreferrer">
              <GitHubIcon /> View the code
            </a>
          </div>
        </div>
        <div className="lg:col-span-5">
          <h3 className="text-[15px] font-medium">Limitations</h3>
          <ul className="mt-3 space-y-2 text-[14px] leading-[21px] text-text-2">
            <li>Testnet only. Not audited. No real money.</li>
            <li>Signers and threshold are fixed when a council is created.</li>
            <li>One token per council: Zama's cUSDC mock on BSC testnet.</li>
            <li>A passed payment larger than the balance moves zero instead of failing.</li>
            <li>Counting opens only when every signer has voted or the deadline has passed. Nothing pays out before that.</li>
          </ul>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="container-x flex flex-col items-start justify-between gap-4 py-10 text-[13px] text-text-3 md:flex-row md:items-center">
        <Wordmark />
        <p>Built for the BNB Privacy Hackathon, Zama track. Testnet software, no real funds.</p>
      </div>
    </footer>
  );
}
