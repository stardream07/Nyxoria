import { useEffect, useMemo, useRef, useState } from 'react';
import { useAiStatus } from '../ai/director';
import { DirectorTool } from '../atelier/DirectorTool';
import { ChapterTool, CoverTool, LandingTool } from '../atelier/DesignTools';
import { GlossaryTool } from '../atelier/GlossaryTool';
import { LayersTool } from '../atelier/LayersTool';
import { PreviewProvider, useLookHistory, type LookPreview } from '../atelier/SuggestionReview';
import { ThemeTool, parseScope } from '../atelier/ThemeTool';
import { BookCover } from '../components/Art';
import { ChapterView } from '../components/ChapterView';
import { useGlossaryEntries } from '../components/Glossary';
import { StoryLanding } from '../components/StoryLanding';
import { LibraryLoading, authorName } from '../components/StoryMeta';
import { hrefs } from '../router';
import { resolveTheme, sceneKey, useApp } from '../store';
import { notify } from '../storage';
import { parseChapter, sceneSnippet } from '../text';
import type { ReadingMode } from '../types';
import type { TextRange } from '../design';
import type { GlossNote } from '../glossary';

const NO_NOTES: GlossNote[] = [];

const TOOLS = {
  director: { label: 'Art Director', icon: '✦' },
  identity: { label: 'Palette and type', icon: '◐' },
  cover: { label: 'Cover', icon: '▯' },
  landing: { label: 'Story page', icon: '▤' },
  chapter: { label: 'Chapters, motion, sound', icon: '¶' },
  layers: { label: 'Narrative layers', icon: '◉' },
  glossary: { label: 'Glossary notes', icon: '“' },
} as const;
type Tool = keyof typeof TOOLS;
type View = 'cover' | 'landing' | 'chapter';
const DEVICES = { desktop: '100%', tablet: '820px', phone: '390px' } as const;
type Device = keyof typeof DEVICES;


function AtelierHome() {
  const { stories, getDesign } = useApp();
  const mine = stories.filter((s) => s.source === 'local');
  const others = stories.filter((s) => s.source !== 'local' && !s.publicDomain);
  const classics = stories.filter((s) => s.publicDomain);
  const shelf = (list: typeof stories) => (
    <ul className="book-row">
      {list.map((s) => (
        <li key={s.id}>
          <a href={hrefs.studio(s.id)} aria-label={`Design ${s.title}`}>
            <BookCover title={s.title} author={authorName(s)} cover={getDesign(s.id).cover} />
          </a>
          <p className="book-row__title"><a href={hrefs.studio(s.id)}>{s.title}</a></p>
        </li>
      ))}
    </ul>
  );
  return (
    <main id="main" className="page atelier-home">
      <p className="eyebrow">The author's workshop</p>
      <h1>Story Atelier</h1>
      <p className="lede">Choose a story to dress. You can change the presentation of any story on this device; only stories you wrote here can have their text edited.</p>
      <h2>Your stories</h2>
      {mine.length ? shelf(mine) : <p className="muted">None yet. <a href={hrefs.write('new')}>Write one</a>.</p>}
      <h2>Demo and supplied stories</h2>
      {shelf(others)}
      {classics.length > 0 && (
        <>
          <h2>Public-domain library</h2>
          {shelf(classics)}
        </>
      )}
    </main>
  );
}

export function Atelier({ storyId }: { storyId?: string }) {
  const { prefs, getStory, getAppearance, getDesign, updateDesign, resetAppearance, hasShippedLook, libraryReady } = useApp();
  const story = getStory(storyId);
  const status = useAiStatus();
  const [tool, setTool] = useState<Tool>('director');
  const [view, setView] = useState<View>('landing');
  const [device, setDevice] = useState<Device>('desktop');
  const [mode, setMode] = useState<ReadingMode>('immersive');
  const [chapterIdx, setChapterIdx] = useState(0);
  const [scopeValue, setScopeValue] = useState('story');
  const [picked, setPicked] = useState<number | undefined>();
  const [pickedRange, setPickedRange] = useState<{ index: number; range: TextRange } | undefined>();
  const [block, setBlock] = useState<string | undefined>();
  const [preview, setPreview] = useState<LookPreview | null>(null);
  const history = useLookHistory(story?.id ?? '');
  const previewRef = useRef<HTMLDivElement>(null);
  const [glossTerm, setGlossTerm] = useState<string | undefined>();
  const glossary = useGlossaryEntries(story ? getDesign(story.id).glossary : NO_NOTES);

  const parsed = useMemo(() => story?.chapters.map((c) => parseChapter(c.body, story.format)) ?? [], [story]);

  // Each tool shows the view it edits.
  useEffect(() => {
    if (tool === 'cover') setView('cover');
    else if (tool === 'landing') setView('landing');
    else if (tool === 'chapter' || tool === 'layers' || tool === 'glossary') setView('chapter');
  }, [tool]);
  useEffect(() => setPicked(undefined), [chapterIdx, tool]);

  const scope = parseScope(scopeValue);
  useEffect(() => {
    if (!story || scope.kind === 'story') return;
    const i = story.chapters.findIndex((c) => c.id === scope.chapterId);
    if (i >= 0) setChapterIdx(i);
    setView('chapter');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeValue]);

  // Scroll the preview to the scene being styled.
  useEffect(() => {
    if (view !== 'chapter' || scope.kind !== 'scene') return;
    const root = previewRef.current?.querySelector<HTMLElement>('.cv');
    if (!root) return;
    const paras = parsed[chapterIdx]?.blocks.filter((b) => b.kind === 'p') ?? [];
    const first = paras.findIndex((b) => b.scene === scope.scene);
    const target = root.querySelector<HTMLElement>(`.cv-para[data-para="${first}"]`);
    root.scrollTop = target && scope.scene > 0 ? Math.max(0, target.offsetTop - root.clientHeight * 0.3) : 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeValue, view]);

  if (!story) return storyId && !libraryReady ? <LibraryLoading /> : <AtelierHome />;

  const saved = getDesign(story.id);
  const savedLook = getAppearance(story.id);
  // While a suggestion is being previewed, the stage shows a copy with it applied. Nothing is saved.
  const design = preview?.design ?? saved;
  const appearance = preview?.appearance ?? savedLook;
  const update = (fn: (d: typeof design) => typeof design) => updateDesign(story.id, fn);
  const chapter = story.chapters[chapterIdx] ?? story.chapters[0];
  const pc = parsed[chapterIdx] ?? parsed[0];
  const sceneThemes = Array.from({ length: pc.sceneCount }, (_, i) => resolveTheme(appearance, chapter.id, i));
  const paragraphs = pc.blocks.filter((b) => b.kind === 'p').map((b) => b.text);
  const many = story.chapters.length > 1;
  const previewPrefs = { ...prefs, mode, ownColors: false, storyEffects: true, layers: true, interactive: true, glossary: true };
  const drafts = saved.layers.filter((l) => !l.approved).length;

  return (
    <PreviewProvider value={{ preview, setPreview }}>
    <main id="main" className="atelier">
      <header className="atelier__bar">
        <div>
          <p className="eyebrow">Atelier</p>
          <h1>{story.title}</h1>
        </div>
        <div className="row">
          <div className="segmented atelier__history" role="group" aria-label="History">
            <button type="button" onClick={history.undo} disabled={!history.canUndo} title="Undo the last change to this story's look">Undo</button>
            <button type="button" onClick={history.redo} disabled={!history.canRedo} title="Redo">Redo</button>
          </div>
          <a className="btn btn--ghost btn--small" href={hrefs.studio()}>Other stories</a>
          <a className="btn btn--ghost btn--small" href={hrefs.landing(story.id)}>View story page</a>
          <a className="btn btn--small" href={hrefs.story(story.id, chapterIdx + 1)}>Open in Reading Room</a>
          <button
            type="button"
            className="btn btn--ghost btn--small btn--danger"
            onClick={() => {
              if (!window.confirm(hasShippedLook(story.id) ? 'Reset this story to its original design?' : 'Reset this story to plain parchment? Layers and cover settings will be cleared.')) return;
              resetAppearance(story.id);
              notify('Design reset.');
            }}
          >
            Reset design
          </button>
        </div>
      </header>

      <div className="atelier__body">
        <nav className="atelier__rail" aria-label="Atelier tools">
          {(Object.keys(TOOLS) as Tool[]).map((t) => (
            <button key={t} type="button" className={`rail-btn${tool === t ? ' is-on' : ''}`} aria-pressed={tool === t} onClick={() => setTool(t)}>
              <span className="rail-btn__icon" aria-hidden="true">{TOOLS[t].icon}</span>
              <span className="rail-btn__label">{TOOLS[t].label}</span>
              {t === 'layers' && drafts > 0 && <span className="rail-btn__badge">{drafts}</span>}
            </button>
          ))}
        </nav>

        <section className="atelier__panel" aria-label={TOOLS[tool].label}>
          <h2>{TOOLS[tool].label}</h2>
          {tool === 'director' && <DirectorTool story={story} status={status} onGo={(t) => setTool(t)} />}
          {tool === 'identity' && (
            <>
              <label className="scope">
                Apply changes to
                <select value={scopeValue} onChange={(e) => setScopeValue(e.target.value)}>
                  <option value="story">Whole story</option>
                  {story.chapters.map((c, i) => (
                    <optgroup key={c.id} label={c.title ?? `Chapter ${i + 1}`}>
                      <option value={`ch|${c.id}`}>All of {many ? `chapter ${i + 1}` : 'the chapter'}{appearance.chapters[c.id] ? ' (customised)' : ''}</option>
                      {parsed[i].sceneCount > 1 &&
                        Array.from({ length: parsed[i].sceneCount }, (_, n) => (
                          <option key={n} value={`sc|${c.id}|${n}`}>
                            Scene {n + 1}: {sceneSnippet(parsed[i].blocks, n)}{appearance.scenes[sceneKey(c.id, n)] ? ' (customised)' : ''}
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <ThemeTool storyKey={story.id} scope={scope} status={status} />
            </>
          )}
          {tool === 'cover' && <CoverTool story={story} design={saved} update={update} status={status} />}
          {tool === 'landing' && <LandingTool design={saved} update={update} selected={block} onSelect={setBlock} status={status} />}
          {tool === 'chapter' && <ChapterTool design={saved} update={update} />}
          {tool === 'glossary' && <GlossaryTool story={story} design={saved} update={update} status={status} prefill={glossTerm} onPrefillUsed={() => setGlossTerm(undefined)} />}
          {tool === 'layers' && (
            <LayersTool
              story={story}
              design={saved}
              update={update}
              chapterIdx={chapterIdx}
              paragraphs={paragraphs}
              sceneCount={pc.sceneCount}
              picked={picked}
              pickedRange={pickedRange}
              onPick={setPicked}
              status={status}
              onChapter={setChapterIdx}
            />
          )}
        </section>

        <section className="atelier__stage" aria-label="Live preview">
          <div className="stage-bar">
            <div className="segmented" role="group" aria-label="Preview">
              {(['cover', 'landing', 'chapter'] as View[]).map((v) => (
                <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{{ cover: 'Cover', landing: 'Story page', chapter: 'Chapter' }[v]}</button>
              ))}
            </div>
            <div className="segmented" role="group" aria-label="Device width">
              {(Object.keys(DEVICES) as Device[]).map((d) => (
                <button key={d} type="button" aria-pressed={device === d} onClick={() => setDevice(d)}>{d}</button>
              ))}
            </div>
            <div className="segmented" role="group" aria-label="Reading mode preview">
              <button type="button" aria-pressed={mode === 'immersive'} onClick={() => setMode('immersive')}>Immersive</button>
              <button type="button" aria-pressed={mode === 'focus'} onClick={() => setMode('focus')}>Distraction-free</button>
            </div>
            {view === 'chapter' && many && (
              <select aria-label="Chapter to preview" value={chapterIdx} onChange={(e) => setChapterIdx(Number(e.target.value))}>
                {story.chapters.map((c, i) => <option key={c.id} value={i}>{c.title ?? `Chapter ${i + 1}`}</option>)}
              </select>
            )}
          </div>
          {preview && (
            <p className="preview-banner" role="status">
              <span>Previewing {preview.label}. Nothing is saved until you accept it.</span>
              <button type="button" className="link-btn" onClick={() => setPreview(null)}>Stop preview</button>
            </p>
          )}
          <div className={`stage-frame stage-frame--${device}${preview ? ' is-previewing' : ''}`} style={{ maxWidth: DEVICES[device] }} ref={previewRef}>
            {view === 'cover' && (
              <div className="stage-cover">
                <BookCover title={story.title} author={authorName(story)} cover={design.cover} className="book--large" />
              </div>
            )}
            {view === 'landing' && (
              <div className="stage-scroll">
                <StoryLanding story={story} theme={appearance.theme} design={design} prefs={{ mode, ownColors: false, cleanTone: prefs.cleanTone }} preview selected={tool === 'landing' ? block : undefined} onSelect={tool === 'landing' ? setBlock : undefined} />
              </div>
            )}
            {view === 'chapter' && (
              <ChapterView
                key={`${chapter.id}|${mode}`}
                contained
                showDrafts
                blocks={pc.blocks}
                sceneThemes={sceneThemes}
                layers={design.layers.filter((l) => l.chapterId === chapter.id)}
                design={design}
                prefs={previewPrefs}
                kicker={many ? `Chapter ${chapterIdx + 1} of ${story.chapters.length}` : undefined}
                title={chapter.title ?? (many ? `Chapter ${chapterIdx + 1}` : story.title)}
                onPickParagraph={tool === 'layers' ? setPicked : undefined}
                selectedPara={tool === 'layers' ? picked : undefined}
                selectionActions={
                  tool === 'layers'
                    ? [{ label: 'Attach a visual to these words', run: (s) => setPickedRange({ index: s.index, range: s.range }) }]
                    : tool === 'glossary'
                      ? [{ label: 'Add a glossary note', run: (s) => setGlossTerm(s.range.quote) }]
                      : undefined
                }
                glossary={glossary}
              />
            )}
          </div>
          <p className="hint">
            {view === 'chapter'
              ? tool === 'layers'
                ? 'Click a paragraph to place a layer. Dashed items are suggestions that readers cannot see yet.'
                : tool === 'glossary'
                  ? 'Select a word in the preview to write a note on it. Dotted words already have one; click them to see what readers see.'
                : 'Scroll inside the preview to watch scenes and mood shifts change. The Reading Room uses this same renderer.'
              : view === 'landing'
                ? 'This is the story page readers see first. The same component renders it in the archive.'
                : 'Move the pointer over the book to tilt it.'}
          </p>
        </section>
      </div>
    </main>
    </PreviewProvider>
  );
}
