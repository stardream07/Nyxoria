import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  blankAppearance,
  bundledFandoms,
  bundledStories,
  normalizeAppearance,
  sanitizeStory,
  shippedAppearance,
  shippedDesign,
} from './content';
import { defaultDesign, normalizeDesign, type StoryDesign } from './design';
import { readJSON, usePersisted } from './storage';
import { sameTag, uniqueSorted } from './taxonomy';
import { pickScene } from './themes';
import type { Fandom, ReaderPrefs, Story, StoryAppearance, ThemeSettings } from './types';

/** Studio sandbox (no story selected) is stored under this key. */
export const SANDBOX_ID = '__sandbox__';

export const DEFAULT_PREFS: ReaderPrefs = {
  fontSize: 19,
  lineHeight: 1.7,
  paraSpacing: 1,
  width: 66,
  font: 'author',
  mode: 'immersive',
  ownColors: false,
  cleanTone: 'light',
  storyEffects: true,
  layers: true,
  interactive: true,
  audio: false,
  transitions: true,
  spoilers: 'hide',
  atmosphere: true,
  librarian: true,
  siteTheme: 'twilight',
  entrance: 'first',
  glossary: true,
  matureArt: 'ask',
};

/**
 * Older versions had a single "clean" switch that replaced the story's look with plain white.
 * It now maps to distraction-free mode, which keeps the author's palette and fonts.
 */
function loadPrefs(): ReaderPrefs {
  const stored = readJSON<Record<string, unknown>>('kindly.prefs.v1', {});
  const merged = { ...DEFAULT_PREFS, ...stored } as ReaderPrefs & { clean?: boolean };
  if (stored.mode === undefined && stored.clean === true) merged.mode = 'focus';
  delete merged.clean;
  return merged;
}

type Setter<T> = (u: T | ((p: T) => T)) => void;

export interface AppState {
  prefs: ReaderPrefs;
  setPrefs: (patch: Partial<ReaderPrefs>) => void;
  stories: Story[];
  /** False until the public-domain library chunk has loaded (or failed to). */
  libraryReady: boolean;
  getStory: (id: string | undefined) => Story | undefined;
  saveStory: (s: Story) => void;
  deleteStory: (id: string) => void;
  fandoms: Fandom[];
  getFandom: (name: string) => Fandom | undefined;
  saveFandom: (f: Fandom) => void;
  addToFandom: (name: string, kind: 'characters' | 'relationships', value: string) => void;
  /** Adds a fan nickname ("Drarry") to a relationship in a fandom, adding the relationship too if it is new. */
  addShipName: (fandom: string, relationship: string, name: string) => void;
  getAppearance: (storyId: string) => StoryAppearance;
  setAppearance: Setter<Record<string, StoryAppearance>>;
  resetAppearance: (storyId: string) => void;
  hasShippedLook: (storyId: string) => boolean;
  getDesign: (storyId: string) => StoryDesign;
  updateDesign: (storyId: string, fn: (d: StoryDesign) => StoryDesign) => void;
}

const Ctx = createContext<AppState | null>(null);

/** Local edits win; otherwise the story's shipped look; otherwise plain parchment. */
export function baseAppearance(all: Record<string, StoryAppearance>, id: string): StoryAppearance {
  const local = all[id];
  if (local) return normalizeAppearance(local);
  return shippedAppearance[id] ?? blankAppearance();
}
export function baseDesign(all: Record<string, StoryDesign>, id: string): StoryDesign {
  const local = all[id];
  if (local) return normalizeDesign(local);
  return shippedDesign[id] ?? defaultDesign();
}

/** Union of two nickname maps, keyed by relationship (case-insensitive). */
function mergeShipNames(a: Fandom['shipNames'], b: Fandom['shipNames']): Fandom['shipNames'] {
  if (!b) return a;
  const out: Record<string, string[]> = { ...(a ?? {}) };
  for (const [rel, names] of Object.entries(b)) {
    const k = Object.keys(out).find((x) => sameTag(x, rel)) ?? rel;
    out[k] = uniqueSorted([...(out[k] ?? []), ...names]);
  }
  return out;
}

const without = <T,>(rec: Record<string, T>, id: string) => {
  const { [id]: _gone, ...rest } = rec;
  void _gone;
  return rest;
};

export function AppProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefsRaw] = usePersisted<ReaderPrefs>('kindly.prefs.v2', loadPrefs());
  const [myStoriesRaw, setMyStories] = usePersisted<Story[]>('kindly.mystories.v1', []);
  const [localFandoms, setLocalFandoms] = usePersisted<Record<string, Fandom>>('kindly.fandoms.v1', {});
  const [appearance, setAppearance] = usePersisted<Record<string, StoryAppearance>>('kindly.appearance.v1', {});
  const [designs, setDesigns] = usePersisted<Record<string, StoryDesign>>('kindly.design.v1', {});

  // Public-domain books are a separate chunk, fetched right after the first render.
  const [library, setLibrary] = useState<{ ready: boolean; stories: Story[] }>({ ready: false, stories: [] });
  useEffect(() => {
    let live = true;
    import('./content/library')
      .then((m) => live && setLibrary({ ready: true, stories: m.libraryStories }))
      .catch((e: unknown) => {
        console.warn('The public-domain library could not be loaded.', e);
        if (live) setLibrary({ ready: true, stories: [] });
      });
    return () => {
      live = false;
    };
  }, []);

  const stories = useMemo(() => {
    const shipped = [...bundledStories, ...library.stories];
    const local = myStoriesRaw
      .map((s) => sanitizeStory(s, 'local'))
      .filter((s): s is Story => s !== null && !shipped.some((b) => b.id === s.id));
    return [...shipped, ...local];
  }, [myStoriesRaw, library.stories]);

  // Registry: bundled fandoms, local edits merged by name, plus any fandom a story uses.
  const fandoms = useMemo(() => {
    const out = new Map<string, Fandom>();
    for (const f of bundledFandoms) out.set(f.name.toLowerCase(), f);
    for (const f of Object.values(localFandoms)) {
      const cur = out.get(f.name.toLowerCase());
      out.set(
        f.name.toLowerCase(),
        cur
          ? {
              ...cur,
              description: f.description ?? cur.description,
              aliases: uniqueSorted([...cur.aliases, ...f.aliases]),
              characters: uniqueSorted([...cur.characters, ...f.characters]),
              relationships: uniqueSorted([...cur.relationships, ...f.relationships]),
              shipNames: mergeShipNames(cur.shipNames, f.shipNames),
            }
          : f,
      );
    }
    for (const s of stories)
      for (const name of s.fandoms)
        if (!out.has(name.toLowerCase()))
          out.set(name.toLowerCase(), { name, group: 'Added by writers', aliases: [], characters: [], relationships: [], source: 'local' });
    return [...out.values()];
  }, [localFandoms, stories]);

  const getFandom = (name: string) =>
    fandoms.find((f) => sameTag(f.name, name) || f.aliases.some((a) => sameTag(a, name)));

  const value: AppState = {
    prefs,
    setPrefs: (patch) => setPrefsRaw((p) => ({ ...p, ...patch })),
    stories,
    libraryReady: library.ready,
    getStory: (id) => (id ? stories.find((s) => s.id === id) : undefined),
    saveStory: (s) =>
      setMyStories((all) => {
        const i = all.findIndex((x) => x.id === s.id);
        return i >= 0 ? all.map((x, j) => (j === i ? s : x)) : [...all, s];
      }),
    deleteStory: (id) => {
      setMyStories((all) => all.filter((s) => s.id !== id));
      setAppearance((all) => without(all, id));
      setDesigns((all) => without(all, id));
    },
    fandoms,
    getFandom,
    saveFandom: (f) => setLocalFandoms((all) => ({ ...all, [f.name.toLowerCase()]: { ...f, source: all[f.name.toLowerCase()]?.source ?? f.source } })),
    addToFandom: (name, kind, value) =>
      setLocalFandoms((all) => {
        const key = name.toLowerCase();
        const cur: Fandom = all[key] ?? { name, group: 'Added by writers', aliases: [], characters: [], relationships: [], source: 'local' };
        if (cur[kind].some((v) => sameTag(v, value))) return all;
        return { ...all, [key]: { ...cur, [kind]: [...cur[kind], value] } };
      }),
    addShipName: (fandom, rel, nick) =>
      setLocalFandoms((all) => {
        const key = fandom.toLowerCase();
        const cur: Fandom = all[key] ?? { name: fandom, group: 'Added by writers', aliases: [], characters: [], relationships: [], source: 'local' };
        const relationships = cur.relationships.some((v) => sameTag(v, rel)) ? cur.relationships : [...cur.relationships, rel];
        const names = cur.shipNames ?? {};
        const k = Object.keys(names).find((x) => sameTag(x, rel)) ?? rel;
        if ((names[k] ?? []).some((n) => sameTag(n, nick))) return all;
        return { ...all, [key]: { ...cur, relationships, shipNames: { ...names, [k]: [...(names[k] ?? []), nick] } } };
      }),
    getAppearance: (id) => baseAppearance(appearance, id),
    setAppearance,
    resetAppearance: (id) => {
      setAppearance((all) => without(all, id));
      setDesigns((all) => without(all, id));
    },
    hasShippedLook: (id) => id in shippedAppearance || id in shippedDesign,
    getDesign: (id) => baseDesign(designs, id),
    updateDesign: (id, fn) => setDesigns((all) => ({ ...all, [id]: fn(baseDesign(all, id)) })),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppProvider');
  return v;
}

export const sceneKey = (chapterId: string, scene: number) => `${chapterId}:${scene}`;

/** Story theme, then the chapter override, then the scene override (scene-safe fields only). */
export function resolveTheme(a: StoryAppearance, chapterId?: string, scene?: number): ThemeSettings {
  let t = a.theme;
  if (!chapterId) return t;
  const c = a.chapters[chapterId];
  if (c) t = { ...t, ...c };
  if (scene !== undefined) {
    const s = a.scenes[sceneKey(chapterId, scene)];
    if (s) t = { ...t, ...pickScene(s) };
  }
  return t;
}
