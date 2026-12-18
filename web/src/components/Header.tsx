import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { REPO_URL } from "../data/site";
import { GitHubIcon } from "./icons";

export function Wordmark() {
  return (
    <span className="flex items-center gap-2 text-[16px] font-medium tracking-[-0.3px] text-text-1">
      <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden>
        <path d="M9 21.5V14a7 7 0 0 1 14 0v7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <rect x="7" y="20" width="18" height="4" rx="2" fill="#F0B90B" />
      </svg>
      Conclave
    </span>
  );
}

export function Header({ variant = "landing" }: { variant?: "landing" | "app" }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 transition-[background-color,border-color] duration-150 ${
        scrolled ? "border-b border-line bg-surface-1/85 backdrop-blur-[20px]" : "border-b border-transparent"
      }`}
    >
      <div className="container-x flex h-16 items-center justify-between gap-4">
        <Link to="/" className="rounded-md" aria-label="Conclave home">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1">
          {variant === "landing" && (
            <>
              <a href="#how-it-works" className="btn btn-ghost btn-sm hidden md:inline-flex">
                How it works
              </a>
              <a href="#what-leaks" className="btn btn-ghost btn-sm hidden md:inline-flex">
                What leaks
              </a>
            </>
          )}
          <a href={REPO_URL} className="btn btn-ghost btn-sm" target="_blank" rel="noreferrer">
            <GitHubIcon />
            <span className="hidden sm:inline">GitHub</span>
            <span className="sr-only sm:hidden">GitHub</span>
          </a>
          {variant === "landing" && (
            <Link to="/app" className="btn btn-secondary btn-sm ml-1">
              Open app
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
