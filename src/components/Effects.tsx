import { useEffect, useRef, useState } from 'react';
import { resolveAsset } from '../assets';
import { FX_MAX_PARTICLES, fxHash, normalizeCustomFx } from '../customFx';
import type { CustomEffect, EffectKey, FxShape } from '../types';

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
  /** Colour index (custom effects). */
  c: number;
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
const part = (o: Partial<P>): P => ({ x: 0, y: 0, vx: 0, vy: 0, s: 1, a: 1, rot: 0, vr: 0, ph: rand(0, TAU), c: 0, ...o });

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

const SIMS: Record<Exclude<EffectKey, 'none' | 'custom'>, Sim> = {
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

/* ---------- Writer-made effects ---------- */

interface Sprite {
  /** One image per colour when tinted, otherwise a single untinted image. */
  imgs: CanvasImageSource[];
  w: number;
  h: number;
}
const sprites = new Map<string, Promise<Sprite | undefined>>();

/** Loads an uploaded or drawn picture as a small sprite (at most 128 px), tinted per colour if asked. */
function loadSprite(ref: string, colors: string[], tint: boolean): Promise<Sprite | undefined> {
  const key = `${ref}|${tint ? colors.join(',') : ''}`;
  let p = sprites.get(key);
  if (!p) {
    p = (async () => {
      const url = await resolveAsset(ref);
      if (!url) return undefined;
      const img = new Image();
      img.src = url;
      await img.decode();
      const scale = Math.min(1, 128 / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const paint = (color?: string) => {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d')!;
        g.drawImage(img, 0, 0, w, h);
        if (color) {
          g.globalCompositeOperation = 'source-atop';
          g.fillStyle = rgba(color, 0.85);
          g.fillRect(0, 0, w, h);
        }
        return c;
      };
      const base = tint ? colors.map((c) => paint(c)) : [paint()];
      const imgs: CanvasImageSource[] = typeof createImageBitmap === 'function' ? await Promise.all(base.map((c) => createImageBitmap(c))) : base;
      return { imgs, w, h };
    })().catch(() => undefined);
    sprites.set(key, p);
  }
  return p;
}

function star(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function drawShape(ctx: CanvasRenderingContext2D, shape: FxShape, p: P, col: string, a: number, t: number, sprite?: Sprite) {
  const r = p.s / 2;
  ctx.fillStyle = rgba(col, a);
  ctx.strokeStyle = rgba(col, a);
  switch (shape) {
    case 'petal':
      ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(t * 1.3 + p.ph)));
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.bezierCurveTo(r, -r, r, r * 0.6, 0, r);
      ctx.bezierCurveTo(-r, r * 0.6, -r, -r, 0, -r);
      ctx.fill();
      return;
    case 'leaf':
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.quadraticCurveTo(r * 0.9, 0, 0, r);
      ctx.quadraticCurveTo(-r * 0.9, 0, 0, -r);
      ctx.fill();
      ctx.strokeStyle = rgba('#000000', a * 0.25);
      ctx.lineWidth = Math.max(0.6, r / 8);
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.8);
      ctx.lineTo(0, r * 1.2);
      ctx.stroke();
      return;
    case 'feather':
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.38, r, 0, 0, TAU);
      ctx.fill();
      ctx.lineWidth = Math.max(0.6, r / 12);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(0, r * 1.35);
      ctx.stroke();
      return;
    case 'star':
      star(ctx, r);
      return;
    case 'streak':
      ctx.lineWidth = Math.max(1, p.s / 8);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-p.s, 0);
      ctx.lineTo(p.s, 0);
      ctx.stroke();
      return;
    case 'moth': {
      const flap = 0.3 + 0.7 * Math.abs(Math.sin(t * 7 + p.ph));
      ctx.save();
      ctx.scale(flap, 1);
      ctx.beginPath();
      ctx.ellipse(-r * 0.55, -r * 0.2, r * 0.6, r * 0.38, -0.45, 0, TAU);
      ctx.ellipse(r * 0.55, -r * 0.2, r * 0.6, r * 0.38, 0.45, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-r * 0.38, r * 0.32, r * 0.36, r * 0.24, 0.5, 0, TAU);
      ctx.ellipse(r * 0.38, r * 0.32, r * 0.36, r * 0.24, -0.5, 0, TAU);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = rgba('#000000', a * 0.35);
      ctx.beginPath();
      ctx.ellipse(0, 0.1 * r, r * 0.1, r * 0.5, 0, 0, TAU);
      ctx.fill();
      return;
    }
    case 'flake':
      ctx.lineWidth = Math.max(0.8, r / 6);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI) / 3;
        const dx = Math.cos(ang) * r;
        const dy = Math.sin(ang) * r;
        ctx.moveTo(-dx, -dy);
        ctx.lineTo(dx, dy);
      }
      ctx.stroke();
      return;
    case 'image':
      if (sprite) {
        const img = sprite.imgs[p.c % sprite.imgs.length];
        const dw = p.s * 2;
        const dh = (dw * sprite.h) / sprite.w;
        ctx.globalAlpha = a;
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        ctx.globalAlpha = 1;
        return;
      }
      break;
    default:
      break;
  }
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.6, r), 0, TAU);
  ctx.fill();
}

/** Builds a simulation from a writer's settings. */
function customSim(fx: CustomEffect, sprite?: Sprite): Sim {
  const sp = fx.speed;
  const wind = fx.wind * 60 * sp;
  const spin = fx.spin * 3;
  const nColors = fx.colors.length;
  const out = (p: P, w: number) => p.x > -w * 0.25 - p.s * 3 && p.x < w * 1.25 + p.s * 3;
  return {
    base: Math.round(30 + fx.density * 170),
    composite: fx.glow >= 0.5 && (fx.shape === 'dot' || fx.shape === 'star') ? 'lighter' : undefined,
    spawn: (w, h, initial) => {
      const s = fx.size * rand(0.65, 1.25);
      const common = { s, a: rand(0.55, 0.95), rot: rand(0, TAU), vr: rand(-1, 1) * spin, c: Math.floor(Math.random() * nColors) };
      switch (fx.motion) {
        case 'rise':
          return part({ ...common, x: rand(0, w), y: initial ? rand(0, h * 1.1) : h + rand(s * 2, 60), vx: rand(-8, 8) * sp, vy: -rand(25, 60) * sp });
        case 'drift': {
          const dir = fx.wind < 0 ? -1 : 1;
          return part({ ...common, x: initial ? rand(0, w) : dir > 0 ? -rand(s * 2, 60) : w + rand(s * 2, 60), y: rand(-0.05 * h, h), vx: dir * rand(35, 80) * sp, vy: rand(-4, 12) * sp });
        }
        case 'swirl':
          return part({ ...common, x: rand(0, w), y: initial ? rand(0, h) : -s * 2, vx: rand(20, 60), vy: rand(12, 30) * sp });
        case 'float':
          return part({ ...common, x: rand(0, w), y: rand(0, h), vx: rand(-14, 14) * sp, vy: rand(-14, 14) * sp });
        case 'twinkle':
          return part({ ...common, x: rand(0, w), y: rand(0, h), vy: rand(0.6, 2.2) * sp });
        default:
          return part({ ...common, x: rand(-0.1 * w, w * 1.1), y: initial ? rand(-h * 0.2, h) : rand(-60, -s * 2), vx: rand(-8, 8) * sp, vy: rand(30, 70) * sp });
      }
    },
    step: (p, dt, w, h, t) => {
      p.rot += p.vr * dt;
      switch (fx.motion) {
        case 'rise':
          p.y += p.vy * dt;
          p.x += (p.vx + wind + Math.sin(t * 0.8 + p.ph) * 14 * sp) * dt;
          return p.y > -p.s * 3 && out(p, w);
        case 'drift':
          p.x += (p.vx + wind * 0.5) * dt;
          p.y += (p.vy + Math.sin(t * 0.7 + p.ph) * 16 * sp) * dt;
          return p.x > -80 - p.s * 2 && p.x < w + 80 + p.s * 2 && p.y < h + p.s * 3;
        case 'swirl':
          p.x += (Math.cos(t * sp * 1.2 + p.ph) * p.vx + wind) * dt;
          p.y += (p.vy + Math.sin(t * sp * 1.2 + p.ph) * p.vx * 0.6) * dt;
          return p.y < h + p.s * 3 && out(p, w);
        case 'float':
          p.vx = clamp(p.vx + Math.sin(t * 0.7 + p.ph) * 8 * sp * dt, -18 * sp, 18 * sp);
          p.vy = clamp(p.vy + Math.cos(t * 0.5 + p.ph * 1.3) * 8 * sp * dt, -18 * sp, 18 * sp);
          p.x += (p.vx + wind * 0.3) * dt;
          p.y += p.vy * dt;
          if (p.x < 0) p.x = w;
          if (p.x > w) p.x = 0;
          if (p.y < 0 || p.y > h) p.vy *= -1;
          return true;
        case 'twinkle':
          return true;
        default:
          p.y += p.vy * dt;
          p.x += (p.vx + wind + Math.sin(t * 0.9 + p.ph) * 18 * sp) * dt;
          return p.y < h + p.s * 3 && out(p, w);
      }
    },
    draw: (ctx, p, t) => {
      const col = fx.colors[p.c] ?? fx.colors[0];
      let a = p.a;
      if (fx.motion === 'twinkle') a *= 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * p.vy * 1.6 + p.ph));
      if (fx.glow > 0) {
        ctx.fillStyle = rgba(col, a * 0.22 * fx.glow);
        ctx.beginPath();
        ctx.arc(p.x, p.y, (p.s / 2) * (1.8 + 2.4 * fx.glow), 0, TAU);
        ctx.fill();
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(fx.shape === 'streak' ? Math.atan2(fx.motion === 'drift' ? 0 : p.vy, p.vx + wind) : p.rot);
      drawShape(ctx, fx.shape, p, col, a, t, sprite);
      ctx.restore();
    },
  };
}

interface Props {
  effect: EffectKey;
  color: string;
  intensity: number;
  /** Settings when `effect` is 'custom'. */
  custom?: CustomEffect;
  /** Inactive canvases fade out, then stop animating. */
  active: boolean;
}

export function EffectCanvas({ effect, color, intensity, custom, active }: Props) {
  const customKey = effect === 'custom' ? fxHash(custom) : '';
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
    const fx = effect === 'custom' ? normalizeCustomFx(custom) : undefined;
    let sim: Sim = fx ? customSim(fx) : SIMS[effect as Exclude<EffectKey, 'none' | 'custom'>];
    // A picture sprite draws nothing until it has loaded (or falls back to dots if it can't).
    let ready = !(fx?.shape === 'image' && fx.image);
    let dead = false;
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
      const n = Math.min(FX_MAX_PARTICLES, Math.max(1, Math.round(sim.base * clamp(intensity, 0.1, 1) * scale)));
      parts = Array.from({ length: n }, () => sim.spawn(w, h, true));
      canvas.dataset.count = String(n);
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible || !ready) return;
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
    if (!ready && fx?.image) {
      loadSprite(fx.image, fx.colors, fx.tint).then((sprite) => {
        if (dead) return;
        sim = customSim(sprite ? fx : { ...fx, shape: 'dot' }, sprite);
        parts = [];
        resize();
        ready = true;
        canvas.dataset.sprite = sprite ? 'loaded' : 'failed';
      });
    }
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
    // `custom` is tracked through its hash so a new object with the same settings doesn't restart the canvas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effect, color, intensity, live, customKey]);

  if (effect === 'none') return null;
  return <canvas ref={ref} className={`fx${active ? ' is-active' : ''}`} data-effect={effect} data-fx={customKey || undefined} aria-hidden="true" />;
}
