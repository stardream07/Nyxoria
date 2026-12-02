import { useState } from 'react';
import { aiCovers, aiIdentity, aiImage, aiMoments, aiScenes, type AiStatus } from '../ai/director';
import { rulesCovers, rulesIdentity, rulesMoments, rulesScenes } from '../ai/rules';
import type { CoverConcept, IdentitySuggestion } from '../ai/shapes';
import { Motif } from '../components/Art';
import { AMBIENCES, MOTIFS, type AmbienceKey, type ChapterLayoutDesign, type CoverDesign, type MotifKey, type MotionDesign, type StoryDesign } from '../design';
import { baseAppearance, sceneKey, useApp } from '../store';
import { notify } from '../storage';
import { EFFECTS, FONTS, normalizeTheme, pickScene, themeContrast } from '../themes';
import type { EffectKey, Story, StoryAppearance, ThemeSettings } from '../types';
import { Field, SourceBadge } from './shared';
import { SuggestionReview, type ReviewItem } from './SuggestionReview';

const EXAMPLES = [
  'Innocent and angelic at first, gradually becoming unsettling.',
  'Dusty, desaturated environments; the plain should feel like memory.',
  'Cozy rain-washed garden, soft and warm, gently funny.',
  'Gaslit Victorian fog with a little absurd comedy.',
  'Dreamlike: sunset skies, roses, the feeling of floating.',
];

type Task = 'identity' | 'scenes' | 'moments' | 'covers';

/** An identity suggestion, split so each part can be accepted, edited or rejected on its own. */
type IdPart =
  | { kind: 'theme'; theme: Partial<ThemeSettings> }
  | { kind: 'cover'; cover: Partial<CoverDesign> }
  | { kind: 'feel'; motif?: MotifKey; ambience?: AmbienceKey; motion: Partial<MotionDesign>; chapterLayout: Partial<ChapterLayoutDesign> };
type SceneValue = { chapterId: string; scene: number; note: string; theme: Partial<ThemeSettings> };

function identityParts(s: IdentitySuggestion): ReviewItem<IdPart>[] {
  const out: ReviewItem<IdPart>[] = [];
  const t = s.theme;
  out.push({
    id: `${s.id}-theme`,
    source: s.source,
    label: 'Palette, type and effect',
    value: { kind: 'theme', theme: t },
    detail: <ThemeSwatch theme={t} />,
  });
  if (Object.keys(s.cover).length) out.push({ id: `${s.id}-cover`, source: s.source, label: 'Cover colours and frame', value: { kind: 'cover', cover: s.cover }, detail: <CoverSwatch cover={s.cover} /> });
  out.push({
    id: `${s.id}-feel`,
    source: s.source,
    label: 'Motif, sound and motion',
    value: { kind: 'feel', motif: s.motif, ambience: s.ambience, motion: s.motion, chapterLayout: s.chapterLayout },
    detail: (
      <p className="hint">
        {s.motif && <>Motif <Motif kind={s.motif} size={14} /> {MOTIFS[s.motif]}</>}
        {s.ambience && <> · sound: {AMBIENCES[s.ambience]}</>}
        {s.motion.pageTransition && <> · page turns: {s.motion.pageTransition}</>}
        {s.chapterLayout.opening && <> · chapter opening: {s.chapterLayout.opening}</>}
      </p>
    ),
  });
  return out;
}

/** Applies accepted identity parts to a copy of the look. */
function applyParts(a: StoryAppearance, d: StoryDesign, list: ReviewItem<IdPart>[]): { appearance: StoryAppearance; design: StoryDesign } {
  let appearance = a;
  let design = d;
  for (const { value: p } of list) {
    if (p.kind === 'theme') appearance = { ...appearance, theme: normalizeTheme({ ...appearance.theme, ...p.theme }) };
    if (p.kind === 'cover') design = { ...design, cover: { ...design.cover, ...p.cover } };
    if (p.kind === 'feel')
      design = {
        ...design,
        motif: p.motif ?? design.motif,
        ambience: { ...design.ambience, sound: p.ambience ?? design.ambience.sound },
        motion: { ...design.motion, ...p.motion },
        chapter: { ...design.chapter, ...p.chapterLayout },
      };
  }
  return { appearance, design };
}

const drop = <T,>(list: ReviewItem<T>[], ids: string[]) => list.filter((i) => !ids.includes(i.id));
const edit = <T,>(list: ReviewItem<T>[], id: string, value: T) => list.map((i) => (i.id === id ? { ...i, value, edited: true } : i));

function applyScenes(a: StoryAppearance, list: ReviewItem<SceneValue>[]): StoryAppearance {
  const scenes = { ...a.scenes };
  for (const { value: s } of list) {
    const k = sceneKey(s.chapterId, s.scene);
    scenes[k] = { ...(scenes[k] ?? {}), ...pickScene(s.theme), preset: 'custom' };
  }
  return { ...a, scenes };
}

function ThemeSwatch({ theme: t }: { theme: Partial<ThemeSettings> }) {
  return (
    <div className="review__swatch">
      <div className="swatches" aria-label="Palette">
        {(['bg', 'gradientTo', 'text', 'accent', 'panel'] as const).map((k) => t[k] && <span key={k} style={{ background: t[k] }} title={`${k} ${t[k]}`} />)}
      </div>
      <p className="hint">
        {t.headingFont && <span style={{ fontFamily: FONTS[t.headingFont].stack }}>{FONTS[t.headingFont].label}</span>}
        {t.bodyFont && <> with {FONTS[t.bodyFont].label}</>}
        {t.effect && <> · {EFFECTS[t.effect]}</>}
      </p>
    </div>
  );
}
function CoverSwatch({ cover: c }: { cover: Partial<CoverDesign> }) {
  return (
    <div className="swatches" aria-label="Cover colours">
      {(['bg', 'bg2', 'ink', 'accent'] as const).map((k) => c[k] && <span key={k} style={{ background: c[k] }} title={`${k} ${c[k]}`} />)}
    </div>
  );
}

const THEME_COLORS = { bg: 'Page', gradientTo: 'Gradient end', text: 'Text', accent: 'Accent', panel: 'Panels' } as const;

/** Edits the colours and effect of a suggested theme before accepting it. */
export function ThemeEditor({ theme, set }: { theme: Partial<ThemeSettings>; set: (t: Partial<ThemeSettings>) => void }) {
  const ratio = theme.bg && theme.text ? themeContrast({ ...normalizeTheme({}), ...theme } as ThemeSettings) : null;
  return (
    <div className="tool">
      <div className="swatch-grid">
        {(Object.keys(THEME_COLORS) as (keyof typeof THEME_COLORS)[]).map((k) => (
          <Field key={k} label={THEME_COLORS[k]}>
            <input type="color" aria-label={`Suggested ${THEME_COLORS[k].toLowerCase()} colour`} value={theme[k] ?? '#888888'} onChange={(e) => set({ ...theme, [k]: e.target.value })} />
          </Field>
        ))}
      </div>
      {ratio !== null && <p className={`contrast ${ratio >= 4.5 ? 'contrast--ok' : 'contrast--low'}`}>Text contrast {ratio.toFixed(1)}:1</p>}
      <Field label="Effect">
        <select aria-label="Suggested effect" value={theme.effect ?? 'none'} onChange={(e) => set({ ...theme, effect: e.target.value as EffectKey })}>
          {(Object.keys(EFFECTS) as EffectKey[]).filter((k) => k !== 'custom').map((k) => <option key={k} value={k}>{EFFECTS[k]}</option>)}
        </select>
      </Field>
    </div>
  );
}

function PartEditor({ value, set }: { value: IdPart; set: (v: IdPart) => void }) {
  if (value.kind === 'theme') return <ThemeEditor theme={value.theme} set={(theme) => set({ ...value, theme })} />;
  if (value.kind === 'cover')
    return (
      <div className="swatch-grid">
        {(['bg', 'bg2', 'ink', 'accent'] as const).map((k) => (
          <Field key={k} label={{ bg: 'Cover', bg2: 'Cover shade', ink: 'Title ink', accent: 'Accent' }[k]}>
            <input type="color" aria-label={`Suggested cover ${k}`} value={value.cover[k] ?? '#888888'} onChange={(e) => set({ ...value, cover: { ...value.cover, [k]: e.target.value } })} />
          </Field>
        ))}
      </div>
    );
  return (
    <div className="pair-grid">
      <Field label="Motif">
        <select aria-label="Suggested motif" value={value.motif ?? 'none'} onChange={(e) => set({ ...value, motif: e.target.value as MotifKey })}>
          {(Object.keys(MOTIFS) as MotifKey[]).map((k) => <option key={k} value={k}>{MOTIFS[k]}</option>)}
        </select>
      </Field>
      <Field label="Sound">
        <select aria-label="Suggested sound" value={value.ambience ?? 'none'} onChange={(e) => set({ ...value, ambience: e.target.value as AmbienceKey })}>
          {(Object.keys(AMBIENCES) as AmbienceKey[]).map((k) => <option key={k} value={k}>{AMBIENCES[k]}</option>)}
        </select>
      </Field>
    </div>
  );
}

export function StatusLine({ status }: { status: AiStatus | null }) {
  if (!status) return <p className="ai-status">Checking for an AI service…</p>;
  if (status.text)
    return (
      <p className="ai-status ai-status--on">
        Connected to {status.provider}: text {status.textModel}
        {status.image ? `, images ${status.imageModel}` : ', no image model'}.
      </p>
    );
  return (
    <p className="ai-status ai-status--off">
      {status.reachable
        ? `No AI service is configured (${status.missing.join(' and ') || 'settings'} missing in .env). `
        : 'The AI server is not running here (static hosting). '}
      You'll get <strong>rule-based suggestions</strong> from keyword matching instead, labelled as such. See <code>.env.example</code> to connect a real model.
    </p>
  );
}

export function DirectorTool({ story, status, onGo }: { story: Story; status: AiStatus | null; onGo: (tool: 'identity' | 'layers' | 'cover') => void }) {
  const { setAppearance, updateDesign, getAppearance, getDesign } = useApp();
  const [brief, setBrief] = useState('');
  const [busy, setBusy] = useState<Task | ''>('');
  const [identity, setIdentity] = useState<IdentitySuggestion | null>(null);
  const [parts, setParts] = useState<ReviewItem<IdPart>[]>([]);
  const [scenes, setScenes] = useState<ReviewItem<SceneValue>[]>([]);
  const [covers, setCovers] = useState<CoverConcept[]>([]);
  const [genId, setGenId] = useState('');
  const live = !!status?.text;

  const run = async (task: Task) => {
    setBusy(task);
    try {
      if (task === 'identity') {
        const s = live ? await aiIdentity(story, brief) : rulesIdentity(story, brief);
        setIdentity(s);
        setParts(identityParts(s));
      }
      if (task === 'scenes') {
        const r = live ? await aiScenes(story, brief) : rulesScenes(story, brief);
        setScenes(
          r.map((s) => ({
            id: s.id,
            source: s.source,
            label: `${chapterLabel(s.chapterId)}, scene ${s.scene + 1}`,
            value: { chapterId: s.chapterId, scene: s.scene, note: s.note, theme: s.theme },
          })),
        );
        if (!r.length) notify('No scene suggestions came back. Try a more specific brief.', 'error');
      }
      if (task === 'covers') setCovers(live ? await aiCovers(story, brief) : rulesCovers(story, brief));
      if (task === 'moments') {
        const existing = getDesign(story.id).layers;
        const r = live ? await aiMoments(story, brief) : rulesMoments(story, existing);
        if (!r.length) notify('No moments were suggested.', 'error');
        else {
          updateDesign(story.id, (d) => ({ ...d, layers: [...d.layers, ...r] }));
          notify(`${r.length} suggested moments were added as drafts. Review them in Layers; nothing shows to readers until you approve it.`);
        }
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : 'The art director could not answer.', 'error');
    }
    setBusy('');
  };

  // Accepting writes to the story; previews use the same functions on a copy.
  const acceptParts = (list: ReviewItem<IdPart>[]) => {
    // Touch only what the accepted parts change.
    if (list.some((i) => i.value.kind === 'theme')) setAppearance((all) => ({ ...all, [story.id]: applyParts(baseAppearance(all, story.id), getDesign(story.id), list).appearance }));
    if (list.some((i) => i.value.kind !== 'theme')) updateDesign(story.id, (d) => applyParts(getAppearance(story.id), d, list).design);
    notify(list.length > 1 ? 'Identity accepted. Everything stays editable, and Undo is at the top.' : `Accepted: ${list[0].label}.`);
  };
  const acceptScenes = (list: ReviewItem<SceneValue>[]) =>
    setAppearance((all) => ({ ...all, [story.id]: applyScenes(baseAppearance(all, story.id), list) }));

  const generateCover = async (c: CoverConcept) => {
    setGenId(c.id);
    try {
      const ref = await aiImage(c.prompt, '1024x1536');
      updateDesign(story.id, (d) => ({ ...d, cover: { ...d.cover, image: ref, style: 'image' } }));
      notify('Cover generated and saved on this device.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Image generation failed.', 'error');
    }
    setGenId('');
  };

  const chapterLabel = (id: string) => {
    const i = story.chapters.findIndex((c) => c.id === id);
    return story.chapters[i]?.title ?? `Chapter ${i + 1}`;
  };

  return (
    <div className="tool director">
      <StatusLine status={status} />
      <label>
        Describe the world you want readers to step into
        <textarea rows={4} value={brief} maxLength={2000} onChange={(e) => setBrief(e.target.value)} placeholder="Genre, atmosphere, visual style, how it should feel and change…" />
      </label>
      <div className="chips" role="group" aria-label="Example briefs">
        {EXAMPLES.map((x) => <button key={x} type="button" className="tag-btn" onClick={() => setBrief(x)}>{x}</button>)}
      </div>
      <p className="hint">The {live ? 'AI' : 'rule-based helper'} also reads your title, tags, warnings, summary and chapter text.</p>
      <div className="director__actions">
        <button type="button" className="btn" disabled={!!busy} onClick={() => run('identity')}>{busy === 'identity' ? 'Thinking…' : 'Suggest a visual identity'}</button>
        <button type="button" className="btn btn--ghost" disabled={!!busy} onClick={() => run('scenes')}>{busy === 'scenes' ? 'Thinking…' : 'Theme each scene'}</button>
        <button type="button" className="btn btn--ghost" disabled={!!busy} onClick={() => run('moments')}>{busy === 'moments' ? 'Reading…' : 'Find visual moments'}</button>
        <button type="button" className="btn btn--ghost" disabled={!!busy} onClick={() => run('covers')}>{busy === 'covers' ? 'Sketching…' : 'Cover concepts'}</button>
      </div>

      {identity && parts.length > 0 && (
        <SuggestionReview
          title="Suggested identity"
          items={parts}
          onAccept={(l) => {
            acceptParts(l);
            setParts((cur) => drop(cur, l.map((x) => x.id)));
          }}
          onReject={(ids) => setParts((cur) => drop(cur, ids))}
          onUpdate={(id, v) => setParts((cur) => edit(cur, id, v))}
          previewOf={(l) => applyParts(getAppearance(story.id), getDesign(story.id), l)}
          renderEdit={(v, set) => <PartEditor value={v} set={set} />}
          footer={
            <>
              <button type="button" className="btn btn--ghost btn--small" onClick={() => run('identity')} disabled={!!busy}>Regenerate</button>
              <button type="button" className="link-btn" onClick={() => onGo('identity')}>Open Palette and type</button>
            </>
          }
        />
      )}
      {identity && parts.length > 0 && (identity.summary || identity.rationale || identity.coverPrompt) && (
        <div className="review__why">
          <p><strong>{identity.summary}</strong></p>
          {identity.rationale && <p className="hint">{identity.rationale}</p>}
          {identity.coverPrompt && <p className="hint">Cover prompt: {identity.coverPrompt}</p>}
        </div>
      )}

      <SuggestionReview
        title="Scene looks"
        items={scenes}
        onAccept={(l) => {
          acceptScenes(l);
          setScenes((cur) => drop(cur, l.map((x) => x.id)));
        }}
        onReject={(ids) => setScenes((cur) => drop(cur, ids))}
        onUpdate={(id, v) => setScenes((cur) => edit(cur, id, v))}
        previewOf={(l) => ({ appearance: applyScenes(getAppearance(story.id), l) })}
        renderEdit={(v, set) => <ThemeEditor theme={v.theme} set={(theme) => set({ ...v, theme })} />}
        footer={<button type="button" className="btn btn--ghost btn--small" onClick={() => run('scenes')} disabled={!!busy}>Regenerate</button>}
      />

      {covers.length > 0 && (
        <section className="suggestion" aria-label="Cover concepts">
          <header><SourceBadge source={covers[0].source} /> <strong>Cover concepts</strong></header>
          <ul className="concepts">
            {covers.map((c) => (
              <li key={c.id} className="panel">
                <p><strong>{c.title}</strong> {c.description}</p>
                <p className="hint concept__prompt">{c.prompt}</p>
                <div className="row">
                  {status?.image ? (
                    <button type="button" className="btn btn--small" disabled={!!genId} onClick={() => generateCover(c)}>{genId === c.id ? 'Generating…' : 'Generate this cover'}</button>
                  ) : (
                    <span className="hint">No image generator connected.</span>
                  )}
                  <button type="button" className="btn btn--ghost btn--small" onClick={() => navigator.clipboard?.writeText(c.prompt).then(() => notify('Prompt copied.'), () => notify('Copy blocked; select the text instead.', 'error'))}>Copy prompt</button>
                  <button type="button" className="link-btn" onClick={() => setCovers((l) => l.filter((x) => x.id !== c.id))}>Reject</button>
                </div>
              </li>
            ))}
          </ul>
          <div className="row">
            <button type="button" className="btn btn--ghost btn--small" onClick={() => run('covers')} disabled={!!busy}>Regenerate</button>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => onGo('cover')}>Open the cover tool</button>
          </div>
        </section>
      )}

      {getDesign(story.id).layers.some((l) => !l.approved) && (
        <p className="tip">
          You have suggested moments waiting. <button type="button" className="link-btn" onClick={() => onGo('layers')}>Review them in Layers</button>
        </p>
      )}
    </div>
  );
}
