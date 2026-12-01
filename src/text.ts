import type { Story } from './types';

/** A rendered unit of chapter text. Breaks belong to the scene they close. */
export interface Block {
  kind: 'p' | 'break';
  text: string;
  scene: number;
}

/**
 * Splits text into paragraphs on blank lines (lines that are empty or only spaces).
 * Wording is untouched; only line-ending whitespace is dropped.
 */
export function toParagraphs(body: string): string[] {
  return body
    .replace(/\r\n?/g, '\n')
    .split(/\n(?:[ \t]*\n)+/)
    .map((p) => p.replace(/[ \t]+$/gm, '').replace(/^\n+|\n+$/g, ''))
    .filter((p) => p.trim().length > 0);
}

const BREAK_CHARS = /^[\s.*~\-=_#•·◇◆✦✧❦❧⁂]+$/;

/** A paragraph made only of scene-break marks: 6+ dots, or 3+ of * ~ - = _ # and similar. */
export function isSceneBreak(paragraph: string): boolean {
  const t = paragraph.trim();
  if (!BREAK_CHARS.test(t)) return false;
  const marks = t.replace(/\s/g, '');
  if (/^\.+$/.test(marks)) return marks.length >= 6;
  return marks.length >= 3;
}

export function parseChapter(body: string): { blocks: Block[]; sceneCount: number } {
  const blocks: Block[] = [];
  let scene = 0;
  let hasText = false;
  let pending = false;
  for (const text of toParagraphs(body)) {
    if (isSceneBreak(text)) {
      if (hasText) pending = true;
      blocks.push({ kind: 'break', text, scene });
      continue;
    }
    if (pending) {
      scene++;
      pending = false;
    }
    hasText = true;
    blocks.push({ kind: 'p', text, scene });
  }
  return { blocks, sceneCount: scene + 1 };
}

export function countWords(text: string): number {
  let n = 0;
  for (const w of text.split(/\s+/)) if (/[\p{L}\p{N}]/u.test(w)) n++;
  return n;
}

export function chapterWords(body: string): number {
  return parseChapter(body).blocks.reduce((n, b) => (b.kind === 'p' ? n + countWords(b.text) : n), 0);
}

// Story objects are rebuilt whenever their text changes, so the object is a safe cache key.
const wordCache = new WeakMap<Story, number>();

export function storyWords(story: Story): number {
  let n = wordCache.get(story);
  if (n === undefined) {
    n = story.chapters.reduce((sum, c) => sum + chapterWords(c.body), 0);
    wordCache.set(story, n);
  }
  return n;
}

/** Short quote of a scene's first paragraph, to help writers recognise it. */
export function sceneSnippet(blocks: Block[], scene: number, len = 44): string {
  const first = blocks.find((b) => b.kind === 'p' && b.scene === scene);
  if (!first) return '';
  const t = first.text.replace(/\s+/g, ' ').trim();
  return t.length > len ? `${t.slice(0, len).trimEnd()}…` : t;
}

export const formatCount = (n: number) => n.toLocaleString('en-US');
