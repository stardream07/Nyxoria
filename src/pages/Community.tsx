import { useState, type ChangeEvent, type CSSProperties } from 'react';
import { useAsset, dataUrlToBlob, putAsset } from '../assets';
import { useCommunity, type MessagePolicy } from '../community';
import { BookCover } from '../components/Art';
import { Discussions, ReportButton, when } from '../components/CommunityPanel';
import { Avatar, BlockButton, FollowButton, MessageButton, UserChip } from '../components/Social';
import { authorName } from '../components/StoryMeta';
import { prepareImage } from '../images';
import { hrefs } from '../router';
import { useApp } from '../store';
import { notify } from '../storage';
import { TagPicker } from '../components/TagPicker';
import { fandomPickerGroups, nicknamesFor, shipPickerGroups } from '../fandomPickers';
import { relationshipKind, sameTag, uniqueSorted } from '../taxonomy';
import type { Story } from '../types';

const TABS = { discover: 'Discussions', fandoms: 'Fandom boards', popular: 'Popular and recommended', activity: 'Reader activity', updates: 'Author updates' } as const;
type Tab = keyof typeof TABS;

function Books({ stories }: { stories: Story[] }) {
  const { getDesign } = useApp();
  return (
    <ul className="book-row">
      {stories.map((s) => (
        <li key={s.id}>
          <a href={hrefs.landing(s.id)} aria-label={s.title}><BookCover title={s.title} author={authorName(s)} cover={getDesign(s.id).cover} /></a>
          <p className="book-row__title"><a href={hrefs.landing(s.id)}>{s.title}</a></p>
          <p className="muted">{s.fandoms.join(', ')}</p>
        </li>
      ))}
    </ul>
  );
}

const ACTIVITY_TEXT: Record<string, string> = {
  comment: 'commented on',
  rec: 'recommended',
  follow: 'followed',
  collection: 'made a public collection',
  publish: 'published',
  chapter: 'posted a new chapter of',
  announce: 'posted an announcement',
  thread: 'started a discussion',
  reaction: 'reacted to',
  art: 'shared fan art',
  lexicon: 'wrote in the Babel Cabinet about',
};

export function CommunityPage({ tab: raw, query }: { tab?: string; query: string }) {
  const tab: Tab = raw && raw in TABS ? (raw as Tab) : 'discover';
  const { stories, getStory, fandoms } = useApp();
  const c = useCommunity();
  const params = new URLSearchParams(query);
  const [board, setBoard] = useState(params.get('fandom') ?? '');
  const openThread = params.get('t') ?? undefined;

  const threads = [...c.threads].sort((a, b) => (b.posts.at(-1)?.at ?? b.at) - (a.posts.at(-1)?.at ?? a.at));
  const popular = [...stories].sort((a, b) => c.popularity(b.id) - c.popularity(a.id)).slice(0, 8);
  const recs = Object.entries(c.db.library)
    .flatMap(([uid, lib]) => Object.entries(lib.marks).filter(([, m]) => m.rec && !m.private).map(([sid, m]) => ({ uid, sid, m })))
    .filter((r) => !c.isBlocked(r.uid))
    .sort((a, b) => b.m.at - a.m.at);
  const usedFandoms = uniqueSorted([...stories.flatMap((s) => s.fandoms), ...threads.flatMap((t) => (t.scope.kind === 'fandom' ? [t.scope.fandom] : []))]);
  const authorUpdates = [
    ...c.announcements.map((a) => ({ at: a.at, key: a.id, who: a.authorId, text: a.text, href: hrefs.author(a.authorId) })),
    ...stories.flatMap((s) => s.chapters.map((ch, i) => ({ at: ch.publishedAt ?? 0, key: s.id + ch.id, who: s.authorId ?? '', text: `${s.title}: ${ch.title ?? `Chapter ${i + 1}`}`, href: hrefs.story(s.id, i + 1) }))),
  ].filter((x) => x.at).sort((a, b) => b.at - a.at).slice(0, 40);

  return (
    <main id="main" className="page commons">
      <header className="commons__head">
        <p className="eyebrow">The reading room salon</p>
        <h1>Community</h1>
        <p className="lede">Talk about stories, find your fandom's corner and see what other readers love. Local demo: every profile lives in this browser.</p>
      </header>
      <nav className="tabs tabs--links" aria-label="Community sections">
        {(Object.keys(TABS) as Tab[]).map((k) => <a key={k} href={hrefs.community(k)} aria-current={k === tab ? 'page' : undefined}>{TABS[k]}</a>)}
      </nav>

      {tab === 'discover' && (
        <section aria-label="Recent discussions">
          {threads.length === 0 ? <p className="muted">No discussions yet.</p> : (
            <ul className="thread-index">
              {threads.map((t) => {
                const where = t.scope.kind === 'story' ? getStory(t.scope.storyId)?.title ?? 'a story' : t.scope.fandom;
                const href = t.scope.kind === 'story' ? `${hrefs.landing(t.scope.storyId)}?t=${t.id}` : `${hrefs.community('fandoms')}?fandom=${encodeURIComponent(t.scope.fandom)}&t=${t.id}`;
                return (
                  <li key={t.id} className="panel">
                    <a href={href} className="thread-index__title">{t.title}</a>
                    <p className="hint">
                      {t.scope.kind === 'story' ? 'Story' : 'Fandom'}: {where} · started by {c.displayName(t.authorId)} · {t.posts.length} {t.posts.length === 1 ? 'post' : 'posts'} · {when(t.posts.at(-1)?.at ?? t.at)}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {tab === 'fandoms' && (
        <section aria-label="Discussion boards by fandom">
          <label className="board-pick">
            Fandom board
            <select value={board} onChange={(e) => setBoard(e.target.value)}>
              <option value="">Choose a fandom</option>
              {uniqueSorted([...usedFandoms, ...fandoms.map((f) => f.name)]).map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>
          {board ? (
            <>
              <div className="row">
                <h2>{board}</h2>
                <FollowButton kind="fandoms" id={board} small />
                <a className="btn btn--ghost btn--small" href={hrefs.fandom(board)}>Fandom page</a>
              </div>
              <Discussions key={board} scope={{ kind: 'fandom', fandom: board }} openId={openThread} />
            </>
          ) : (
            <ul className="board-list">
              {usedFandoms.map((f) => {
                const n = threads.filter((t) => t.scope.kind === 'fandom' && sameTag(t.scope.fandom, f)).length;
                return <li key={f}><button type="button" className="wing-tile" onClick={() => setBoard(f)}><span className="wing-tile__name">{f}</span><span className="wing-tile__count">{n} {n === 1 ? 'thread' : 'threads'}</span></button></li>;
              })}
            </ul>
          )}
        </section>
      )}

      {tab === 'popular' && (
        <section className="stack" aria-label="Popular and recommended">
          <h2>Most loved here</h2>
          <p className="hint">Ranked by reads, reactions, bookmarks and comments from all profiles on this device.</p>
          <Books stories={popular} />
          <h2>Reader recommendations</h2>
          {recs.length === 0 ? <p className="muted">No public recommendations yet.</p> : (
            <ul className="recs">
              {recs.map(({ uid, sid, m }) => {
                const s = getStory(sid);
                return s ? (
                  <li key={uid + sid} className="panel">
                    <UserChip id={uid} /> recommends <a href={hrefs.landing(s.id)}><strong>{s.title}</strong></a>
                    {m.note && <p className="mini__note">“{m.note}”</p>}
                  </li>
                ) : null;
              })}
            </ul>
          )}
          <h2>Public collections</h2>
          <ul className="recs">
            {c.collections.filter((x) => x.isPublic && !c.isBlocked(x.ownerId)).map((x) => (
              <li key={x.id} className="panel">
                <p><strong>{x.name}</strong> by <UserChip id={x.ownerId} /></p>
                {x.description && <p className="muted">{x.description}</p>}
                <p>{x.storyIds.map((id) => getStory(id)).filter(Boolean).map((s) => <a key={s!.id} className="tag-btn" href={hrefs.landing(s!.id)}>{s!.title}</a>)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'activity' && (
        <section aria-label="Reader activity">
          {c.activity.length === 0 ? <p className="muted">Quiet so far.</p> : (
            <ul className="feed">
              {c.activity.slice(0, 80).map((a) => {
                const s = a.storyId ? getStory(a.storyId) : undefined;
                return (
                  <li key={a.id}>
                    <UserChip id={a.userId} /> {ACTIVITY_TEXT[a.kind] ?? a.kind}{' '}
                    {a.kind === 'art' && a.targetId ? (
                      c.getArt(a.targetId) ? <a href={hrefs.art(a.targetId)}>{a.text}</a> : <span className="muted">(removed)</span>
                    ) : a.kind === 'lexicon' && a.targetId ? (
                      c.getLex(a.targetId) ? <a href={hrefs.lex(a.targetId)}>{a.text}</a> : <span className="muted">(removed)</span>
                    ) : a.kind === 'follow' && a.targetId ? <UserChip id={a.targetId} /> : s ? <a href={hrefs.landing(s.id)}>{s.title}</a> : a.fandom ? <a href={hrefs.fandom(a.fandom)}>{a.fandom}</a> : null}
                    {a.text && a.kind !== 'reaction' && a.kind !== 'art' && <span className="muted"> “{a.text}”</span>}
                    <span className="hint"> · {when(a.at)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {tab === 'updates' && (
        <section aria-label="Author updates">
          <ul className="feed">
            {authorUpdates.map((u) => (
              <li key={u.key}>
                {u.who ? <UserChip id={u.who} /> : <span>Anonymous</span>} <a href={u.href}>{u.text}</a>
                <span className="hint"> · {when(u.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}

function ImageField({ label, value, onChange, maxEdge }: { label: string; value: string | null; onChange: (ref: string | null) => void; maxEdge: number }) {
  const [busy, setBusy] = useState(false);
  const pick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    const r = await prepareImage(file, maxEdge);
    if (!r.ok) notify(r.error, 'error');
    else {
      try {
        onChange(await putAsset(await dataUrlToBlob(r.dataUrl)));
      } catch {
        notify('This browser would not store the image.', 'error');
      }
    }
    setBusy(false);
  };
  return (
    <div className="row">
      <label className="file-btn">
        <span className="btn btn--ghost btn--small">{busy ? 'Preparing…' : label}</span>
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={pick} disabled={busy} />
      </label>
      {value && <button type="button" className="link-btn" onClick={() => onChange(null)}>Remove</button>}
    </div>
  );
}

const POLICY: Record<MessagePolicy, string> = {
  everyone: 'Anyone',
  followers: 'Only people who follow me',
  following: 'Only people I follow',
  nobody: 'Nobody',
};

export function AuthorPage({ id: rawId }: { id: string }) {
  const { stories, getDesign, fandoms, getFandom } = useApp();
  const c = useCommunity();
  const id = rawId === 'me' ? c.meId : rawId;
  const u = c.getUser(id);
  const banner = useAsset(u?.banner ?? undefined);
  const [editing, setEditing] = useState(false);
  const [ann, setAnn] = useState('');
  const [annStory, setAnnStory] = useState('');
  if (!u) {
    return <main id="main" className="page"><section className="empty"><h1>Profile not found</h1><a className="btn" href={hrefs.archive()}>Back to the archive</a></section></main>;
  }
  const isMe = id === c.meId;
  const works = stories.filter((s) => (s.authorId ?? (s.source === 'local' ? 'me' : undefined)) === id);
  const followers = c.followersOf(id);
  const following = c.followsOf(id);
  const fandomList = uniqueSorted([...u.fandoms, ...works.flatMap((s) => s.fandoms)]);
  const myFandoms = fandomList.map((f) => getFandom(f)).filter((f): f is NonNullable<typeof f> => !!f);
  const nickOf = (ship: string) => nicknamesFor(myFandoms.length ? myFandoms : fandoms, ship)[0];
  const collections = c.collections.filter((x) => x.ownerId === id && (x.isPublic || isMe));
  const announcements = c.announcements.filter((a) => a.authorId === id);
  const activity = c.db.activity.filter((a) => a.userId === id && (u.showActivity || isMe)).slice(0, 12);
  const blocked = c.isBlocked(id);
  const style = { '--accent': u.accent, backgroundImage: banner ? `url("${banner}")` : undefined } as CSSProperties;

  return (
    <main id="main" className="profile">
      <div className="profile__banner" style={style} aria-hidden="true" />
      <div className="page profile__body">
        <header className="profile__head">
          <Avatar user={u} size={104} />
          <div className="profile__id">
            <h1>{c.displayName(id)}</h1>
            <p className="muted">
              {u.pronouns && <>{u.pronouns} · </>}joined {new Date(u.joined).toLocaleDateString(undefined, { dateStyle: 'medium' })}
              {u.demo && <span className="pill">Demo profile</span>}
              {isMe && <span className="pill">You</span>}
            </p>
            <p className="profile__counts">
              <a href={isMe ? hrefs.following('followers') : '#followers'}><strong>{followers.length}</strong> followers</a>
              <a href={isMe ? hrefs.following('authors') : '#following'}><strong>{following.authors.length}</strong> following</a>
              <span><strong>{works.length}</strong> works</span>
            </p>
            {u.bio ? <p className="profile__bio">{u.bio}</p> : <p className="muted">{isMe ? 'Add a bio so readers know who you are.' : 'No bio yet.'}</p>}
            <div className="row">
              {isMe ? (
                <button type="button" className="btn" onClick={() => setEditing(!editing)}>{editing ? 'Done editing' : 'Edit profile'}</button>
              ) : blocked ? (
                <p className="muted">You blocked this person.</p>
              ) : (
                <>
                  <FollowButton kind="authors" id={id} />
                  <MessageButton userId={id} />
                </>
              )}
              {!isMe && <BlockButton userId={id} />}
              {!isMe && <ReportButton kind="user" targetId={id} label="Report profile" />}
            </div>
          </div>
        </header>

        {isMe && editing && (
          <section className="panel profile-edit stack" aria-label="Edit profile">
            <label>Display name<input type="text" value={u.name} maxLength={40} onChange={(e) => c.updateMe({ name: e.target.value })} /></label>
            <label>Pronouns<input type="text" value={u.pronouns} maxLength={30} onChange={(e) => c.updateMe({ pronouns: e.target.value })} /></label>
            <label>About you<textarea rows={4} value={u.bio} maxLength={1000} onChange={(e) => c.updateMe({ bio: e.target.value })} /></label>
            <label>Profile color<input type="color" value={u.accent} onChange={(e) => c.updateMe({ accent: e.target.value })} /></label>
            <div className="row"><span>Avatar</span><ImageField label="Upload avatar" value={u.avatar} maxEdge={400} onChange={(r) => c.updateMe({ avatar: r })} /></div>
            <div className="row"><span>Banner artwork</span><ImageField label="Upload banner" value={u.banner} maxEdge={1800} onChange={(r) => c.updateMe({ banner: r })} /></div>
            <TagPicker
              label="Your fandoms"
              hint="The fandoms you read or write. Pick from the library, or type one and press Enter."
              value={u.fandoms}
              onChange={(v) => c.updateMe({ fandoms: v })}
              groups={fandomPickerGroups(fandoms)}
              max={30}
              placeholder="Search fandoms"
            />
            <TagPicker
              label="Favourite ships"
              hint={'Ships from your fandoms are suggested; search by ship name (Drarry) or type your own as "A/B" or "A & B".'}
              value={u.ships}
              onChange={(v) => c.updateMe({ ships: v })}
              groups={shipPickerGroups(myFandoms)}
              max={20}
              placeholder="Search or add ships"
            />
            <label>
              Who can message you
              <select value={u.messages} onChange={(e) => c.updateMe({ messages: e.target.value as MessagePolicy })}>
                {(Object.keys(POLICY) as MessagePolicy[]).map((k) => <option key={k} value={k}>{POLICY[k]}</option>)}
              </select>
            </label>
            <label className="toggle"><input type="checkbox" checked={u.showActivity} onChange={(e) => c.updateMe({ showActivity: e.target.checked })} /><span>Show my activity publicly</span></label>
          </section>
        )}

        <div className="profile__grid">
          <div className="profile__main stack">
            <section aria-labelledby="works">
              <h2 id="works">Works ({works.length})</h2>
              {works.length === 0 ? <p className="muted">No published works yet.{isMe && <> <a href={hrefs.write('new')}>Write one</a>.</>}</p> : (
                <ul className="book-row">
                  {works.map((s) => (
                    <li key={s.id}>
                      <a href={hrefs.landing(s.id)} aria-label={s.title}><BookCover title={s.title} author={authorName(s)} cover={getDesign(s.id).cover} /></a>
                      <p className="book-row__title"><a href={hrefs.landing(s.id)}>{s.title}</a></p>
                      <p className="muted">{s.fandoms.join(', ')}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="announcements">
              <h2 id="announcements">Announcements</h2>
              {isMe && (
                <form className="panel stack" onSubmit={(e) => { e.preventDefault(); if (!ann.trim()) return; c.postAnnouncement(ann, annStory || undefined); setAnn(''); }}>
                  <label>Tell your followers something<textarea rows={2} value={ann} maxLength={1200} onChange={(e) => setAnn(e.target.value)} /></label>
                  {works.length > 0 && (
                    <label>About a story (optional)
                      <select value={annStory} onChange={(e) => setAnnStory(e.target.value)}>
                        <option value="">None</option>
                        {works.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                      </select>
                    </label>
                  )}
                  <button type="submit" className="btn btn--small" disabled={!ann.trim()}>Post announcement</button>
                  <p className="hint">Your {followers.length} {followers.length === 1 ? 'follower' : 'followers'} will be notified.</p>
                </form>
              )}
              {announcements.length === 0 ? <p className="muted">No announcements.</p> : (
                <ul className="feed">
                  {announcements.map((a) => (
                    <li key={a.id}>
                      <p className="hint">{when(a.at)}{a.storyId && <> · about <a href={hrefs.landing(a.storyId)}>{stories.find((s) => s.id === a.storyId)?.title}</a></>}</p>
                      <p>{a.text}</p>
                      {isMe && <button type="button" className="link-btn link-btn--danger" onClick={() => c.deleteAnnouncement(a.id)}>Delete</button>}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="collections">
              <h2 id="collections">Collections</h2>
              {collections.length === 0 ? <p className="muted">No public collections.</p> : (
                <ul className="recs">
                  {collections.map((x) => (
                    <li key={x.id} className="panel">
                      <p><strong>{x.name}</strong> {!x.isPublic && <span className="pill">Private</span>}</p>
                      {x.description && <p className="muted">{x.description}</p>}
                      <p>{x.storyIds.map((sid) => stories.find((s) => s.id === sid)).filter(Boolean).map((s) => <a key={s!.id} className="tag-btn" href={hrefs.landing(s!.id)}>{s!.title}</a>)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside className="profile__side stack">
            <section className="panel">
              <h2>Fandoms</h2>
              {fandomList.length === 0 ? <p className="muted">None listed.</p> : <ul className="tags">{fandomList.map((f) => <li key={f} className="tag--fandom"><a href={hrefs.fandom(f)}>{f}</a></li>)}</ul>}
            </section>
            {u.ships.length > 0 && (
              <section className="panel" aria-labelledby="fav-ships">
                <h2 id="fav-ships">Favourite ships</h2>
                <ul className="tags">
                  {u.ships.map((s) => {
                    const nick = nickOf(s);
                    return (
                      <li key={s} className={`tag--${relationshipKind(s)}`}>
                        <a href={hrefs.filter('rel', s)}>{s}{nick && <span className="tag__nick"> · {nick}</span>}</a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
            <section className="panel" id="followers">
              <h2>Followers</h2>
              {followers.length === 0 ? <p className="muted">None yet.</p> : <div className="chips">{followers.map((f) => <UserChip key={f} id={f} />)}</div>}
            </section>
            <section className="panel" id="following">
              <h2>Following</h2>
              {following.authors.length === 0 ? <p className="muted">Nobody yet.</p> : <div className="chips">{following.authors.map((f) => <UserChip key={f} id={f} />)}</div>}
            </section>
            {(u.showActivity || isMe) && (
              <section className="panel">
                <h2>Recent activity</h2>
                {activity.length === 0 ? <p className="muted">Nothing yet.</p> : (
                  <ul className="mini-feed">
                    {activity.map((a) => <li key={a.id}>{ACTIVITY_TEXT[a.kind] ?? a.kind} {a.storyId ? stories.find((s) => s.id === a.storyId)?.title : a.text} <span className="hint">· {when(a.at)}</span></li>)}
                  </ul>
                )}
              </section>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
}
