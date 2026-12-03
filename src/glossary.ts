import { currentRevision, langOf, type LexEntry, type LexLang } from './content/lexicon';

/**
 * Glossary notes: a writer explains a word in their story ("Hyung: what a younger man calls an older brother
 * or close friend"). Readers see the word marked and open the note. Notes live in the story's design, belong to
 * the writer who wrote them, and can link to a Babel Cabinet entry. AI help is only ever a suggestion the
 * writer accepts; accepted AI help stays labelled "AI-assisted".
 */
export interface GlossNote {
  id: string;
  /** The word or phrase as it appears in the text. */
  term: string;
  note: string;
  romanization: string;
  language: LexLang | '';
  /** A Babel Cabinet entry to read more. */
  lexId?: string;
  authorId: string;
  /** 'ai' when the writer accepted an AI suggestion (then possibly edited it). */
  source: 'author' | 'ai';
  at: number;
  updatedAt?: number;
}

export const GLOSS_LIMITS = { term: 60, note: 400, romanization: 80 } as const;

const str = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const LANGS: (LexLang | '')[] = ['', 'zh', 'ko', 'ja', 'en', 'other'];

export function normalizeGlossary(v: unknown): GlossNote[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((n): n is Record<string, unknown> => !!n && typeof n === 'object' && typeof n.id === 'string' && typeof n.term === 'string')
    .map((n) => ({
      id: n.id as string,
      term: str(n.term, GLOSS_LIMITS.term),
      note: str(n.note, GLOSS_LIMITS.note),
      romanization: str(n.romanization, GLOSS_LIMITS.romanization),
      language: LANGS.includes(n.language as LexLang) ? (n.language as LexLang | '') : '',
      lexId: typeof n.lexId === 'string' && n.lexId ? n.lexId : undefined,
      authorId: typeof n.authorId === 'string' ? n.authorId : 'me',
      source: n.source === 'ai' ? ('ai' as const) : ('author' as const),
      at: typeof n.at === 'number' ? n.at : 0,
      updatedAt: typeof n.updatedAt === 'number' ? n.updatedAt : undefined,
    }))
    .filter((n) => n.term && n.note);
}

/** Lower case without accents or tone marks: "shīzūn" and "shizun" compare equal. */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Words in Latin script only match whole words ("Hyung" not inside "Hyungsik"); Chinese, Korean and Japanese match anywhere. */
const LATIN = /[A-Za-z\u00C0-\u024F]/;
export function termRegex(term: string): RegExp {
  const t = escape(term.trim());
  return LATIN.test(term) ? new RegExp(`(?<![\\p{L}\\p{N}])${t}(?![\\p{L}\\p{N}])`, 'giu') : new RegExp(t, 'gu');
}

/** Every place a note's term appears in a paragraph. Longer terms win where two overlap. */
export function findTermMarks(text: string, notes: Pick<GlossNote, 'id' | 'term'>[]): { start: number; end: number; id: string }[] {
  const out: { start: number; end: number; id: string }[] = [];
  for (const n of [...notes].sort((a, b) => b.term.length - a.term.length)) {
    if (!n.term.trim()) continue;
    for (const m of text.matchAll(termRegex(n.term))) {
      const start = m.index ?? 0;
      const end = start + m[0].length;
      if (!out.some((o) => start < o.end && end > o.start)) out.push({ start, end, id: n.id });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** How many times a term appears in some text. */
export const countTerm = (text: string, term: string) => (term.trim() ? [...text.matchAll(termRegex(term))].length : 0);

/** The spellings a cabinet entry goes by: its script, and each romanised form ("hyeong (often spelled hyung)" gives hyeong and hyung). */
export function cabinetSpellings(e: LexEntry): string[] {
  const words = fold(e.romanization)
    .split(/[^a-z'-]+/)
    .filter((w) => w.length > 1 && !['also', 'often', 'spelled', 'or', 'and'].includes(w));
  return [...new Set([e.term, ...words])];
}

/** Cabinet entries whose word appears in the text, with the spelling found ("Hyung" for 형). */
export function cabinetWordsIn(text: string, entries: LexEntry[]): { entry: LexEntry; found: string; count: number }[] {
  const out: { entry: LexEntry; found: string; count: number }[] = [];
  for (const e of entries) {
    for (const s of cabinetSpellings(e)) {
      // Matched in the original text (case-insensitive for Latin spellings), so the word is shown as the writer spelled it.
      const hits = [...text.matchAll(termRegex(s))];
      if (!hits.length) continue;
      out.push({ entry: e, found: hits[0][0], count: hits.length });
      break;
    }
  }
  return out;
}

/** A note pre-filled from a cabinet entry. The writer still reads and saves it. */
export function noteFromCabinet(e: LexEntry, term: string): Pick<GlossNote, 'term' | 'note' | 'romanization' | 'language' | 'lexId'> {
  return { term, note: currentRevision(e).gloss, romanization: e.term === term ? e.romanization : `${e.term}, ${e.romanization}`.slice(0, GLOSS_LIMITS.romanization), language: e.language, lexId: e.id };
}

/** What the reader's popover needs, resolved from a note. */
export interface GlossEntry {
  id: string;
  term: string;
  note: string;
  romanization: string;
  /** BCP 47 tag for the term. */
  lang?: string;
  byline: string;
  lex?: { href: string; term: string; lang?: string };
}

export const langTag = (l: LexLang | '') => (l ? langOf(l).tag || undefined : undefined);
