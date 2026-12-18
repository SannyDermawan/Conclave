import { useEffect, useRef } from "react";

/**
 * One stream of light that runs the length of the page.
 *
 * Two layers follow the same cubic curve, whose shape eases between a few poses as the page scrolls:
 * - a wide, out-of-focus aurora band, drawn small and blurred, then scaled up;
 * - many thin strands that pinch into a bright knot, with drifting sparks and bokeh.
 * The strands are crisp at the top and bottom of the page and fall back to the soft band in between,
 * so sections read on top of it. Colours come from the accent tokens.
 * Under reduced motion it draws one still frame and only redraws on resize or scroll.
 */

type Pt = [number, number];
type Pose = { at: number; knot: number; fan: number; p: [Pt, Pt, Pt, Pt] };

// Curve poses in viewport units (0..1), keyed by scroll progress through the page.
// The first pose is the hero: a wide arc that opens to the right and bends just left of the glass window.
const POSES: Pose[] = [
  {
    at: 0.0,
    knot: 0.5,
    fan: 1.9,
    p: [
      [1.2, -0.12],
      [0.23, 0.22],
      [0.23, 0.9],
      [1.2, 1.18],
    ],
  },
  {
    at: 0.12,
    knot: 0.48,
    fan: 1.2,
    p: [
      [1.16, -0.2],
      [0.1, 0.3],
      [0.3, 0.9],
      [1.2, 1.1],
    ],
  },
  {
    at: 0.3,
    knot: 0.5,
    fan: 1,
    p: [
      [-0.14, 1.05],
      [0.32, 0.7],
      [0.58, 0.3],
      [1.14, -0.02],
    ],
  },
  {
    at: 0.55,
    knot: 0.5,
    fan: 1,
    p: [
      [0.04, 1.2],
      [0.36, 0.56],
      [0.7, 0.4],
      [1.14, -0.14],
    ],
  },
  {
    at: 0.8,
    knot: 0.46,
    fan: 1,
    p: [
      [-0.16, 0.86],
      [0.26, 0.4],
      [0.62, 0.7],
      [1.16, 0.2],
    ],
  },
  {
    at: 1.0,
    knot: 0.5,
    fan: 1,
    p: [
      [-0.14, 0.5],
      [0.32, 0.18],
      [0.7, 0.56],
      [1.16, 0.3],
    ],
  },
];

const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

function poseAt(progress: number): { p: [Pt, Pt, Pt, Pt]; knot: number; fan: number } {
  let i = 0;
  while (i < POSES.length - 2 && progress > POSES[i + 1].at) i++;
  const a = POSES[i];
  const b = POSES[i + 1];
  const t = smooth(clamp((progress - a.at) / (b.at - a.at)));
  return {
    p: a.p.map((pa, k) => [lerp(pa[0], b.p[k][0], t), lerp(pa[1], b.p[k][1], t)]) as [Pt, Pt, Pt, Pt],
    knot: lerp(a.knot, b.knot, t),
    fan: lerp(a.fan, b.fan, t),
  };
}

function bezier(p: [Pt, Pt, Pt, Pt], t: number): Pt {
  const u = 1 - t;
  const a = u * u * u,
    b = 3 * u * u * t,
    c = 3 * u * t * t,
    d = t * t * t;
  return [a * p[0][0] + b * p[1][0] + c * p[2][0] + d * p[3][0], a * p[0][1] + b * p[1][1] + c * p[2][1] + d * p[3][1]];
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.trim().replace("#", "");
  const n = parseInt(
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h,
    16
  );
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const rgba = (c: [number, number, number], a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

export function LightStream() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const soft = document.createElement("canvas");
    const sctx = soft.getContext("2d");
    if (!sctx) return;

    const styles = getComputedStyle(document.documentElement);
    const c1 = hexToRgb(styles.getPropertyValue("--color-accent-2") || "#00c8ff");
    const c2 = hexToRgb(styles.getPropertyValue("--color-accent") || "#00f5a0");
    // A deeper tone of the cyan end, for the cool edge of the soft band.
    const c3: [number, number, number] = [Math.round(c1[0] * 0.3), Math.round(c1[1] * 0.55), Math.round(c1[2] * 0.95)];
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");

    const SOFT = 6; // the soft layer is drawn at 1/SOFT resolution
    let focus = -1;
    const setFocus = (out: number) => {
      const v = Math.round(out * 20) / 20;
      if (v === focus) return;
      focus = v;
      canvas.style.filter = v > 0 ? `blur(${(v * 10).toFixed(1)}px)` : "";
      canvas.style.opacity = String(1 - 0.45 * v);
    };
    let w = 0,
      h = 0,
      dpr = 1,
      raf = 0,
      running = true;
    let strands: { o: number; phase: number; alpha: number; width: number }[] = [];
    let sparks: { t: number; o: number; speed: number; size: number; drift: number }[] = [];
    let bokeh: { t: number; o: number; speed: number; r: number; a: number; drift: number }[] = [];
    let stars: { x: number; y: number; r: number; a: number; tw: number }[] = [];
    let streaks: { o: number; len: number; gap: number; speed: number; alpha: number }[] = [];

    const build = () => {
      const narrow = w < 768;
      const count = narrow ? 40 : 96;
      strands = Array.from({ length: count }, (_, i) => {
        const o = (i / (count - 1)) * 2 - 1;
        return { o, phase: Math.random() * Math.PI * 2, alpha: 0.16 + Math.random() * 0.5, width: 0.5 + Math.random() * 1.1 };
      });
      sparks = Array.from({ length: narrow ? 50 : 130 }, () => ({
        t: Math.random(),
        o: (Math.random() * 2 - 1) * 1.5,
        speed: 0.01 + Math.random() * 0.03,
        size: 0.5 + Math.random() * 1.5,
        drift: Math.random() * Math.PI * 2,
      }));
      stars = Array.from({ length: narrow ? 70 : 160 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 0.4 + Math.random() * 0.9,
        a: 0.12 + Math.random() * 0.4,
        tw: Math.random() * Math.PI * 2,
      }));
      streaks = Array.from({ length: narrow ? 14 : 34 }, () => ({
        o: (Math.random() * 2 - 1) * 0.95,
        len: 20 + Math.random() * 90,
        gap: 120 + Math.random() * 380,
        speed: 60 + Math.random() * 160,
        alpha: 0.35 + Math.random() * 0.5,
      }));
      bokeh = Array.from({ length: narrow ? 10 : 22 }, () => ({
        t: Math.random(),
        o: (Math.random() * 2 - 1) * 2.4,
        speed: 0.004 + Math.random() * 0.01,
        r: 4 + Math.random() * 12,
        a: 0.05 + Math.random() * 0.12,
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
      soft.width = Math.max(1, Math.round(w / SOFT));
      soft.height = Math.max(1, Math.round(h / SOFT));
      build();
    };

    const progress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      return max > 0 ? clamp(window.scrollY / max) : 0;
    };

    let shown = -1; // eased scroll progress so the stream glides instead of jumping

    const draw = (time: number) => {
      const target = progress();
      shown = shown < 0 || reducedMq.matches ? target : shown + (target - shown) * 0.06;
      const { p: pose, knot, fan } = poseAt(shown);
      const narrow = w < 768;
      // Crisp only over the hero. Past it the stream fades and goes out of focus so the sections lead.
      const heroOut = clamp(window.scrollY / (h * 0.75));
      setFocus(heroOut);
      // On phones the stream runs under the copy, so it stays dimmer there.
      const sharp = (1 - heroOut) * (narrow ? 0.3 : 1);
      const spread = Math.min(w, h) * (narrow ? 0.16 : 0.13);
      const tt = reducedMq.matches ? 0 : time / 1000;

      const STEPS = 90;
      const pts: Pt[] = [];
      const normals: Pt[] = [];
      for (let s = 0; s <= STEPS; s++) {
        const t = s / STEPS;
        const a = bezier(pose, Math.max(0, t - 0.005));
        const b = bezier(pose, Math.min(1, t + 0.005));
        const dx = (b[0] - a[0]) * w,
          dy = (b[1] - a[1]) * h;
        const len = Math.hypot(dx, dy) || 1;
        const p = bezier(pose, t);
        pts.push([p[0] * w, p[1] * h]);
        normals.push([-dy / len, dx / len]);
      }
      // Strands pinch together at the knot and fan out on both sides of it.
      const pinch = (t: number) => 0.1 + 0.9 * fan * Math.pow(clamp(Math.abs(t - knot) * 2.1), 0.95);

      ctx.clearRect(0, 0, w, h);

      // 0. A faint field of stars.
      for (const st of stars) {
        const a = st.a * (0.7 + 0.3 * Math.sin(tt * 1.3 + st.tw)) * (1 - 0.6 * heroOut);
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.fillRect(st.x * w, st.y * h, st.r, st.r);
      }

      // 1. Soft aurora band: thick strokes on a small canvas, blurred, then scaled up.
      const sw = soft.width,
        sh = soft.height;
      sctx.clearRect(0, 0, sw, sh);
      sctx.filter = `blur(${narrow ? 5 : 7}px)`;
      sctx.globalCompositeOperation = "lighter";
      sctx.lineCap = "round";
      sctx.lineJoin = "round";
      const bands: { off: number; width: number; col: [number, number, number]; a: number }[] = [
        { off: -0.9, width: 0.9, col: c3, a: 0.5 },
        { off: 0, width: 1.6, col: c2, a: 0.34 },
        { off: 0.75, width: 0.8, col: c1, a: 0.38 },
        { off: 0.2, width: 0.35, col: c2, a: 0.4 },
      ];
      for (const band of bands) {
        sctx.beginPath();
        for (let s = 0; s <= STEPS; s += 3) {
          const t = s / STEPS;
          const wobble = Math.sin(t * 5 + tt * 0.35 + band.off * 3) * 0.25;
          const off = (band.off + wobble) * spread * (0.55 + 0.45 * pinch(t));
          const x = (pts[s][0] + normals[s][0] * off) / SOFT;
          const y = (pts[s][1] + normals[s][1] * off) / SOFT;
          if (s) sctx.lineTo(x, y);
          else sctx.moveTo(x, y);
        }
        const grad = sctx.createLinearGradient(pts[0][0] / SOFT, pts[0][1] / SOFT, pts[STEPS][0] / SOFT, pts[STEPS][1] / SOFT);
        grad.addColorStop(0, rgba(band.col, 0));
        grad.addColorStop(0.3, rgba(band.col, band.a));
        grad.addColorStop(0.75, rgba(band.col, band.a));
        grad.addColorStop(1, rgba(band.col, 0));
        sctx.strokeStyle = grad;
        sctx.lineWidth = (spread * band.width) / SOFT;
        sctx.stroke();
      }
      sctx.filter = "none";
      sctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 0.45 - 0.2 * heroOut;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(soft, 0, 0, w, h);
      ctx.globalAlpha = 1;

      ctx.globalCompositeOperation = "lighter";

      // 2. Bokeh: large, faint, out-of-focus discs drifting along the stream.
      for (const b of bokeh) {
        if (!reducedMq.matches) b.t = (b.t + b.speed * 0.016) % 1;
        const idx = Math.floor(b.t * STEPS);
        const off = b.o * spread * pinch(b.t) + Math.sin(tt * 0.5 + b.drift) * 16;
        const x = pts[idx][0] + normals[idx][0] * off;
        const y = pts[idx][1] + normals[idx][1] * off;
        const fade = Math.sin(Math.PI * b.t);
        const col = b.o > 0 ? c1 : c2;
        const g = ctx.createRadialGradient(x, y, 0, x, y, b.r);
        g.addColorStop(0, rgba(col, b.a * fade));
        g.addColorStop(0.7, rgba(col, b.a * fade * 0.6));
        g.addColorStop(1, rgba(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, b.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Crisp strands, faded out where the page wants the soft band only.
      if (sharp > 0.02) {
        for (const st of strands) {
          ctx.beginPath();
          for (let s = 0; s <= STEPS; s++) {
            const t = s / STEPS;
            const wave = Math.sin(t * 7 + tt * 0.6 + st.phase) * 5 + Math.sin(t * 13 - tt * 0.35 + st.o * 4) * 2.5;
            const off = st.o * spread * pinch(t) + wave * pinch(t);
            const x = pts[s][0] + normals[s][0] * off;
            const y = pts[s][1] + normals[s][1] * off;
            if (s) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
          }
          const grad = ctx.createLinearGradient(pts[0][0], pts[0][1], pts[STEPS][0], pts[STEPS][1]);
          const edge = (1 - Math.abs(st.o) * 0.55) * st.alpha * sharp;
          grad.addColorStop(0, rgba(c2, 0));
          grad.addColorStop(clamp(knot - 0.22), rgba(c2, edge * 0.8));
          grad.addColorStop(knot, rgba(c2, edge));
          grad.addColorStop(clamp(knot + 0.3), rgba(c1, edge * 0.9));
          grad.addColorStop(1, rgba(c1, 0));
          ctx.strokeStyle = grad;
          ctx.lineWidth = st.width;
          ctx.stroke();
        }

        // Hot core where the strands meet.
        const k = pts[Math.round(knot * STEPS)];
        const r = spread * 1.6;
        const g = ctx.createRadialGradient(k[0], k[1], 0, k[0], k[1], r);
        g.addColorStop(0, `rgba(255,255,255,${0.55 * sharp})`);
        g.addColorStop(0.12, rgba(c2, 0.4 * sharp));
        g.addColorStop(0.45, rgba(c2, 0.1 * sharp));
        g.addColorStop(1, rgba(c2, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(k[0], k[1], r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Speed streaks: short bright dashes running out along the arc.
      if (sharp > 0.02) {
        for (const sk of streaks) {
          ctx.beginPath();
          for (let s = 0; s <= STEPS; s += 2) {
            const t = s / STEPS;
            const off = sk.o * spread * pinch(t);
            const x = pts[s][0] + normals[s][0] * off;
            const y = pts[s][1] + normals[s][1] * off;
            if (s) ctx.lineTo(x, y);
            else ctx.moveTo(x, y);
          }
          ctx.setLineDash([sk.len, sk.gap]);
          ctx.lineDashOffset = -tt * sk.speed;
          ctx.strokeStyle = rgba(sk.o > 0 ? c1 : c2, sk.alpha * sharp);
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      // 4. Sparks riding the strands.
      for (const m of sparks) {
        if (!reducedMq.matches) m.t = (m.t + m.speed * 0.016) % 1;
        const idx = Math.floor(m.t * STEPS);
        const off = m.o * spread * pinch(m.t) + Math.sin(tt + m.drift) * 8;
        const x = pts[idx][0] + normals[idx][0] * off;
        const y = pts[idx][1] + normals[idx][1] * off;
        const fade = Math.sin(Math.PI * m.t);
        const col = m.o > 0 ? c1 : c2;
        ctx.fillStyle = rgba(col, (0.25 + 0.5 * sharp) * fade);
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
