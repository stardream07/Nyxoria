import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useAmbience } from '../audio';
import { ownerOf, useCommunity, type Comment } from '../community';
import { ChapterView, type Annotations } from '../components/ChapterView';
import { BookmarkStory, CommentTree, Comments, Discussions, ParagraphPanel, Reactions, when } from '../components/CommunityPanel';
import { Icon } from '../components/Icon';
import { useGlossaryEntries } from '../components/Glossary';
import { KudosBox, WorkStats } from '../components/Kudos';
import { downloadWork } from '../download';
import { FollowButton } from '../components/Social';
import { StoryLanding } from '../components/StoryLanding';
import { LibraryLoading, authorName } from '../components/StoryMeta';
import type { AmbienceKey, NarrativeLayer, TextRange } from '../design';
import { AMBIENCES } from '../design';
import { paragraphIds, resolveParagraph, resolveRange } from '../narrative';
import { hrefs } from '../router';
import { resolveTheme, useApp } from '../store';
import { parseChapter } from '../text';
import { FONTS, focusTheme, ownColorsTheme, themeVars } from '../themes';
import type { CleanTone, ReaderFont, ReaderPrefs, Story, ThemeSettings } from '../types';

export function ReadingSettings() {
  const { prefs, setPrefs } = useApp();
  const check = (k: keyof ReaderPrefs, label: string) => (
    <label className="toggle">
      <input type="checkbox" checked={prefs[k] as boolean} onChange={(e) => setPrefs({ [k]: e.target.checked })} />
      <span>{label}</span>
    </label>
  );
  return (
    <div className="settings-grid">
      <fieldset>
        <legend>Text</legend>
        <label>
          Size: {prefs.fontSize}px
          <input type="range" min={14} max={30} step={1} value={prefs.fontSize} onChange={(e) => setPrefs({ fontSize: Number(e.target.value) })} />
        </label>
        <label>
          Line spacing: {prefs.lineHeight.toFixed(2)}
          <input type="range" min={1.2} max={2.4} step={0.05} value={prefs.lineHeight} onChange={(e) => setPrefs({ lineHeight: Number(e.target.value) })} />
        </label>
        <label>
          Paragraph spacing: {prefs.paraSpacing.toFixed(1)}em
          <input type="range" min={0.3} max={2.5} step={0.1} value={prefs.paraSpacing} onChange={(e) => setPrefs({ paraSpacing: Number(e.target.value) })} />
        </label>
        <label>
          Width: {prefs.width} characters
          <input type="range" min={36} max={100} step={2} value={prefs.width} onChange={(e) => setPrefs({ width: Number(e.target.value) })} />
        </label>
        <label>
          Typeface
          <select value={prefs.font} onChange={(e) => setPrefs({ font: e.target.value as ReaderFont })}>
            <option value="author">The story's typeface</option>
            <option value="serif">Classic serif</option>
            <option value="sans">Clean sans</option>
          </select>
        </label>
      </fieldset>
      <fieldset>
        <legend>Colors</legend>
        {check('ownColors', 'Use my own colors instead of the authorâ€™s')}
        <label>
          My colors
          <select value={prefs.cleanTone} onChange={(e) => setPrefs({ cleanTone: e.target.value as CleanTone })} disabled={!prefs.ownColors}>
            <option value="light">Light</option>
            <option value="sepia">Sepia</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <p className="hint">Distraction-free mode keeps the author's palette. This switch replaces it, for contrast or comfort.</p>
      </fieldset>
      <fieldset>
        <legend>Motion, sound and interaction</legend>
        {check('storyEffects', 'Animated effects (rain, petals, starsâ€¦)')}
        {check('layers', 'Narrative layers (illustrations, motifs, mood shifts)')}
        {check('interactive', 'Interactive moments (veils, click to reveal)')}
        {check('audio', 'Ambient sound')}
        {check('transitions', 'Page transitions')}
        {check('glossary', 'Glossary notes on words')}
        <p className="hint">Animations also stop when your system asks for reduced motion.</p>
      </fieldset>
      <fieldset>
        <legend>Spoilers</legend>
        <label className="toggle">
          <input type="radio" name="spoilers" checked={prefs.spoilers === 'hide'} onChange={() => setPrefs({ spoilers: 'hide' })} />
          <span>Hide spoiler-marked tags until I click them</span>
        </label>
        <label className="toggle">
          <input type="radio" name="spoilers" checked={prefs.spoilers === 'show'} onChange={() => setPrefs({ spoilers: 'show' })} />
          <span>Always show them</span>
        </label>
        <p className="hint">Archive warnings are never hidden.</p>
      </fieldset>
    </div>
  );
}

export function ModeSwitch() {
  const { prefs, setPrefs } = useApp();
  return (
    <div className="segmented mode-switch" role="group" aria-label="Reading mode">
      <button type="button" aria-pressed={prefs.mode === 'immersive'} onClick={() => setPrefs({ mode: 'immersive' })}>Immersive</button>
      <button type="button" aria-pressed={prefs.mode === 'focus'} onClick={() => setPrefs({ mode: 'focus' })}>Distraction-free</button>
    </div>
  );
}

/**
 * While a story is open, the site header and footer take the story's own colours, so a dark story
 * never sits under a light bar (or the other way round). The values come from the same roomStyle.
 */
function useRoomChrome(style: CSSProperties | undefined) {
  const s = style as Record<string, string> | undefined;
  const bg = s?.['--t-bg'];
  const text = s?.['--t-text'];
  const accent = s?.['--t-accent'];
  useEffect(() => {
    if (!bg || !text || !accent) return;
    const root = document.documentElement;
    root.style.setProperty('--room-bg', bg);
    root.style.setProperty('--room-text', text);
    root.style.setProperty('--room-accent', accent);
    root.dataset.roomChrome = '';
    return () => {
      for (const k of ['--room-bg', '--room-text', '--room-accent']) root.style.removeProperty(k);
      delete root.dataset.roomChrome;
    };
  }, [bg, text, accent]);
}

function roomStyle(t: ThemeSettings, prefs: ReaderPrefs): CSSProperties {
  let x = prefs.mode === 'focus' ? focusTheme(t) : t;
  if (prefs.ownColors) x = ownColorsTheme(x, prefs.cleanTone);
  return {
    ...themeVars(x),
    '--room-heading': FONTS[x.headingFont].stack,
    backgroundColor: x.bg,
    backgroundImage: x.background === 'gradient' ? `linear-gradient(170deg, ${x.bg}, ${x.gradientTo})` : undefined,
    color: x.text,
  } as CSSProperties;
}


/** Author tools for a story: comment switches and the reports queue. */
function ModerationPanel({ story }: { story: Story }) {
  const { storySettings, setStorySettings, reportsToReview, resolveReport, comments, displayName } = useCommunity();
  const s = storySettings(story.id);
  const queue = reportsToReview.filter((r) => r.storyId === story.id && r.status === 'open');
  return (
    <section className="room-panel moderation" aria-label="Moderation">
      <h2>Moderation</h2>
      <p className="hint">You manage this story. Readers' comments follow these settings.</p>
      <label className="toggle">
        <input type="checkbox" checked={s.comments} onChange={(e) => setStorySettings(story.id, { comments: e.target.checked })} />
        <span>Allow comments</span>
      </label>
      <label className="toggle">
        <input type="checkbox" checked={s.paragraphComments} disabled={!s.comments} onChange={(e) => setStorySettings(story.id, { paragraphComments: e.target.checked })} />
        <span>Allow comments on paragraphs and selected words</span>
      </label>
      <h3>Reported comments ({queue.length})</h3>
      {queue.length === 0 ? (
        <p className="muted">Nothing to review.</p>
      ) : (
        <ul className="report-list">
          {queue.map((r) => {
            const c = comments.find((x) => x.id === r.targetId);
            return (
              <li key={r.id}>
                <p><strong>{r.reason}</strong> · reported by {displayName(r.reporterId)}</p>
                <blockquote>{c ? c.text || '(deleted)' : '(not found)'}</blockquote>
                <div className="row">
                  <button type="button" className="btn btn--small" onClick={() => resolveReport(r.id, 'removed')}>Hide comment</button>
                  <button type="button" className="btn btn--ghost btn--small" onClick={() => resolveReport(r.id, 'dismissed')}>Dismiss</button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function StoryTabs({ story, thread }: { story: Story; thread?: string }) {
  const { meId } = useCommunity();
  const [tab, setTab] = useState<'comments' | 'discuss' | 'mod'>(thread ? 'discuss' : 'comments');
  const owner = ownerOf(story) === meId;
  return (
    <section className="room-panel">
      <div className="tabs" role="tablist" aria-label="Story conversation">
        <button role="tab" type="button" aria-selected={tab === 'comments'} onClick={() => setTab('comments')}>Story comments</button>
        <button role="tab" type="button" aria-selected={tab === 'discuss'} onClick={() => setTab('discuss')}>Discussions</button>
        {owner && <button role="tab" type="button" aria-selected={tab === 'mod'} onClick={() => setTab('mod')}>Moderation</button>}
      </div>
      {tab === 'comments' && <Comments story={story} chapterId="story" />}
      {tab === 'discuss' && <Discussions scope={{ kind: 'story', storyId: story.id }} moderatorId={ownerOf(story)} openId={thread} />}
      {tab === 'mod' && owner && <ModerationPanel story={story} />}
    </section>
  );
}

/** Story landing page: the author's arranged layout, then actions and conversation. */
export function StoryHome({ storyId, thread }: { storyId: string; thread?: string }) {
  const { prefs, getStory, getAppearance, getDesign, libraryReady } = useApp();
  const { markSeen, library, announcements, meId } = useCommunity();
  const story = getStory(storyId);
  const found = !!story;
  useEffect(() => {
    if (story) markSeen(story.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storyId, found]);
  useRoomChrome(story ? roomStyle(getAppearance(story.id).theme, prefs) : undefined);
  if (!story) return libraryReady ? <NotFound /> : <LibraryLoading />;
  const theme = getAppearance(story.id).theme;
  const owner = ownerOf(story);
  const p = library.progress[story.id];
  const lastIdx = p ? story.chapters.findIndex((c) => c.id === p.chapterId) : -1;
  const news = announcements.filter((a) => a.storyId === story.id).slice(0, 3);
  return (
    <main id="main" className="room room--landing" style={roomStyle(theme, prefs)}>
      <StoryLanding story={story} theme={theme} design={getDesign(story.id)} prefs={prefs}>
        <section className="room-begin" aria-label="Start reading">
          <div className="room-begin__main">
            <a className="btn btn--begin" href={hrefs.story(story.id, lastIdx >= 0 ? lastIdx + 1 : 1, lastIdx >= 0 ? p.pct : undefined)}>
              {lastIdx >= 0 ? `Continue chapter ${lastIdx + 1}` : 'Begin reading'} <Icon name="arrow-right" size={18} />
            </a>
            <WorkStats story={story} />
            {lastIdx >= 0 && <p className="room-begin__meta">You stopped in {story.chapters[lastIdx].title ?? `chapter ${lastIdx + 1}`}.</p>}
          </div>
          <KudosBox story={story} />
          <div className="room-actions">
            <FollowButton kind="stories" id={story.id} />
            {story.authorId && <FollowButton kind="authors" id={story.authorId} />}
            <BookmarkStory story={story} />
            <Reactions storyId={story.id} />
          </div>
          <p className="room-begin__more">
            {story.chapters.length > 1 && <a href={hrefs.fullWork(story.id)}>Entire work on one page</a>}
            <DownloadButton story={story} />
            {owner === meId && <a href={hrefs.stats()}>Your statistics</a>}
            <a href={hrefs.studio(story.id)}>Open in the Atelier</a>
            {story.source === 'local' && owner === meId && <a href={hrefs.write(story.id)}>Edit text</a>}
          </p>
        </section>
        {news.length > 0 && (
          <section className="room-panel">
            <h2>From the author</h2>
            {news.map((a) => (
              <p key={a.id}><span className="hint">{when(a.at)}</span><br />{a.text}</p>
            ))}
          </section>
        )}
        <StoryTabs story={story} thread={thread} />
      </StoryLanding>
    </main>
  );
}

function NotFound() {
  return (
    <main id="main" className="page">
      <section className="empty">
        <h1>Story not found</h1>
        <p>That story is not on the shelves.</p>
        <a className="btn" href={hrefs.archive()}>Back to the archive</a>
      </section>
    </main>
  );
}

/** Downloads the work as an HTML file and counts it for the writer's statistics. */
function DownloadButton({ story }: { story: Story }) {
  const { recordDownload } = useCommunity();
  return (
    <button type="button" className="link-btn" onClick={() => { downloadWork(story, authorName(story)); recordDownload(story.id); }}>
      Download (HTML)
    </button>
  );
}

/** Every chapter on one page. Counted as an "Entire work" view, apart from chapter hits. */
export function FullWork({ storyId }: { storyId: string }) {
  const { prefs, getStory, getAppearance, getDesign, libraryReady } = useApp();
  const { recordFullRead } = useCommunity();
  const story = getStory(storyId);
  const design = getDesign(storyId);
  const glossary = useGlossaryEntries(design.glossary);
  const appearance = getAppearance(storyId);
  const style = story ? roomStyle(appearance.theme, prefs) : undefined;
  useRoomChrome(style);
  const counted = useRef('');
  useEffect(() => {
    if (!story || counted.current === story.id) return;
    counted.current = story.id;
    recordFullRead(story.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storyId, !!story]);
  const parsed = useMemo(() => story?.chapters.map((c) => parseChapter(c.body, story.format)) ?? [], [story]);
  if (!story) return libraryReady ? <NotFound /> : <LibraryLoading />;
  const many = story.chapters.length > 1;
  return (
    <main id="main" className="room room--full" style={style}>
      <header className="room-full__head">
        <a href={hrefs.landing(story.id)}>← {story.title}</a>
        <h1>{story.title}</h1>
        <p className="room-full__by">by {authorName(story)} · Entire work, {story.chapters.length} {many ? 'chapters' : 'chapter'}</p>
        <WorkStats story={story} />
        <div className="row">
          <ModeSwitch />
          <DownloadButton story={story} />
        </div>
      </header>
      {story.chapters.map((ch, i) => (
        <div key={ch.id} className="room__chapter room-full__chapter" id={`chapter-${i + 1}`}>
          <ChapterView
            blocks={parsed[i].blocks}
            sceneThemes={Array.from({ length: parsed[i].sceneCount }, (_, n) => resolveTheme(appearance, ch.id, n))}
            layers={design.layers.filter((l) => l.chapterId === ch.id)}
            // Only the first chapter keeps its opening veil; the rest simply follow on.
            design={i === 0 ? design : { ...design, chapter: { ...design.chapter, opening: design.chapter.opening === 'veil' ? 'fade' : design.chapter.opening } }}
            prefs={prefs}
            kicker={many ? `Chapter ${i + 1} of ${story.chapters.length}` : undefined}
            title={ch.title ?? (many ? `Chapter ${i + 1}` : story.title)}
            glossary={glossary}
          />
        </div>
      ))}
      <div className="room__foot">
        <KudosBox story={story} />
        <div className="room-actions">
          <BookmarkStory story={story} />
          <FollowButton kind="stories" id={story.id} />
        </div>
      </div>
    </main>
  );
}

/** Cinematic hand-off between chapters, when the author attached a transition. */
function ChapterTransition({ layer, title, onDone }: { layer: NarrativeLayer; title: string; onDone: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onDone, 1900);
    return () => window.clearTimeout(t);
  }, [onDone]);
  return (
    <div className={`chapter-cine cv-cine--${layer.cinematic ?? 'fade-black'}`} role="status">
      <div className="cv-cine__bar cv-cine__bar--top" />
      <div className="cv-cine__bar cv-cine__bar--bottom" />
      <p className="cv-cine__title">{layer.text || title}</p>
    </div>
  );
}

export function Reader({ storyId, chapterNumber, at, para, comment }: { storyId: string; chapterNumber: number; at?: number; para?: string; comment?: string }) {
  const { prefs, setPrefs, getStory, getAppearance, getDesign, libraryReady } = useApp();
  const social = useCommunity();
  const { library, setProgress, recordVisit, addPlaceMark, removePlaceMark, comments, storySettings } = social;
  const story = getStory(storyId);
  const index = story ? Math.min(Math.max(chapterNumber, 1), story.chapters.length) - 1 : 0;
  const chapter = story?.chapters[index];
  const articleRef = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  const latest = useRef({ storyId, chapterId: chapter?.id });
  latest.current = { storyId, chapterId: chapter?.id };
  const [panel, setPanel] = useState<'none' | 'settings' | 'contents'>('none');
  const [sound, setSound] = useState<AmbienceKey>('none');
  const [openPara, setOpenPara] = useState<{ pid: string; index: number; range?: TextRange } | null>(null);
  const [leaving, setLeaving] = useState<{ layer: NarrativeLayer; href: string; title: string } | null>(null);
  const design = getDesign(storyId);
  const glossary = useGlossaryEntries(design.glossary);
  useAmbience(prefs.audio && prefs.mode === 'immersive', sound, design.ambience.volume);
  const onSound = useCallback((s: AmbienceKey) => setSound(s), []);

  const format = story?.format;
  const parsed = useMemo(() => (chapter ? parseChapter(chapter.body, format) : { blocks: [], sceneCount: 1 }), [chapter, format]);
  const paras = useMemo(() => parsed.blocks.filter((b) => b.kind === 'p').map((b) => b.text), [parsed]);
  const ids = useMemo(() => paragraphIds(paras), [paras]);

  // One hit per chapter opened (the ref stops React's development double-run from counting it twice).
  const visited = useRef('');
  useEffect(() => {
    if (!story || !chapter || visited.current === `${story.id}|${chapter.id}`) return;
    visited.current = `${story.id}|${chapter.id}`;
    recordVisit(story.id, chapter.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storyId, chapter?.id]);

  // Deep link to a passage comment: open its paragraph and scroll there.
  useEffect(() => {
    if (!para) return;
    const i = ids.indexOf(para);
    const target = comments.find((c) => c.id === comment);
    const resolved = i >= 0 ? i : target?.target.kind === 'para' ? resolveParagraph(paras, ids, target.target).index : -1;
    if (resolved < 0) return;
    setOpenPara({ pid: ids[resolved], index: resolved });
    const t = window.setTimeout(() => {
      document.querySelector(`.room .cv-para[data-para="${resolved}"]`)?.scrollIntoView({ block: 'center' });
      if (comment) document.getElementById(`comment-${comment}`)?.scrollIntoView({ block: 'center' });
    }, 350);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [para, comment, ids]);

  const currentPct = (): number => {
    const el = articleRef.current;
    if (!el) return 0;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    if (span <= 0) return window.scrollY > top ? 1 : 0;
    return Math.min(1, Math.max(0, (window.scrollY - top) / span));
  };

  const chapterId = chapter?.id;
  useEffect(() => {
    if (!chapterId || para) return;
    const saved = library.progress[storyId];
    const target = at !== undefined ? at : saved && saved.chapterId === chapterId && saved.pct < 0.98 ? saved.pct : 0;
    const raf = requestAnimationFrame(() => {
      const el = articleRef.current;
      if (!el || target <= 0) {
        window.scrollTo(0, 0);
        return;
      }
      const top = el.getBoundingClientRect().top + window.scrollY;
      const span = Math.max(0, el.offsetHeight - window.innerHeight);
      window.scrollTo(0, top + span * target);
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storyId, chapterId, at]);

  useEffect(() => {
    if (!chapterId) return;
    const save = () => {
      const { storyId: sid, chapterId: cid } = latest.current;
      if (!cid) return;
      const pct = currentPct();
      const prev = library.progress[sid];
      const done = new Set(prev?.done ?? []);
      if (pct > 0.95) done.add(cid);
      setProgress(sid, { chapterId: cid, pct, done: [...done] });
    };
    const onScroll = () => {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(save, 600);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(saveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storyId, chapterId, library.progress]);

  // Passage comments for this chapter, re-anchored to the current text.
  const paraComments = useMemo(() => {
    const map = new Map<number, Comment[]>();
    const orphans: Comment[] = [];
    if (!story || !chapter) return { map, orphans };
    for (const c of comments) {
      if (c.storyId !== story.id || c.chapterId !== chapter.id || c.target.kind !== 'para') continue;
      const root = c.parentId ? comments.find((x) => x.id === c.parentId) : c;
      const t = (root ?? c).target;
      if (t.kind !== 'para') continue;
      const { index: i } = resolveParagraph(paras, ids, t);
      if (i < 0) orphans.push(c);
      else map.set(i, [...(map.get(i) ?? []), c]);
    }
    return { map, orphans };
  }, [comments, story, chapter, paras, ids]);

  useRoomChrome(story && chapter ? roomStyle(resolveTheme(getAppearance(story.id), chapter.id, 0), prefs) : undefined);
  // The dock wraps on narrow screens; panels below it follow its real height.
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('.room .dock');
    if (!el) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty('--dock-h', `${Math.round(el.getBoundingClientRect().height)}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [storyId, chapter?.id]);
  if (!story || !chapter) return libraryReady ? <NotFound /> : <LibraryLoading />;

  const appearance = getAppearance(story.id);
  const sceneThemes = Array.from({ length: parsed.sceneCount }, (_, i) => resolveTheme(appearance, chapter.id, i));
  const marks = library.placeMarks[story.id] ?? [];
  const done = new Set(library.progress[story.id]?.done ?? []);
  const many = story.chapters.length > 1;
  const label = (i: number) => story.chapters[i].title ?? `Chapter ${i + 1}`;
  const prev = index > 0 ? index - 1 : undefined;
  const next = index < story.chapters.length - 1 ? index + 1 : undefined;
  const settings = storySettings(story.id);
  const annotationsOn = settings.comments && settings.paragraphComments;
  const chapterLayers = design.layers.filter((l) => l.chapterId === chapter.id);
  const transition = prefs.mode === 'immersive' && prefs.layers ? chapterLayers.find((l) => l.approved && l.kind === 'cinematic' && l.target === 'transition') : undefined;

  const counts: Record<string, number> = {};
  const ranges: Record<string, { start: number; end: number; id: string }[]> = {};
  for (const [i, list] of paraComments.map) {
    const pid = ids[i];
    counts[pid] = list.filter((c) => !c.deleted && !c.hidden).length;
    for (const c of list) {
      if (c.parentId || c.target.kind !== 'para' || !c.target.range || c.deleted) continue;
      const r = resolveRange(paras[i], c.target.range);
      if (r) ranges[pid] = [...(ranges[pid] ?? []), { start: r.start, end: r.end, id: c.id }];
    }
  }

  const openList = openPara ? paraComments.map.get(openPara.index) ?? [] : [];
  const annotations: Annotations = {
    enabled: annotationsOn || Object.keys(counts).length > 0,
    counts,
    ranges,
    open: openPara?.pid,
    onOpen: (pid, i) => setOpenPara((cur) => (cur?.pid === pid && !cur.range ? null : { pid, index: i })),
    panel: openPara ? (
      <ParagraphPanel
        story={story}
        chapterId={chapter.id}
        chapterNumber={index + 1}
        paraId={openPara.pid}
        index={openPara.index}
        text={paras[openPara.index] ?? ''}
        comments={openList}
        draftRange={openPara.range}
        highlight={comment}
        onClose={() => setOpenPara(null)}
      />
    ) : null,
  };

  const goNext = (e: { preventDefault: () => void }, href: string, title: string) => {
    if (!transition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    setLeaving({ layer: transition, href, title });
  };

  const footer = chapter.note ? (
    <aside className="cv-note" aria-label={story.publicDomain ? 'Notes for this chapter' : "Author's note for this chapter"}>
      <h3>{story.publicDomain ? 'Notes' : "Author's note"}</h3>
      <p>{chapter.note}</p>
    </aside>
  ) : null;

  const nav = many ? (
    <nav className="chapter-nav" aria-label="Chapter navigation">
      {prev !== undefined ? <a className="btn btn--ghost" href={hrefs.story(story.id, prev + 1)}>← {label(prev)}</a> : <span />}
      {next !== undefined ? (
        <a className="btn" href={hrefs.story(story.id, next + 1)} onClick={(e) => goNext(e, hrefs.story(story.id, next + 1), label(next))}>
          {label(next)} →
        </a>
      ) : (
        <span />
      )}
    </nav>
  ) : null;

  return (
    <main id="main" className={`room room--reading room--${prefs.mode}`} style={roomStyle(sceneThemes[0], prefs)}>
      <div className="dock" role="toolbar" aria-label="Reading tools">
        <a className="dock__home" href={hrefs.landing(story.id)} title="Story page">
          <span className="dock__title">{story.title}</span>
          <span className="dock__by">by {authorName(story)}</span>
        </a>
        <ModeSwitch />
        <button type="button" className={`dock__btn${prefs.audio ? ' is-on' : ''}`} aria-pressed={prefs.audio} onClick={() => setPrefs({ audio: !prefs.audio })} title={`Ambient sound: ${AMBIENCES[sound]}`}>
          <Icon name={prefs.audio ? 'sound' : 'mute'} size={16} /> {prefs.audio ? 'Sound on' : 'Sound off'}
        </button>
        <button type="button" className="dock__btn" aria-expanded={panel === 'contents'} onClick={() => setPanel(panel === 'contents' ? 'none' : 'contents')}>Contents</button>
        <button type="button" className="dock__btn" aria-expanded={panel === 'settings'} onClick={() => setPanel(panel === 'settings' ? 'none' : 'settings')}>Settings</button>
        <button type="button" className="dock__btn" onClick={() => addPlaceMark(story.id, { chapterId: chapter.id, pct: currentPct() })}><Icon name="bookmark" size={16} /> Mark place</button>
        <a className="dock__btn" href="#chapter-discussion" onClick={(e) => { e.preventDefault(); document.getElementById('chapter-discussion')?.scrollIntoView({ behavior: 'smooth' }); }}>
          <Icon name="comment" size={16} /> Discussion
        </a>
      </div>

      {panel !== 'none' && (
        <div className="dock-panel panel" role="region" aria-label={panel === 'settings' ? 'Reading settings' : 'Contents and bookmarks'}>
          <button type="button" className="dock-panel__close" onClick={() => setPanel('none')} aria-label="Close"><Icon name="close" size={20} /></button>
          {panel === 'settings' ? (
            <ReadingSettings />
          ) : (
            <div className="toc">
              <h2>Chapters</h2>
              <ol>
                {story.chapters.map((c, i) => (
                  <li key={c.id}>
                    <a href={hrefs.story(story.id, i + 1)} aria-current={i === index ? 'page' : undefined} onClick={() => setPanel('none')}>
                      {label(i)}
                      {done.has(c.id) && <span className="sr-only"> (finished)</span>}
                      {done.has(c.id) && <span aria-hidden="true"> ✓</span>}
                    </a>
                  </li>
                ))}
              </ol>
              <h2>Your place markers</h2>
              {marks.length === 0 ? (
                <p className="muted">None yet.</p>
              ) : (
                <ul>
                  {marks.map((m) => {
                    const ci = story.chapters.findIndex((c) => c.id === m.chapterId);
                    if (ci < 0) return null;
                    const pct = Math.round(m.pct * 100);
                    return (
                      <li key={m.id}>
                        <a href={hrefs.story(story.id, ci + 1, m.pct)} onClick={() => setPanel('none')}>{label(ci)} · {pct}%</a>{' '}
                        <button type="button" className="link-btn" onClick={() => removePlaceMark(story.id, m.id)} aria-label={`Remove place marker in ${label(ci)} at ${pct} percent`}>Remove</button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      <div ref={articleRef} className="room__chapter">
        <ChapterView
          key={chapter.id}
          blocks={parsed.blocks}
          sceneThemes={sceneThemes}
          layers={chapterLayers}
          design={design}
          prefs={prefs}
          onSound={onSound}
          kicker={many ? `Chapter ${index + 1} of ${story.chapters.length}` : undefined}
          title={chapter.title ?? (many ? `Chapter ${index + 1}` : story.title)}
          footer={footer}
          annotations={annotations}
          selectionActions={annotationsOn ? [{ label: 'Comment on these words', run: (s) => setOpenPara({ pid: s.paraId, index: s.index, range: s.range }) }] : undefined}
          glossary={glossary}
        />
      </div>

      <div className="room__foot">
        {nav}
        <KudosBox story={story} />
        <div className="room-actions">
          <Reactions storyId={story.id} />
          <BookmarkStory story={story} />
          <FollowButton kind="stories" id={story.id} />
          {story.authorId && <FollowButton kind="authors" id={story.authorId} />}
        </div>
        <section className="room-panel" id="chapter-discussion">
          <h2>Chapter discussion</h2>
          <p className="hint">For thoughts about the whole chapter. To talk about one passage, use the speech bubble beside it or select some words.</p>
          <Comments story={story} chapterId={chapter.id} chapterNumber={index + 1} highlight={para ? undefined : comment} />
          {paraComments.map.size > 0 && (
            <details className="passage-index">
              <summary>Passages with notes in this chapter ({paraComments.map.size})</summary>
              <ul>
                {[...paraComments.map].sort((a, b) => a[0] - b[0]).map(([i, list]) => (
                  <li key={i}>
                    <button type="button" className="link-btn" onClick={() => { setOpenPara({ pid: ids[i], index: i }); document.querySelector(`.room .cv-para[data-para="${i}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }}>
                      Paragraph {i + 1}: “{paras[i].slice(0, 60)}…”
                    </button>{' '}
                    <span className="hint">{list.length} {list.length === 1 ? 'note' : 'notes'}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {paraComments.orphans.length > 0 && (
            <details className="passage-index">
              <summary>Notes on passages that have since been edited ({paraComments.orphans.length})</summary>
              <CommentTree comments={paraComments.orphans} story={story} onReply={() => {}} maxDepth={0} />
            </details>
          )}
        </section>
      </div>
      {leaving && <ChapterTransition layer={leaving.layer} title={leaving.title} onDone={() => { const h = leaving.href; setLeaving(null); window.location.hash = h; }} />}
    </main>
  );
}
