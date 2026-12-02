import { useState } from 'react';
import { updatesFor, useCommunity } from '../community';
import { BookCover } from '../components/Art';
import { when } from '../components/CommunityPanel';
import { Icon } from '../components/Icon';
import { Engraving, Lantern, MarginNote, Moth, PaperCard, PressedRose } from '../components/Nyx';
import { Avatar } from '../components/Social';
import { authorName } from '../components/StoryMeta';
import { hrefs } from '../router';
import { useApp } from '../store';
import type { Story } from '../types';
import { ROOMS } from '../content/rooms';
import { LanternDoor } from './Rooms';
import { WINGS, useCorridor } from './Wings';

/** What the "From the Library" card shows: author announcements and new chapters, newest first. */
function useLibraryNotes() {
  const { stories } = useApp();
  const c = useCommunity();
  const chapterNotes = stories
    .filter((s) => !s.publicDomain)
    .flatMap((s) =>
      s.chapters.map((ch, i) => ({
        key: `${s.id}:${ch.id}`,
        who: s.authorId,
        at: ch.publishedAt ?? 0,
        text: i === 0 ? `Published a new story: ${s.title}` : `Posted ${ch.title ? `“${ch.title}”` : `chapter ${i + 1}`} in ${s.title}`,
        href: hrefs.story(s.id, i + 1),
        story: s,
      })),
    );
  const announcements = c.announcements.map((a) => ({
    key: a.id,
    who: a.authorId,
    at: a.at,
    text: a.text,
    href: a.storyId ? hrefs.landing(a.storyId) : hrefs.author(a.authorId),
    story: a.storyId ? stories.find((s) => s.id === a.storyId) : undefined,
  }));
  return [...announcements, ...chapterNotes]
    .filter((n) => n.at && !(n.who && c.isBlocked(n.who)))
    .sort((a, b) => b.at - a.at)
    .slice(0, 6);
}

function FromTheLibrary() {
  const notes = useLibraryNotes();
  const { getUser, displayName } = useCommunity();
  const { getDesign } = useApp();
  const [i, setI] = useState(0);
  if (!notes.length) return null;
  const n = notes[Math.min(i, notes.length - 1)];
  const story: Story | undefined = n.story;
  return (
    <div className="paper-shadow threshold__notes">
      <PaperCard tilt={-1.4} torn="bottom" tape="right" as="section" aria-labelledby="from-library">
        <div className="notes__head">
          <h2 id="from-library">From the Library</h2>
          <div className="notes__nav">
            <button type="button" className="icon-link" aria-label="Previous note" disabled={i === 0} onClick={() => setI(i - 1)}><Icon name="arrow-left" size={16} /></button>
            <span className="notes__count" aria-live="polite">{i + 1} of {notes.length}</span>
            <button type="button" className="icon-link" aria-label="Next note" disabled={i >= notes.length - 1} onClick={() => setI(i + 1)}><Icon name="arrow-right" size={16} /></button>
          </div>
        </div>
        <article className="note-card" key={n.key}>
          <div className="note-card__body">
            {n.who ? (
              <p className="note-card__who">
                <Avatar user={getUser(n.who)} size={34} />
                <span>
                  <a href={hrefs.author(n.who)}>{displayName(n.who)}</a>
                  <time className="hint" dateTime={new Date(n.at).toISOString()}>{when(n.at)}</time>
                </span>
              </p>
            ) : (
              <p className="note-card__who"><span>Anonymous <time className="hint">{when(n.at)}</time></span></p>
            )}
            <p className="note-card__text">{n.text}</p>
            <a className="note-card__link" href={n.href}>Open <Icon name="arrow-right" size={14} /></a>
          </div>
          {story && (
            <a className="note-card__book" href={hrefs.landing(story.id)} tabIndex={-1} aria-hidden="true">
              <BookCover title={story.title} author={authorName(story)} cover={getDesign(story.id).cover} tilt={false} />
            </a>
          )}
        </article>
      </PaperCard>
    </div>
  );
}

function YourJourney() {
  const c = useCommunity();
  const { stories, getStory } = useApp();
  const fresh = updatesFor(stories, c).filter((u) => u.isNew).length;
  const last = Object.entries(c.library.progress).sort((a, b) => b[1].at - a[1].at)[0];
  const lastStory = last ? getStory(last[0]) : undefined;
  const lastIdx = lastStory ? lastStory.chapters.findIndex((ch) => ch.id === last![1].chapterId) : -1;
  const items: { label: string; href: string; icon: Parameters<typeof Icon>[0]['name']; n?: number; label2?: string }[] = [
    { label: 'My Library', href: hrefs.library(), icon: 'library' },
    { label: 'Following', href: hrefs.following(), icon: 'star', n: fresh, label2: 'new chapters' },
    { label: 'Inbox', href: hrefs.inbox(), icon: 'mail', n: c.unreadMessages, label2: 'unread messages' },
    { label: 'Notifications', href: hrefs.notifications(), icon: 'bell', n: c.unreadNotifications, label2: 'unread' },
    { label: 'My Profile', href: hrefs.author('me'), icon: 'user' },
  ];
  const found = ROOMS.filter((r) => c.library.discoveries[r.id]).length;
  if (found) items.push({ label: `Hidden rooms found: ${found} of ${ROOMS.length}`, href: hrefs.library('discoveries'), icon: 'door' });
  return (
    <section className="journey panel" aria-labelledby="journey-title">
      <h2 id="journey-title">Your Journey</h2>
      {lastStory && lastIdx >= 0 && (
        <a className="journey__continue" href={hrefs.story(lastStory.id, lastIdx + 1, last![1].pct)}>
          <span className="hint">Continue reading</span>
          <span className="journey__story">{lastStory.title}</span>
        </a>
      )}
      <ul className="journey__list">
        {items.map((it) => (
          <li key={it.label}>
            <a href={it.href}>
              <Icon name={it.icon} size={18} />
              <span>{it.label}</span>
              {it.n ? <span className="nav-badge" aria-label={`${it.n} ${it.label2}`}>{it.n > 99 ? '99+' : it.n}</span> : null}
            </a>
          </li>
        ))}
      </ul>
      <Moth variant="small" className="journey__moth" />
    </section>
  );
}

function Trending() {
  const { stories, getDesign } = useApp();
  const c = useCommunity();
  const top = [...stories]
    .sort((a, b) => c.popularity(b.id) - c.popularity(a.id) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
    .slice(0, 3);
  return (
    <section className="trending panel" aria-labelledby="trending-title">
      <div className="trending__head">
        <h2 id="trending-title">Trending in Nyxoria</h2>
        <a href={hrefs.archive('sort=popular')}>See more <Icon name="arrow-right" size={14} /></a>
      </div>
      <ul className="trending__list">
        {top.map((s) => (
          <li key={s.id}>
            <a className="trending__book" href={hrefs.landing(s.id)} tabIndex={-1} aria-hidden="true">
              <BookCover title={s.title} author={authorName(s)} cover={getDesign(s.id).cover} tilt={false} />
            </a>
            <p className="trending__tags">{s.tags.slice(0, 2).join(' · ')}</p>
            <p className="trending__title"><a href={hrefs.landing(s.id)}>{s.title}</a></p>
            <p className="hint">
              {c.readerCount(s.id)} {c.readerCount(s.id) === 1 ? 'reader' : 'readers'} · {c.bookmarkCount(s.id)} {c.bookmarkCount(s.id) === 1 ? 'bookmark' : 'bookmarks'}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The home page: you step out of the human world into the first hall of the labyrinth. */
export function Threshold() {
  const { stories, getDesign } = useApp();
  const ref = useCorridor<HTMLElement>();
  const drifting = stories.filter((s) => !s.publicDomain).slice(0, 4);
  const count = (id: string) => {
    if (id === 'stacks') return `${stories.length} volumes`;
    if (id === 'fandoms') return `${new Set(stories.flatMap((s) => s.fandoms)).size} worlds`;
    if (id === 'rare') return `${stories.filter((s) => s.publicDomain).length} books`;
    return undefined;
  };
  return (
    <main id="main" className="threshold">
      <section ref={ref} className="threshold__hero" aria-labelledby="threshold-title">
        <div className="threshold__corridor" aria-hidden="true">
          <Engraving id="library" className="threshold__hall" />
          <Engraving id="drawbridge" className="threshold__side" />
        </div>
        <div className="threshold__lanterns" aria-hidden="true">
          <Lantern size={44} className="threshold__lantern threshold__lantern--1" />
          <Lantern size={32} className="threshold__lantern threshold__lantern--2" />
          <Lantern size={38} className="threshold__lantern threshold__lantern--3" />
        </div>
        <div className="threshold__books" aria-hidden="true">
          {drifting.map((s, i) => (
            <a key={s.id} href={hrefs.landing(s.id)} tabIndex={-1} className={`drift-book drift-book--${i}`}>
              <BookCover title={s.title} author={authorName(s)} cover={getDesign(s.id).cover} tilt={false} />
            </a>
          ))}
        </div>
        <PressedRose variant="gallica" className="threshold__rose" />
        <Moth variant="tiger" className="threshold__moth" />
        <div className="paper-shadow threshold__pinned" aria-hidden="true">
          <PaperCard tilt={4} tape="top" className="threshold__card">
            <MarginNote tilt={0}>some doors open only for readers</MarginNote>
          </PaperCard>
        </div>
        <div className="threshold__text">
          <p className="eyebrow">Beyond the human realm</p>
          <h1 id="threshold-title">Nyxoria</h1>
          <p className="threshold__line">A labyrinth of stories, kept by lamplight.</p>
          <p className="threshold__lede">
            Step between the shelves. Every volume here is dressed by the one who wrote it, and every corridor leads somewhere. Readers can always set the
            decoration aside.
          </p>
          <div className="threshold__actions">
            <a className="btn btn--parchment" href={hrefs.archive()}>Enter the stacks <Icon name="arrow-right" size={16} /></a>
            <a className="btn btn--ghost" href={hrefs.fandoms()}>Find your fandom</a>
            <a className="btn btn--ghost" href={hrefs.write('new')}>Write a story</a>
          </div>
        </div>
        <LanternDoor />
      </section>

      <nav className="threshold__wings" aria-label="Wings of the labyrinth">
        <ul>
          {WINGS.map((w) => (
            <li key={w.id}>
              <a className="wing-frame" href={w.href}>
                <Icon name={w.icon} size={26} />
                <span className="wing-frame__name">{w.name}</span>
                <span className="wing-frame__line">{count(w.id) ?? w.line}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="threshold__deck">
        <Trending />
        <FromTheLibrary />
        <YourJourney />
      </div>
    </main>
  );
}
