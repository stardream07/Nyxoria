import rawStories from './stories.json';
import rawAppearance from './appearance.json';
import rawDesign from './design.json';
import rawAuthors from './authors.json';
import { normalizeDesign, type StoryDesign } from '../design';
import { CHARACTER_SUGGESTIONS, FANDOM_DESCRIPTIONS, FANDOM_GROUPS, RELATIONSHIP_SUGGESTIONS, CATEGORIES } from '../taxonomy';
import { defaultTheme, expandPreset, normalizeTheme, pickScene } from '../themes';
import type { Category, Chapter, Fandom, PublicDomainInfo, Rating, Story, StoryAppearance, ThemeSettings } from '../types';

/**
 * Supplied stories: metadata in ./stories.json, chapter text in ./text/*.txt (referenced by "file")
 * or inline as "body". The loader checks structure only. It never rewrites titles, names,
 * summaries, or chapter text, and it keeps chapter order.
 */
const texts = import.meta.glob<string>('./text/*.txt', { query: '?raw', import: 'default', eager: true });

const RATING_KEYS: Rating[] = ['general', 'teen', 'mature', 'explicit', 'not-rated'];

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim().length > 0 ? v : undefined);
const list = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0) : [];
/** Accepts epoch milliseconds or an ISO date string. */
const time = (v: unknown): number | undefined => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : undefined;
  }
  return undefined;
};

/** Finds the text of a chapter "file" reference. */
export type TextLookup = (file: string) => string | undefined;
const bundledText: TextLookup = (file) => texts[`./text/${file}`];

function toChapter(c: unknown, storyId: string, lookup: TextLookup): Chapter | null {
  if (!c || typeof c !== 'object') return null;
  const o = c as Record<string, unknown>;
  const id = str(o.id);
  if (!id) return null;
  let body: string | undefined = typeof o.body === 'string' ? o.body : undefined;
  if (body === undefined && typeof o.file === 'string') {
    body = lookup(o.file);
    if (body === undefined) console.warn(`Story "${storyId}": chapter file "${o.file}" was not found.`);
  }
  if (body === undefined) return null;
  return { id, title: str(o.title), body, note: str(o.note), publishedAt: time(o.publishedAt) };
}

function toPublicDomain(v: unknown): PublicDomainInfo | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  const firstPublished = str(o.firstPublished);
  const edition = str(o.edition);
  const editionUrl = str(o.editionUrl);
  if (!firstPublished || !edition || !editionUrl || typeof o.year !== 'number') return undefined;
  return { firstPublished, year: o.year, edition, editionUrl, frontLabel: str(o.frontLabel) };
}

/** Validates a story object from the bundle or from local storage. */
export function sanitizeStory(s: unknown, source: Story['source'], lookup: TextLookup = bundledText): Story | null {
  if (!s || typeof s !== 'object') return null;
  const o = s as Record<string, unknown>;
  const id = str(o.id);
  const title = str(o.title);
  if (!id || !title || !Array.isArray(o.chapters)) return null;
  const chapters = o.chapters.map((c) => toChapter(c, id, lookup)).filter((c): c is Chapter => c !== null);
  if (chapters.length === 0) return null;
  const rating = RATING_KEYS.includes(o.rating as Rating) ? (o.rating as Rating) : undefined;
  const publishedAt = time(o.publishedAt) ?? time(o.createdAt);
  return {
    id,
    title,
    author: str(o.author),
    authorId: str(o.authorId),
    ownerId: str(o.ownerId),
    summary: str(o.summary),
    rating,
    fandoms: list(o.fandoms),
    characters: list(o.characters),
    relationships: list(o.relationships),
    categories: list(o.categories).filter((c): c is Category => (CATEGORIES as readonly string[]).includes(c)),
    tags: list(o.tags ?? o.tropes),
    warnings: list(o.warnings),
    spoilerTags: list(o.spoilerTags),
    spoilerSummary: o.spoilerSummary === true,
    status: o.status === 'complete' ? 'complete' : 'in-progress',
    chapters,
    artwork: str(o.artwork),
    authorNote: str(o.authorNote),
    authorBio: str(o.authorBio),
    source,
    demo: o.demo === true,
    // Only shipped stories can claim to be public-domain library books.
    publicDomain: source === 'bundled' ? toPublicDomain(o.publicDomain) : undefined,
    publishedAt,
    updatedAt: time(o.updatedAt) ?? publishedAt,
  };
}

export const bundledStories: Story[] = (Array.isArray(rawStories) ? (rawStories as unknown[]) : [])
  .map((s) => sanitizeStory(s, 'bundled'))
  .filter((s): s is Story => s !== null);

const asRecord = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

function mapOverrides(v: unknown, f: (p: Partial<ThemeSettings>) => Partial<ThemeSettings>) {
  const out: Record<string, Partial<ThemeSettings>> = {};
  for (const [k, val] of Object.entries(asRecord(v))) out[k] = f(expandPreset(asRecord(val) as Partial<ThemeSettings>));
  return out;
}

/** Normalizes a stored or shipped appearance (fills defaults, expands presets, limits scene fields). */
export function normalizeAppearance(v: unknown): StoryAppearance {
  const o = asRecord(v);
  return {
    theme: normalizeTheme(expandPreset(asRecord(o.theme) as Partial<ThemeSettings>)),
    chapters: mapOverrides(o.chapters, (p) => p),
    scenes: mapOverrides(o.scenes, pickScene),
  };
}

/** The look a story ships with, used until a writer changes it on this device. */
export const shippedAppearance: Record<string, StoryAppearance> = Object.fromEntries(
  Object.entries(asRecord(rawAppearance)).map(([id, v]) => [id, normalizeAppearance(v)]),
);
export const shippedDesign: Record<string, StoryDesign> = Object.fromEntries(
  Object.entries(asRecord(rawDesign)).map(([id, v]) => [id, normalizeDesign(v)]),
);

export const blankAppearance = (): StoryAppearance => ({ theme: defaultTheme(), chapters: {}, scenes: {} });

export interface AuthorProfile {
  id: string;
  name: string;
  pronouns?: string;
  bio?: string;
  joined?: string;
  demo?: boolean;
  source: 'bundled' | 'local';
}

export const bundledAuthors: AuthorProfile[] = (Array.isArray(rawAuthors) ? (rawAuthors as unknown[]) : [])
  .map((a): AuthorProfile | null => {
    const o = asRecord(a);
    const id = str(o.id);
    const name = str(o.name);
    if (!id || !name) return null;
    return { id, name, pronouns: str(o.pronouns), bio: str(o.bio), joined: str(o.joined), demo: o.demo === true, source: 'bundled' as const };
  })
  .filter((a): a is AuthorProfile => a !== null);

/** Bundled fandom registry built from the catalog. Writers can add more on their device. */
export const bundledFandoms: Fandom[] = FANDOM_GROUPS.flatMap((g) =>
  g.options.map((name) => ({
    name,
    group: g.group,
    description: FANDOM_DESCRIPTIONS[name],
    aliases: name === "Trash of the Count's Family" ? ["Lout of Count's Family", 'TCF'] : name === 'Sherlock Holmes' ? ['ACD Holmes'] : [],
    characters: CHARACTER_SUGGESTIONS[name] ?? [],
    relationships: RELATIONSHIP_SUGGESTIONS[name] ?? [],
    source: 'bundled' as const,
  })),
);
