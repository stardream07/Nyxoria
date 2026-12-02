import type { CustomEffect, FxMotion, FxShape } from './types';

/** Writer-made particle effects: defaults, labels and validation shared by the editor, the reader and storage. */

export const FX_SHAPES: Record<FxShape, string> = {
  dot: 'Dots of light',
  petal: 'Petals',
  leaf: 'Leaves',
  feather: 'Feathers',
  star: 'Stars',
  streak: 'Streaks',
  moth: 'Moths',
  flake: 'Snowflakes',
  image: 'My own picture',
};

export const FX_MOTIONS: Record<FxMotion, string> = {
  fall: 'Fall',
  drift: 'Drift sideways',
  rise: 'Rise',
  swirl: 'Swirl',
  float: 'Float and wander',
  twinkle: 'Stay and twinkle',
};

/** Most particles a custom effect may put on screen at once. */
export const FX_MAX_PARTICLES = 400;

export const defaultCustomFx = (): CustomEffect => ({
  shape: 'petal',
  motion: 'fall',
  speed: 1,
  size: 8,
  density: 0.5,
  colors: ['#e8b4c8'],
  glow: 0,
  spin: 0.4,
  wind: 0.1,
  image: null,
  tint: false,
});

const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const isRef = (v: unknown): v is string => typeof v === 'string' && /^(asset:|data:image\/)/.test(v) && v.length < 2_000_000;

/** Fills defaults and clamps every field. Unknown fields are dropped. */
export function normalizeCustomFx(v: unknown): CustomEffect {
  const d = defaultCustomFx();
  const o = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  const colors = Array.isArray(o.colors) ? o.colors.filter(isHex).map((c) => c.toLowerCase()).slice(0, 3) : [];
  const shape = typeof o.shape === 'string' && o.shape in FX_SHAPES ? (o.shape as FxShape) : d.shape;
  const image = isRef(o.image) ? o.image : null;
  return {
    shape: shape === 'image' && !image ? 'dot' : shape,
    motion: typeof o.motion === 'string' && o.motion in FX_MOTIONS ? (o.motion as FxMotion) : d.motion,
    speed: num(o.speed, 0.2, 3, d.speed),
    size: num(o.size, 2, 40, d.size),
    density: num(o.density, 0.1, 1, d.density),
    colors: colors.length ? colors : d.colors,
    glow: num(o.glow, 0, 1, d.glow),
    spin: num(o.spin, 0, 1, d.spin),
    wind: num(o.wind, -1, 1, d.wind),
    image,
    tint: o.tint === true,
  };
}

/** Stable short key for a custom effect (used to tell canvases apart). */
export function fxHash(fx: CustomEffect | undefined): string {
  if (!fx) return '';
  const s = JSON.stringify([fx.shape, fx.motion, fx.speed, fx.size, fx.density, fx.colors, fx.glow, fx.spin, fx.wind, fx.image ?? '', fx.tint]);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/** A custom effect the writer saved by name, so it can be reused in other chapters, scenes and mood shifts. */
export interface SavedEffect {
  id: string;
  name: string;
  fx: CustomEffect;
}

export function normalizeSavedEffects(v: unknown): SavedEffect[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x) => x && typeof x === 'object' && typeof x.id === 'string')
    .slice(0, 40)
    .map((x) => ({ id: String(x.id).slice(0, 60), name: (typeof x.name === 'string' ? x.name.trim() : '').slice(0, 60) || 'Untitled effect', fx: normalizeCustomFx(x.fx) }));
}

/** Starting points for the Effect maker. Every one is just settings; the writer can change all of it. */
export const FX_STARTERS: { name: string; fx: CustomEffect }[] = [
  { name: 'Lantern sparks', fx: { ...defaultCustomFx(), shape: 'dot', motion: 'rise', speed: 0.7, size: 3, density: 0.4, colors: ['#f6cf7d', '#e88b3a'], glow: 0.8, spin: 0, wind: 0.1 } },
  { name: 'Autumn leaves', fx: { ...defaultCustomFx(), shape: 'leaf', motion: 'drift', speed: 0.9, size: 11, density: 0.35, colors: ['#c0612b', '#d9a441', '#8a3b1f'], spin: 0.6, wind: 0.5 } },
  { name: 'Night moths', fx: { ...defaultCustomFx(), shape: 'moth', motion: 'float', speed: 0.6, size: 10, density: 0.2, colors: ['#d8cdb8'], glow: 0.3, spin: 0 , wind: 0 } },
  { name: 'Snow globe', fx: { ...defaultCustomFx(), shape: 'flake', motion: 'swirl', speed: 0.6, size: 7, density: 0.5, colors: ['#ffffff', '#cfe3ff'], spin: 0.3, wind: 0 } },
  { name: 'Wishing stars', fx: { ...defaultCustomFx(), shape: 'star', motion: 'twinkle', speed: 1, size: 6, density: 0.4, colors: ['#fff3c4', '#c8b6ff'], glow: 0.6, spin: 0.2, wind: 0 } },
];
