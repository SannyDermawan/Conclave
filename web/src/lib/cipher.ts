import { useEffect, useRef, useState } from "react";

const HEX = "0123456789abcdef";

/** A random 32-byte-looking handle, like the ones a confidential contract stores on chain. */
export function randomHandle(): string {
  let s = "0x";
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  for (const b of bytes) s += HEX[b >> 4] + HEX[b & 15];
  return s;
}

export function shortHex(value: string, head = 6, tail = 4): string {
  if (value.length <= head + tail + 1) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/**
 * Shows an encrypted value as mono hex where one character changes every `interval` ms.
 * Stops cycling under reduced motion. It never encodes the real value.
 */
export function useCiphertext(seed: string, length = 20, interval = 120, active = true): string {
  const reduced = usePrefersReducedMotion();
  const [text, setText] = useState(() => seed.replace(/^0x/, "").slice(0, length).padEnd(length, "0"));
  const ref = useRef(text);
  useEffect(() => {
    const initial = seed.replace(/^0x/, "").slice(0, length).padEnd(length, "0");
    ref.current = initial;
    setText(initial);
  }, [seed, length]);
  useEffect(() => {
    if (reduced || !active) return;
    const id = window.setInterval(() => {
      const chars = ref.current.split("");
      const i = Math.floor(Math.random() * chars.length);
      chars[i] = HEX[Math.floor(Math.random() * 16)];
      ref.current = chars.join("");
      setText(ref.current);
    }, interval);
    return () => window.clearInterval(id);
  }, [reduced, active, interval]);
  return text;
}
