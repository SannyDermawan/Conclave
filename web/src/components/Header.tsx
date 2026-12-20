import { animate, motion, useMotionValue } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { REPO_URL } from "../data/site";
import { usePrefersReducedMotion } from "../lib/cipher";
import { GitHubIcon } from "./icons";

/** Conclave mark: a "C" that closes around one sealed vote. Colour comes from the accent tokens. */
export function LogoMark({ size = 28, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`logo-tile shrink-0 ${className}`} style={{ width: size, height: size, borderRadius: size * 0.28 }} aria-hidden>
      <svg width={size * 0.64} height={size * 0.64} viewBox="0 0 24 24">
        <path d="M17.2 6.6A7.4 7.4 0 1 0 17.2 17.4" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="12.6" cy="12" r="2.6" fill="currentColor" />
      </svg>
    </span>
  );
}

export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2.5 text-[17px] font-medium tracking-[-0.4px] text-text-1">
      <LogoMark size={size} />
      Conclave
    </span>
  );
}

type NavLink = { href: string; label: string; Icon: (p: { className?: string }) => React.ReactElement };

function FlowIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" className={className} aria-hidden>
      <circle cx="2.6" cy="8" r="1.3" />
      <circle cx="8" cy="8" r="1.3" />
      <circle cx="13.4" cy="8" r="1.3" />
      <path d="M3.9 8H6.7M9.3 8H12.1" strokeLinecap="round" />
    </svg>
  );
}
function SealIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="3" y="7" width="10" height="7" rx="1.8" />
      <path d="M5.3 7V5.2a2.7 2.7 0 0 1 5.4 0V7" />
    </svg>
  );
}
function ProofIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <circle cx="8" cy="8" r="6.2" />
      <path d="m5.5 8.1 1.7 1.7 3.3-3.4" />
    </svg>
  );
}
function PriceIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M8.6 1.8H13a1.2 1.2 0 0 1 1.2 1.2v4.4L7.6 14a1.2 1.2 0 0 1-1.7 0L2 10.1a1.2 1.2 0 0 1 0-1.7Z" />
      <circle cx="10.9" cy="5.1" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}
function FaqIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <circle cx="8" cy="8" r="6.2" />
      <path d="M6.3 6.3a1.8 1.8 0 1 1 2.5 1.7c-.5.2-.8.6-.8 1.1v.3" />
      <circle cx="8" cy="11.4" r=".5" fill="currentColor" stroke="none" />
    </svg>
  );
}
function TryIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden>
      <rect x="1.5" y="1.5" width="5" height="5" rx="1.2" fill="currentColor" />
      <rect x="9.5" y="1.5" width="5" height="5" rx="1.2" fill="currentColor" opacity=".55" />
      <rect x="1.5" y="9.5" width="5" height="5" rx="1.2" fill="currentColor" opacity=".55" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="1.2" fill="currentColor" opacity=".85" />
    </svg>
  );
}
function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3 6h6" />
      <path d="M6.5 3.5 9 6l-2.5 2.5" />
    </svg>
  );
}

const LANDING_LINKS: NavLink[] = [
  { href: "#how-it-works", label: "How it works", Icon: FlowIcon },
  { href: "#what-leaks", label: "What leaks", Icon: SealIcon },
  { href: "#proof", label: "Proof", Icon: ProofIcon },
  { href: "#try", label: "Try it", Icon: TryIcon },
  { href: "#pricing", label: "Pricing", Icon: PriceIcon },
  { href: "#faq", label: "FAQ", Icon: FaqIcon },
];
const APP_LINKS: NavLink[] = [
  { href: "/#how-it-works", label: "How it works", Icon: FlowIcon },
  { href: "/#what-leaks", label: "What leaks", Icon: SealIcon },
  { href: "/#proof", label: "Proof", Icon: ProofIcon },
];

const PILL_SPRING = { type: "spring", stiffness: 480, damping: 36, mass: 0.7 } as const;

/**
 * Transparent over the hero; once the page scrolls it tightens into a floating glass pill.
 * A light pill slides under the link of the section in view.
 */
export function Header({ variant = "landing" }: { variant?: "landing" | "app" }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const linkRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const pillX = useMotionValue(0);
  const pillW = useMotionValue(0);
  const reduced = usePrefersReducedMotion();
  const links = variant === "landing" ? LANDING_LINKS : APP_LINKS;
  const pillVisible = variant === "landing" && scrolled && activeId !== null;
  const wasVisible = useRef(false);

  useEffect(() => {
    const ids = LANDING_LINKS.map((l) => l.href.slice(1));
    let frame = 0;
    const measure = () => {
      frame = 0;
      // Hysteresis: turn on past 24px, off only near the top, so tiny scrolls can't flip it back and forth.
      const y = window.scrollY;
      setScrolled((was) => (was ? y > 4 : y > 24));
      let current: string | null = null;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top - 140 <= 0) current = id;
      }
      setActiveId(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  useLayoutEffect(() => {
    const link = activeId ? linkRefs.current[activeId] : null;
    if (link) {
      if (wasVisible.current && pillVisible && !reduced) {
        animate(pillX, link.offsetLeft, PILL_SPRING);
        animate(pillW, link.offsetWidth, PILL_SPRING);
      } else {
        pillX.set(link.offsetLeft);
        pillW.set(link.offsetWidth);
      }
    }
    wasVisible.current = pillVisible;
  }, [activeId, pillVisible, pillX, pillW, reduced]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const tight = scrolled || open;

  return (
    <header
      className="sticky top-0 z-40 flex justify-center px-3 pt-4 md:pt-6"
      ref={menuRef}
    >
      <div
        className={`relative w-full border transition-[max-width,background-color,border-color,box-shadow,transform,padding] duration-500 ease-out ${open ? "rounded-[28px]" : "rounded-full"} ${
          tight
            ? "max-w-[1160px] -translate-y-1 border-white/15 bg-black/55 pl-2 pr-2 shadow-[0_12px_40px_-16px_rgba(0,0,0,.6)] backdrop-blur-xl backdrop-saturate-150 md:-translate-y-1.5 md:pl-3 md:pr-2.5"
            : "max-w-[1280px] border-transparent bg-transparent px-1"
        }`}
      >
        <div className="relative flex h-[60px] items-center justify-between md:h-[64px]">
          <Link to="/" className="relative z-10 rounded-md pl-1" aria-label="Conclave home">
            <Wordmark />
          </Link>

          <nav
            aria-label="Main"
            className="absolute left-1/2 z-10 hidden -translate-x-1/2 items-center gap-1 lg:flex"
          >
            <motion.span
              aria-hidden
              className="pointer-events-none absolute left-0 top-0 h-full rounded-full bg-text-1"
              style={{ x: pillX, width: pillW }}
              initial={false}
              animate={pillVisible ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
              transition={reduced ? { duration: 0 } : PILL_SPRING}
            />
            {links.map(({ href, label, Icon }) => {
              const id = href.replace(/^\/?#/, "");
              const active = pillVisible && activeId === id;
              return (
                <a
                  key={href}
                  href={href}
                  ref={(el) => {
                    linkRefs.current[id] = el;
                  }}
                  aria-current={active ? "true" : undefined}
                  className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-[13px] transition-colors duration-300 [text-shadow:0_0_14px_rgba(0,0,0,0.95)] xl:px-4 xl:text-[13.5px] ${
                    active ? "font-medium text-black" : "text-text-2 hover:text-text-1"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </a>
              );
            })}
          </nav>

          <div className="relative z-10 flex items-center gap-3 pr-1 md:gap-4">
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="Source on GitHub"
              className="hidden text-text-2 transition-colors hover:text-text-1 sm:block"
            >
              <GitHubIcon width={20} height={20} />
            </a>
            <Link
              to="/app"
              className="group flex items-center gap-2 rounded-full bg-text-1 py-1.5 pl-4 pr-1.5 text-[13.5px] font-medium text-black transition hover:-translate-y-px hover:shadow-[0_0_24px_color-mix(in_srgb,var(--color-accent)_35%,transparent)]"
            >
              Try it live
              <span className="grid h-6 w-6 place-items-center rounded-full bg-black text-text-1 transition-transform group-hover:translate-x-0.5">
                <ArrowIcon className="h-3 w-3" />
              </span>
            </Link>
            <button
              type="button"
              className="grid h-[36px] w-[36px] place-items-center rounded-full border border-line-strong text-text-1 lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((o) => !o)}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                {open ? <path d="m4 4 8 8M12 4l-8 8" /> : <path d="M2.5 5h11M2.5 8h11M2.5 11h11" />}
              </svg>
            </button>
          </div>
        </div>

        {open && (
          <nav id="mobile-menu" aria-label="Menu" className="px-1 pb-3 lg:hidden">
            <ul className="grid gap-1 border-t border-line pt-2">
              {links.map(({ href, label, Icon }) => (
                <li key={href}>
                  <a
                    href={href}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-[14px] px-3 py-3 text-[16px] text-text-1 hover:bg-white/[0.05]"
                  >
                    <Icon className="h-4 w-4 text-text-2" />
                    {label}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2.5 rounded-[14px] px-3 py-3 text-[16px] text-text-1 hover:bg-white/[0.05]"
                >
                  <GitHubIcon /> GitHub
                </a>
              </li>
              {variant === "app" && (
                <li>
                  <Link to="/" onClick={() => setOpen(false)} className="block rounded-[14px] px-3 py-3 text-[16px] text-text-1 hover:bg-white/[0.05]">
                    Home
                  </Link>
                </li>
              )}
            </ul>
          </nav>
        )}
      </div>
    </header>
  );
}
