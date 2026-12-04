import type { Story } from './types';

export type TextFormat = Story['format'];

/** Inline styling of a Markdown paragraph, as offsets into the displayed text (syntax already removed). */
export interface Span {
  start: number;
  end: number;
  kind: 'b' | 'i' | 's' | 'a';
  /** Links only: always an http(s) address. */
  href?: string;
}

/** A rendered unit of chapter text. Breaks belong to the scene they close. */
export interface Block {
  kind: 'p' | 'break';
  /** The text readers see. For Markdown stories the syntax is removed, so comment and layer offsets match the page. */
  text: string;
  scene: number;
  /** Markdown only: bold, italic, struck-through and linked words. */
  spans?: Span[];
  /** Markdown only: the paragraph was written as a "> " quote. */
  quote?: boolean;
}

const LINK = /^\[([^\]\n]+)\]\((https?:\/\/[^\s()<>]+)\)/;
const WORD = /[\p{L}\p{N}]/u;

/**
 * Reads Markdown inline syntax: **bold**, *italic* or _italic_, ~~strike~~, [text](https://…) and \-escapes.
 * Anything that doesn't pair up stays as typed, so a lone * or snake_case words are left alone.
 */
export function parseInline(src: string): { text: string; spans: Span[] } {
  let text = '';
  const spans: Span[] = [];
  const nest = (inner: string, kind: Span['kind'], href?: string) => {
    const r = parseInline(inner);
    const start = text.length;
    for (const s of r.spans) spans.push({ ...s, start: s.start + start, end: s.end + start });
    text += r.text;
    spans.push({ start, end: text.length, kind, ...(href ? { href } : {}) });
  };
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\' && /[\\*_~[\]()>#`-]/.test(src[i + 1] ?? '')) {
      text += src[i + 1];
      i += 2;
      continue;
    }
    const pair = src.startsWith('**', i) ? '**' : src.startsWith('~~', i) ? '~~' : '';
    if (pair) {
      let end = src.indexOf(pair, i + 2);
      // In a closing run like "***", the pair is the last two marks; the first one closes an inner italic.
      while (end > 0 && src[end + 2] === pair[0]) end++;
      if (end > i + 2 && src[i + 2] !== ' ' && src[end - 1] !== ' ') {
        nest(src.slice(i + 2, end), pair === '**' ? 'b' : 's');
        i = end + 2;
        continue;
      }
    }
    if ((ch === '*' || ch === '_') && src[i + 1] !== ch && src[i + 1] && !/\s/.test(src[i + 1])) {
      // Underscores only count at word edges, so names_like_this stay as written.
      const edge = ch === '*' || !WORD.test(src[i - 1] ?? '');
      let end = i + 1;
      while ((end = src.indexOf(ch, end)) > 0 && (src[end + 1] === ch || src[end - 1] === ch)) end += 2;
      if (edge && end > i + 1 && !/\s/.test(src[end - 1]) && (ch === '*' || !WORD.test(src[end + 1] ?? ''))) {
        nest(src.slice(i + 1, end), 'i');
        i = end + 1;
        continue;
      }
    }
    if (ch === '[') {
      const m = LINK.exec(src.slice(i));
      if (m) {
        nest(m[1], 'a', m[2]);
        i += m[0].length;
        continue;
      }
    }
    text += ch;
    i++;
  }
  return { text, spans };
}

/** Cuts text at every span edge: each piece knows which styles cover it and the link it belongs to. */
export function stylePieces(text: string, spans: Span[] = []): { text: string; b: boolean; i: boolean; s: boolean; href?: string }[] {
  const cuts = [...new Set([0, text.length, ...spans.flatMap((s) => [s.start, s.end])])].filter((n) => n >= 0 && n <= text.length).sort((a, b) => a - b);
  const out = [];
  for (let k = 0; k < cuts.length - 1; k++) {
    const [a, z] = [cuts[k], cuts[k + 1]];
    const on = spans.filter((s) => s.start <= a && s.end >= z);
    out.push({ text: text.slice(a, z), b: on.some((s) => s.kind === 'b'), i: on.some((s) => s.kind === 'i'), s: on.some((s) => s.kind === 's'), href: on.find((s) => s.kind === 'a')?.href });
  }
  return out.length ? out : [{ text, b: false, i: false, s: false }];
}

/** A Markdown paragraph: "> " quotes lose their markers, inline syntax becomes spans. */
function markdownBlock(p: string): Pick<Block, 'text' | 'spans' | 'quote'> {
  const lines = p.split('\n');
  const quote = lines.every((l) => /^\s*>/.test(l));
  const src = quote ? lines.map((l) => l.replace(/^\s*> ?/, '')).join('\n') : p;
  const { text, spans } = parseInline(src);
  return { text, ...(spans.length ? { spans } : {}), ...(quote ? { quote: true } : {}) };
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

/** Splits a chapter into paragraphs and scene breaks. Plain text (the default) is kept exactly as typed. */
export function parseChapter(body: string, format?: TextFormat): { blocks: Block[]; sceneCount: number } {
  const md = format === 'markdown';
  const blocks: Block[] = [];
  let scene = 0;
  let hasText = false;
  let pending = false;
  for (const text of toParagraphs(body)) {
    if (isSceneBreak(text)) {
      if (hasText) pending = true;
      // A Markdown divider (---, ***, ___) is shown as a quiet row of stars rather than the raw marks.
      blocks.push({ kind: 'break', text: md && /^[\s*_-]+$/.test(text) ? '* * *' : text, scene });
      continue;
    }
    if (pending) {
      scene++;
      pending = false;
    }
    hasText = true;
    blocks.push(md ? { kind: 'p', scene, ...markdownBlock(text) } : { kind: 'p', text, scene });
  }
  return { blocks, sceneCount: scene + 1 };
}

export function countWords(text: string): number {
  let n = 0;
  for (const w of text.split(/\s+/)) if (/[\p{L}\p{N}]/u.test(w)) n++;
  return n;
}

export function chapterWords(body: string, format?: TextFormat): number {
  return parseChapter(body, format).blocks.reduce((n, b) => (b.kind === 'p' ? n + countWords(b.text) : n), 0);
}

// Story objects are rebuilt whenever their text changes, so the object is a safe cache key.
const wordCache = new WeakMap<Story, number>();

export function storyWords(story: Story): number {
  let n = wordCache.get(story);
  if (n === undefined) {
    n = story.chapters.reduce((sum, c) => sum + chapterWords(c.body, story.format), 0);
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
