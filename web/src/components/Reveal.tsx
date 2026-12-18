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
      initial={{ opacity: 0, y: 28, filter: "blur(18px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 1.3, ease: EASE, delay }}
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
            initial={{ opacity: 0, y: "0.35em", filter: "blur(16px)" }}
            whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 1.25, ease: EASE, delay: delay + i * 0.06 }}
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
          <span className="tag">
            <TypeIn text={tag} />
          </span>
        </Reveal>
        <WordReveal id={id} parts={parts} className="h2 mt-5 max-w-[720px] text-balance md:mt-6" />
      </div>
      <Reveal delay={0.35} className="lg:justify-self-end">
        <p className="mx-auto max-w-[400px] text-[16px] leading-[25px] text-text-2 md:mx-0">{body}</p>
      </Reveal>
    </div>
  );
}

const DIGITS = "0123456789";

/** Label that shuffles through digits before it settles, like a counter finding its place. */
export function Scramble({ text, className = "", duration = 0.9, delay = 0 }: { text: string; className?: string; duration?: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(text);
  useEffect(() => {
    if (reduced || !inView) return;
    let raf = 0;
    const start = performance.now() + delay * 1000;
    const tick = (now: number) => {
      const t = (now - start) / (duration * 1000);
      if (t >= 1) {
        setShown(text);
        return;
      }
      setShown(
        text
          .split("")
          .map((ch, i) => (/[0-9]/.test(ch) && t < 0.4 + (i / text.length) * 0.6 ? DIGITS[Math.floor(Math.random() * 10)] : ch))
          .join(""),
      );
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduced, text, duration, delay]);
  return (
    <span ref={ref} className={className} aria-label={text}>
      <span aria-hidden>{shown}</span>
    </span>
  );
}

/** Mono label that types itself in once it is on screen. Shows the full text under reduced motion. */
export function TypeIn({ text, className = "", speed = 28, delay = 0 }: { text: string; className?: string; speed?: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const reduced = usePrefersReducedMotion();
  const [n, setN] = useState(reduced ? text.length : 0);
  useEffect(() => {
    if (reduced) {
      setN(text.length);
      return;
    }
    if (!inView) return;
    let id = 0;
    const t0 = window.setTimeout(() => {
      id = window.setInterval(() => setN((v) => (v >= text.length ? (window.clearInterval(id), v) : v + 1)), 1000 / speed);
    }, delay * 1000);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(id);
    };
  }, [inView, reduced, text, speed, delay]);
  return (
    <span ref={ref} className={className} aria-label={text}>
      <span aria-hidden>{text.slice(0, n)}</span>
      <span aria-hidden className="invisible">
        {text.slice(n)}
      </span>
    </span>
  );
}
