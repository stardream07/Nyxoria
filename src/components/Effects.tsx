import { useEffect, useRef, useState } from 'react';
import type { EffectKey } from '../types';

export function useReducedMotion(): boolean {
  const query = '(prefers-reduced-motion: reduce)';
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setReduced(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return reduced;
}

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  s: number;
  a: number;
  rot: number;
  vr: number;
  ph: number;
}

interface Sim {
  /** Particle count at 1280x720 and intensity 1. */
  base: number;
  fixed?: boolean;
  composite?: GlobalCompositeOperation;
  spawn: (w: number, h: number, initial: boolean) => P;
  /** Return false to respawn the particle. */
  step: (p: P, dt: number, w: number, h: number, t: number) => boolean;
  draw: (ctx: CanvasRenderingContext2D, p: P, t: number, color: string, h: number) => void;
  extra?: (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, color: string) => void;
}

const TAU = Math.PI * 2;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const part = (o: Partial<P>): P => ({ x: 0, y: 0, vx: 0, vy: 0, s: 1, a: 1, rot: 0, vr: 0, ph: rand(0, TAU), ...o });

function rgba(hex: string, alpha: number) {
  const n = /^#[0-9a-f]{6}$/i.test(hex) ? parseInt(hex.slice(1), 16) : 0xffffff;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(alpha, 0, 1).toFixed(3)})`;
}

const glow = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, a: number) => {
  ctx.fillStyle = rgba(color, a * 0.16);
  ctx.beginPath();
  ctx.arc(x, y, r * 4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rgba(color, a);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
};

const SIMS: Record<Exclude<EffectKey, 'none'>, Sim> = {
  rain: {
    base: 170,
    spawn: (w, h, initial) =>
      part({ x: rand(-0.1 * w, w * 1.1), y: initial ? rand(-h, h) : rand(-h * 0.3, -20), vx: -110, vy: rand(650, 1000), s: rand(10, 24), a: rand(0.18, 0.45) }),
    step: (p, dt, _w, h) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      return p.y < h + 30;
    },
    draw: (ctx, p, _t, c) => {
      ctx.strokeStyle = rgba(c, p.a);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + (p.vx * p.s) / p.vy, p.y + p.s);
      ctx.stroke();
    },
  },
  petals: {
    base: 34,
    spawn: (w, h, initial) =>
      part({ x: rand(0, w), y: initial ? rand(-h * 0.2, h) : rand(-60, -20), vx: rand(-15, 25), vy: rand(28, 60), s: rand(5, 10), a: rand(0.45, 0.8), rot: rand(0, TAU), vr: rand(-1.5, 1.5) }),
    step: (p, dt, w, h, t) => {
      p.y += p.vy * dt;
      p.x += (p.vx + Math.sin(t * 0.9 + p.ph) * 28) * dt;
      p.rot += p.vr * dt;
      return p.y < h + 30 && p.x > -40 && p.x < w + 40;
    },
    draw: (ctx, p, t, c) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(t * 1.3 + p.ph)));
      ctx.fillStyle = rgba(c, p.a);
      ctx.beginPath();
      ctx.moveTo(0, -p.s);
      ctx.bezierCurveTo(p.s, -p.s, p.s, p.s * 0.6, 0, p.s);
      ctx.bezierCurveTo(-p.s, p.s * 0.6, -p.s, -p.s, 0, -p.s);
      ctx.fill();
      ctx.restore();
    },
  },
  feathers: {
    base: 12,
    spawn: (w, h, initial) =>
      part({ x: rand(0, w), y: initial ? rand(-h * 0.2, h) : -40, vx: rand(-8, 8), vy: rand(14, 28), s: rand(9, 16), a: rand(0.35, 0.65) }),
    step: (p, dt, _w, h, t) => {
      p.y += p.vy * dt * (0.8 + 0.5 * Math.sin(t * 0.8 + p.ph));
      p.x += (p.vx + Math.sin(t * 0.6 + p.ph) * 40) * dt;
      p.rot = Math.sin(t * 0.6 + p.ph) * 0.7;
      return p.y < h + 40;
    },
    draw: (ctx, p, _t, c) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = rgba(c, p.a);
      ctx.beginPath();
      ctx.ellipse(0, 0, p.s * 0.38, p.s, 0, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = rgba(c, p.a + 0.2);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, -p.s);
      ctx.lineTo(0, p.s * 1.35);
      ctx.stroke();
      ctx.restore();
    },
  },
  stars: {
    base: 130,
    spawn: (w, h) => part({ x: rand(0, w), y: rand(0, h), s: rand(0.5, 1.7), a: rand(0.3, 1), vr: rand(0.6, 2.2) }),
    step: () => true,
    draw: (ctx, p, t, c) => {
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * p.vr + p.ph));
      ctx.fillStyle = rgba(c, p.a * tw);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.s, 0, TAU);
      ctx.fill();
    },
    extra: (ctx, w, h, t, c) => {
      // A shooting star every 7 seconds, at a pseudo-random spot.
      const cycle = t % 7;
      if (cycle > 0.9) return;
      const k = Math.floor(t / 7);
      const r1 = ((k * 9301 + 49297) % 233280) / 233280;
      const r2 = ((k * 4271 + 1031) % 233280) / 233280;
      const sx = w * (0.2 + 0.7 * r1);
      const sy = h * (0.05 + 0.35 * r2);
      const prog = cycle / 0.9;
      const x = sx - prog * 260;
      const y = sy + prog * 120;
      const g = ctx.createLinearGradient(x, y, x + 90, y - 42);
      g.addColorStop(0, rgba(c, 0.9 * (1 - prog)));
      g.addColorStop(1, rgba(c, 0));
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 90, y - 42);
      ctx.stroke();
    },
  },
  embers: {
    base: 45,
    composite: 'lighter',
    spawn: (w, h, initial) =>
      part({ x: rand(0, w), y: initial ? rand(0, h) : h + 10, vx: rand(-10, 10), vy: -rand(20, 55), s: rand(0.8, 2.2), a: rand(0.4, 0.9) }),
    step: (p, dt, _w, _h, t) => {
      p.y += p.vy * dt;
      p.x += (p.vx + Math.sin(t * 1.7 + p.ph) * 12) * dt;
      return p.y > -20;
    },
    draw: (ctx, p, t, c, h) => glow(ctx, p.x, p.y, p.s, c, p.a * (0.6 + 0.4 * Math.sin(t * 6 + p.ph)) * clamp(p.y / h, 0.1, 1)),
  },
  snow: {
    base: 90,
    spawn: (w, h, initial) =>
      part({ x: rand(0, w), y: initial ? rand(0, h) : -10, vx: rand(-6, 6), vy: rand(18, 48), s: rand(1, 3), a: rand(0.5, 0.9) }),
    step: (p, dt, _w, h, t) => {
      p.y += p.vy * dt;
      p.x += (p.vx + Math.sin(t * 0.7 + p.ph) * 14) * dt;
      return p.y < h + 10;
    },
    draw: (ctx, p, _t, c) => {
      ctx.fillStyle = rgba(c, p.a);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.s, 0, TAU);
      ctx.fill();
    },
  },
  ash: {
    base: 70,
    spawn: (w, h, initial) =>
      part({ x: rand(-0.1 * w, w), y: initial ? rand(0, h) : -10, vx: rand(8, 22), vy: rand(10, 28), s: rand(0.8, 2.6), a: rand(0.25, 0.6), rot: rand(0, TAU), vr: rand(-2, 2) }),
    step: (p, dt, w, h, t) => {
      p.y += p.vy * dt;
      p.x += (p.vx + Math.sin(t * 0.5 + p.ph) * 10) * dt;
      p.rot += p.vr * dt;
      return p.y < h + 10 && p.x < w + 20;
    },
    draw: (ctx, p, _t, c) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = rgba(c, p.a);
      ctx.fillRect(-p.s, -p.s * 0.5, p.s * 2, p.s);
      ctx.restore();
    },
  },
  fireflies: {
    base: 24,
    composite: 'lighter',
    spawn: (w, h) => part({ x: rand(0, w), y: rand(h * 0.15, h), vx: rand(-12, 12), vy: rand(-12, 12), s: rand(1.2, 2.4), a: rand(0.5, 1), vr: rand(0.8, 2) }),
    step: (p, dt, w, h, t) => {
      p.vx = clamp(p.vx + Math.sin(t * 0.7 + p.ph) * 8 * dt, -18, 18);
      p.vy = clamp(p.vy + Math.cos(t * 0.5 + p.ph * 1.3) * 8 * dt, -18, 18);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
      return true;
    },
    draw: (ctx, p, t, c) => glow(ctx, p.x, p.y, p.s, c, p.a * (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * p.vr + p.ph)))),
  },
  motes: {
    base: 45,
    spawn: (w, h) => part({ x: rand(0, w), y: rand(0, h), vx: rand(-6, 6), vy: rand(-8, 3), s: rand(0.6, 1.8), a: rand(0.15, 0.45) }),
    step: (p, dt, w, h, t) => {
      p.x += (p.vx + Math.sin(t * 0.3 + p.ph) * 4) * dt;
      p.y += p.vy * dt;
      if (p.x < -5) p.x = w + 5;
      if (p.x > w + 5) p.x = -5;
      if (p.y < -5) p.y = h + 5;
      if (p.y > h + 5) p.y = -5;
      return true;
    },
    draw: (ctx, p, t, c) => {
      ctx.fillStyle = rgba(c, p.a * (0.6 + 0.4 * Math.sin(t * 0.8 + p.ph)));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.s, 0, TAU);
      ctx.fill();
    },
  },
  fog: {
    base: 7,
    fixed: true,
    spawn: (w, h) => part({ x: rand(-0.2 * w, w), y: rand(h * 0.2, h * 1.05), vx: rand(6, 16) * (Math.random() < 0.5 ? -1 : 1), s: rand(0.3, 0.5) * Math.max(w, h), a: rand(0.06, 0.12) }),
    step: (p, dt, w) => {
      p.x += p.vx * dt;
      if (p.x < -p.s) p.x = w + p.s;
      if (p.x > w + p.s) p.x = -p.s;
      return true;
    },
    draw: (ctx, p, _t, c) => {
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.s);
      g.addColorStop(0, rgba(c, p.a));
      g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g;
      ctx.fillRect(p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
    },
  },
};

interface Props {
  effect: EffectKey;
  color: string;
  intensity: number;
  /** Inactive canvases fade out, then stop animating. */
  active: boolean;
}

export function EffectCanvas({ effect, color, intensity, active }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(active);

  useEffect(() => {
    if (active) {
      setLive(true);
      return;
    }
    const t = window.setTimeout(() => setLive(false), 1600);
    return () => window.clearTimeout(t);
  }, [active]);

  useEffect(() => {
    if (effect === 'none' || !live) return;
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const sim = SIMS[effect];
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 1;
    let h = 1;
    let parts: P[] = [];
    let raf = 0;
    let visible = true;
    let last = performance.now();
    const t0 = last;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const nw = Math.max(1, r.width);
      const nh = Math.max(1, r.height);
      if (Math.abs(nw - w) < 1 && Math.abs(nh - h) < 1 && parts.length) return;
      w = nw;
      h = nh;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const scale = sim.fixed ? 1 : clamp((w * h) / (1280 * 720), 0.35, 1.6);
      const n = Math.max(1, Math.round(sim.base * clamp(intensity, 0.1, 1) * scale));
      parts = Array.from({ length: n }, () => sim.spawn(w, h, true));
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      const t = (now - t0) / 1000;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = sim.composite ?? 'source-over';
      for (let i = 0; i < parts.length; i++) {
        if (!sim.step(parts[i], dt, w, h, t)) parts[i] = sim.spawn(w, h, false);
        sim.draw(ctx, parts[i], t, color, h);
      }
      sim.extra?.(ctx, w, h, t, color);
      ctx.globalCompositeOperation = 'source-over';
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(canvas);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [effect, color, intensity, live]);

  if (effect === 'none') return null;
  return <canvas ref={ref} className={`fx${active ? ' is-active' : ''}`} data-effect={effect} aria-hidden="true" />;
}
