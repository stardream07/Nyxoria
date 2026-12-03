import { normalizeCustomFx, normalizeSavedEffects, type SavedEffect } from './customFx';
import { normalizeGlossary, type GlossNote } from './glossary';
import type { FontKey, ThemeSettings } from './types';

/**
 * StoryDesign: everything about a story's presentation beyond the color/font theme.
 * One config drives both the Atelier preview and the Reading Room, so they always match.
 */
export type MotifKey = 'none' | 'eye' | 'halo' | 'wing' | 'rose' | 'moon' | 'key' | 'sword' | 'feather' | 'star' | 'thorn';
export type AmbienceKey = 'none' | 'rain' | 'wind' | 'drone' | 'chimes' | 'heartbeat' | 'fire';

export type LandingBlockKind = 'cover' | 'title' | 'summary' | 'meta' | 'epigraph' | 'illustration' | 'chapters' | 'authorNote' | 'motif';
export interface LandingBlock {
  id: string;
  kind: LandingBlockKind;
  visible: boolean;
  width: 'narrow' | 'wide' | 'full';
  align: 'left' | 'center';
  /** Epigraph text, or caption for an illustration. */
  text?: string;
  /** Illustration image (asset reference or URL). */
  image?: string | null;
}
export type LandingLayout = 'cathedral' | 'diptych' | 'gallery';

export interface CoverDesign {
  style: 'painted' | 'engraved' | 'minimal' | 'image';
  image?: string | null;
  motif: MotifKey;
  frame: 'none' | 'gilded' | 'thorn' | 'halo';
  titleFont: FontKey;
  bg: string;
  bg2: string;
  ink: string;
  accent: string;
  subtitle?: string;
}

export interface ChapterLayoutDesign {
  layout: 'classic' | 'wide' | 'margins';
  dropCap: boolean;
  opening: 'none' | 'fade' | 'veil' | 'title-card';
  ending: 'none' | 'seal' | 'fade-out' | 'quote';
  endingText?: string;
}

export interface MotionDesign {
  pageTransition: 'none' | 'fade' | 'veil' | 'page';
  /** Seconds for scene and mood crossfades. */
  sceneFade: number;
  reveal: 'fade' | 'rise' | 'blur';
}

export type LayerKind =
  // A. inline visuals
  | 'margin'
  | 'illustration'
  | 'inline'
  | 'hotspot'
  | 'character'
  // B. atmosphere
  | 'mood'
  | 'light'
  | 'overlay'
  | 'parallax'
  | 'audio'
  // C. story events
  | 'quote'
  | 'cinematic'
  | 'flashback'
  | 'interruption';
export type LayerTrigger = 'visible' | 'reach' | 'click' | 'scene';
/** What the layer is attached to. */
export type LayerTarget = 'paragraph' | 'range' | 'opening' | 'transition' | 'scene';
export interface TextRange {
  /** Character offsets inside the paragraph's text. */
  start: number;
  end: number;
  /** The exact selected words, used to re-find the range if the paragraph is edited. */
  quote: string;
}

export type InlineEffect = 'glow' | 'shimmer' | 'ink' | 'whisper' | 'tremble' | 'redacted';
export type LightKind = 'candle' | 'moon' | 'dawn' | 'flicker' | 'darkness' | 'spotlight';
export type OverlayKind = 'vignette' | 'grain' | 'fog' | 'wash' | 'scanlines';
export type CinematicKind = 'fade-black' | 'letterbox' | 'iris' | 'title-card';
export type FlashbackKind = 'sepia' | 'monochrome' | 'dream' | 'grain';
export type InterruptionKind = 'flash' | 'tremble' | 'tear' | 'static' | 'blackout';

export interface NarrativeLayer {
  id: string;
  chapterId: string;
  /** Index among the chapter's paragraphs (scene breaks not counted). Unused for opening/transition. */
  anchor: number;
  /** Start of the anchored paragraph, used to re-find it if the text is edited. */
  anchorText: string;
  target?: LayerTarget;
  /** Sentence or selection inside the anchored paragraph. */
  range?: TextRange;
  /** Scene number for scene-targeted layers. */
  scene?: number;
  /** Flashbacks run from the anchor paragraph through this one. */
  endAnchor?: number;
  endAnchorText?: string;
  kind: LayerKind;
  trigger: LayerTrigger;
  motif?: MotifKey;
  image?: string | null;
  side?: 'left' | 'right';
  placement?: 'beside-left' | 'beside-right' | 'full' | 'reveal';
  caption?: string;
  /** Character name for character art. */
  name?: string;
  /** Pull-quote text, cinematic title, or the image prompt an AI suggested. */
  text?: string;
  prompt?: string;
  /** Mood shift: scene-safe theme fields applied from this passage on. */
  mood?: Partial<ThemeSettings>;
  sound?: AmbienceKey;
  inlineEffect?: InlineEffect;
  light?: LightKind;
  overlay?: OverlayKind;
  cinematic?: CinematicKind;
  flashback?: FlashbackKind;
  interruption?: InterruptionKind;
  /** 0 to 1 */
  intensity?: number;
  color?: string;
  /** AI or rule suggestions start unapproved and never render until the author approves them. */
  approved: boolean;
  source: 'author' | 'ai' | 'rules';
  /** A suggestion the writer changed before accepting ("AI-suggested, edited by you"). */
  edited?: boolean;
  note?: string;
}

export const LAYER_LABELS: Record<LayerKind, { group: 'Inline visuals' | 'Atmosphere' | 'Story events'; label: string; help: string }> = {
  margin: { group: 'Inline visuals', label: 'Margin motif', help: 'A small symbol beside the passage.' },
  illustration: { group: 'Inline visuals', label: 'Illustration', help: 'An image beside the text or across the full width.' },
  inline: { group: 'Inline visuals', label: 'Living words', help: 'The selected words glow, shimmer, bleed ink, whisper, tremble or un-redact.' },
  hotspot: { group: 'Inline visuals', label: 'Hidden detail', help: 'The selected words open a small card with an image or note when touched.' },
  character: { group: 'Inline visuals', label: 'Character art', help: 'A character portrait beside the text, or a dramatic reveal.' },
  mood: { group: 'Atmosphere', label: 'Atmosphere shift', help: 'New background, palette and particles from this passage on.' },
  light: { group: 'Atmosphere', label: 'Lighting', help: 'Candlelight, moonlight, dawn, flicker, darkness or a spotlight.' },
  overlay: { group: 'Atmosphere', label: 'Overlay', help: 'Vignette, film grain, fog, color wash or scanlines.' },
  parallax: { group: 'Atmosphere', label: 'Parallax backdrop', help: 'An illustration behind the text that drifts as the reader scrolls.' },
  audio: { group: 'Atmosphere', label: 'Sound change', help: 'Switch the ambient sound.' },
  quote: { group: 'Story events', label: 'Inscription', help: 'A pull quote copied from the passage.' },
  cinematic: { group: 'Story events', label: 'Cinematic transition', help: 'Letterbox, iris, fade to black or a title card.' },
  flashback: { group: 'Story events', label: 'Memory / flashback', help: 'A run of paragraphs shown as a memory.' },
  interruption: { group: 'Story events', label: 'Visual interruption', help: 'A single flash, tremor, tear, burst of static or blackout.' },
};

export interface StoryDesign {
  cover: CoverDesign;
  landing: { layout: LandingLayout; blocks: LandingBlock[] };
  chapter: ChapterLayoutDesign;
  motion: MotionDesign;
  /** Recurring motif shown at scene breaks and chapter ends. */
  motif: MotifKey;
  ambience: { sound: AmbienceKey; volume: number };
  layers: NarrativeLayer[];
  /** Effects the writer made and saved by name for this story. */
  effects: SavedEffect[];
  /** Notes on words in the story, shown to readers in a popover. */
  glossary: GlossNote[];
}

export const MOTIFS: Record<MotifKey, string> = {
  none: 'None',
  eye: 'Watching eye',
  halo: 'Halo',
  wing: 'Wing',
  rose: 'Rose',
  moon: 'Crescent moon',
  key: 'Key',
  sword: 'Sword',
  feather: 'Feather',
  star: 'Star',
  thorn: 'Thorns',
};

export const AMBIENCES: Record<AmbienceKey, string> = {
  none: 'Silence',
  rain: 'Rain',
  wind: 'Wind',
  drone: 'Low drone',
  chimes: 'Distant chimes',
  heartbeat: 'Heartbeat',
  fire: 'Crackling fire',
};

export const LANDING_LABELS: Record<LandingBlockKind, string> = {
  cover: 'Cover',
  title: 'Title and author',
  summary: 'Summary',
  meta: 'Tags and warnings',
  epigraph: 'Epigraph',
  illustration: 'Illustration',
  chapters: 'Chapter list',
  authorNote: "Author's note",
  motif: 'Motif ornament',
};

export const uid = (p = '') => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const defaultBlocks = (): LandingBlock[] =>
  (['cover', 'title', 'meta', 'summary', 'authorNote', 'chapters'] as LandingBlockKind[]).map((kind) => ({
    id: kind,
    kind,
    visible: true,
    width: kind === 'cover' ? 'wide' : 'narrow',
    align: 'center',
  }));

export const defaultDesign = (): StoryDesign => ({
  cover: {
    style: 'painted',
    image: null,
    motif: 'halo',
    frame: 'gilded',
    titleFont: 'cormorant',
    bg: '#efe6d2',
    bg2: '#c9b48a',
    ink: '#2b2418',
    accent: '#8a6a1f',
  },
  landing: { layout: 'cathedral', blocks: defaultBlocks() },
  chapter: { layout: 'classic', dropCap: false, opening: 'fade', ending: 'none' },
  motion: { pageTransition: 'fade', sceneFade: 1.4, reveal: 'rise' },
  motif: 'none',
  ambience: { sound: 'none', volume: 0.35 },
  layers: [],
  effects: [],
  glossary: [],
});

const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Merges stored or shipped data over defaults so older saves keep working. */
export function normalizeDesign(v: unknown): StoryDesign {
  const d = defaultDesign();
  const o = rec(v);
  const landing = rec(o.landing);
  const blocks = Array.isArray(landing.blocks) ? (landing.blocks as LandingBlock[]).filter((b) => b && b.id && b.kind) : d.landing.blocks;
  return {
    cover: { ...d.cover, ...rec(o.cover) },
    landing: { layout: (landing.layout as LandingLayout) ?? d.landing.layout, blocks },
    chapter: { ...d.chapter, ...rec(o.chapter) },
    motion: { ...d.motion, ...rec(o.motion) },
    motif: (o.motif as MotifKey) ?? d.motif,
    ambience: { ...d.ambience, ...rec(o.ambience) },
    layers: Array.isArray(o.layers)
      ? (o.layers as NarrativeLayer[])
          .filter((l) => l && l.id && l.chapterId)
          .map((l) => (l.mood?.customFx !== undefined ? { ...l, mood: { ...l.mood, customFx: normalizeCustomFx(l.mood.customFx) } } : l))
      : [],
    effects: normalizeSavedEffects(o.effects),
    glossary: normalizeGlossary(o.glossary),
  };
}
