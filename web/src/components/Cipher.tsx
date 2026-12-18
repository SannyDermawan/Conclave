import { useCiphertext } from "../lib/cipher";

/** Encrypted value shown as slowly changing mono hex. Screen readers hear "encrypted". */
export function Cipher({
  seed,
  length = 18,
  active = true,
  className = "",
}: {
  seed: string;
  length?: number;
  active?: boolean;
  className?: string;
}) {
  const text = useCiphertext(seed, length, 120, active);
  return (
    <span className={`mono text-text-2 ${className}`}>
      <span aria-hidden>0x{text}</span>
      <span className="sr-only">encrypted</span>
    </span>
  );
}
