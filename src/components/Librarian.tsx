import { useEffect, useState } from 'react';
import type { Route } from '../router';
import { useReducedMotion } from './Effects';

// Scripted greetings. These are interface copy for the librarian character, not story text.
const GREETINGS: Record<Route['name'], string[]> = {
  threshold: [
    'Mind the lanterns. They always lead back here.',
    'Every corridor ends at a shelf. Take your time.',
    'Some doors here are easy to miss.',
  ],
  wing: ['Each wing keeps its own kind of story.', 'The doors at the far end lead deeper in.'],
  archive: [
    'Welcome in. The shelves are quiet, and so am I.',
    'Browse by fandom, or follow a tag that calls to you.',
    'Looking for something? Try the search.',
  ],
  story: [
    'I will keep your place.',
    'Rest whenever you like. The page will wait.',
    'Too much atmosphere? Clean reading is at the top.',
  ],
  studio: [
    'Every change shows at once. Try a preset first.',
    'Each scene can have its own sky.',
    'Readers can always switch to the clean view.',
  ],
  write: [
    'Fandoms and tags first. They help readers find you.',
    'Your draft is kept on this device as you type.',
    'A line of dots marks a new scene.',
  ],
  fandoms: ['Every fandom has a wing. Some are still being built.', 'If yours is missing, you may add it.'],
  fandom: ['Mind the spoilers on the shelves.', 'You can add characters and pairings here.'],
  community: ['Leave a candle for the writers you love.', 'Collections keep your favourite shelves together.'],
  author: ['Every name on these shelves is a person.'],
  library: ['Your shelves remember where you stopped.', 'Collections can be private or shared.'],
  following: ['New chapters from the people you follow gather here.'],
  inbox: ['Letters are private. You choose who may write to you.'],
  notifications: ['Replies, followers and new chapters, all in one place.'],
  credits: ['Every picture here was made by someone long ago. Their names are kept.'],
  room: ['Not every reader finds this place.', 'Quiet now. This room is easy to lose.'],
  shelf: ['Someone chose every book on this shelf.'],
  gallery: ['Every frame here was hung by its maker.', 'Veiled pictures open when you ask.'],
  art: ['Leave a word for the artist, if it moved you.'],
  artform: ['Describe the picture as you would to a friend in the dark.'],
  babel: ['Every word in these drawers was written by a reader.', 'A connection shows what is close, never what is the same.'],
  lex: ['If you know this word differently, add your voice.'],
  lexnew: ['Explain it as you would to a friend.'],
  signin: ['Your name is already in the ledger, I expect.', 'Judges, your keys are on the card.'],
  fullwork: ['Every chapter, one long candle.'],
  stats: ['Every reader leaves a footprint in the dust.'],
  signup: ['Ink on the line, and the doors open.'],
  notfound: ['That shelf seems to be empty.'],
};

export function Atmosphere() {
  const reduced = useReducedMotion();
  if (reduced) return null;
  return (
    <div className="motes" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(i * 37) % 100}%`,
            animationDelay: `${(i * 1.7) % 12}s`,
            animationDuration: `${14 + ((i * 3) % 9)}s`,
          }}
        />
      ))}
    </div>
  );
}

/** Pages where reading or writing comes first: the librarian keeps quiet there. */
const QUIET: Route['name'][] = ['story', 'studio', 'write'];
const SEEN_KEY = 'nyx.librarian.greeted.v2';

/** Greetings already given this visit, by section: when, and what was said. */
function greeted(): Record<string, { at: number; line: string }> {
  try {
    const v = JSON.parse(sessionStorage.getItem(SEEN_KEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

/**
 * A small stone angel reading in the corner. She speaks once per section per visit, never on reading or
 * writing pages, and steps aside while menus or panels are open or the page end (footer) is in view.
 */
export function Librarian({ route }: { route: Route }) {
  const [line, setLine] = useState<string | null>(null);
  const [away, setAway] = useState(false);
  const quiet = QUIET.includes(route.name);

  useEffect(() => {
    const seen = greeted()[route.name];
    // A greeting recorded a moment ago is this same arrival (React re-runs effects in development).
    if (quiet || (seen && Date.now() - seen.at > 1500)) {
      setLine(null);
      return;
    }
    const pool = GREETINGS[route.name];
    const said = seen?.line ?? pool[Math.floor(Math.random() * pool.length)];
    if (!seen) sessionStorage.setItem(SEEN_KEY, JSON.stringify({ ...greeted(), [route.name]: { at: Date.now(), line: said } }));
    setLine(said);
    const start = window.scrollY;
    const hide = () => setLine(null);
    const onScroll = () => { if (Math.abs(window.scrollY - start) > 80) hide(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') hide(); };
    const t = window.setTimeout(hide, 8000);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('keydown', onKey);
    };
  }, [route.name, quiet]);

  // Step aside at the end of the page, where chapter navigation and the footer live.
  useEffect(() => {
    const foot = document.querySelector('.site-footer');
    if (!foot) return;
    const io = new IntersectionObserver(([e]) => setAway(e.isIntersecting));
    io.observe(foot);
    return () => io.disconnect();
  }, []);

  return (
    <aside className={`librarian${quiet ? ' librarian--quiet' : ''}${away ? ' is-away' : ''}`} aria-label="The librarian">
      {line && (
        <p className="librarian__bubble" role="status">
          {line}
          <button type="button" className="librarian__close" onClick={() => setLine(null)} aria-label="Dismiss greeting">
            ×
          </button>
        </p>
      )}
      <svg className="librarian__figure" viewBox="0 0 120 200" role="img" aria-label="A small stone angel reading a book">
        <ellipse className="librarian__halo" cx="66" cy="24" rx="19" ry="4.5" transform="rotate(12 66 24)" fill="none" strokeWidth="1.8" />
        {/* folded wings, tips resting on the plinth */}
        <path className="fig-wing" d="M48 62 C22 52 12 80 16 120 C20 150 30 170 40 178 C38 150 40 120 50 96Z" strokeWidth="1.3" />
        <path className="fig-wing" d="M74 60 C102 48 112 80 106 122 C102 150 92 170 82 178 C84 150 82 120 72 96Z" strokeWidth="1.3" />
        <path className="fig-ink" d="M24 92 C30 100 36 104 44 106 M22 116 C28 124 36 128 44 130 M98 92 C92 100 86 104 78 106 M100 116 C94 124 86 128 78 130" fill="none" strokeWidth="0.9" opacity="0.45" />
        {/* robe with folds */}
        <path className="fig-robe" d="M61 64 C46 66 40 96 38 180 L84 180 C82 96 76 66 61 64Z" strokeWidth="1.3" />
        <path className="fig-ink" d="M52 104 C50 130 50 156 50 178 M61 112 V178 M70 104 C72 130 72 156 72 178" fill="none" strokeWidth="0.8" opacity="0.4" />
        {/* bowed head */}
        <ellipse className="fig-skin" cx="63" cy="46" rx="12" ry="15" transform="rotate(18 63 46)" strokeWidth="1.3" />
        <path className="fig-ink" d="M58 49 q3 2 6 1 M67 51 q3 2 5 0" fill="none" strokeWidth="1.1" strokeLinecap="round" />
        <path className="fig-robe" d="M52 38 C54 28 72 26 76 40 C72 34 60 33 52 38Z" strokeWidth="1" />
        {/* open book held low */}
        <path className="fig-page" d="M61 98 L44 92 L42 110 L61 116Z" strokeWidth="1.1" />
        <path className="fig-page" d="M61 98 L78 92 L80 110 L61 116Z" strokeWidth="1.1" />
        <path className="fig-ink" d="M47 97 l11 3.4 M47 101 l11 3.4 M75 97 l-11 3.4 M75 101 l-11 3.4" fill="none" strokeWidth="0.7" opacity="0.6" />
        {/* plinth */}
        <path className="fig-plinth" d="M30 180 H92 V192 H30Z" strokeWidth="1.2" />
      </svg>
    </aside>
  );
}
