import { useState } from 'react';
import { aiCovers, aiIdentity, aiImage, aiMoments, aiScenes, type AiStatus } from '../ai/director';
import { rulesCovers, rulesIdentity, rulesMoments, rulesScenes } from '../ai/rules';
import type { CoverConcept, IdentitySuggestion, SceneSuggestion } from '../ai/shapes';
import { BookCover, Motif } from '../components/Art';
import { authorName } from '../components/StoryMeta';
import { MOTIFS, type StoryDesign } from '../design';
import { baseAppearance, sceneKey, useApp } from '../store';
import { notify } from '../storage';
import { EFFECTS, FONTS, normalizeTheme, pickScene } from '../themes';
import type { Story, StoryAppearance } from '../types';
import { SourceBadge } from './shared';

const EXAMPLES = [
  'Innocent and angelic at first, gradually becoming unsettling.',
  'Dusty, desaturated environments; the plain should feel like memory.',
  'Cozy rain-washed garden, soft and warm, gently funny.',
  'Gaslit Victorian fog with a little absurd comedy.',
  'Dreamlike: sunset skies, roses, the feeling of floating.',
];

type Task = 'identity' | 'scenes' | 'moments' | 'covers';
type Snapshot = { appearance?: StoryAppearance; design?: StoryDesign; label: string };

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
  const [scenes, setScenes] = useState<SceneSuggestion[]>([]);
  const [covers, setCovers] = useState<CoverConcept[]>([]);
  const [undo, setUndo] = useState<Snapshot | null>(null);
  const [genId, setGenId] = useState('');
  const live = !!status?.text;

  const run = async (task: Task) => {
    setBusy(task);
    try {
      if (task === 'identity') setIdentity(live ? await aiIdentity(story, brief) : rulesIdentity(story, brief));
      if (task === 'scenes') {
        const r = live ? await aiScenes(story, brief) : rulesScenes(story, brief);
        setScenes(r);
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

  const snapshot = (label: string) => setUndo({ appearance: getAppearance(story.id), design: getDesign(story.id), label });
  const restore = () => {
    if (!undo) return;
    setAppearance((all) => ({ ...all, [story.id]: undo.appearance! }));
    updateDesign(story.id, () => undo.design!);
    setUndo(null);
    notify(`Undid: ${undo.label}.`);
  };

  const applyIdentity = (s: IdentitySuggestion, then?: 'identity') => {
    snapshot('applied identity');
    setAppearance((all) => {
      const a = baseAppearance(all, story.id);
      return { ...all, [story.id]: { ...a, theme: normalizeTheme({ ...a.theme, ...s.theme }) } };
    });
    updateDesign(story.id, (d) => ({
      ...d,
      cover: { ...d.cover, ...s.cover },
      motif: s.motif ?? d.motif,
      ambience: { ...d.ambience, sound: s.ambience ?? d.ambience.sound },
      motion: { ...d.motion, ...s.motion },
      chapter: { ...d.chapter, ...s.chapterLayout },
    }));
    setIdentity(null);
    notify('Identity applied. Everything stays editable.');
    if (then) onGo(then);
  };

  const applyScene = (s: SceneSuggestion) => {
    setAppearance((all) => {
      const a = baseAppearance(all, story.id);
      const k = sceneKey(s.chapterId, s.scene);
      return { ...all, [story.id]: { ...a, scenes: { ...a.scenes, [k]: { ...(a.scenes[k] ?? {}), ...pickScene(s.theme), preset: 'custom' } } } };
    });
    setScenes((list) => list.filter((x) => x.id !== s.id));
  };

  const generateCover = async (c: CoverConcept) => {
    setGenId(c.id);
    try {
      const ref = await aiImage(c.prompt, '1024x1536');
      snapshot('new cover image');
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

      {undo && (
        <p className="undo-bar" role="status">
          Applied. <button type="button" className="link-btn" onClick={restore}>Undo {undo.label}</button>
        </p>
      )}

      {identity && (
        <section className="suggestion" aria-label="Suggested identity">
          <header><SourceBadge source={identity.source} /> <strong>{identity.summary}</strong></header>
          {identity.rationale && <p className="hint">{identity.rationale}</p>}
          <div className="suggestion__body">
            <BookCover title={story.title} author={authorName(story)} cover={{ ...getDesign(story.id).cover, ...identity.cover, image: null, style: identity.cover.style ?? 'painted' }} tilt={false} className="book--small" />
            <div>
              <div className="swatches" aria-label="Palette">
                {(['bg', 'gradientTo', 'text', 'accent', 'panel'] as const).map((k) => identity.theme[k] && <span key={k} style={{ background: identity.theme[k] }} title={`${k} ${identity.theme[k]}`} />)}
              </div>
              <p className="hint">
                {identity.theme.headingFont && <span style={{ fontFamily: FONTS[identity.theme.headingFont].stack }}>{FONTS[identity.theme.headingFont].label}</span>}
                {identity.theme.bodyFont && <> with {FONTS[identity.theme.bodyFont].label}</>}
                {identity.theme.effect && <> · {EFFECTS[identity.theme.effect]}</>}
                {identity.motif && <> · motif <Motif kind={identity.motif} size={14} /> {MOTIFS[identity.motif]}</>}
              </p>
              {identity.coverPrompt && <p className="hint">Cover prompt: {identity.coverPrompt}</p>}
            </div>
          </div>
          <div className="row">
            <button type="button" className="btn btn--small" onClick={() => applyIdentity(identity)}>Approve</button>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => applyIdentity(identity, 'identity')}>Apply and edit</button>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => run('identity')} disabled={!!busy}>Regenerate</button>
            <button type="button" className="link-btn" onClick={() => setIdentity(null)}>Reject</button>
          </div>
        </section>
      )}

      {scenes.length > 0 && (
        <section className="suggestion" aria-label="Scene suggestions">
          <header><SourceBadge source={scenes[0].source} /> <strong>Scene looks</strong></header>
          <ul className="scene-sugs">
            {scenes.map((s) => (
              <li key={s.id}>
                <span className="scene-sugs__swatch" style={{ backgroundImage: `linear-gradient(150deg, ${s.theme.bg ?? '#888'}, ${s.theme.gradientTo ?? s.theme.bg ?? '#888'})`, color: s.theme.text }}>Aa</span>
                <div>
                  <p><strong>{chapterLabel(s.chapterId)}, scene {s.scene + 1}</strong></p>
                  <p className="hint">{s.note}{s.theme.effect ? ` · ${EFFECTS[s.theme.effect]}` : ''}</p>
                </div>
                <div className="row">
                  <button type="button" className="btn btn--small" onClick={() => applyScene(s)}>Approve</button>
                  <button type="button" className="link-btn" onClick={() => setScenes((l) => l.filter((x) => x.id !== s.id))}>Reject</button>
                </div>
              </li>
            ))}
          </ul>
          <div className="row">
            <button type="button" className="btn btn--ghost btn--small" onClick={() => { snapshot('scene looks'); scenes.forEach(applyScene); }}>Approve all</button>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => run('scenes')} disabled={!!busy}>Regenerate</button>
          </div>
        </section>
      )}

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
