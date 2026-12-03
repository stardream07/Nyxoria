import { AMBIENCES, MOTIFS, uid, type AmbienceKey, type ChapterLayoutDesign, type CoverDesign, type LayerKind, type LayerTrigger, type MotifKey, type MotionDesign, type NarrativeLayer } from '../design';
import { anchorTextOf } from '../narrative';
import { FX_MOTIONS, FX_SHAPES, normalizeCustomFx } from '../customFx';
import { DIVIDERS, EFFECTS, FONTS } from '../themes';
import type { BackgroundKey, CustomEffect, DividerKey, EffectKey, FontKey, ThemeSettings } from '../types';

export type Source = 'ai' | 'rules';

export interface IdentitySuggestion {
  id: string;
  source: Source;
  summary: string;
  rationale: string;
  theme: Partial<ThemeSettings>;
  cover: Partial<CoverDesign>;
  motif?: MotifKey;
  ambience?: AmbienceKey;
  motion: Partial<MotionDesign>;
  chapterLayout: Partial<ChapterLayoutDesign>;
  coverPrompt: string;
}
export interface SceneSuggestion {
  id: string;
  source: Source;
  chapterId: string;
  scene: number;
  note: string;
  theme: Partial<ThemeSettings>;
}
export interface CoverConcept {
  id: string;
  source: Source;
  title: string;
  description: string;
  prompt: string;
}

export const ALLOWED = {
  fonts: Object.keys(FONTS),
  dividers: [...Object.keys(DIVIDERS), 'custom'],
  // Writer-made effects are never proposed by the AI; it picks only from the built-in ones.
  effects: Object.keys(EFFECTS).filter((k) => k !== 'custom'),
  motifs: Object.keys(MOTIFS),
  ambiences: Object.keys(AMBIENCES),
};

const hex = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined);
const oneOf = <T extends string>(v: unknown, list: readonly string[]) => (typeof v === 'string' && list.includes(v) ? (v as T) : undefined);
const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined);
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const prune = <T extends object>(o: T): Partial<T> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;

/** Keeps only known theme fields with valid values. Anything else from a model is dropped. */
export function cleanTheme(v: unknown): Partial<ThemeSettings> {
  const o = rec(v);
  return prune({
    bg: hex(o.bg),
    gradientTo: hex(o.gradientTo),
    text: hex(o.text),
    accent: hex(o.accent),
    panel: hex(o.panel),
    headingFont: oneOf<FontKey>(o.headingFont, ALLOWED.fonts),
    bodyFont: oneOf<FontKey>(o.bodyFont, ALLOWED.fonts),
    background: oneOf<BackgroundKey>(o.background, ['solid', 'gradient']),
    divider: oneOf<DividerKey>(o.divider, ALLOWED.dividers.filter((d) => d !== 'custom')),
    effect: oneOf<EffectKey>(o.effect, ALLOWED.effects),
    effectColor: hex(o.effectColor),
    effectIntensity: num(o.effectIntensity, 0.2, 1),
    desaturate: num(o.desaturate, 0, 1),
  });
}

/** Values a model may use when turning a description into a particle effect. Pictures are never generated this way. */
export const EFFECT_ALLOWED = {
  shapes: Object.keys(FX_SHAPES).filter((k) => k !== 'image'),
  motions: Object.keys(FX_MOTIONS),
};

export interface EffectSuggestion {
  source: Source;
  fx: CustomEffect;
  /** One sentence from the model, or the words the rules understood. */
  summary: string;
  understood?: { word: string; meaning: string }[];
  unknown?: string[];
}

/** Validates a model's effect settings: known shapes and motions only, every number clamped, at most three colours. */
export function cleanCustomEffect(v: unknown): { fx: CustomEffect; summary: string } {
  const o = rec(v);
  const e = rec(o.effect);
  const fx = normalizeCustomFx({ ...e, image: null, tint: false, shape: oneOf(e.shape, EFFECT_ALLOWED.shapes) ?? 'dot' });
  return { fx, summary: text(o.summary, 240) };
}

export interface GlossSuggestion {
  romanization: string;
  gloss: string;
  /** Babel Cabinet ids the model thought related, kept only if they exist in the list it was given. */
  related: string[];
}
/** Validates a model's glossary help: short text only, and cabinet ids from the allowed list. */
export function cleanGloss(v: unknown, allowedIds: string[]): GlossSuggestion {
  const o = rec(v);
  const related = Array.isArray(o.related) ? [...new Set(o.related.filter((x): x is string => typeof x === 'string' && allowedIds.includes(x)))].slice(0, 5) : [];
  return { romanization: text(o.romanization, 80), gloss: text(o.gloss, 400), related };
}

export function cleanIdentity(v: unknown, source: Source): IdentitySuggestion {
  const o = rec(v);
  const c = rec(o.cover);
  const m = rec(o.motion);
  const l = rec(o.chapterLayout);
  return {
    id: uid('id'),
    source,
    summary: text(o.summary, 300) || 'A visual identity for this story.',
    rationale: text(o.rationale, 800),
    theme: { ...cleanTheme(o.theme), preset: 'custom' },
    cover: prune({
      style: oneOf<CoverDesign['style']>(c.style, ['painted', 'engraved', 'minimal']),
      motif: oneOf<MotifKey>(c.motif, ALLOWED.motifs),
      frame: oneOf<CoverDesign['frame']>(c.frame, ['none', 'gilded', 'thorn', 'halo']),
      titleFont: oneOf<FontKey>(c.titleFont, ALLOWED.fonts),
      bg: hex(c.bg),
      bg2: hex(c.bg2),
      ink: hex(c.ink),
      accent: hex(c.accent),
      subtitle: text(c.subtitle, 80) || undefined,
    }),
    motif: oneOf<MotifKey>(o.motif, ALLOWED.motifs),
    ambience: oneOf<AmbienceKey>(o.ambience, ALLOWED.ambiences),
    motion: prune({
      pageTransition: oneOf<MotionDesign['pageTransition']>(m.pageTransition, ['none', 'fade', 'veil', 'page']),
      sceneFade: num(m.sceneFade, 0.6, 3),
      reveal: oneOf<MotionDesign['reveal']>(m.reveal, ['fade', 'rise', 'blur']),
    }),
    chapterLayout: prune({
      layout: oneOf<ChapterLayoutDesign['layout']>(l.layout, ['classic', 'wide', 'margins']),
      dropCap: typeof l.dropCap === 'boolean' ? l.dropCap : undefined,
      opening: oneOf<ChapterLayoutDesign['opening']>(l.opening, ['none', 'fade', 'veil', 'title-card']),
      ending: oneOf<ChapterLayoutDesign['ending']>(l.ending, ['none', 'seal', 'fade-out', 'quote']),
    }),
    coverPrompt: text(o.coverPrompt, 1500),
  };
}

export function cleanScenes(v: unknown, valid: { chapterId: string; scenes: number }[], source: Source): SceneSuggestion[] {
  const list = Array.isArray(rec(v).scenes) ? (rec(v).scenes as unknown[]) : [];
  return list
    .map((x) => {
      const o = rec(x);
      const ch = valid.find((c) => c.chapterId === o.chapterId);
      const scene = typeof o.scene === 'number' ? Math.floor(o.scene) : -1;
      if (!ch || scene < 0 || scene >= ch.scenes) return null;
      return { id: uid('sc'), source, chapterId: ch.chapterId, scene, note: text(o.note, 300), theme: cleanTheme(o.theme) };
    })
    .filter((x): x is SceneSuggestion => x !== null);
}

/**
 * Turns suggested moments into unapproved layers. Paragraph numbers must exist; quotes must be
 * exact substrings of the paragraph (otherwise the quote is dropped, never invented).
 */
export function cleanMoments(v: unknown, chapters: { id: string; paragraphs: string[] }[], source: Source): NarrativeLayer[] {
  const list = Array.isArray(rec(v).moments) ? (rec(v).moments as unknown[]) : [];
  const out: NarrativeLayer[] = [];
  for (const x of list.slice(0, 12)) {
    const o = rec(x);
    const ch = chapters.find((c) => c.id === o.chapterId);
    const para = typeof o.paragraph === 'number' ? Math.floor(o.paragraph) : -1;
    if (!ch || para < 0 || para >= ch.paragraphs.length) continue;
    const kind = oneOf<LayerKind>(o.kind, ['margin', 'illustration', 'mood', 'quote', 'audio']);
    if (!kind) continue;
    const quote = text(o.quote, 400);
    if (kind === 'quote' && (!quote || !ch.paragraphs[para].includes(quote))) continue;
    const mood = kind === 'mood' ? cleanTheme(o.mood) : undefined;
    if (kind === 'mood' && (!mood || Object.keys(mood).length === 0)) continue;
    const sound = kind === 'audio' ? oneOf<AmbienceKey>(o.sound, ALLOWED.ambiences) : undefined;
    if (kind === 'audio' && !sound) continue;
    out.push({
      id: uid('ly'),
      chapterId: ch.id,
      anchor: para,
      anchorText: anchorTextOf(ch.paragraphs[para]),
      kind,
      trigger: oneOf<LayerTrigger>(o.trigger, ['visible', 'reach', 'click', 'scene']) ?? 'reach',
      motif: kind === 'margin' ? oneOf<MotifKey>(o.motif, ALLOWED.motifs) ?? 'eye' : undefined,
      side: 'right',
      caption: text(o.caption, 80) || undefined,
      text: kind === 'quote' ? quote : undefined,
      prompt: kind === 'illustration' ? text(o.prompt, 1500) || undefined : undefined,
      image: null,
      mood,
      sound,
      approved: false,
      source,
      note: text(o.reason, 300) || undefined,
    });
  }
  return out;
}

export function cleanCovers(v: unknown, source: Source): CoverConcept[] {
  const list = Array.isArray(rec(v).concepts) ? (rec(v).concepts as unknown[]) : [];
  return list
    .slice(0, 4)
    .map((x) => {
      const o = rec(x);
      const prompt = text(o.prompt, 1500);
      return prompt ? { id: uid('cv'), source, title: text(o.title, 60) || 'Concept', description: text(o.description, 400), prompt } : null;
    })
    .filter((x): x is CoverConcept => x !== null);
}
