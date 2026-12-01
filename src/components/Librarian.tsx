import { useEffect, useState } from 'react';
import type { Route } from '../router';
import { useReducedMotion } from './Effects';

// Scripted greetings. These are interface copy for the librarian character, not story text.
const GREETINGS: Record<Route['name'], string[]> = {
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

export function Librarian({ route }: { route: Route }) {
  const [line, setLine] = useState<string | null>(null);
  const routeKey = route.name === 'story' ? `story:${route.id}` : route.name;

  useEffect(() => {
    const pool = GREETINGS[route.name];
    setLine(pool[Math.floor(Math.random() * pool.length)]);
    const t = window.setTimeout(() => setLine(null), 9000);
    return () => window.clearTimeout(t);
    // Greet once per page, not on every chapter change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  return (
    <aside className={`librarian${route.name === 'story' ? ' librarian--quiet' : ''}`} aria-label="The librarian">
      {line && (
        <p className="librarian__bubble" role="status">
          {line}
          <button type="button" className="librarian__close" onClick={() => setLine(null)} aria-label="Dismiss greeting">
            ×
          </button>
        </p>
      )}
      <svg className="librarian__figure" viewBox="0 0 120 200" role="img" aria-label="An angelic librarian with a halo and folded wings">
        <ellipse className="librarian__halo" cx="60" cy="22" rx="26" ry="6" fill="none" stroke="#c9a85a" strokeWidth="2.5" />
        <path className="fig-wing" d="M60 70 C20 50 6 90 14 150 C30 120 44 110 60 108Z" fill="#fffaf0" stroke="#c9a85a" strokeWidth="1.5" />
        <path className="fig-wing" d="M60 70 C100 50 114 90 106 150 C90 120 76 110 60 108Z" fill="#fffaf0" stroke="#c9a85a" strokeWidth="1.5" />
        <path className="fig-robe" d="M60 64 C44 64 36 90 34 196 L86 196 C84 90 76 64 60 64Z" fill="#efe4c8" stroke="#b8964f" strokeWidth="1.5" />
        <ellipse className="fig-skin" cx="60" cy="44" rx="15" ry="19" fill="#fbf3e0" stroke="#b8964f" strokeWidth="1.5" />
        <path className="fig-ink" d="M51 42 q4 3 8 0 M62 42 q4 3 8 0" fill="none" stroke="#6b5530" strokeWidth="1.5" strokeLinecap="round" />
        <path className="fig-ink" d="M55 54 q5 3 10 0" fill="none" stroke="#6b5530" strokeWidth="1.3" strokeLinecap="round" />
        <rect className="fig-book" x="46" y="118" width="28" height="20" rx="2" fill="#7a5c2a" />
        <path d="M60 118 v20" stroke="#c9a85a" strokeWidth="1.5" />
      </svg>
    </aside>
  );
}
