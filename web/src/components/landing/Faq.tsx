// FAQ above the footer: short, exact answers for someone judging the project in a few minutes.
import { AnimatePresence, motion } from "motion/react";
import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { usePrefersReducedMotion } from "../../lib/cipher";
import { EASE, Reveal, SectionHead } from "../Reveal";

type Item = { q: string; a: React.ReactNode };

const ITEMS: Item[] = [
  {
    q: "What stays encrypted, and who can decrypt it?",
    a: (
      <>
        The payment amount is an <code>euint64</code> that only the council contract and its signers may decrypt. Each vote is an <code>ebool</code> that only
        its own voter may decrypt. The approve count is an <code>euint8</code> that nobody may decrypt, signers included. The treasury balance is encrypted
        too, and signers can decrypt it.
      </>
    ),
  },
  {
    q: "What is public?",
    a: "One bit per proposal: passed or not. Also the recipient, the memo, who proposed, who has voted (not how), the deadline, the approval rule and the signer addresses. A payout shows as a confidential transfer whose amount stays encrypted.",
  },
  {
    q: "How is the threshold checked without decrypting the votes?",
    a: (
      <>
        Each vote is added to an encrypted count with <code>FHE.select</code> and <code>FHE.add</code>. Counting compares it with the rule using{" "}
        <code>FHE.ge</code> and marks only that yes or no as publicly decryptable. Zama's key network decrypts it and signs the answer, and{" "}
        <code>finalize</code> checks that signature against this proposal before it pays, once.
      </>
    ),
  },
  {
    q: "When can a proposal be counted?",
    a: "As soon as every signer has voted, or when the voting period ends, from 1 minute to 30 days. Anyone can count and settle it. A signer who did not vote counts as Reject, and a vote can't be changed.",
  },
  {
    q: "Do I need a wallet to try it?",
    a: (
      <>
        No. In the app, <Link to="/app?mode=replay">Recorded run</Link> replays every real testnet transaction and <Link to="/app?mode=preview">Sandbox</Link>{" "}
        simulates a council in your browser. The demo treasury in <Link to="/app">Councils</Link> reads straight from the chain. With a wallet and about 0.005
        tBNB, a test council runs for real in a few minutes.
      </>
    ),
  },
  {
    q: "Where do I get tBNB and test cUSDC?",
    a: (
      <>
        tBNB comes from the{" "}
        <a href="https://www.bnbchain.org/en/testnet-faucet" target="_blank" rel="noreferrer">
          BNB Chain testnet faucet
        </a>
        . Test cUSDC is free: Zama's test token has an open mint, and the app has a button for it. A test council is funded with 50 test cUSDC for you.
      </>
    ),
  },
  {
    q: "How is this different from a regular multisig?",
    a: "In a regular multisig every approval, and the amount, is public as it lands, so the last signer can see how the others voted. Here no signer can see another's vote or the running count, and outsiders can't see the amount. Only the outcome is made public.",
  },
  {
    q: "Will Conclave cost money?",
    a: (
      <>
        Not today: everything on BSC testnet is free. After mainnet the contracts stay free and open source, and hosted plans from $19 a month per
        council would cover Zama fees and gas. Plans are coming soon and prices may change; see <a href="#pricing">Pricing</a>.
      </>
    ),
  },
  {
    q: "Is it on mainnet?",
    a: "No. It runs on BSC testnet with test tokens only, is not audited, and moves no real money. Going to mainnet would need an independent audit, a real confidential stablecoin in place of the test cUSDC, and a production relayer setup.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const base = useId();
  const reduced = usePrefersReducedMotion();
  return (
    <section id="faq" className="section-pad scroll-mt-16 border-t border-line" aria-labelledby="faq-title">
      <div className="container-x">
        <SectionHead
          tag="faq"
          id="faq-title"
          parts={[{ text: "Questions, " }, { text: "answered", serif: true }, { text: "." }]}
          body="Short answers about privacy, timing and cost, each checked against the contract."
        />
        <Reveal className="mx-auto mt-12 max-w-[880px] md:mt-16">
          <ul className="card divide-y divide-line overflow-hidden p-0">
            {ITEMS.map((it, i) => {
              const isOpen = open === i;
              const bid = `${base}-q${i}`;
              const pid = `${base}-a${i}`;
              return (
                <li key={it.q}>
                  <h3>
                    <button
                      id={bid}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={pid}
                      onClick={() => setOpen(isOpen ? null : i)}
                      className="flex w-full items-center gap-4 px-5 py-5 text-left transition-colors hover:bg-white/[0.02] md:px-7"
                    >
                      <span className="mono w-6 shrink-0 text-[12px] text-text-3">{String(i + 1).padStart(2, "0")}</span>
                      <span className={`flex-1 text-[16px] leading-[23px] md:text-[17px] ${isOpen ? "text-text-1" : "text-text-1/90"}`}>{it.q}</span>
                      <span
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border transition-colors duration-200 ${
                          isOpen ? "border-accent/40 bg-accent/10 text-accent" : "border-line-strong text-text-2"
                        }`}
                        aria-hidden
                      >
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                          <path d="M2.5 6h7" />
                          <motion.path d="M6 2.5v7" animate={{ opacity: isOpen ? 0 : 1 }} transition={{ duration: reduced ? 0 : 0.2 }} />
                        </svg>
                      </span>
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={pid}
                        role="region"
                        aria-labelledby={bid}
                        initial={reduced ? false : { height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={{ duration: reduced ? 0 : 0.28, ease: EASE }}
                        className="overflow-hidden"
                      >
                        <div className="faq-answer pb-5 pl-[60px] pr-6 text-[15px] leading-[24px] text-text-2 md:pl-[68px] md:pr-16">{it.a}</div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}
