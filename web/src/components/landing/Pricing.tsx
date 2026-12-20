// Pricing above the FAQ. Nothing here is for sale yet: every plan is marked "Coming soon",
// there is no sign-up or payment button, and today everything runs free on BSC testnet.
import { CheckIcon } from "../icons";
import { Reveal, SectionHead } from "../Reveal";

type Plan = { name: string; price: string; per?: string; who: string; points: string[]; main?: boolean };

const PLANS: Plan[] = [
  {
    name: "Community",
    price: "Free",
    who: "Self-serve, open source",
    points: ["MIT contracts, deploy your own", "1 council", "Signers pay their own gas and Zama fees"],
  },
  {
    name: "Starter",
    price: "$19",
    per: "per council / month",
    who: "Small clubs and DAOs",
    points: ["Up to 5 signers", "10 proposals a month with fees covered", "Notifications"],
  },
  {
    name: "Team",
    price: "$49",
    per: "per council / month",
    who: "Grant councils and Web3 teams",
    points: ["Up to 7 signers", "30 proposals a month with fees covered", "Address book and accounting export"],
    main: true,
  },
  {
    name: "Organization",
    price: "$199",
    per: "per month",
    who: "Several councils, one org",
    points: ["Up to 10 councils", "Payroll batches", "Read-only auditor access"],
  },
  {
    name: "Enterprise",
    price: "Custom",
    per: "priced per setup",
    who: "Custodians and larger treasuries",
    points: ["Dedicated relayer", "Uptime commitment", "Compliance controls"],
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="section-pad scroll-mt-16 border-t border-line" aria-labelledby="pricing-title">
      <div className="container-x">
        <SectionHead
          tag="pricing"
          id="pricing-title"
          parts={[{ text: "Plans are " }, { text: "coming soon", serif: true }, { text: "." }]}
          body="Today Conclave is free on BSC testnet. After an audit and Zama's launch on BSC mainnet, hosted plans will cover Zama fees and gas for you. Prices are proposals and may change."
        />

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 md:mt-16 lg:grid-cols-6 xl:grid-cols-5">
          {PLANS.map((p, i) => (
            <Reveal
              as="li"
              key={p.name}
              delay={i * 0.05}
              className={`card flex flex-col p-6 lg:col-span-2 xl:col-span-1 ${i === 3 ? "lg:col-start-2 xl:col-start-auto" : ""} ${p.main ? "border-white/20 bg-white/[0.06]" : ""}`}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-[17px] font-medium tracking-[-0.3px]">{p.name}</p>
                <span className="mono rounded-full border border-line-strong px-2 py-0.5 text-[10.5px] uppercase tracking-[0.06em] text-text-2">
                  Soon
                </span>
              </div>
              <p className="mt-5 text-[30px] font-medium leading-none tracking-[-1px]">{p.price}</p>
              <p className="mt-2 h-[18px] text-[12.5px] leading-[18px] text-text-3">{p.per ?? "no subscription"}</p>
              <p className="mt-3 text-[13px] text-text-2">{p.who}</p>
              <ul className="mt-5 flex-1 space-y-2.5 border-t border-line pt-5">
                {p.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5 text-[13.5px] leading-[19px] text-text-2">
                    <CheckIcon width={14} height={14} className={`mt-[2.5px] shrink-0 ${p.main ? "text-accent" : "text-text-3"}`} />
                    {pt}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </ul>

        <Reveal className="card mt-4 grid gap-3 p-6 md:grid-cols-[200px_1fr] md:p-7">
          <p className="eyebrow pt-0.5">not on sale yet</p>
          <p className="text-[14px] leading-[21px] text-text-2">
            There is no sign-up and nothing to pay. Prices are in US dollars. "Fees covered" means Conclave pays the Zama protocol fees and BSC gas
            for those proposals; final prices depend on what those fees cost on mainnet. The contracts stay open source whatever the plan.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
