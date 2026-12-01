/**
 * Story content. Supplied stories are never modified by the app.
 * Presentation lives in StoryAppearance (theme engine) and StoryDesign (cover, landing page,
 * layout, motion and narrative layers). Both are shared by the Atelier and the Reading Room.
 */
export interface Chapter {
  id: string;
  /** Optional chapter title. When missing, the reader shows "Chapter n" or the story title. */
  title?: string;
  /** Text. Paragraphs are separated by blank lines; wording is rendered unchanged. */
  body: string;
  /** Optional author's note for this chapter. */
  note?: string;
  publishedAt?: number;
}

export type Rating = 'general' | 'teen' | 'mature' | 'explicit' | 'not-rated';
export type Category = 'Gen' | 'F/M' | 'M/M' | 'F/F' | 'Multi' | 'Other';
export type Status = 'complete' | 'in-progress';

export interface Story {
  id: string;
  title: string;
  /** Author display name exactly as supplied. Missing means "Anonymous". */
  author?: string;
  /** Links to an author profile when one exists. */
  authorId?: string;
  /** Who manages the story here (moderation, comment settings). Defaults to the author. */
  ownerId?: string;
  summary?: string;
  rating?: Rating;
  fandoms: string[];
  characters: string[];
  /** "A/B" for romantic, "A & B" for platonic. */
  relationships: string[];
  categories: Category[];
  tags: string[];
  warnings: string[];
  /** Characters, relationships or tags the author marked as spoilers. Warnings can never be hidden. */
  spoilerTags: string[];
  /** The summary itself is a spoiler. */
  spoilerSummary?: boolean;
  status: Status;
  chapters: Chapter[];
  /** Optional cover artwork URL or asset reference. */
  artwork?: string;
  authorNote?: string;
  authorBio?: string;
  /** 'bundled' ships with the app and is read-only. 'local' was written on this device. */
  source: 'bundled' | 'local';
  /** Example content written to demonstrate the platform. */
  demo?: boolean;
  /** Set for public-domain books shelved in the archive's library (source works, not fan works). */
  publicDomain?: PublicDomainInfo;
  publishedAt?: number;
  updatedAt?: number;
}

export interface PublicDomainInfo {
  /** Where and when the work first appeared, e.g. "The Strand Magazine, July 1891". */
  firstPublished: string;
  year: number;
  /** The edition the text was taken from, and its public page. */
  edition: string;
  editionUrl: string;
  /** Heading for the story's front matter (shown where an author's note would be), e.g. "Preface". */
  frontLabel?: string;
}

export interface Fandom {
  name: string;
  group: string;
  description?: string;
  aliases: string[];
  characters: string[];
  relationships: string[];
  source: 'bundled' | 'local';
}

export type PresetKey =
  | 'plain'
  | 'gothic'
  | 'celestial'
  | 'romance'
  | 'dark-academia'
  | 'dreamscape'
  | 'cold-rain'
  | 'rose-dawn'
  | 'seraph'
  | 'battlefield';
export type FontKey =
  | 'serif'
  | 'garamond'
  | 'cormorant'
  | 'cinzel'
  | 'blackletter'
  | 'script'
  | 'sans'
  | 'mono'
  | 'fell'
  | 'spectral';
export type DividerKey = 'none' | 'rule' | 'flourish' | 'stars' | 'thorns' | 'candle' | 'eye' | 'wing' | 'custom';
export type BackgroundKey = 'solid' | 'gradient' | 'image';
export type EffectKey =
  | 'none'
  | 'rain'
  | 'petals'
  | 'feathers'
  | 'stars'
  | 'embers'
  | 'snow'
  | 'fireflies'
  | 'motes'
  | 'fog'
  | 'ash';

/** Presentation values a preset controls. Uploaded images are never touched by presets. */
export interface PresetValues {
  bg: string;
  text: string;
  accent: string;
  panel: string;
  headingFont: FontKey;
  bodyFont: FontKey;
  background: BackgroundKey;
  gradientTo: string;
  bgDim: number;
  divider: DividerKey;
  customDivider: string;
  effect: EffectKey;
  effectColor: string;
  /** 0.2 to 1 */
  effectIntensity: number;
  /** 0 to 1: desaturates the scene's backdrop (war, memory, dust). */
  desaturate: number;
}

export interface ThemeSettings extends PresetValues {
  preset: PresetKey | 'custom';
  /** Background image (asset reference, URL or data URL). null = explicitly none. */
  bgImage?: string | null;
  /** Chapter header artwork (asset reference, URL or data URL). null = explicitly none. */
  artwork?: string | null;
  /** Paragraphs fade in as they scroll into view. */
  reveal: boolean;
}

/**
 * Theme for one story: story-wide, optional chapter overrides (any field),
 * and optional scene overrides keyed "chapterId:sceneIndex" (colors, background, effect only).
 */
export interface StoryAppearance {
  theme: ThemeSettings;
  chapters: Record<string, Partial<ThemeSettings>>;
  scenes: Record<string, Partial<ThemeSettings>>;
}

export type ReaderFont = 'author' | 'serif' | 'sans';
export type CleanTone = 'light' | 'sepia' | 'dark';
/** Immersive shows everything the author designed. Focus keeps palette, fonts and background, drops decoration. */
export type ReadingMode = 'immersive' | 'focus';

export interface ReaderPrefs {
  fontSize: number; // px
  lineHeight: number; // unitless
  paraSpacing: number; // em
  width: number; // ch
  font: ReaderFont;
  mode: ReadingMode;
  /** Accessibility override: replace the author's colors with a neutral tone. */
  ownColors: boolean;
  cleanTone: CleanTone;
  /** Animated effects (rain, petals...). */
  storyEffects: boolean;
  /** Narrative layers (illustrations, motifs, mood shifts). */
  layers: boolean;
  /** Clickable/interactive story elements (chapter openings, click-to-reveal). */
  interactive: boolean;
  audio: boolean;
  transitions: boolean;
  /** 'hide' blurs author-marked spoilers until clicked. */
  spoilers: 'hide' | 'show';
  /** Site-wide drifting light. */
  atmosphere: boolean;
  librarian: boolean;
  /** Lighting for Nyxoria's own pages. Stories always keep their own palettes. */
  siteTheme: SiteTheme;
  /** When the doorway entrance plays. */
  entrance: 'first' | 'always' | 'never';
  /** Glossary notes on words in stories (they also show in distraction-free mode). */
  glossary: boolean;
  /** Mature and Explicit fan art: blurred until clicked ('ask') or shown. */
  matureArt: 'ask' | 'show';
}

export type SiteTheme = 'twilight' | 'daylight';
