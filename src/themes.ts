import type { CSSProperties } from 'react';
import { normalizeCustomFx } from './customFx';
import type {
  CleanTone,
  DividerKey,
  EffectKey,
  FontKey,
  PresetKey,
  PresetValues,
  ThemeSettings,
} from './types';

export const FONTS: Record<FontKey, { label: string; stack: string }> = {
  serif: { label: 'Classic serif', stack: 'Georgia, "Times New Roman", serif' },
  garamond: { label: 'Garamond', stack: '"EB Garamond", Garamond, Georgia, serif' },
  cormorant: { label: 'Cormorant', stack: '"Cormorant Garamond", Georgia, serif' },
  cinzel: { label: 'Cinzel capitals', stack: 'Cinzel, "Trajan Pro", Georgia, serif' },
  blackletter: {
    label: 'Blackletter',
    stack: '"UnifrakturCook", "Old English Text MT", Georgia, serif',
  },
  script: { label: 'Script', stack: '"Great Vibes", "Brush Script MT", cursive' },
  sans: { label: 'Clean sans', stack: 'system-ui, "Segoe UI", Roboto, Arial, sans-serif' },
  mono: { label: 'Typewriter', stack: '"Courier New", Courier, monospace' },
  fell: { label: 'Old printed (Fell)', stack: '"IM Fell English", Georgia, serif' },
  spectral: { label: 'Spectral', stack: 'Spectral, Georgia, serif' },
};

export const DIVIDERS: Record<Exclude<DividerKey, 'custom'>, { label: string; glyph: string }> = {
  none: { label: 'None', glyph: '' },
  rule: { label: 'Thin rule', glyph: '' },
  flourish: { label: 'Flourish', glyph: '❦' },
  stars: { label: 'Stars', glyph: '✦ ✧ ✦' },
  thorns: { label: 'Thorns', glyph: '⸙ ✠ ⸙' },
  candle: { label: 'Candle', glyph: '🕯' },
  eye: { label: 'Watching eye', glyph: '◉' },
  wing: { label: 'Wings', glyph: '❧ ✧ ☙' },
};

export const EFFECTS: Record<EffectKey, string> = {
  none: 'None',
  rain: 'Rain',
  petals: 'Rose petals',
  feathers: 'Drifting feathers',
  stars: 'Twinkling stars',
  embers: 'Rising embers',
  snow: 'Snow',
  fireflies: 'Fireflies',
  motes: 'Dust in the light',
  fog: 'Rolling fog',
  ash: 'Falling ash and dust',
  custom: 'My own effect',
};

export const PRESET_LABELS: Record<PresetKey, string> = {
  plain: 'Plain parchment',
  gothic: 'Gothic',
  celestial: 'Celestial',
  romance: 'Romance',
  'dark-academia': 'Dark academia',
  dreamscape: 'Dreamscape',
  'cold-rain': 'Cold rain',
  'rose-dawn': 'Rose dawn',
  seraph: 'Seraph',
  battlefield: 'Battlefield dust',
};

export const PRESETS: Record<PresetKey, PresetValues> = {
  plain: {
    bg: '#fbf6e9', text: '#2b2418', accent: '#8a6a1f', panel: '#f3ead3',
    headingFont: 'garamond', bodyFont: 'garamond',
    background: 'solid', gradientTo: '#efe3c3', bgDim: 0.35,
    divider: 'rule', customDivider: '',
    effect: 'none', effectColor: '#c9a85a', effectIntensity: 0.5, desaturate: 0,
  },
  gothic: {
    bg: '#14101a', text: '#e9e0ec', accent: '#d2506f', panel: '#1f1827',
    headingFont: 'blackletter', bodyFont: 'garamond',
    background: 'gradient', gradientTo: '#3a1022', bgDim: 0.5,
    divider: 'thorns', customDivider: '',
    effect: 'fog', effectColor: '#b9a6c9', effectIntensity: 0.6, desaturate: 0,
  },
  celestial: {
    bg: '#0d1330', text: '#eceeff', accent: '#e8cf8a', panel: '#182049',
    headingFont: 'cinzel', bodyFont: 'cormorant',
    background: 'gradient', gradientTo: '#2d2266', bgDim: 0.45,
    divider: 'stars', customDivider: '',
    effect: 'stars', effectColor: '#fff6d8', effectIntensity: 0.7, desaturate: 0,
  },
  romance: {
    bg: '#fff1f2', text: '#4a2030', accent: '#b83a62', panel: '#ffe0e6',
    headingFont: 'script', bodyFont: 'cormorant',
    background: 'gradient', gradientTo: '#ffd3de', bgDim: 0.3,
    divider: 'flourish', customDivider: '',
    effect: 'petals', effectColor: '#d9466f', effectIntensity: 0.5, desaturate: 0,
  },
  'dark-academia': {
    bg: '#1e1812', text: '#eadfc8', accent: '#c29a5b', panel: '#2b2219',
    headingFont: 'cinzel', bodyFont: 'garamond',
    background: 'gradient', gradientTo: '#3b2a1a', bgDim: 0.5,
    divider: 'candle', customDivider: '',
    effect: 'motes', effectColor: '#e9c98b', effectIntensity: 0.6, desaturate: 0,
  },
  dreamscape: {
    bg: '#1d1538', text: '#fff3ea', accent: '#ffc79a', panel: '#2a1f4a',
    headingFont: 'cormorant', bodyFont: 'cormorant',
    background: 'gradient', gradientTo: '#a8455c', bgDim: 0.45,
    divider: 'flourish', customDivider: '',
    effect: 'petals', effectColor: '#e2506c', effectIntensity: 0.6, desaturate: 0,
  },
  'cold-rain': {
    bg: '#161d24', text: '#dce4ea', accent: '#9db4c6', panel: '#1f2830',
    headingFont: 'cormorant', bodyFont: 'garamond',
    background: 'gradient', gradientTo: '#2c3a46', bgDim: 0.5,
    divider: 'rule', customDivider: '',
    effect: 'rain', effectColor: '#b8c7d4', effectIntensity: 0.7, desaturate: 0,
  },
  'rose-dawn': {
    bg: '#2a1720', text: '#fbecee', accent: '#f3a6b4', panel: '#3a2029',
    headingFont: 'cormorant', bodyFont: 'garamond',
    background: 'gradient', gradientTo: '#7c3b4b', bgDim: 0.45,
    divider: 'flourish', customDivider: '',
    effect: 'feathers', effectColor: '#fff4ea', effectIntensity: 0.6, desaturate: 0,
  },
  seraph: {
    bg: '#f7f3ea', text: '#2a2622', accent: '#8a6b2f', panel: '#efe8d8',
    headingFont: 'cormorant', bodyFont: 'spectral',
    background: 'gradient', gradientTo: '#dde2ea', bgDim: 0.3,
    divider: 'wing', customDivider: '',
    effect: 'feathers', effectColor: '#b9a77a', effectIntensity: 0.45, desaturate: 0,
  },
  battlefield: {
    bg: '#2b2925', text: '#e4dfd3', accent: '#c9b083', panel: '#35322c',
    headingFont: 'fell', bodyFont: 'spectral',
    background: 'gradient', gradientTo: '#4f483e', bgDim: 0.55,
    divider: 'rule', customDivider: '',
    effect: 'ash', effectColor: '#cfc6b4', effectIntensity: 0.7, desaturate: 0.6,
  },
};

export const defaultTheme = (): ThemeSettings => ({ preset: 'plain', ...PRESETS.plain, reveal: false });

/** Merge stored data over defaults so older saved settings keep working. */
export const normalizeTheme = (t: Partial<ThemeSettings> | undefined): ThemeSettings => {
  const out: ThemeSettings = { ...defaultTheme(), ...(t ?? {}) };
  if (out.customFx !== undefined || out.effect === 'custom') out.customFx = normalizeCustomFx(out.customFx);
  if (!(out.effect in EFFECTS)) out.effect = 'none';
  return out;
};

/** If a partial names a known preset, fill in that preset's values under the explicit ones. */
export function expandPreset(t: Partial<ThemeSettings>): Partial<ThemeSettings> {
  const p = t.preset;
  return p && p !== 'custom' && p in PRESETS ? { ...PRESETS[p], ...t } : t;
}

/**
 * Fields a scene may override. Fonts, dividers, artwork and reveal stay per chapter,
 * so the text never reflows mid-chapter while the reader scrolls between scenes.
 */
export const SCENE_FIELDS = [
  'preset',
  'bg',
  'text',
  'accent',
  'panel',
  'background',
  'gradientTo',
  'bgImage',
  'bgDim',
  'effect',
  'effectColor',
  'effectIntensity',
  'desaturate',
  'customFx',
] as const satisfies readonly (keyof ThemeSettings)[];

export function pickScene(t: Partial<ThemeSettings>): Partial<ThemeSettings> {
  const out: Record<string, unknown> = {};
  for (const k of SCENE_FIELDS) if (k in t) out[k] = t[k];
  if (out.customFx !== undefined) out.customFx = normalizeCustomFx(out.customFx);
  return out as Partial<ThemeSettings>;
}

/**
 * Distraction-free reading: keeps the author's palette, fonts and background (gradient or image),
 * and drops animated effects, artwork, dividers, reveal animations and desaturation filters.
 */
export function focusTheme(t: ThemeSettings): ThemeSettings {
  return { ...t, effect: 'none', reveal: false, artwork: null, divider: 'none' };
}

/** Accessibility override: neutral reader colors, keeping the author's fonts and layout. */
export function ownColorsTheme(t: ThemeSettings, tone: CleanTone): ThemeSettings {
  const c = cleanTheme(tone);
  return { ...t, bg: c.bg, text: c.text, accent: c.accent, panel: c.panel, background: 'solid', bgImage: null, desaturate: 0, gradientTo: c.bg };
}

/** Fully neutral theme (reader's colors and a plain serif). */
export function cleanTheme(tone: CleanTone): ThemeSettings {
  const tones: Record<CleanTone, { bg: string; text: string; accent: string; panel: string }> = {
    light: { bg: '#ffffff', text: '#1a1a1a', accent: '#6b4f10', panel: '#f2f2f2' },
    sepia: { bg: '#f4ecd8', text: '#3b3226', accent: '#6b4f10', panel: '#eadfc4' },
    dark: { bg: '#121212', text: '#e6e6e6', accent: '#d9b866', panel: '#1e1e1e' },
  };
  return {
    ...defaultTheme(),
    ...tones[tone],
    preset: 'custom',
    headingFont: 'serif',
    bodyFont: 'serif',
    background: 'solid',
    divider: 'none',
    effect: 'none',
    reveal: false,
    artwork: null,
    bgImage: null,
  };
}

export function themeVars(t: ThemeSettings): CSSProperties {
  return {
    '--t-bg': t.bg,
    '--t-text': t.text,
    '--t-accent': t.accent,
    '--t-panel': t.panel,
    '--t-gradient-to': t.gradientTo,
    '--t-bg-soft': `color-mix(in srgb, ${t.panel} 82%, transparent)`,
  } as CSSProperties;
}

const hexOk = (h: string) => /^#[0-9a-fA-F]{6}$/.test(h);

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #rrggbb colors; 0 when either is invalid. */
export function contrastRatio(a: string, b: string): number {
  if (!hexOk(a) || !hexOk(b)) return 0;
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Worst-case text contrast across the background (both gradient ends when a gradient is used). */
export function themeContrast(t: ThemeSettings): number {
  const a = contrastRatio(t.text, t.bg);
  return t.background === 'gradient' ? Math.min(a, contrastRatio(t.text, t.gradientTo)) : a;
}
