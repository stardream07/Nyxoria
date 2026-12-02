import type { AmbienceKey, FlashbackKind, LightKind, NarrativeLayer, OverlayKind, TextRange } from './design';
import type { Block } from './text';
import { pickScene } from './themes';
import type { ThemeSettings } from './types';

/** Block index of each paragraph (scene breaks are not paragraphs). */
export function paragraphBlocks(blocks: Block[]): number[] {
  const out: number[] = [];
  blocks.forEach((b, i) => b.kind === 'p' && out.push(i));
  return out;
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();

/** FNV-1a, base36. Stable across sessions and browsers. */
function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * A unique, stable id for every paragraph: a hash of its text plus how many identical paragraphs
 * came before it (so repeated lines like "Human" still get distinct ids). Comments and layers store it.
 */
export function paragraphIds(paras: string[]): string[] {
  const seen = new Map<string, number>();
  return paras.map((p) => {
    const h = hash(norm(p));
    const n = seen.get(h) ?? 0;
    seen.set(h, n + 1);
    return `p${h}${n ? `-${n}` : ''}`;
  });
}

/**
 * Finds the paragraph a layer is attached to. Uses the stored index when the text still matches,
 * otherwise searches for the remembered opening words, so edits above a layer don't misplace it.
 */
export function resolveAnchor(paras: string[], layer: Pick<NarrativeLayer, 'anchor' | 'anchorText'>): number {
  const want = norm(layer.anchorText ?? '').slice(0, 32);
  if (!want) return layer.anchor < paras.length ? layer.anchor : -1;
  if (paras[layer.anchor] && norm(paras[layer.anchor]).startsWith(want)) return layer.anchor;
  const found = paras.findIndex((p) => norm(p).startsWith(want));
  if (found >= 0) return found;
  return paras.findIndex((p) => norm(p).includes(want));
}

/** Where a paragraph-level target now lives: id first, then remembered words, then the old position. */
export function resolveParagraph(
  paras: string[],
  ids: string[],
  t: { paraId?: string; index: number; anchorText: string },
): { index: number; moved: boolean } {
  if (t.paraId) {
    const i = ids.indexOf(t.paraId);
    if (i >= 0) return { index: i, moved: false };
  }
  const i = resolveAnchor(paras, { anchor: t.index, anchorText: t.anchorText });
  if (i >= 0) return { index: i, moved: !!t.paraId };
  return { index: -1, moved: true };
}

/** Re-finds a text range after edits: same offsets if the quote still matches, else the first occurrence. */
export function resolveRange(text: string, r: TextRange): TextRange | null {
  if (text.slice(r.start, r.end) === r.quote) return r;
  const at = text.indexOf(r.quote);
  return at >= 0 ? { start: at, end: at + r.quote.length, quote: r.quote } : null;
}

export const anchorTextOf = (p: string) => p.replace(/\s+/g, ' ').trim().slice(0, 48);

export interface PlacedLayer extends NarrativeLayer {
  /** Paragraph index after re-anchoring (-1 for chapter-level layers). */
  para: number;
  /** Block index of that paragraph (-1 for chapter-level layers). */
  block: number;
  /** Paragraph index where a flashback ends. */
  endPara?: number;
}

export function placeLayers(blocks: Block[], layers: NarrativeLayer[]): PlacedLayer[] {
  const pb = paragraphBlocks(blocks);
  const paras = pb.map((i) => blocks[i].text);
  const out: PlacedLayer[] = [];
  for (const l of layers) {
    if (l.target === 'opening' || l.target === 'transition') {
      out.push({ ...l, para: -1, block: -1 });
      continue;
    }
    if (l.target === 'scene' && l.scene !== undefined) {
      const bi = blocks.findIndex((b) => b.kind === 'p' && b.scene === l.scene);
      if (bi >= 0) out.push({ ...l, para: pb.indexOf(bi), block: bi, trigger: 'scene' });
      continue;
    }
    const para = resolveAnchor(paras, l);
    if (para < 0) continue;
    let range = l.range;
    if (range) {
      const r = resolveRange(paras[para], range);
      if (!r) continue;
      range = r;
    }
    // Flashbacks always have an end; a mood shift may have one ("until paragraph …"), otherwise it lasts to the end of its scene.
    const ends = l.kind === 'flashback' || (l.kind === 'mood' && (l.endAnchorText !== undefined || l.endAnchor !== undefined));
    const endPara = ends ? Math.max(para, l.endAnchorText ? resolveAnchor(paras, { anchor: l.endAnchor ?? para, anchorText: l.endAnchorText }) : (l.endAnchor ?? para)) : undefined;
    out.push({ ...l, range, para, block: pb[para], endPara });
  }
  return out;
}

export interface Segment {
  /** Block index where this look begins. */
  start: number;
  theme: ThemeSettings;
  key: string;
  sound?: AmbienceKey;
  light?: { kind: LightKind; intensity: number };
  overlay?: { kind: OverlayKind; intensity: number; color?: string };
  parallax?: { image: string; intensity: number };
  flashback?: FlashbackKind;
}

const SEGMENT_KINDS = new Set(['mood', 'audio', 'light', 'overlay', 'parallax', 'flashback']);

/**
 * Splits a chapter into visual segments. Each scene starts one. Atmosphere layers (mood, sound,
 * lighting, overlay, parallax) start another from their passage and carry forward within the scene.
 * Flashbacks start a segment and end after their last paragraph. Click-triggered shifts apply once clicked.
 */
export function buildSegments(
  blocks: Block[],
  sceneThemes: ThemeSettings[],
  layers: PlacedLayer[],
  clicked: ReadonlySet<string>,
  baseSound: AmbienceKey,
): Segment[] {
  const segs: Segment[] = [];
  const seen = new Set<number>();
  blocks.forEach((b, i) => {
    if (b.kind === 'p' && !seen.has(b.scene)) {
      seen.add(b.scene);
      segs.push({ start: i, theme: sceneThemes[b.scene] ?? sceneThemes[0], key: `scene-${b.scene}` });
    }
  });
  if (segs.length === 0 && sceneThemes[0]) segs.push({ start: 0, theme: sceneThemes[0], key: 'scene-0' });
  const pb = paragraphBlocks(blocks);

  const shifts = layers
    .filter((l) => l.block >= 0 && SEGMENT_KINDS.has(l.kind))
    .filter((l) => l.trigger !== 'click' || clicked.has(l.id))
    .map((l) => {
      let start = l.block;
      if (l.trigger === 'scene') {
        const scene = blocks[l.block]?.scene;
        start = blocks.findIndex((b) => b.kind === 'p' && b.scene === scene);
      }
      return { l, start };
    })
    .sort((a, b) => a.start - b.start);

  const at = (start: number) => [...segs].filter((s) => s.start <= start).sort((a, b) => a.start - b.start).pop();
  const ensure = (start: number, from: Segment, key: string): Segment => {
    const existing = segs.find((s) => s.start === start);
    if (existing) {
      existing.key += `+${key}`;
      return existing;
    }
    const s: Segment = { ...from, start, key: `${from.key}+${key}` };
    segs.push(s);
    return s;
  };

  for (const { l, start } of shifts) {
    const prev = at(start);
    if (!prev) continue;
    const scene = blocks[start]?.scene;
    // Flashback: a closed span. Restore the earlier look after its last paragraph.
    if (l.kind === 'flashback') {
      const endBlock = pb[l.endPara ?? l.para] ?? start;
      const after = blocks.findIndex((b, i) => i > endBlock && b.kind === 'p');
      if (after >= 0 && !segs.some((s) => s.start === after)) segs.push({ ...at(after)!, start: after, key: `${at(after)!.key}-after-${l.id}` });
      const s = ensure(start, prev, l.id);
      s.flashback = l.flashback ?? 'sepia';
      for (const x of segs) if (x.start > start && x.start <= endBlock) x.flashback = s.flashback;
      continue;
    }
    const apply = (s: Segment) => {
      if (l.kind === 'mood' && l.mood) s.theme = { ...s.theme, ...pickScene(l.mood) };
      if (l.kind === 'audio' && l.sound) s.sound = l.sound;
      if (l.kind === 'light' && l.light) s.light = { kind: l.light, intensity: l.intensity ?? 0.6 };
      if (l.kind === 'overlay' && l.overlay) s.overlay = { kind: l.overlay, intensity: l.intensity ?? 0.5, color: l.color };
      if (l.kind === 'parallax' && l.image) s.parallax = { image: l.image, intensity: l.intensity ?? 0.5 };
    };
    // A mood with an end restores the earlier look after its last paragraph.
    const endBlock = l.kind === 'mood' && l.endPara !== undefined ? pb[l.endPara] : undefined;
    if (endBlock !== undefined) {
      const after = blocks.findIndex((b, i) => i > endBlock && b.kind === 'p');
      if (after >= 0 && !segs.some((s) => s.start === after)) segs.push({ ...at(after)!, start: after, key: `${at(after)!.key}-after-${l.id}` });
    }
    const s = ensure(start, prev, l.id);
    apply(s);
    // Atmosphere carries forward within its scene (or up to its end); later segments in that span inherit it.
    for (const x of segs) if (x.start > start && blocks[x.start]?.scene === scene && (endBlock === undefined || x.start <= endBlock)) apply(x);
  }
  return segs.sort((a, b) => a.start - b.start).map((s) => ({ ...s, sound: s.sound ?? baseSound }));
}

export interface Mark {
  start: number;
  end: number;
  /** CSS classes to add to the covered text. */
  cls: string[];
  ids: string[];
}

/**
 * Cuts a paragraph into spans so that overlapping marks (comment highlights, living words, hotspots)
 * can all be shown. The text itself is never changed, only wrapped.
 */
export function splitMarks(text: string, marks: Mark[]): { text: string; cls: string[]; ids: string[] }[] {
  if (!marks.length) return [{ text, cls: [], ids: [] }];
  const cuts = new Set([0, text.length]);
  for (const m of marks) {
    cuts.add(Math.max(0, Math.min(text.length, m.start)));
    cuts.add(Math.max(0, Math.min(text.length, m.end)));
  }
  const points = [...cuts].sort((a, b) => a - b);
  const out: { text: string; cls: string[]; ids: string[] }[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (a === b) continue;
    const covering = marks.filter((m) => m.start <= a && m.end >= b);
    out.push({ text: text.slice(a, b), cls: [...new Set(covering.flatMap((m) => m.cls))], ids: covering.flatMap((m) => m.ids) });
  }
  return out;
}
