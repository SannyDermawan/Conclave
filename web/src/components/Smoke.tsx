import { motion } from "motion/react";
import { usePrefersReducedMotion } from "../lib/cipher";

/** White smoke for Approved, dark gray for Rejected. Static under reduced motion. */
export function Smoke({ passed }: { passed: boolean }) {
  const reduced = usePrefersReducedMotion();
  const color = passed ? "rgba(255,255,255,0.85)" : "rgba(72,72,78,0.9)";
  const puffs = [
    { x: 0, size: 46, delay: 0 },
    { x: -14, size: 38, delay: 0.25 },
    { x: 12, size: 34, delay: 0.5 },
    { x: -4, size: 54, delay: 0.75 },
    { x: 8, size: 30, delay: 1.0 },
  ];
  return (
    <div className="pointer-events-none absolute bottom-full left-1/2 h-40 w-40 -translate-x-1/2" aria-hidden>
      {puffs.map((p, i) =>
        reduced ? (
          <div
            key={i}
            className="absolute left-1/2 rounded-full"
            style={{
              width: p.size,
              height: p.size,
              bottom: 8 + i * 22,
              marginLeft: p.x - p.size / 2,
              background: color,
              filter: "blur(14px)",
              opacity: 0.55 - i * 0.08,
            }}
          />
        ) : (
          <motion.div
            key={i}
            className="absolute bottom-0 left-1/2 rounded-full"
            style={{ width: p.size, height: p.size, marginLeft: p.x - p.size / 2, background: color, filter: "blur(14px)" }}
            initial={{ y: 0, opacity: 0, scale: 0.6 }}
            animate={{ y: [-4, -150], opacity: [0, 0.75, 0], scale: [0.6, 1.5] }}
            transition={{ duration: 2.6, delay: p.delay, repeat: Infinity, ease: [0.23, 1, 0.32, 1] }}
          />
        ),
      )}
    </div>
  );
}
