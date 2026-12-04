import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

export type Route =
  | { name: 'threshold' }
  /** The stacks: every volume, with search and filters. */
  | { name: 'archive'; query: string }
  | { name: 'wing'; id: string }
  | { name: 'fandoms'; query: string }
  | { name: 'fandom'; id: string }
  | { name: 'story'; id: string; chapter?: number; at?: number; para?: string; comment?: string; thread?: string }
  | { name: 'studio'; id?: string }
  | { name: 'write'; id?: string }
  | { name: 'community'; tab?: string; query: string }
  | { name: 'author'; id: string; tab?: string }
  | { name: 'library'; tab?: string }
  | { name: 'following'; tab?: string }
  | { name: 'inbox'; id?: string }
  | { name: 'notifications'; tab?: string }
  | { name: 'credits' }
  /** A hidden room: shows only its riddle until found. */
  | { name: 'room'; id: string }
  /** One reader's public collection, shelved as its own small wing. */
  | { name: 'shelf'; id: string }
  /** The fan art gallery, one piece, and the form to share (or edit, with id) a piece. */
  | { name: 'gallery'; query: string }
  | { name: 'art'; id: string }
  | { name: 'artform'; id?: string }
  /** The Babel Cabinet lexicon, one entry, and the form to add an entry. */
  | { name: 'babel'; query: string }
  | { name: 'lex'; id: string }
  | { name: 'lexnew'; query: string }
  /** Demo sign-in and sign-up. `next` in the query is where to return afterwards. */
  /** Every chapter on one page ("Entire work"), counted apart from chapter hits. */
  | { name: 'fullwork'; id: string }
  /** A writer's statistics for their own works. */
  | { name: 'stats' }
  | { name: 'signin'; query: string }
  | { name: 'signup'; query: string }
  | { name: 'notfound' };

export function parseHash(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?');
  let parts: string[];
  try {
    parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return { name: 'notfound' };
  }
  const params = new URLSearchParams(query);
  // Old archive links (#/?fandom=…) still open the stacks; a bare #/ is the Threshold.
  if (parts.length === 0) return query ? { name: 'archive', query } : { name: 'threshold' };
  switch (parts[0]) {
    case 'story': {
      if (!parts[1]) return { name: 'notfound' };
      if (parts[2] === 'all') return { name: 'fullwork', id: parts[1] };
      const n = parts[2] ? Number.parseInt(parts[2], 10) : undefined;
      const atRaw = params.get('at');
      const at = atRaw === null ? undefined : Number.parseFloat(atRaw);
      return {
        name: 'story',
        id: parts[1],
        chapter: n !== undefined && Number.isFinite(n) && n > 0 ? n : undefined,
        at: at !== undefined && Number.isFinite(at) ? Math.min(1, Math.max(0, at)) : undefined,
        para: params.get('para') ?? undefined,
        comment: params.get('c') ?? undefined,
        thread: params.get('t') ?? undefined,
      };
    }
    case 'library':
      return { name: 'library', tab: parts[1] };
    case 'following':
      return { name: 'following', tab: parts[1] };
    case 'inbox':
      return { name: 'inbox', id: parts[1] };
    case 'notifications':
      return { name: 'notifications', tab: params.get('tab') ?? parts[1] };
    case 'profile':
      return { name: 'author', id: 'me', tab: parts[1] };
    case 'fandoms':
      return { name: 'fandoms', query };
    case 'fandom':
      return parts[1] ? { name: 'fandom', id: parts[1] } : { name: 'fandoms', query };
    case 'studio':
    case 'atelier':
      return { name: 'studio', id: parts[1] };
    case 'write':
      return { name: 'write', id: parts[1] };
    case 'community':
      return { name: 'community', tab: parts[1], query };
    case 'author':
      return parts[1] ? { name: 'author', id: parts[1], tab: parts[2] } : { name: 'notfound' };
    case 'credits':
      return { name: 'credits' };
    case 'stacks':
      return { name: 'archive', query };
    case 'wing':
      return parts[1] ? { name: 'wing', id: parts[1] } : { name: 'threshold' };
    case 'room':
      return parts[1] ? { name: 'room', id: parts[1] } : { name: 'notfound' };
    case 'gallery':
      return parts[1] === 'new' ? { name: 'artform' } : { name: 'gallery', query };
    case 'art':
      if (!parts[1]) return { name: 'gallery', query };
      return parts[2] === 'edit' ? { name: 'artform', id: parts[1] } : { name: 'art', id: parts[1] };
    case 'stats':
      return { name: 'stats' };
    case 'signin':
      return { name: 'signin', query };
    case 'signup':
      return { name: 'signup', query };
    case 'babel':
      if (parts[1] === 'new') return { name: 'lexnew', query };
      return parts[1] ? { name: 'lex', id: parts[1] } : { name: 'babel', query };
    case 'shelf':
      return parts[1] ? { name: 'shelf', id: parts[1] } : { name: 'wing', id: 'collections' };
    default:
      return { name: 'notfound' };
  }
}

export type FilterKind = 'fandom' | 'char' | 'rel' | 'tag' | 'rating';

export const hrefs = {
  home: () => '#/',
  archive: (query = '') => (query ? `#/stacks?${query}` : '#/stacks'),
  filter: (kind: FilterKind, value: string) => `#/stacks?${new URLSearchParams({ [kind]: value })}`,
  wing: (id: string) => `#/wing/${encodeURIComponent(id)}`,
  fandoms: () => '#/fandoms',
  fandom: (name: string) => `#/fandom/${encodeURIComponent(name)}`,
  landing: (id: string) => `#/story/${encodeURIComponent(id)}`,
  story: (id: string, chapter = 1, at?: number) =>
    `#/story/${encodeURIComponent(id)}/${chapter}${at !== undefined ? `?at=${at.toFixed(3)}` : ''}`,
  studio: (id?: string) => (id ? `#/atelier/${encodeURIComponent(id)}` : '#/atelier'),
  write: (id?: string) => (id ? `#/write/${encodeURIComponent(id)}` : '#/write'),
  community: (tab?: string) => (tab ? `#/community/${tab}` : '#/community'),
  author: (id: string) => `#/author/${encodeURIComponent(id)}`,
  library: (tab?: string) => (tab ? `#/library/${tab}` : '#/library'),
  following: (tab?: string) => (tab ? `#/following/${tab}` : '#/following'),
  inbox: (id?: string) => (id ? `#/inbox/${encodeURIComponent(id)}` : '#/inbox'),
  notifications: () => '#/notifications',
  credits: () => '#/credits',
  room: (id: string) => `#/room/${encodeURIComponent(id)}`,
  gallery: (query = '') => (query ? `#/gallery?${query}` : '#/gallery'),
  galleryNew: () => '#/gallery/new',
  art: (id: string) => `#/art/${encodeURIComponent(id)}`,
  artEdit: (id: string) => `#/art/${encodeURIComponent(id)}/edit`,
  shelf: (id: string) => `#/shelf/${encodeURIComponent(id)}`,
  fullWork: (id: string) => `#/story/${encodeURIComponent(id)}/all`,
  stats: () => '#/stats',
  signin: (next = '') => (next ? `#/signin?${new URLSearchParams({ next })}` : '#/signin'),
  signup: (next = '') => (next ? `#/signup?${new URLSearchParams({ next })}` : '#/signup'),
  babel: (query = '') => (query ? `#/babel?${query}` : '#/babel'),
  lex: (id: string) => `#/babel/${encodeURIComponent(id)}`,
  /** 	erm prefills the form (used when a reader looks up a word that isn't in the cabinet yet). */
  lexNew: (term = '') => (term ? `#/babel/new?${new URLSearchParams({ term })}` : '#/babel/new'),
  /** Opens the archive search with the field focused. */
  search: () => '#/stacks?find=1',
};

type VT = { ready?: Promise<unknown>; finished?: Promise<unknown>; updateCallbackDone?: Promise<unknown> };
type DocWithVT = Document & { startViewTransition?: (cb: () => void) => VT };

/**
 * Current route plus a counter that changes on every hash navigation.
 * Route changes run inside a View Transition when the browser supports it and the reader allows motion.
 */
export function useRoute(animate: boolean): { route: Route; nonce: number } {
  const [state, setState] = useState(() => ({ route: parseHash(window.location.hash), nonce: 0 }));
  useEffect(() => {
    const onChange = () => {
      const apply = () => setState((s) => ({ route: parseHash(window.location.hash), nonce: s.nonce + 1 }));
      const doc = document as DocWithVT;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (animate && !reduced && doc.startViewTransition) {
        const vt = doc.startViewTransition(() => flushSync(apply));
        // A quick second navigation skips the first transition; that's expected, not an error.
        const ignore = () => {};
        vt?.ready?.catch(ignore);
        vt?.finished?.catch(ignore);
        vt?.updateCallbackDone?.catch(ignore);
      } else apply();
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, [animate]);
  return state;
}
