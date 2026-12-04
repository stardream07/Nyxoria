import { useEffect, useState } from 'react';
import { dataUrlToBlob, putAsset } from '../assets';
import type { NarrativeLayer } from '../design';
import { parseChapter } from '../text';
import type { Story } from '../types';
import {
  ALLOWED,
  EFFECT_ALLOWED,
  cleanCovers,
  cleanCustomEffect,
  cleanGloss,
  cleanIdentity,
  cleanMoments,
  cleanScenes,
  type CoverConcept,
  type EffectSuggestion,
  type GlossSuggestion,
  type IdentitySuggestion,
  type SceneSuggestion,
} from './shapes';

export interface AiStatus {
  /** The /api/ai endpoint answered (false on static hosting without the server). */
  reachable: boolean;
  text: boolean;
  image: boolean;
  textModel: string | null;
  imageModel: string | null;
  provider: string | null;
  missing: string[];
}

const OFFLINE: AiStatus = { reachable: false, text: false, image: false, textModel: null, imageModel: null, provider: null, missing: [] };

export async function aiStatus(): Promise<AiStatus> {
  try {
    const r = await fetch('api/ai/status', { headers: { Accept: 'application/json' } });
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('json')) return OFFLINE;
    return { ...OFFLINE, ...(await r.json()), reachable: true };
  } catch {
    return OFFLINE;
  }
}

/** Asks the server once whether an AI service is configured. `null` while checking. */
export function useAiStatus(): AiStatus | null {
  const [s, setS] = useState<AiStatus | null>(null);
  useEffect(() => {
    let alive = true;
    aiStatus().then((x) => alive && setS(x));
    return () => {
      alive = false;
    };
  }, []);
  return s;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({ error: `The server answered ${r.status}.` }));
  if (!r.ok) throw new Error(data.error ?? `The server answered ${r.status}.`);
  return data as T;
}

/** The story as the AI sees it: metadata plus numbered paragraphs with their scene numbers. */
export function storyPayload(story: Story) {
  const chapters = story.chapters.map((c, i) => {
    const blocks = parseChapter(c.body, story.format).blocks.filter((b) => b.kind === 'p');
    return { id: c.id, title: c.title ?? `Chapter ${i + 1}`, paragraphs: blocks.map((b) => b.text), scenes: blocks.map((b) => b.scene) };
  });
  return {
    story: { title: story.title, rating: story.rating, fandoms: story.fandoms, tags: story.tags, warnings: story.warnings, summary: story.summary },
    chapters,
  };
}

export async function aiIdentity(story: Story, brief: string): Promise<IdentitySuggestion> {
  const { result } = await post<{ result: unknown }>('api/ai/direct', { task: 'identity', brief, allowed: ALLOWED, ...storyPayload(story) });
  return cleanIdentity(result, 'ai');
}

export async function aiScenes(story: Story, brief: string): Promise<SceneSuggestion[]> {
  const p = storyPayload(story);
  const scenes = p.chapters.map((c) => ({ chapterId: c.id, scenes: Math.max(1, ...c.scenes.map((s) => s + 1)) }));
  const { result } = await post<{ result: unknown }>('api/ai/direct', { task: 'scenes', brief, allowed: ALLOWED, scenes, ...p });
  return cleanScenes(result, scenes, 'ai');
}

export async function aiMoments(story: Story, brief: string): Promise<NarrativeLayer[]> {
  const p = storyPayload(story);
  const { result } = await post<{ result: unknown }>('api/ai/direct', { task: 'moments', brief, allowed: ALLOWED, ...p });
  return cleanMoments(result, p.chapters, 'ai');
}

export async function aiCovers(story: Story, brief: string): Promise<CoverConcept[]> {
  const { result } = await post<{ result: unknown }>('api/ai/direct', { task: 'covers', brief, allowed: ALLOWED, ...storyPayload(story) });
  return cleanCovers(result, 'ai');
}

/** Turns a writer's description of a particle effect into settings. The result is only a suggestion until they choose it. */
export async function aiEffect(description: string): Promise<EffectSuggestion> {
  const { result } = await post<{ result: unknown }>('api/ai/direct', { task: 'effect', brief: description.slice(0, 600), allowed: EFFECT_ALLOWED });
  const { fx, summary } = cleanCustomEffect(result);
  return { source: 'ai', fx, summary: summary || 'An effect based on your description.' };
}

/**
 * Asks for a reading, a short explanation and related Babel Cabinet words for one term, given the sentence it is in.
 * Only the term, that sentence and the cabinet's word list are sent. The writer decides what to keep.
 */
export async function aiGloss(term: string, sentence: string, cabinet: { id: string; term: string; language: string }[]): Promise<GlossSuggestion> {
  const brief = `Word: ${term.slice(0, 60)}\nSentence: ${sentence.slice(0, 500)}`;
  const { result } = await post<{ result: unknown }>('api/ai/direct', { task: 'gloss', brief, allowed: { cabinet: cabinet.slice(0, 200) } });
  const out = cleanGloss(result, cabinet.map((c) => c.id));
  if (!out.gloss) throw new Error('The AI did not suggest an explanation. Try again, or write your own.');
  return out;
}

/** Generates an image with the configured service and stores it locally. Returns an asset reference. */
export async function aiImage(prompt: string, size: '1024x1024' | '1536x1024' | '1024x1536' = '1536x1024'): Promise<string> {
  const { dataUrl } = await post<{ dataUrl: string }>('api/ai/image', { prompt, size });
  return putAsset(await dataUrlToBlob(dataUrl));
}
