import { useEffect, useRef } from "react";

/**
 * One stream of light that runs the length of the page. Many thin strands follow a cubic curve
 * whose shape eases between a few poses as the page scrolls. Colours come from the accent tokens.
 * Under reduced motion it draws one still frame and only redraws on resize.
 */

type Pt = [number, number];
type Pose = { at: number; p: [Pt, Pt, Pt, Pt] };

// Curve poses in viewport units (0..1), keyed by scroll progress through the page.
const POSES: Pose[] = [
  { at: 0.0, p: [[0.46, 1.15], [0.5, 0.62], [0.66, 0.2], [1.12, 0.02]] },
  { at: 0.1, p: [[0.62, 1.15], [0.86, 0.72], [0.7, 0.3], [0.9, -0.15]] },
  { at: 0.3, p: [[-0.12, 0.95], [0.3, 0.72], [0.62, 0.38], [1.12, 0.12]] },
  { at: 0.55, p: [[0.12, 1.15], [0.34, 0.58], [0.7, 0.32], [1.12, -0.1]] },
  { at: 0.78, p: [[-0.12, 0.5], [0.32, 0.26], [0.66, 0.62], [1.12, 0.36]] },
  { at: 1.0, p: [[-0.12, 0.42], [0.3, 0.2], [0.7, 0.55], [1.12, 0.3]] },
];

const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function poseAt(progress: number): [Pt, Pt, Pt, Pt] {
  let i = 0;
  while (i < POSES.length - 2 && progress > POSES[i + 1].at) i++;
  const a = POSES[i];
  const b = POSES[i + 1];
  const t = smooth(Math.min(1, Math.max(0, (progress - a.at) / (b.at - a.at))));
  return a.p.map((pa, k) => [lerp(pa[0], b.p[k][0], t), lerp(pa[1], b.p[k][1], t)]) as [Pt, Pt, Pt, Pt];
}

function bezier(p: [Pt, Pt, Pt, Pt], t: number): Pt {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]];
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.trim().replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function LightStream() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const styles = getComputedStyle(document.documentElement);
    const c1 = hexToRgb(styles.getPropertyValue("--color-accent-2") || "#00c8ff");
    const c2 = hexToRgb(styles.getPropertyValue("--color-accent") || "#00f5a0");
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");

    let w = 0, h = 0, dpr = 1, raf = 0, running = true;
    let strands: { o: number; phase: number; alpha: number; width: number }[] = [];
    let motes: { t: number; o: number; speed: number; size: number; drift: number }[] = [];

    const build = () => {
      const count = w < 768 ? 26 : 46;
      strands = Array.from({ length: count }, (_, i) => {
        const o = (i / (count - 1)) * 2 - 1;
        return { o, phase: Math.random() * Math.PI * 2, alpha: 0.12 + Math.random() * 0.32, width: 0.6 + Math.random() * 0.9 };
      });
      motes = Array.from({ length: w < 768 ? 40 : 90 }, () => ({
        t: Math.random(),
        o: (Math.random() * 2 - 1) * 1.6,
        speed: 0.012 + Math.random() * 0.03,
        size: 0.6 + Math.random() * 1.8,
        drift: Math.random() * Math.PI * 2,
      }));
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
    };

    const progress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    };

    let shown = 0; // eased scroll progress so the stream glides instead of jumping

    const draw = (time: number) => {
      const target = progress();
      shown += (target - shown) * (reducedMq.matches ? 1 : 0.06);
      const pose = poseAt(shown);
      const spread = Math.min(w, h) * (w < 768 ? 0.14 : 0.1);
      const tt = reducedMq.matches ? 0 : time / 1000;

      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      const STEPS = 70;
      const pts: Pt[] = [];
      const normals: Pt[] = [];
      for (let s = 0; s <= STEPS; s++) {
        const t = s / STEPS;
        const a = bezier(pose, Math.max(0, t - 0.005));
        const b = bezier(pose, Math.min(1, t + 0.005));
        const dx = (b[0] - a[0]) * w, dy = (b[1] - a[1]) * h;
        const len = Math.hypot(dx, dy) || 1;
        const p = bezier(pose, t);
        pts.push([p[0] * w, p[1] * h]);
        normals.push([-dy / len, dx / len]);
      }

      // Soft glow under the strands.
      for (let g = 0; g < 2; g++) {
        ctx.beginPath();
        pts.forEach(([x, y], s) => (s ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        const grad = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[STEPS][0], pts[STEPS][1]);
        grad.addColorStop(0, `rgba(${c2.join(",")},${g ? 0.05 : 0.025})`);
        grad.addColorStop(1, `rgba(${c1.join(",")},${g ? 0.05 : 0.025})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = g ? spread * 0.9 : spread * 2.2;
        ctx.lineCap = "round";
        ctx.stroke();
      }

      for (const st of strands) {
        ctx.beginPath();
        for (let s = 0; s <= STEPS; s++) {
          const t = s / STEPS;
          const bulge = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.1));
          const wave = Math.sin(t * 7 + tt * 0.7 + st.phase) * 6 + Math.sin(t * 13 - tt * 0.4 + st.o * 4) * 3;
          const off = st.o * spread * bulge + wave;
          const x = pts[s][0] + normals[s][0] * off;
          const y = pts[s][1] + normals[s][1] * off;
          if (s) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        const grad = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[STEPS][0], pts[STEPS][1]);
        const edge = 1 - Math.abs(st.o) * 0.6;
        grad.addColorStop(0, `rgba(${c2.join(",")},0)`);
        grad.addColorStop(0.25, `rgba(${c2.join(",")},${st.alpha * edge})`);
        grad.addColorStop(0.7, `rgba(${c1.join(",")},${st.alpha * edge})`);
        grad.addColorStop(1, `rgba(${c1.join(",")},0)`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = st.width;
        ctx.stroke();
      }

      for (const m of motes) {
        if (!reducedMq.matches) m.t = (m.t + m.speed * 0.016) % 1;
        const idx = Math.floor(m.t * STEPS);
        const bulge = 0.35 + 0.65 * Math.sin(Math.PI * m.t);
        const off = m.o * spread * bulge + Math.sin(tt + m.drift) * 10;
        const x = pts[idx][0] + normals[idx][0] * off;
        const y = pts[idx][1] + normals[idx][1] * off;
        const fade = Math.sin(Math.PI * m.t);
        const col = m.o > 0 ? c1 : c2;
        ctx.fillStyle = `rgba(${col.join(",")},${0.55 * fade})`;
        ctx.beginPath();
        ctx.arc(x, y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    };

    const loop = (time: number) => {
      if (!running) return;
      draw(time);
      if (!reducedMq.matches) raf = requestAnimationFrame(loop);
    };

    const redrawStill = () => {
      if (reducedMq.matches) draw(0);
    };

    const onVisibility = () => {
      cancelAnimationFrame(raf);
      running = !document.hidden;
      if (running) raf = requestAnimationFrame(loop);
    };
    const onMotionChange = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    };

    const onResize = () => {
      resize();
      redrawStill();
    };
    resize();
    raf = requestAnimationFrame(loop);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", redrawStill, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    reducedMq.addEventListener("change", onMotionChange);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", redrawStill);
      document.removeEventListener("visibilitychange", onVisibility);
      reducedMq.removeEventListener("change", onMotionChange);
    };
  }, []);

  return <canvas ref={ref} className="light-stream" aria-hidden />;
}
