import { animate, motion, useInView } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePrefersReducedMotion } from "../lib/cipher";

export const EASE = [0.23, 1, 0.32, 1] as const;

/** Arrives out of focus and settles: blur, fade and a small rise. Plain markup under reduced motion. */
export function Reveal({
  children,
  className = "",
  delay = 0,
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "li" | "section";
}) {
  const reduced = usePrefersReducedMotion();
  if (reduced) {
    const Tag = as;
    return <Tag className={className}>{children}</Tag>;
  }
  const M = as === "li" ? motion.li : as === "section" ? motion.section : motion.div;
  return (
    <M
      className={className}
      initial={{ opacity: 0, y: 16, filter: "blur(10px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.85, ease: EASE, delay }}
    >
      {children}
    </M>
  );
}

/** Headline that settles word by word. `parts` lets one word be set in the italic serif. */
export function WordReveal({
  parts,
  className = "",
  as = "h2",
  id,
  delay = 0,
}: {
  parts: { text: string; serif?: boolean; dim?: boolean; br?: boolean }[];
  className?: string;
  as?: "h1" | "h2" | "p";
  id?: string;
  delay?: number;
}) {
  const reduced = usePrefersReducedMotion();
  const words: { w: string; serif?: boolean; dim?: boolean; br?: boolean }[] = [];
  parts.forEach((p) =>
    p.br ? words.push({ w: "", br: true }) : p.text.split(/(\s+)/).forEach((w) => w && words.push({ w, serif: p.serif, dim: p.dim })),
  );
  const Tag = as;
  const label = parts.map((p) => p.text).join("");
  return (
    <Tag id={id} className={className} aria-label={label}>
      {words.map((x, i) =>
        x.br ? (
          <br key={i} />
        ) : /^\s+$/.test(x.w) ? (
          <span key={i}> </span>
        ) : reduced ? (
          <span key={i} aria-hidden className={`${x.serif ? "serif" : ""} ${x.dim ? "text-text-2" : ""}`}>
            {x.w}
          </span>
        ) : (
          <motion.span
            key={i}
            aria-hidden
            className={`inline-block ${x.serif ? "serif pr-[0.06em]" : ""} ${x.dim ? "text-text-2" : ""}`}
            initial={{ opacity: 0, y: 10, filter: "blur(8px)" }}
            whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.8, ease: EASE, delay: delay + i * 0.035 }}
          >
            {x.w}
          </motion.span>
        ),
      )}
    </Tag>
  );
}

/** Number that counts up once it scrolls into view. Shows the final value under reduced motion. */
export function CountUp({ to, duration = 1.2, format = (n: number) => String(Math.round(n)) }: { to: number; duration?: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduced = usePrefersReducedMotion();
  const [value, setValue] = useState(reduced ? to : 0);
  useEffect(() => {
    if (reduced) {
      setValue(to);
      return;
    }
    if (!inView) return;
    const c = animate(0, to, { duration, ease: EASE, onUpdate: setValue });
    return () => c.stop();
  }, [inView, reduced, to, duration]);
  return <span ref={ref}>{format(value)}</span>;
}

/** Section header used across the page: pill tag, headline left, short paragraph right. */
export function SectionHead({
  tag,
  parts,
  body,
  id,
}: {
  tag: string;
  parts: { text: string; serif?: boolean }[];
  body: ReactNode;
  id?: string;
}) {
  return (
    <div className="grid items-end gap-6 text-center md:text-left lg:grid-cols-[1.25fr_1fr] lg:gap-16">
      <div>
        <Reveal>
          <span className="tag">{tag}</span>
        </Reveal>
        <WordReveal id={id} parts={parts} className="h2 mt-5 max-w-[720px] text-balance md:mt-6" />
      </div>
      <Reveal delay={0.1} className="lg:justify-self-end">
        <p className="mx-auto max-w-[400px] text-[16px] leading-[25px] text-text-2 md:mx-0">{body}</p>
      </Reveal>
    </div>
  );
}
