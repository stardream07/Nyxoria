import { useMemo } from 'react';
import { useCommunity } from '../community';
import { fold, langTag, type GlossEntry, type GlossNote } from '../glossary';
import { hrefs } from '../router';

/**
 * Resolves a story's glossary notes for the reader: who wrote each note (and whether it was AI-assisted),
 * and the Babel Cabinet entry it links to. A note without a chosen entry links to a cabinet word spelled the same.
 */
export function useGlossaryEntries(notes: GlossNote[]): GlossEntry[] {
  const c = useCommunity();
  // getDesign returns fresh arrays on every read; key on the content so the chapter isn't re-scanned each render.
  const key = JSON.stringify(notes);
  return useMemo(
    () =>
      notes.map((n) => {
        const name = c.displayName(n.authorId);
        const lex = (n.lexId && c.getLex(n.lexId)) || c.lexicon.find((e) => fold(e.term) === fold(n.term));
        return {
          id: n.id,
          term: n.term,
          note: n.note,
          romanization: n.romanization,
          lang: langTag(n.language) ?? (lex ? langTag(lex.language) : undefined),
          byline: n.source === 'ai' ? `AI-assisted, written by ${name}` : `Note by ${name}`,
          lex: lex ? { href: hrefs.lex(lex.id), term: lex.term, lang: langTag(lex.language) } : undefined,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, c.lexicon.length, c.db.users],
  );
}
