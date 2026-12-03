import { useState, type FormEvent, type ReactNode } from 'react';
import { REACTIONS, ownerOf, useCommunity, type Comment, type CommentTarget, type Post, type ReactionKey, type ReportKind, type StoryMark, type ThreadScope } from '../community';
import { uid, type TextRange } from '../design';
import { hrefs } from '../router';
import { Icon } from './Icon';
import type { Story } from '../types';
import { SignInNote } from './SignInGate';
import { Avatar, GuestAction } from './Social';

const MAX_LEN = 4000;
export const when = (t: number) => new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function Reactions({ storyId }: { storyId: string }) {
  const { library, toggleReaction } = useCommunity();
  const mine = library.reactions[storyId] ?? [];
  return (
    <div className="reactions" role="group" aria-label="Reactions">
      {(Object.keys(REACTIONS) as ReactionKey[]).map((k) => {
        const on = mine.includes(k);
        return (
          <button key={k} type="button" className={`reaction${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => toggleReaction(storyId, k)} title={REACTIONS[k].label}>
            <Icon name={REACTIONS[k].icon} size={17} />
            <span className="sr-only">{REACTIONS[k].label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Story bookmark with an optional note; "recommend" puts it on the public recommendations shelf. */
export function BookmarkStory({ story }: { story: Story }) {
  const { library, setMark, collections, toggleInCollection, saveCollection, meId, signedIn } = useCommunity();
  const mark = library.marks[story.id];
  if (!signedIn) return <GuestAction label="Sign in to bookmark" />;
  const mine = collections.filter((c) => c.ownerId === meId);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<StoryMark>(mark ?? { at: Date.now(), note: '', rec: false, private: false });
  const [newList, setNewList] = useState('');
  return (
    <details className="mark-menu" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className={`btn btn--ghost${mark ? ' is-on' : ''}`}><Icon name="bookmark" size={16} /> {mark ? 'Bookmarked' : 'Bookmark story'}</summary>
      <div className="mark-menu__panel panel">
        <label>
          Note (optional)
          <textarea rows={2} value={draft.note} maxLength={500} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
        </label>
        <label className="toggle">
          <input type="checkbox" checked={draft.rec} disabled={draft.private} onChange={(e) => setDraft({ ...draft, rec: e.target.checked })} />
          <span>Recommend it publicly, with your note</span>
        </label>
        <label className="toggle">
          <input type="checkbox" checked={draft.private} onChange={(e) => setDraft({ ...draft, private: e.target.checked, rec: e.target.checked ? false : draft.rec })} />
          <span>Private bookmark</span>
        </label>
        <div className="row">
          <button type="button" className="btn btn--small" onClick={() => { setMark(story.id, { ...draft, at: Date.now() }); setOpen(false); }}>{mark ? 'Update bookmark' : 'Save bookmark'}</button>
          {mark && <button type="button" className="btn btn--ghost btn--small" onClick={() => { setMark(story.id, null); setOpen(false); }}>Remove</button>}
        </div>
        <fieldset className="mark-menu__lists">
          <legend>Collections</legend>
          {mine.length === 0 && <p className="hint">No collections yet.</p>}
          {mine.map((c) => (
            <label key={c.id} className="toggle">
              <input type="checkbox" checked={c.storyIds.includes(story.id)} onChange={() => toggleInCollection(c.id, story.id)} />
              <span>{c.name}{c.isPublic ? '' : ' (private)'}</span>
            </label>
          ))}
          <div className="row">
            <input type="text" aria-label="New collection name" placeholder="New collection" value={newList} maxLength={60} onChange={(e) => setNewList(e.target.value)} />
            <button type="button" className="btn btn--ghost btn--small" disabled={!newList.trim()} onClick={() => { saveCollection({ id: uid('col'), name: newList.trim(), description: '', storyIds: [story.id], at: Date.now(), isPublic: false }); setNewList(''); }}>
              Create
            </button>
          </div>
        </fieldset>
      </div>
    </details>
  );
}

export function ReportButton({ kind, targetId, reviewerId, storyId, label = 'Report' }: { kind: ReportKind; targetId: string; reviewerId?: string; storyId?: string; label?: string }) {
  const { report, myReports, signedIn } = useCommunity();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  if (!signedIn) return null;
  const filed = myReports.some((r) => r.targetId === targetId);
  if (filed) return <span className="hint">Reported</span>;
  if (!open) return <button type="button" className="link-btn" onClick={() => setOpen(true)}>{label}</button>;
  return (
    <span className="report-inline">
      <select aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value)}>
        <option value="">Why?</option>
        <option>Spam</option>
        <option>Harassment or abuse</option>
        <option>Spoilers without warning</option>
        <option>Hateful content</option>
        <option>Something else</option>
      </select>
      <button type="button" className="btn btn--small" disabled={!reason} onClick={() => { report({ kind, targetId, reviewerId, storyId, reason }); setOpen(false); }}>Send report</button>
      <button type="button" className="link-btn" onClick={() => setOpen(false)}>Cancel</button>
    </span>
  );
}

export function Composer(props: { onPost: (text: string) => void; label?: string; placeholder?: string; quote?: string; onCancel?: () => void; compact?: boolean }) {
  const { signedIn } = useCommunity();
  if (!signedIn) return <SignInNote action="comment" compact={props.compact} />;
  return <SignedInComposer {...props} />;
}

function SignedInComposer({ onPost, label = 'Comment', placeholder, quote, onCancel, compact }: { onPost: (text: string) => void; label?: string; placeholder?: string; quote?: string; onCancel?: () => void; compact?: boolean }) {
  const { me, meId, displayName } = useCommunity();
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return setError('Write something before posting.');
    if (body.length > MAX_LEN) return setError(`Up to ${MAX_LEN} characters. This is ${body.length}.`);
    setError('');
    onPost(body);
    setText('');
  };
  return (
    <form onSubmit={submit} noValidate className={`composer${compact ? ' composer--compact' : ''}`}>
      {quote && <blockquote className="composer__quote">“{quote}”</blockquote>}
      <div className="composer__row">
        <Avatar user={me} size={28} />
        <label className="composer__field">
          <span className="sr-only">{label}</span>
          <textarea rows={compact ? 2 : 3} value={text} placeholder={placeholder ?? `${label} as ${displayName(meId)}`} onChange={(e) => setText(e.target.value)} aria-invalid={error ? true : undefined} aria-label={label} />
        </label>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="row">
        <button type="submit" className="btn btn--small">Post</button>
        {onCancel && <button type="button" className="link-btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

/**
 * A threaded list of comments with replies, delete, report and author moderation.
 * Works for paragraph notes, text-range notes, chapter and story comments.
 */
export function CommentTree({
  comments,
  story,
  ownerId,
  scopeId,
  onReply,
  highlight,
  maxDepth = 4,
}: {
  comments: Comment[];
  /** The story the comments belong to; or pass ownerId and scopeId for other things (fan art). */
  story?: Story;
  /** Who moderates these comments (defaults to the story's owner). */
  ownerId?: string;
  /** Report scope (defaults to the story id). */
  scopeId?: string;
  onReply: (parentId: string, text: string) => void;
  highlight?: string;
  maxDepth?: number;
}) {
  const { meId, getUser, displayName, deleteComment, setCommentHidden } = useCommunity();
  const [replying, setReplying] = useState<string | null>(null);
  const owner = ownerId ?? (story ? ownerOf(story) : undefined);
  const scope = scopeId ?? story?.id;
  const isOwner = owner === meId;
  const byParent = new Map<string, Comment[]>();
  for (const c of comments) byParent.set(c.parentId ?? '', [...(byParent.get(c.parentId ?? '') ?? []), c]);
  const roots = (byParent.get('') ?? []).concat(comments.filter((c) => c.parentId && !comments.some((p) => p.id === c.parentId)));

  const render = (c: Comment, depth: number): ReactNode => {
    const kids = (byParent.get(c.id) ?? []).sort((a, b) => a.at - b.at);
    const author = getUser(c.authorId);
    const hiddenForMe = c.hidden && !isOwner && c.authorId !== meId;
    return (
      <li key={c.id} id={`comment-${c.id}`} className={`comment${c.authorId === owner ? ' is-author' : ''}${highlight === c.id ? ' is-highlight' : ''}${c.hidden ? ' is-hidden' : ''}`}>
        {c.deleted ? (
          <p className="comment__text muted">This comment was deleted.</p>
        ) : hiddenForMe ? (
          <p className="comment__text muted">Hidden by the author.</p>
        ) : (
          <>
            <p className="comment__head">
              <Avatar user={author} size={22} />
              <a href={hrefs.author(c.authorId)} className="comment__name">{displayName(c.authorId)}</a>
              {c.authorId === owner && <span className="pill">Author</span>}
              {author?.demo && <span className="pill">Demo</span>}
              <time dateTime={new Date(c.at).toISOString()}>{when(c.at)}</time>
              {c.hidden && <span className="pill">Hidden from readers</span>}
            </p>
            {c.target.kind === 'para' && c.target.range && !c.parentId && <blockquote className="comment__quote">“{c.target.range.quote}”</blockquote>}
            <p className="comment__text">{c.text}</p>
            <p className="comment__actions">
              {depth < maxDepth && <button type="button" className="link-btn" onClick={() => setReplying(replying === c.id ? null : c.id)}>Reply</button>}
              {(c.authorId === meId || isOwner) && <button type="button" className="link-btn" onClick={() => window.confirm('Delete this comment?') && deleteComment(c.id)}>Delete</button>}
              {isOwner && c.authorId !== meId && <button type="button" className="link-btn" onClick={() => setCommentHidden(c.id, !c.hidden)}>{c.hidden ? 'Unhide' : 'Hide'}</button>}
              {c.authorId !== meId && <ReportButton kind="comment" targetId={c.id} reviewerId={owner} storyId={scope} />}
            </p>
          </>
        )}
        {replying === c.id && <Composer compact label="Reply" onPost={(t) => { onReply(c.id, t); setReplying(null); }} onCancel={() => setReplying(null)} />}
        {kids.length > 0 && <ul className="comment-tree">{kids.map((k) => render(k, depth + 1))}</ul>}
      </li>
    );
  };
  if (!roots.length) return <p className="muted">No comments yet.</p>;
  return <ul className="comment-tree comment-tree--root">{roots.sort((a, b) => a.at - b.at).map((c) => render(c, 0))}</ul>;
}

/** Chapter-wide (or story-wide) discussion. */
export function Comments({ story, chapterId, chapterNumber, highlight }: { story: Story; chapterId: string; chapterNumber?: number; highlight?: string }) {
  const { comments, addComment, storySettings } = useCommunity();
  const target: CommentTarget = chapterId === 'story' ? { kind: 'story' } : { kind: 'chapter' };
  const list = comments.filter((c) => c.storyId === story.id && c.chapterId === chapterId && c.target.kind === target.kind);
  const settings = storySettings(story.id);
  const link = chapterNumber ? hrefs.story(story.id, chapterNumber) : hrefs.landing(story.id);
  const post = (text: string, parentId?: string) => addComment({ storyId: story.id, chapterId, target, parentId, text, ownerId: ownerOf(story), storyTitle: story.title, link });
  return (
    <section className="comments" aria-label={chapterId === 'story' ? 'Story comments' : 'Chapter discussion'}>
      <CommentTree comments={list} story={story} highlight={highlight} onReply={(pid, t) => post(t, pid)} />
      {settings.comments ? <Composer onPost={(t) => post(t)} /> : <p className="muted">The author has turned comments off for this story.</p>}
    </section>
  );
}

/** Threaded posts inside a discussion thread. */
function PostTree({ posts, onReply, canModerate, onHide, highlight }: { posts: Post[]; onReply: (parentId: string, text: string) => void; canModerate: boolean; onHide: (id: string, hidden: boolean) => void; highlight?: string }) {
  const { getUser, displayName, meId } = useCommunity();
  const [replying, setReplying] = useState<string | null>(null);
  const kids = (id?: string) => posts.filter((p) => (p.parentId ?? '') === (id ?? '')).sort((a, b) => a.at - b.at);
  const render = (p: Post, depth: number): ReactNode => (
    <li key={p.id} className={`comment${highlight === p.id ? ' is-highlight' : ''}`}>
      {p.hidden && !canModerate ? (
        <p className="comment__text muted">Hidden by a moderator.</p>
      ) : (
        <>
          <p className="comment__head">
            <Avatar user={getUser(p.authorId)} size={22} />
            <a href={hrefs.author(p.authorId)} className="comment__name">{displayName(p.authorId)}</a>
            {getUser(p.authorId)?.demo && <span className="pill">Demo</span>}
            <time>{when(p.at)}</time>
            {p.hidden && <span className="pill">Hidden</span>}
          </p>
          <p className="comment__text">{p.text}</p>
          <p className="comment__actions">
            {depth < 4 && <button type="button" className="link-btn" onClick={() => setReplying(replying === p.id ? null : p.id)}>Reply</button>}
            {canModerate && <button type="button" className="link-btn" onClick={() => onHide(p.id, !p.hidden)}>{p.hidden ? 'Unhide' : 'Hide'}</button>}
            {p.authorId !== meId && <ReportButton kind="post" targetId={p.id} />}
          </p>
        </>
      )}
      {replying === p.id && <Composer compact label="Reply" onPost={(t) => { onReply(p.id, t); setReplying(null); }} onCancel={() => setReplying(null)} />}
      {kids(p.id).length > 0 && <ul className="comment-tree">{kids(p.id).map((k) => render(k, depth + 1))}</ul>}
    </li>
  );
  return <ul className="comment-tree comment-tree--root">{kids().map((p) => render(p, 0))}</ul>;
}

/** Discussion threads for a story or a fandom. */
export function Discussions({ scope, moderatorId, openId }: { scope: ThreadScope; moderatorId?: string; openId?: string }) {
  const { threads, addThread, addPost, setPostHidden, meId, displayName } = useCommunity();
  const list = threads
    .filter((t) => (scope.kind === 'story' ? t.scope.kind === 'story' && t.scope.storyId === scope.storyId : t.scope.kind === 'fandom' && t.scope.fandom === scope.fandom))
    .sort((a, b) => (b.posts.at(-1)?.at ?? b.at) - (a.posts.at(-1)?.at ?? a.at));
  const [title, setTitle] = useState('');
  const [open, setOpen] = useState<string | null>(openId ?? null);
  return (
    <section className="discussions" aria-label="Discussions">
      {list.length === 0 && <p className="muted">No discussions yet. Start one.</p>}
      <ul className="thread-list">
        {list.map((t) => (
          <li key={t.id} className="thread panel">
            <button type="button" className="thread__title" aria-expanded={open === t.id} onClick={() => setOpen(open === t.id ? null : t.id)}>
              {t.title}
            </button>
            <p className="hint">by {displayName(t.authorId)} · {t.posts.length} {t.posts.length === 1 ? 'post' : 'posts'} · {when(t.posts.at(-1)?.at ?? t.at)}</p>
            {open === t.id && (
              <>
                <PostTree posts={t.posts} canModerate={moderatorId === meId} onHide={(id, h) => setPostHidden(t.id, id, h)} onReply={(pid, text) => addPost(t.id, text, pid)} />
                <Composer compact label="Reply to the thread" onPost={(text) => addPost(t.id, text)} />
              </>
            )}
          </li>
        ))}
      </ul>
      <details className="new-thread">
        <summary className="btn btn--ghost">Start a discussion</summary>
        <label>
          Topic
          <input type="text" value={title} maxLength={140} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <Composer label="First post" onPost={(text) => { const id = addThread(scope, title, text); setTitle(''); setOpen(id); }} />
      </details>
    </section>
  );
}

/** Notes on one paragraph, grouped by the words they're about. Opens under the paragraph. */
export function ParagraphPanel({
  story,
  chapterId,
  chapterNumber,
  paraId,
  index,
  text,
  comments,
  draftRange,
  highlight,
  onClose,
}: {
  story: Story;
  chapterId: string;
  chapterNumber: number;
  paraId: string;
  index: number;
  text: string;
  comments: Comment[];
  draftRange?: TextRange;
  highlight?: string;
  onClose: () => void;
}) {
  const { addComment, storySettings } = useCommunity();
  const settings = storySettings(story.id);
  const anchorText = text.replace(/\s+/g, ' ').trim().slice(0, 48);
  const link = `${hrefs.story(story.id, chapterNumber)}?para=${encodeURIComponent(paraId)}`;
  const post = (body: string, parentId?: string, range?: TextRange) =>
    addComment({ storyId: story.id, chapterId, target: { kind: 'para', paraId, index, anchorText, range }, parentId, text: body, ownerId: ownerOf(story), storyTitle: story.title, link });
  return (
    <section className="para-panel" aria-label={`Comments on paragraph ${index + 1}`}>
      <header className="para-panel__head">
        <strong>On this passage</strong>
        <button type="button" className="para-panel__close" onClick={onClose} aria-label="Close passage comments"><Icon name="close" size={18} /></button>
      </header>
      <CommentTree comments={comments} story={story} highlight={highlight} onReply={(pid, t) => post(t, pid)} />
      {settings.comments && settings.paragraphComments ? (
        <Composer
          key={draftRange ? `${draftRange.start}-${draftRange.end}` : 'para'}
          label={draftRange ? 'Comment on the selected words' : 'Comment on this paragraph'}
          quote={draftRange?.quote}
          onPost={(t) => post(t, undefined, draftRange)}
        />
      ) : (
        <p className="muted">The author has turned off passage comments.</p>
      )}
      <p className="hint">Tip: select a few words in the text to comment on just that sentence.</p>
    </section>
  );
}
