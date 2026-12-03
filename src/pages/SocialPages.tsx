import { useEffect, useRef, useState, type FormEvent } from 'react';
import { updatesFor, useCommunity, type NotificationKind } from '../community';
import { BookCover } from '../components/Art';
import { ReportButton, when } from '../components/CommunityPanel';
import { Avatar, BlockButton, FollowButton, UserChip } from '../components/Social';
import { authorName } from '../components/StoryMeta';
import { TrackerLink } from '../components/Tracker';
import { trackerFor } from '../tracker';
import { uid } from '../design';
import { DiscoveriesList } from './Rooms';
import { hrefs } from '../router';
import { useApp } from '../store';
import type { Story } from '../types';

function Tabs<T extends string>({ tabs, current, href }: { tabs: Record<T, string>; current: T; href: (t: T) => string }) {
  return (
    <nav className="tabs tabs--links" aria-label="Sections">
      {(Object.keys(tabs) as T[]).map((k) => (
        <a key={k} href={href(k)} aria-current={k === current ? 'page' : undefined}>{tabs[k]}</a>
      ))}
    </nav>
  );
}

function Shelf({ items, empty }: { items: { story: Story; meta?: React.ReactNode; actions?: React.ReactNode }[]; empty: string }) {
  const { getDesign } = useApp();
  if (!items.length) return <p className="muted">{empty}</p>;
  return (
    <ul className="lib-list">
      {items.map(({ story, meta, actions }) => (
        <li key={story.id} className="lib-item">
          <a href={hrefs.landing(story.id)} className="lib-item__book" tabIndex={-1} aria-hidden="true">
            <BookCover title={story.title} author={authorName(story)} cover={getDesign(story.id).cover} tilt={false} />
          </a>
          <div className="lib-item__body">
            <p className="lib-item__title"><a href={hrefs.landing(story.id)}>{story.title}</a></p>
            <p className="muted">by {authorName(story)} · {story.fandoms.join(', ')}</p>
            {meta}
            <TrackerLink story={story} />
          </div>
          {actions && <div className="lib-item__actions">{actions}</div>}
        </li>
      ))}
    </ul>
  );
}

const LIB_TABS = { reading: 'Currently reading', bookmarks: 'Bookmarks', completed: 'Completed', history: 'History', collections: 'Collections', discoveries: 'Discoveries' } as const;
type LibTab = keyof typeof LIB_TABS;

export function LibraryPage({ tab: raw }: { tab?: string }) {
  const tab: LibTab = raw && raw in LIB_TABS ? (raw as LibTab) : 'reading';
  const { stories, getStory } = useApp();
  const c = useCommunity();
  const lib = c.library;
  const progressOf = (s: Story) => {
    const p = lib.progress[s.id];
    if (!p) return null;
    const i = s.chapters.findIndex((ch) => ch.id === p.chapterId);
    return { p, i, finished: s.chapters.every((ch) => p.done.includes(ch.id)) };
  };
  const reading = stories.map((s) => ({ s, x: progressOf(s) })).filter((r) => r.x && !r.x.finished).sort((a, b) => b.x!.p.at - a.x!.p.at);
  const completed = stories.map((s) => ({ s, x: progressOf(s) })).filter((r) => r.x?.finished);
  const marks = Object.entries(lib.marks).sort((a, b) => b[1].at - a[1].at);
  const mine = c.collections.filter((x) => x.ownerId === c.meId);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [pub, setPub] = useState(false);

  const remove = (s: Story) => window.confirm(`Remove "${s.title}" from your library? Progress, bookmark and history for it are cleared.`) && c.removeFromLibrary(s.id);
  const bar = (pct: number) => <span className="progress" role="img" aria-label={`${Math.round(pct * 100)} percent`}><span style={{ width: `${Math.round(pct * 100)}%` }} /></span>;

  return (
    <main id="main" className="page library-page">
      <p className="eyebrow">Your shelves</p>
      <h1>My Library</h1>
      <Tabs tabs={LIB_TABS} current={tab} href={(t) => hrefs.library(t)} />

      {tab === 'reading' && (
        <Shelf
          empty="Nothing in progress. Stories you start reading appear here."
          items={reading.map(({ s, x }) => ({
            story: s,
            meta: (
              <p className="lib-item__meta">
                {bar(((x!.i + x!.p.pct) / s.chapters.length))} Last read: {s.chapters[x!.i]?.title ?? `Chapter ${x!.i + 1}`} ({x!.i + 1} of {s.chapters.length}), {when(x!.p.at)}
              </p>
            ),
            actions: <button type="button" className="link-btn link-btn--danger" onClick={() => remove(s)}>Remove</button>,
          }))}
        />
      )}

      {tab === 'bookmarks' && (
        <Shelf
          empty="No bookmarks yet. Use “Bookmark story” on a story page."
          items={marks.map(([id, m]) => ({ id, m, s: getStory(id) })).filter((x) => x.s).map(({ id, m, s }) => ({
            story: s!,
            meta: (
              <p className="lib-item__meta">
                {m.note ? <>“{m.note}” </> : null}
                {m.rec && <span className="pill">Recommended</span>}
                {m.private && <span className="pill">Private</span>}
                <span className="hint"> saved {when(m.at)}</span>
              </p>
            ),
            actions: (
              <>
                <button type="button" className="btn btn--ghost btn--small" onClick={() => c.setMark(id, { ...m, private: !m.private, rec: m.private ? m.rec : false })}>{m.private ? 'Make public' : 'Make private'}</button>
                <button type="button" className="link-btn link-btn--danger" onClick={() => c.setMark(id, null)}>Remove bookmark</button>
              </>
            ),
          }))}
        />
      )}

      {tab === 'completed' && (
        <Shelf
          empty="No finished stories yet."
          items={completed.map(({ s }) => ({
            story: s,
            meta: <p className="lib-item__meta">Finished all {s.chapters.length} {s.chapters.length === 1 ? 'chapter' : 'chapters'}.</p>,
            actions: <><a className="btn btn--ghost btn--small" href={hrefs.story(s.id, 1)}>Read again</a><button type="button" className="link-btn link-btn--danger" onClick={() => remove(s)}>Remove</button></>,
          }))}
        />
      )}

      {tab === 'history' && (
        <section>
          <div className="row row--between">
            <p className="hint">The last 200 chapters you opened.</p>
            {lib.history.length > 0 && <button type="button" className="link-btn link-btn--danger" onClick={() => window.confirm('Clear your reading history?') && c.clearHistory()}>Clear history</button>}
          </div>
          {lib.history.length === 0 ? <p className="muted">No history yet.</p> : (
            <ul className="feed">
              {lib.history.map((h) => {
                const s = getStory(h.storyId);
                if (!s) return null;
                const i = s.chapters.findIndex((ch) => ch.id === h.chapterId);
                return (
                  <li key={h.storyId + h.chapterId + h.at}>
                    <a href={hrefs.story(s.id, Math.max(1, i + 1))}><strong>{s.title}</strong>: {s.chapters[i]?.title ?? `Chapter ${i + 1}`}</a>
                    <span className="muted"> · {when(h.at)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {tab === 'collections' && (
        <section className="stack">
          <form
            className="panel row-form"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (!name.trim()) return;
              c.saveCollection({ id: uid('col'), name: name.trim(), description: desc.trim(), storyIds: [], at: Date.now(), isPublic: pub });
              setName('');
              setDesc('');
            }}
          >
            <label>New collection<input type="text" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Kind monsters" /></label>
            <label>Description<input type="text" value={desc} maxLength={200} onChange={(e) => setDesc(e.target.value)} /></label>
            <label className="toggle"><input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} /><span>Public</span></label>
            <button type="submit" className="btn" disabled={!name.trim()}>Create</button>
          </form>
          {mine.length === 0 && <p className="muted">No collections yet. Add stories from any story page with “Bookmark story”.</p>}
          {mine.map((col) => (
            <section key={col.id} className="panel">
              <div className="row row--between">
                <h2>{col.name} <span className="pill">{col.isPublic ? 'Public' : 'Private'}</span></h2>
                <div className="row">
                  <button type="button" className="btn btn--ghost btn--small" onClick={() => c.saveCollection({ ...col, isPublic: !col.isPublic })}>{col.isPublic ? 'Make private' : 'Make public'}</button>
                  <button type="button" className="link-btn link-btn--danger" onClick={() => window.confirm(`Delete the collection "${col.name}"?`) && c.deleteCollection(col.id)}>Delete</button>
                </div>
              </div>
              {col.description && <p className="muted">{col.description}</p>}
              <Shelf
                empty="Empty."
                items={col.storyIds.map((id) => getStory(id)).filter((s): s is Story => !!s).map((s) => ({ story: s, actions: <button type="button" className="link-btn" onClick={() => c.toggleInCollection(col.id, s.id)}>Remove</button> }))}
              />
            </section>
          ))}
        </section>
      )}

      {tab === 'discoveries' && <DiscoveriesList />}
    </main>
  );
}

const FOLLOW_TABS = { feed: 'Updates', authors: 'Authors', fandoms: 'Fandoms', stories: 'Subscriptions', followers: 'Followers' } as const;
type FollowTab = keyof typeof FOLLOW_TABS;

export function FollowingPage({ tab: raw }: { tab?: string }) {
  const tab: FollowTab = raw && raw in FOLLOW_TABS ? (raw as FollowTab) : 'feed';
  const { stories, getStory } = useApp();
  const c = useCommunity();
  const updates = updatesFor(stories, c);
  const ann = c.announcements.filter((a) => c.follows.authors.includes(a.authorId));
  const followers = c.followersOf(c.meId);
  type Item = { at: number; key: string; node: React.ReactNode };
  const feed: Item[] = [
    ...updates.slice(0, 60).map((u) => ({
      at: u.at,
      key: u.story.id + u.chapter.id,
      node: (
        <>
          {u.isNew && <span className="pill pill--new">New</span>}
          <a href={hrefs.story(u.story.id, u.index + 1)}><strong>{u.story.title}</strong>: {u.chapter.title ?? `Chapter ${u.index + 1}`}</a>
          <span className="muted"> · {authorName(u.story)} · {u.at ? when(u.at) : 'undated'}</span>
          {trackerFor(u.story, c.library)?.index === u.index && <> <TrackerLink story={u.story} /></>}
        </>
      ),
    })),
    ...ann.map((a) => ({
      at: a.at,
      key: a.id,
      node: (
        <>
          <span className="pill">Announcement</span> <UserChip id={a.authorId} /> {a.text}
          <span className="muted"> · {when(a.at)}</span>
        </>
      ),
    })),
  ].sort((a, b) => b.at - a.at);

  return (
    <main id="main" className="page following-page">
      <p className="eyebrow">People and places you keep up with</p>
      <h1>Following</h1>
      <p className="lede">
        Following {c.follows.authors.length} {c.follows.authors.length === 1 ? 'author' : 'authors'}, {c.follows.fandoms.length} {c.follows.fandoms.length === 1 ? 'fandom' : 'fandoms'}, {c.follows.stories.length} {c.follows.stories.length === 1 ? 'story' : 'stories'} · {followers.length} {followers.length === 1 ? 'follower' : 'followers'}
      </p>
      <Tabs tabs={FOLLOW_TABS} current={tab} href={(t) => hrefs.following(t)} />
      {tab === 'feed' && (feed.length === 0 ? <p className="muted">Follow authors, fandoms or stories to see new chapters and announcements here.</p> : <ul className="feed">{feed.map((f) => <li key={f.key}>{f.node}</li>)}</ul>)}
      {tab === 'authors' && (
        c.follows.authors.length === 0 ? <p className="muted">You don't follow any authors yet.</p> : (
          <ul className="people">
            {c.follows.authors.map((id) => (
              <li key={id} className="person panel">
                <Avatar user={c.getUser(id)} size={44} />
                <div><a href={hrefs.author(id)} className="person__name">{c.displayName(id)}</a><p className="hint">{stories.filter((s) => s.authorId === id).length} works · {c.followersOf(id).length} followers</p></div>
                <FollowButton kind="authors" id={id} small />
              </li>
            ))}
          </ul>
        )
      )}
      {tab === 'fandoms' && (
        c.follows.fandoms.length === 0 ? <p className="muted">You don't follow any fandoms yet. Open a fandom's page to follow it.</p> : (
          <ul className="people">
            {c.follows.fandoms.map((f) => (
              <li key={f} className="person panel">
                <span className="avatar avatar--fandom" aria-hidden="true">✦</span>
                <div><a href={hrefs.fandom(f)} className="person__name">{f}</a><p className="hint">{stories.filter((s) => s.fandoms.includes(f)).length} stories</p></div>
                <FollowButton kind="fandoms" id={f} small />
              </li>
            ))}
          </ul>
        )
      )}
      {tab === 'stories' && (
        <Shelf
          empty="No subscriptions. Subscribe to a story to hear about new chapters and updates."
          items={c.follows.stories.map((id) => getStory(id)).filter((s): s is Story => !!s).map((s) => ({ story: s, actions: <FollowButton kind="stories" id={s.id} small /> }))}
        />
      )}
      {tab === 'followers' && (
        followers.length === 0 ? <p className="muted">No followers yet.</p> : (
          <ul className="people">
            {followers.map((id) => (
              <li key={id} className="person panel">
                <Avatar user={c.getUser(id)} size={44} />
                <div><a href={hrefs.author(id)} className="person__name">{c.displayName(id)}</a></div>
                <FollowButton kind="authors" id={id} small />
              </li>
            ))}
          </ul>
        )
      )}
    </main>
  );
}

export function InboxPage({ id }: { id?: string }) {
  const c = useCommunity();
  const [text, setText] = useState('');
  const [to, setTo] = useState('');
  const endRef = useRef<HTMLLIElement>(null);
  const conv = id ? c.conversations.find((x) => x.id === id) : undefined;
  const other = conv ? conv.members.find((m) => m !== c.meId)! : undefined;
  const unread = conv ? c.unreadIn(conv) : 0;

  useEffect(() => {
    if (conv && unread > 0) c.markConversationRead(conv.id);
    endRef.current?.scrollIntoView({ block: 'end' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conv?.id, conv?.messages.length, unread]);

  const people = c.users.filter((u) => u.id !== c.meId);
  const blockedThem = other ? c.isBlocked(other) : false;
  const theyBlocked = other ? c.blockedMe(other) : false;

  return (
    <main id="main" className="page inbox">
      <p className="eyebrow">Private letters</p>
      <h1>Inbox</h1>
      <div className="inbox__layout">
        <aside className="inbox__list panel" aria-label="Conversations">
          <form
            className="inbox__new"
            onSubmit={(e) => {
              e.preventDefault();
              if (!to) return;
              const cid = c.startConversation(to);
              if (cid) window.location.hash = hrefs.inbox(cid);
            }}
          >
            <label>
              New message to
              <select value={to} onChange={(e) => setTo(e.target.value)}>
                <option value="">Choose a person</option>
                {people.map((u) => {
                  const ok = c.canMessage(u.id);
                  return <option key={u.id} value={u.id} disabled={!ok.ok}>{c.displayName(u.id)}{ok.ok ? '' : ` (${ok.reason})`}</option>;
                })}
              </select>
            </label>
            <button type="submit" className="btn btn--small" disabled={!to}>Start</button>
          </form>
          {c.conversations.length === 0 ? <p className="muted">No conversations yet.</p> : (
            <ul>
              {c.conversations.map((x) => {
                const o = x.members.find((m) => m !== c.meId)!;
                const last = x.messages.at(-1);
                const n = c.unreadIn(x);
                return (
                  <li key={x.id}>
                    <a href={hrefs.inbox(x.id)} className={`conv${x.id === id ? ' is-on' : ''}${n ? ' is-unread' : ''}`} aria-current={x.id === id ? 'page' : undefined}>
                      <Avatar user={c.getUser(o)} size={34} />
                      <span className="conv__body">
                        <strong>{c.displayName(o)}</strong>
                        <span className="conv__last">{last ? `${last.from === c.meId ? 'You: ' : ''}${last.text.slice(0, 50)}` : 'No messages yet'}</span>
                      </span>
                      {n > 0 && <span className="nav-badge" aria-label={`${n} unread`}>{n}</span>}
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="hint">Who can message you is set on <a href={hrefs.author('me')}>your profile</a>.</p>
        </aside>
        <section className="inbox__thread panel" aria-label="Conversation">
          {!conv || !other ? (
            <p className="muted">Choose a conversation, or start a new one.</p>
          ) : (
            <>
              <header className="inbox__head">
                <UserChip id={other} />
                <div className="row">
                  <BlockButton userId={other} />
                  <ReportButton kind="user" targetId={other} label="Report" />
                </div>
              </header>
              <ol className="messages">
                {conv.messages.map((m) => (
                  <li key={m.id} className={`msg${m.from === c.meId ? ' msg--mine' : ''}`}>
                    <p className="msg__text">{m.text}</p>
                    <p className="msg__meta">
                      <time dateTime={new Date(m.at).toISOString()}>{when(m.at)}</time>
                      {m.from !== c.meId && <ReportButton kind="message" targetId={m.id} />}
                    </p>
                  </li>
                ))}
                <li ref={endRef} aria-hidden="true" />
              </ol>
              {blockedThem || theyBlocked ? (
                <p className="muted">{blockedThem ? 'You blocked this person. Unblock them to reply.' : 'This person is not accepting messages from you.'}</p>
              ) : (
                <form
                  className="inbox__compose"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!text.trim()) return;
                    c.sendMessage(conv.id, text);
                    setText('');
                  }}
                >
                  <label className="sr-only" htmlFor="msg-input">Message</label>
                  <textarea id="msg-input" rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={`Write to ${c.displayName(other)}`} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) (e.currentTarget.form as HTMLFormElement).requestSubmit(); }} />
                  <button type="submit" className="btn" disabled={!text.trim()}>Send</button>
                </form>
              )}
              <p className="hint">Local demo: to answer as {c.displayName(other)}, switch profile from your menu.</p>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

const KIND_LABEL: Record<NotificationKind, string> = {
  chapter: 'New chapter',
  story: 'New story',
  reply: 'Reply',
  'para-reply': 'Passage reply',
  comment: 'Comment',
  follower: 'New follower',
  announcement: 'Announcement',
  message: 'Message',
  'story-update': 'Story update',
  report: 'Report',
  art: 'Fan art',
  lexicon: 'Babel Cabinet',
  kudos: 'Kudos',
};
const FILTERS = { all: 'All', unread: 'Unread', replies: 'Replies', stories: 'Stories', social: 'People', moderation: 'Moderation' } as const;
type Filter = keyof typeof FILTERS;

export function NotificationsPage({ tab: raw }: { tab?: string }) {
  const tab: Filter = raw && raw in FILTERS ? (raw as Filter) : 'all';
  const c = useCommunity();
  const { getStory } = useApp();
  const match = (k: NotificationKind) =>
    tab === 'replies' ? k === 'reply' || k === 'para-reply' || k === 'comment' : tab === 'stories' ? k === 'chapter' || k === 'story' || k === 'story-update' || k === 'announcement' : tab === 'social' ? k === 'follower' || k === 'message' : tab === 'moderation' ? k === 'report' : true;
  const list = c.notifications.filter((n) => match(n.kind) && (tab !== 'unread' || !n.read));
  const queue = c.reportsToReview.filter((r) => r.status === 'open');
  return (
    <main id="main" className="page notifications">
      <p className="eyebrow">What happened while you were away</p>
      <h1>Notifications</h1>
      <div className="row row--between">
        <Tabs tabs={FILTERS} current={tab} href={(t) => (t === 'all' ? hrefs.notifications() : `${hrefs.notifications()}?tab=${t}`)} />
        {c.unreadNotifications > 0 && <button type="button" className="btn btn--ghost btn--small" onClick={() => c.markNotificationsRead()}>Mark all as read</button>}
      </div>
      {tab === 'moderation' && (
        <section className="panel">
          <h2>Reports waiting for you ({queue.length})</h2>
          {queue.length === 0 ? <p className="muted">Nothing to review.</p> : (
            <ul className="report-list">
              {queue.map((r) => {
                const comment = c.db.comments.find((x) => x.id === r.targetId);
                const s = getStory(r.storyId);
                return (
                  <li key={r.id}>
                    <p><strong>{r.reason}</strong> · on {s?.title ?? 'a story'} · by {c.displayName(r.reporterId)}</p>
                    <blockquote>{comment?.text || '(no longer available)'}</blockquote>
                    <div className="row">
                      <button type="button" className="btn btn--small" onClick={() => c.resolveReport(r.id, 'removed')}>Hide it</button>
                      <button type="button" className="btn btn--ghost btn--small" onClick={() => c.resolveReport(r.id, 'dismissed')}>Dismiss</button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {c.myReports.length > 0 && <p className="hint">You have filed {c.myReports.length} {c.myReports.length === 1 ? 'report' : 'reports'}.</p>}
        </section>
      )}
      {list.length === 0 ? <p className="muted">Nothing here.</p> : (
        <ul className="notes">
          {list.map((n) => (
            <li key={n.id} className={`note${n.read ? '' : ' is-unread'}`}>
              <Avatar user={c.getUser(n.actorId)} size={34} />
              <a href={n.href} className="note__body" onClick={() => c.markNotificationsRead([n.id])}>
                <span className="note__kind">{KIND_LABEL[n.kind]}</span>
                <span>{n.text}</span>
                <time className="hint">{when(n.at)}</time>
              </a>
              <div className="note__actions">
                {!n.read && <button type="button" className="link-btn" onClick={() => c.markNotificationsRead([n.id])}>Mark read</button>}
                <button type="button" className="link-btn" onClick={() => c.clearNotification(n.id)} aria-label="Dismiss notification">Dismiss</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
