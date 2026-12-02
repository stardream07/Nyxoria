import { useEffect, type ReactNode } from 'react';
import { useCommunity } from '../community';
import { when } from '../components/CommunityPanel';
import { Icon } from '../components/Icon';
import { Engraving, Lantern, MarginNote, type EngravingId } from '../components/Nyx';
import { UserChip } from '../components/Social';
import { authorName } from '../components/StoryMeta';
import { LEX_RELATIONS, currentRevision, langOf } from '../content/lexicon';
import { GOTHIC_TAGS, ROOMS, STAIR_BOOKS, roomById, type Room } from '../content/rooms';
import { hrefs } from '../router';
import { notify } from '../storage';
import { useApp } from '../store';
import { sameTag } from '../taxonomy';
import type { Story } from '../types';
import { BookShelf, Doorways, useCorridor } from './Wings';

/** Public-domain books the current profile has read to the last chapter. */
export function useFinishedRare(): Story[] {
  const { stories } = useApp();
  const { library } = useCommunity();
  return stories.filter((s) => {
    const p = s.publicDomain && library.progress[s.id];
    return !!p && s.chapters.length > 0 && s.chapters.every((ch) => p.done.includes(ch.id));
  });
}

// Guards against announcing the same find twice (React may run an effect twice in development).
const announced = new Set<string>();
/** `link` is false when the reader is already on their way in. */
export function announce(meId: string, room: Room, link = true) {
  const key = `${meId}:${room.id}`;
  if (announced.has(key)) return;
  announced.add(key);
  notify(`You found a hidden room: ${room.name}.`, 'info', link ? { href: hrefs.room(room.id), label: 'Step inside' } : undefined);
}

/** Opens rooms whose condition is met by reading (the Gothic Stair). Mounted once in the app shell. */
export function DiscoveryWatcher() {
  const c = useCommunity();
  const finished = useFinishedRare().length;
  const found = !!c.library.discoveries['gothic-stair'];
  useEffect(() => {
    if (found || finished < STAIR_BOOKS) return;
    if (c.discover('gothic-stair')) announce(c.meId, roomById('gothic-stair')!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, found, c.meId]);
  return null;
}

/** The lantern on the Threshold that does not burn like the others. It is a real link, so keyboards find it too. */
export function LanternDoor() {
  const c = useCommunity();
  const found = !!c.library.discoveries.lantern;
  return (
    <a
      className={`lantern-door${found ? ' is-found' : ''}`}
      href={hrefs.room('lantern')}
      aria-label={found ? "A lantern flickers: the Lamplighter's Room" : 'A lantern flickers'}
      onClick={() => {
        if (c.discover('lantern')) announce(c.meId, roomById('lantern')!, false);
      }}
    >
      <Lantern size={30} className="lantern-door__lamp" />
    </a>
  );
}

function RoomHead({ eyebrow, title, intro, art, children }: { eyebrow: string; title: string; intro: ReactNode; art: EngravingId; children?: ReactNode }) {
  const ref = useCorridor<HTMLElement>();
  return (
    <header ref={ref} className="wing-head room-head">
      <div className="wing-head__art" aria-hidden="true">
        <Engraving id={art} />
      </div>
      <Lantern className="wing-head__lantern wing-head__lantern--l" size={38} />
      <div className="wing-head__text">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="lede">{intro}</p>
        {children}
      </div>
    </header>
  );
}

function LamplighterRoom() {
  const { stories } = useApp();
  const c = useCommunity();
  const quiet = stories
    .filter((s) => !s.publicDomain && !(s.authorId && c.isBlocked(s.authorId)))
    .sort((a, b) => c.readerCount(a.id) - c.readerCount(b.id) || c.popularity(a.id) - c.popularity(b.id))
    .slice(0, 6);
  return (
    <section className="wing-section" aria-labelledby="quiet-volumes">
      <h2 id="quiet-volumes">Volumes waiting for readers</h2>
      <p className="hint">The fan works on this archive with the fewest readers so far. Open one and you light its lamp.</p>
      <BookShelf
        stories={quiet}
        meta={(s) => {
          const n = c.readerCount(s.id);
          return <>by {authorName(s)} · {n === 0 ? 'no readers yet' : `${n} ${n === 1 ? 'reader' : 'readers'}`}</>;
        }}
      />
    </section>
  );
}

function GothicStair() {
  const { stories } = useApp();
  const c = useCommunity();
  const finished = useFinishedRare();
  const dark = stories
    .filter((s) => s.tags.some((t) => GOTHIC_TAGS.some((g) => sameTag(g, t))) && !(s.authorId && c.isBlocked(s.authorId)))
    .sort((a, b) => Number(!!a.publicDomain) - Number(!!b.publicDomain) || a.title.localeCompare(b.title));
  return (
    <>
      <section className="wing-section" aria-labelledby="stair-shelf">
        <h2 id="stair-shelf">On the way down</h2>
        <BookShelf stories={dark} meta={(s) => <>{authorName(s)}{s.publicDomain ? ` · ${s.publicDomain.year}` : ''}</>} />
      </section>
      {finished.length > 0 && (
        <section className="wing-section" aria-labelledby="stair-read">
          <h2 id="stair-read">The books that opened it</h2>
          <ul className="old-hands">
            {finished.map((s) => (
              <li key={s.id}><a href={hrefs.landing(s.id)}>{s.title}</a></li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Inside the Translators' Alcove: words that need voices, and the threads between languages. */
function TranslatorsAlcove() {
  const c = useCommunity();
  const byId = (id: string) => c.lexicon.find((e) => e.id === id)!;
  const quiet = [...c.lexicon].sort((a, b) => a.voices.length - b.voices.length || currentRevision(b).at - currentRevision(a).at).slice(0, 6);
  const across = c.lexLinks.filter((l) => byId(l.from).language !== byId(l.to).language);
  const recent = [...c.lexicon].sort((a, b) => currentRevision(b).at - currentRevision(a).at).slice(0, 5);
  const word = (id: string) => {
    const e = byId(id);
    return (
      <span className="alcove-word">
        <a href={hrefs.lex(e.id)} className="lex-term" lang={langOf(e.language).tag || undefined}>{e.term}</a>
        {e.romanization && <span className="hint"> {e.romanization}</span>}
      </span>
    );
  };
  return (
    <>
      <section className="wing-section" aria-labelledby="alcove-quiet">
        <h2 id="alcove-quiet">Words waiting for more voices</h2>
        <p className="hint">The entries with the fewest voices. If you read in one of these languages, your view helps the next reader.</p>
        <ul className="alcove-list">
          {quiet.map((e) => (
            <li key={e.id}>
              {word(e.id)} <span className="muted">· {langOf(e.language).label} · {e.voices.length} {e.voices.length === 1 ? 'voice' : 'voices'}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="wing-section" aria-labelledby="alcove-threads">
        <h2 id="alcove-threads">Threads between languages</h2>
        {across.length === 0 ? (
          <p className="muted">No connections cross a language yet.</p>
        ) : (
          <ul className="alcove-threads">
            {across.map((l) => (
              <li key={l.id} className="panel">
                <p className="lex-link__rel">{LEX_RELATIONS[l.relation].label}</p>
                <p className="alcove-pair">{word(l.from)} <span aria-hidden="true" className="alcove-pair__and">&amp;</span> {word(l.to)}</p>
                <p className="hint">{l.note}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="wing-section" aria-labelledby="alcove-recent">
        <h2 id="alcove-recent">Recently revised</h2>
        <ul className="alcove-list">
          {recent.map((e) => {
            const r = currentRevision(e);
            return (
              <li key={e.id}>
                {word(e.id)} <span className="muted">· {r.note} ({c.displayName(r.authorId)}, {when(r.at)})</span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}

function LockedRoom({ room }: { room: Room }) {
  const finished = useFinishedRare().length;
  return (
    <main id="main" className="room-locked">
      <div className="room-locked__art" aria-hidden="true">
        <Engraving id={room.art} />
      </div>
      <div className="room-locked__door panel">
        <Icon name="door" size={30} />
        <p className="eyebrow">A locked door</p>
        <h1>This door does not open yet</h1>
        <p className="room-locked__riddle">{room.riddle}</p>
        {room.id === 'gothic-stair' && (
          <p className="hint" role="status">
            You have finished {Math.min(finished, STAIR_BOOKS)} of {STAIR_BOOKS}. <a href={hrefs.wing('rare')}>The rare books</a>
          </p>
        )}
        <p><a className="btn btn--ghost" href={hrefs.home()}>Back to the Threshold</a></p>
      </div>
    </main>
  );
}

export function RoomPage({ id }: { id: string }) {
  const c = useCommunity();
  const room = roomById(id);
  if (!room) {
    return (
      <main id="main" className="page">
        <section className="empty">
          <h1>No room by that name</h1>
          <p>Only bare stone here.</p>
          <a className="btn" href={hrefs.home()}>Back to the Threshold</a>
        </section>
      </main>
    );
  }
  const at = c.library.discoveries[room.id];
  if (!at) return <LockedRoom room={room} />;
  return (
    <main id="main" className={`wing hidden-room hidden-room--${room.id}`}>
      <RoomHead eyebrow="A hidden room" title={room.name} intro={room.line} art={room.art}>
        <p className="hint">You found it on {new Date(at).toLocaleDateString(undefined, { dateStyle: 'long' })}. It stays open for you.</p>
      </RoomHead>
      <div className="page wing__body">
        {room.id === 'lantern' && <LamplighterRoom />}
        {room.id === 'gothic-stair' && <GothicStair />}
        {room.id === 'alcove' && <TranslatorsAlcove />}
        <MarginNote tilt={-2} className="wing__note">{room.note}</MarginNote>
        <Doorways current="" />
      </div>
    </main>
  );
}

/** The "Discoveries" tab of My Library: rooms found, and riddles for the ones still hidden. */
export function DiscoveriesList() {
  const c = useCommunity();
  const found = ROOMS.filter((r) => c.library.discoveries[r.id]);
  const hidden = ROOMS.filter((r) => !c.library.discoveries[r.id]);
  return (
    <section className="discoveries" aria-label="Discoveries">
      <p className="hint">
        {found.length} of {ROOMS.length} hidden rooms found. They are found by reading and exploring, and stay open on this profile.
      </p>
      <ul className="discoveries__list">
        {found.map((r) => (
          <li key={r.id} className="discovery panel">
            <Icon name="door" size={22} />
            <div>
              <a className="discovery__name" href={hrefs.room(r.id)}>{r.name}</a>
              <p className="muted">{r.line}</p>
              <p className="hint">Found {when(c.library.discoveries[r.id])}</p>
            </div>
          </li>
        ))}
        {hidden.map((r) => (
          <li key={r.id} className="discovery discovery--hidden panel">
            <Icon name="lantern" size={22} />
            <div>
              <p className="discovery__name">A hidden room</p>
              <p className="muted">{r.riddle}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** One reader's public collection on a shelf of its own. Private collections are shown only to their keeper. */
export function ShelfPage({ id }: { id: string }) {
  const c = useCommunity();
  const { getStory } = useApp();
  const col = c.collections.find((x) => x.id === id);
  const mine = col?.ownerId === c.meId;
  if (!col || (!col.isPublic && !mine) || c.isBlocked(col.ownerId)) {
    return (
      <main id="main" className="page">
        <section className="empty">
          <h1>That shelf isn't here</h1>
          <p>It may be private, or its keeper may have taken it down.</p>
          <a className="btn" href={hrefs.wing('collections')}>Curated shelves</a>
        </section>
      </main>
    );
  }
  const books = col.storyIds.map((sid) => getStory(sid)).filter((s): s is Story => !!s);
  return (
    <main id="main" className="wing shelf-page">
      <RoomHead eyebrow={col.isPublic ? 'A curated shelf' : 'Your private shelf'} title={col.name} intro={col.description || 'A shelf of favourites.'} art="drawbridge">
        <p className="hint shelf-page__keeper">
          kept by <UserChip id={col.ownerId} /> · {books.length} {books.length === 1 ? 'volume' : 'volumes'}
          {mine && <> · <a href={hrefs.library('collections')}>Edit in My Library</a></>}
        </p>
      </RoomHead>
      <div className="page wing__body">
        <section className="wing-section" aria-label="Volumes on this shelf">
          <BookShelf stories={books} empty="Nothing on this shelf yet." />
        </section>
        <Doorways current="" />
      </div>
    </main>
  );
}
