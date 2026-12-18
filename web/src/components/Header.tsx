import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { PROOF, REPO_URL } from "../data/site";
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

const LANDING_LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#what-leaks", label: "What leaks" },
  { href: "#proof", label: "Proof" },
  { href: "#try", label: "Try it" },
];

export function Header({ variant = "landing" }: { variant?: "landing" | "app" }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  const links = variant === "landing" ? LANDING_LINKS : [{ href: "/#how-it-works", label: "How it works" }, { href: "/#what-leaks", label: "What leaks" }];

  return (
    <header
      className={`sticky top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-200 ${
        scrolled || open ? "border-b border-line bg-black/70 backdrop-blur-[20px]" : "border-b border-transparent"
      }`}
    >
      <div className="container-x flex h-[72px] items-center justify-between gap-4 md:h-[84px]" ref={menuRef}>
        <Link to="/" className="rounded-md" aria-label="Conclave home">
          <Wordmark />
        </Link>

        <nav aria-label="Main" className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 lg:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="rounded-full px-4 py-2 text-[14px] text-text-2 transition-colors duration-150 hover:text-text-1">
              {l.label}
            </a>
          ))}
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="rounded-full px-4 py-2 text-[14px] text-text-2 transition-colors duration-150 hover:text-text-1">
            GitHub
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={`https://testnet.bscscan.com/address/${PROOF.councilAddress}`}
            target="_blank"
            rel="noreferrer"
            className="status-pill hidden transition-colors duration-150 hover:border-white/25 md:inline-flex"
            title="The demo council on BscScan"
          >
            <span className="status-dot" aria-hidden />
            bsc testnet · chain 97
          </a>
          {variant === "landing" ? (
            <Link to="/app" className="btn btn-primary btn-sm">
              Open app
            </Link>
          ) : (
            <a href={REPO_URL} className="btn btn-secondary btn-sm" target="_blank" rel="noreferrer">
              <GitHubIcon /> <span className="hidden sm:inline">GitHub</span>
              <span className="sr-only sm:hidden">GitHub</span>
            </a>
          )}
          <button
            type="button"
            className="grid h-[38px] w-[38px] place-items-center rounded-full border border-line-strong text-text-1 lg:hidden"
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
        <nav id="mobile-menu" aria-label="Menu" className="container-x pb-5 lg:hidden">
          <ul className="grid gap-1 border-t border-line pt-3">
            {links.map((l) => (
              <li key={l.href}>
                <a href={l.href} onClick={() => setOpen(false)} className="block rounded-[12px] px-3 py-3 text-[16px] text-text-1 hover:bg-white/[0.05]">
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              <a href={REPO_URL} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-[12px] px-3 py-3 text-[16px] text-text-1 hover:bg-white/[0.05]">
                <GitHubIcon /> GitHub
              </a>
            </li>
            {variant === "app" && (
              <li>
                <Link to="/" onClick={() => setOpen(false)} className="block rounded-[12px] px-3 py-3 text-[16px] text-text-1 hover:bg-white/[0.05]">
                  Home
                </Link>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
