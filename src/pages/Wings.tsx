import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useCommunity } from '../community';
import { BookCover } from '../components/Art';
import { useReducedMotion } from '../components/Effects';
import { Icon, type IconName } from '../components/Icon';
import { Engraving, Lantern, MarginNote, type EngravingId } from '../components/Nyx';
import { Avatar, FollowButton, UserChip } from '../components/Social';
import { authorName } from '../components/StoryMeta';
import { hrefs } from '../router';
import { useApp } from '../store';
import { TAG_GROUPS, sameTag, uniqueSorted } from '../taxonomy';
import type { Story } from '../types';

/**
 * The wings of the labyrinth. Each is a real page built from the archive's data;
 * their order is the corridor you walk: every wing has doors to its neighbours.
 */
export interface Wing {
  id: string;
  name: string;
  line: string;
  icon: IconName;
  href: string;
  art: EngravingId;
}
export const WINGS: Wing[] = [
  { id: 'stacks', name: 'The Stacks', line: 'Every volume, searchable', icon: 'search', href: hrefs.archive(), art: 'library' },
  { id: 'fandoms', name: 'Fandom wings', line: 'A wing for every world', icon: 'compass', href: hrefs.fandoms(), art: 'bodleian' },
  { id: 'genres', name: 'Genre halls', line: 'Doors marked angst, fluff and fear', icon: 'door', href: hrefs.wing('genres'), art: 'staircase' },
  { id: 'new', name: 'New arrivals', line: 'Fresh ink on the cart', icon: 'quill', href: hrefs.wing('new'), art: 'library' },
  { id: 'rare', name: 'Rare books', line: 'Public-domain classics', icon: 'library', href: hrefs.wing('rare'), art: 'bodleian' },
  { id: 'collections', name: 'Curated shelves', line: "Readers' own collections", icon: 'bookmark', href: hrefs.wing('collections'), art: 'drawbridge' },
  { id: 'authors', name: 'Author studies', line: 'The people behind the pages', icon: 'user', href: hrefs.wing('authors'), art: 'staircase' },
];

/** Who a story belongs to on this archive (stories written here without an author id are "me"). */
export const authorIdOf = (s: Story) => s.authorId ?? (s.source === 'local' ? 'me' : undefined);
const fanWorks = (stories: Story[]) => stories.filter((s) => !s.publicDomain);

/** Engraving layers drift a little as you scroll, like walking down a corridor. Off with reduced motion. */
export function useCorridor<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    let raf = 0;
    const set = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--sy', String(Math.max(-1, Math.min(1, -r.top / Math.max(1, r.height)))));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(set); };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--px', String((e.clientX - r.left) / r.width - 0.5));
      el.style.setProperty('--py', String((e.clientY - r.top) / r.height - 0.5));
    };
    set();
    window.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('pointermove', onMove);
    return () => {
      window.removeEventListener('scroll', onScroll);
      el.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
    };
  }, [reduced]);
  return ref;
}

/** Book covers on a wooden shelf. */
export function BookShelf({ stories, meta, empty = 'This shelf is empty for now.' }: { stories: Story[]; meta?: (s: Story) => ReactNode; empty?: string }) {
  const { getDesign } = useApp();
  if (!stories.length) return <p className="muted">{empty}</p>;
  return (
    <ul className="book-row shelf-wood">
      {stories.map((s) => (
        <li key={s.id}>
          <a href={hrefs.landing(s.id)} aria-label={`${s.title} by ${authorName(s)}`}>
            <BookCover title={s.title} author={authorName(s)} cover={getDesign(s.id).cover} />
          </a>
          <p className="book-row__title"><a href={hrefs.landing(s.id)}>{s.title}</a></p>
          <p className="muted">{meta ? meta(s) : `by ${authorName(s)}`}</p>
        </li>
      ))}
    </ul>
  );
}

function WingHead({ wing, intro, children }: { wing: Wing; intro: ReactNode; children?: ReactNode }) {
  const ref = useCorridor<HTMLElement>();
  return (
    <header ref={ref} className="wing-head">
      <div className="wing-head__art" aria-hidden="true">
        <Engraving id={wing.art} />
      </div>
      <Lantern className="wing-head__lantern wing-head__lantern--l" size={44} />
      <Lantern className="wing-head__lantern wing-head__lantern--r" size={34} />
      <div className="wing-head__text">
        <p className="eyebrow">A wing of Nyxoria</p>
        <h1>{wing.name}</h1>
        <p className="lede">{intro}</p>
        {children}
      </div>
    </header>
  );
}

/** Doors at the end of every wing: the neighbours first, then the rest of the labyrinth. */
export function Doorways({ current }: { current: string }) {
  const i = WINGS.findIndex((w) => w.id === current);
  const prev = i > 0 ? WINGS[i - 1] : undefined;
  const next = i >= 0 && i < WINGS.length - 1 ? WINGS[i + 1] : undefined;
  const others = WINGS.filter((w) => w.id !== current && w !== prev && w !== next);
  return (
    <nav className="doorways" aria-label="Other wings">
      <h2 className="doorways__title">Further in</h2>
      {(prev || next) && <ul className="doorways__main">
        {prev && (
          <li>
            <a className="doorway" href={prev.href}>
              <Icon name="arrow-left" size={16} />
              <span className="doorway__name">{prev.name}</span>
              <span className="doorway__line">{prev.line}</span>
            </a>
          </li>
        )}
        {next && (
          <li>
            <a className="doorway doorway--next" href={next.href}>
              <span className="doorway__name">{next.name}</span>
              <span className="doorway__line">{next.line}</span>
              <Icon name="arrow-right" size={16} />
            </a>
          </li>
        )}
      </ul>}
      <ul className="doorways__more">
        <li><a href={hrefs.home()}>Back to the Threshold</a></li>
        {others.map((w) => (
          <li key={w.id}><a href={w.href}>{w.name}</a></li>
        ))}
      </ul>
    </nav>
  );
}

function GenresWing() {
  const { stories } = useApp();
  const counts = new Map<string, number>();
  for (const s of stories) for (const t of new Set(s.tags)) counts.set(t, (counts.get(t) ?? 0) + 1);
  const used = [...counts.keys()];
  const groups = TAG_GROUPS.map((g) => ({ name: g.group, tags: g.options.filter((o) => counts.has(o)) })).filter((g) => g.tags.length);
  const listed = TAG_GROUPS.flatMap((g) => g.options);
  const other = uniqueSorted(used.filter((t) => !listed.some((l) => sameTag(l, t))));
  if (other.length) groups.push({ name: 'Other doors', tags: other });
  return (
    <>
      {groups.map((g) => (
        <section key={g.name} className="wing-section" aria-labelledby={`g-${g.name}`}>
          <h2 id={`g-${g.name}`}>{g.name === 'Genre' ? 'Genres' : g.name}</h2>
          <ul className="genre-doors">
            {g.tags.map((t) => (
              <li key={t}>
                <a className="genre-door" href={hrefs.filter('tag', t)}>
                  <span className="genre-door__name">{t}</span>
                  <span className="genre-door__count">{counts.get(t)} {counts.get(t) === 1 ? 'volume' : 'volumes'}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function NewWing() {
  const { stories } = useApp();
  const fresh = [...fanWorks(stories)].sort((a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0)).slice(0, 12);
  const chapters = fanWorks(stories)
    .flatMap((s) => s.chapters.map((c, i) => ({ s, c, i, at: c.publishedAt ?? s.updatedAt ?? 0 })))
    .filter((x) => x.at)
    .sort((a, b) => b.at - a.at)
    .slice(0, 10);
  const day = (t?: number) => (t ? new Date(t).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '');
  return (
    <>
      <section className="wing-section" aria-labelledby="new-stories">
        <h2 id="new-stories">Newest volumes</h2>
        <BookShelf stories={fresh} meta={(s) => <>by {authorName(s)} · {day(s.publishedAt)}</>} />
      </section>
      <section className="wing-section" aria-labelledby="new-chapters">
        <h2 id="new-chapters">Fresh chapters</h2>
        <ul className="ledger">
          {chapters.map(({ s, c, i, at }) => (
            <li key={s.id + c.id}>
              <time dateTime={new Date(at).toISOString()}>{day(at)}</time>
              <a href={hrefs.story(s.id, i + 1)}>{c.title ?? `Chapter ${i + 1}`}</a>
              <span className="muted">in {s.title}, by {authorName(s)}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function RareWing() {
  const { stories } = useApp();
  const rare = stories.filter((s) => s.publicDomain).sort((a, b) => a.publicDomain!.year - b.publicDomain!.year);
  const stairOpen = !!useCommunity().library.discoveries['gothic-stair'];
  return (
    <section className="wing-section" aria-labelledby="rare-books">
      <h2 id="rare-books">On the oldest shelves</h2>
      <BookShelf stories={rare} meta={(s) => <>{authorName(s)} · {s.publicDomain!.year}</>} empty="The rare books are still being carried in." />
      <p className="hint">
        Complete texts from <a href="https://standardebooks.org/" target="_blank" rel="noreferrer">Standard Ebooks</a> editions, in the public domain.
        Write your own story in any of their worlds. <a href={hrefs.credits()}>Sources</a>
      </p>
      <p className="stair-hint">
        <Icon name="door" size={16} />
        <a href={hrefs.room('gothic-stair')}>{stairOpen ? 'Down the Gothic Stair' : 'A narrow door behind the oldest shelves'}</a>
      </p>
    </section>
  );
}

function CollectionsWing() {
  const { getStory, getDesign } = useApp();
  const c = useCommunity();
  const shelves = c.collections.filter((x) => x.isPublic && !c.isBlocked(x.ownerId)).sort((a, b) => b.at - a.at);
  return (
    <section className="wing-section" aria-labelledby="curated">
      <h2 id="curated">Bookcases kept by readers</h2>
      {shelves.length === 0 ? (
        <p className="muted">No public collections yet.</p>
      ) : (
        <ul className="bookcases">
          {shelves.map((col) => {
            const books = col.storyIds.map((id) => getStory(id)).filter((s): s is Story => !!s);
            return (
              <li key={col.id} className="bookcase">
                <div className="bookcase__head">
                  <h3><a href={hrefs.shelf(col.id)}>{col.name}</a></h3>
                  <p className="hint">kept by <UserChip id={col.ownerId} /> · {books.length} {books.length === 1 ? 'volume' : 'volumes'}</p>
                  {col.description && <p className="bookcase__desc">{col.description}</p>}
                </div>
                <ul className="bookcase__books">
                  {books.map((s) => (
                    <li key={s.id}>
                      <a href={hrefs.landing(s.id)} aria-label={s.title}>
                        <BookCover title={s.title} author={authorName(s)} cover={getDesign(s.id).cover} tilt={false} />
                      </a>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
      <p className="wing-cta">
        <a className="btn btn--ghost" href={hrefs.library('collections')}>Make your own collection</a>
      </p>
    </section>
  );
}

function AuthorsWing() {
  const { stories, getDesign } = useApp();
  const c = useCommunity();
  const people = c.users
    .map((u) => ({ u, works: stories.filter((s) => authorIdOf(s) === u.id) }))
    .filter((x) => x.works.length && !c.isBlocked(x.u.id))
    .sort((a, b) => c.followersOf(b.u.id).length - c.followersOf(a.u.id).length || b.works.length - a.works.length);
  const classics = uniqueSorted(stories.filter((s) => s.publicDomain).map((s) => authorName(s)));
  return (
    <>
      <section className="wing-section" aria-labelledby="studies">
        <h2 id="studies">Writers at their desks</h2>
        <ul className="studies">
          {people.map(({ u, works }) => (
            <li key={u.id} className="study panel">
              <div className="study__who">
                <Avatar user={u} size={52} />
                <div>
                  <a className="study__name" href={hrefs.author(u.id)}>{c.displayName(u.id)}</a>
                  <p className="hint">
                    {works.length} {works.length === 1 ? 'work' : 'works'} · {c.followersOf(u.id).length} followers
                    {u.pronouns && <> · {u.pronouns}</>}
                  </p>
                </div>
              </div>
              {u.bio && <p className="study__bio">{u.bio}</p>}
              <ul className="study__works">
                {works.slice(0, 3).map((s) => (
                  <li key={s.id}>
                    <a href={hrefs.landing(s.id)} aria-label={s.title}>
                      <BookCover title={s.title} author={authorName(s)} cover={getDesign(s.id).cover} tilt={false} className="book--small" />
                    </a>
                  </li>
                ))}
              </ul>
              <div className="row">
                <FollowButton kind="authors" id={u.id} small />
                <a className="link-btn" href={hrefs.author(u.id)}>Visit their study</a>
              </div>
            </li>
          ))}
        </ul>
      </section>
      {classics.length > 0 && (
        <section className="wing-section" aria-labelledby="old-hands">
          <h2 id="old-hands">Old hands on the rare shelves</h2>
          <ul className="old-hands">
            {classics.map((n) => (
              <li key={n}><a href={hrefs.archive(new URLSearchParams({ q: n, in: 'author' }).toString())}>{n}</a></li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

const INTRO: Record<string, ReactNode> = {
  genres: 'Every door here is a tag. Step through one and the stacks open on that kind of story; combine them in the filters once you are inside.',
  new: 'The newest volumes and chapters, still smelling of ink. Follow a writer to hear when the next one arrives.',
  rare: 'Complete public-domain classics, shelved beside the fan works they inspired. Ghosts, gothic houses, rabbit holes and one very determined detective.',
  collections: 'Readers gather favourites into collections. Public ones become bookcases here, credited to whoever keeps them.',
  authors: 'The people behind the pages. Visit a study to read everything they have written, or follow them for new chapters.',
};

export function WingPage({ id }: { id: string }) {
  const wing = WINGS.find((w) => w.id === id);
  if (!wing || id === 'stacks' || id === 'fandoms') {
    return (
      <main id="main" className="page">
        <section className="empty">
          <h1>No wing by that name</h1>
          <p>The corridor ends in a blank wall.</p>
          <a className="btn" href={hrefs.home()}>Back to the Threshold</a>
        </section>
      </main>
    );
  }
  return (
    <main id="main" className={`wing wing--${id}`} style={{ '--wing-i': WINGS.indexOf(wing) } as CSSProperties}>
      <WingHead wing={wing} intro={INTRO[id]} />
      <div className="page wing__body">
        {id === 'genres' && <GenresWing />}
        {id === 'new' && <NewWing />}
        {id === 'rare' && <RareWing />}
        {id === 'collections' && <CollectionsWing />}
        {id === 'authors' && <AuthorsWing />}
        <MarginNote tilt={-2.5} className="wing__note">keep to the lanterns</MarginNote>
        <Doorways current={id} />
      </div>
    </main>
  );
}
