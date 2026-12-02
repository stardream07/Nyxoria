import { useEffect, useState } from 'react';
import type { AiStatus } from '../ai/director';
import { illustrationPrompt } from '../ai/rules';
import {
  AMBIENCES,
  LAYER_LABELS,
  MOTIFS,
  uid,
  type AmbienceKey,
  type CinematicKind,
  type FlashbackKind,
  type InlineEffect,
  type InterruptionKind,
  type LayerKind,
  type LayerTarget,
  type LayerTrigger,
  type LightKind,
  type MotifKey,
  type NarrativeLayer,
  type OverlayKind,
  type StoryDesign,
  type TextRange,
} from '../design';
import { anchorTextOf, resolveAnchor } from '../narrative';
import { EFFECTS, PRESETS, PRESET_LABELS } from '../themes';
import type { EffectKey, PresetKey, Story } from '../types';
import { defaultCustomFx } from '../customFx';
import { EffectMaker } from './EffectMaker';
import { Field, ImagePicker } from './shared';
import { OriginBadge, SuggestionReview, type ReviewItem } from './SuggestionReview';

const TRIGGERS: Record<LayerTrigger, string> = {
  visible: 'When the passage scrolls into view',
  reach: 'When the reader reaches the passage',
  click: 'When the reader clicks it',
  scene: 'When the reader enters the scene',
};
const TARGETS: Record<LayerTarget, string> = {
  paragraph: 'A paragraph',
  range: 'Selected words',
  opening: 'The chapter opening',
  transition: 'The transition to the next chapter',
  scene: 'A scene',
};
/** Which effects make sense for each attachment point. */
const ALLOWED: Record<LayerTarget, LayerKind[]> = {
  paragraph: ['margin', 'illustration', 'character', 'mood', 'light', 'overlay', 'parallax', 'audio', 'quote', 'cinematic', 'flashback', 'interruption'],
  range: ['inline', 'hotspot', 'margin', 'character', 'quote', 'mood', 'light', 'overlay', 'interruption'],
  opening: ['cinematic'],
  transition: ['cinematic'],
  scene: ['cinematic', 'mood', 'light', 'overlay', 'parallax', 'audio'],
};
const INLINE: Record<InlineEffect, string> = { glow: 'Glow', shimmer: 'Shimmer', ink: 'Ink bleeds in', whisper: 'Whisper (faint, sharpens when reached)', tremble: 'Tremble', redacted: 'Redacted until reached' };
const LIGHT: Record<LightKind, string> = { candle: 'Candlelight', moon: 'Moonlight', dawn: 'Dawn', flicker: 'Flickering light', darkness: 'Darkness closing in', spotlight: 'Spotlight' };
const OVERLAY: Record<OverlayKind, string> = { vignette: 'Heavy vignette', grain: 'Film grain', fog: 'Fog bank', wash: 'Color wash', scanlines: 'Scanlines' };
const CINE: Record<CinematicKind, string> = { 'fade-black': 'Fade to black', letterbox: 'Letterbox bars', iris: 'Iris close and open', 'title-card': 'Title card' };
const FLASH: Record<FlashbackKind, string> = { sepia: 'Sepia memory', monochrome: 'Black and white', dream: 'Dreamy blur', grain: 'Old film' };
const INTERRUPT: Record<InterruptionKind, string> = { flash: 'Single soft flash', tremble: 'Page tremor', tear: 'The page tears', static: 'Burst of static', blackout: 'Brief blackout' };

type Update = (fn: (d: StoryDesign) => StoryDesign) => void;

function defaults(kind: LayerKind, story: Story, para: string, range?: TextRange): Partial<NarrativeLayer> {
  switch (kind) {
    case 'margin': return { motif: 'eye', side: 'right' };
    case 'illustration': return { placement: 'full', prompt: illustrationPrompt(story, para), trigger: 'visible' };
    case 'inline': return { inlineEffect: 'glow' };
    case 'hotspot': return { trigger: 'click', caption: '' };
    case 'character': return { placement: 'beside-right', side: 'right', name: '', trigger: 'reach' };
    case 'mood': return { mood: pickMood('gothic') };
    case 'light': return { light: 'candle', intensity: 0.6 };
    case 'overlay': return { overlay: 'vignette', intensity: 0.5, color: '#3a1a10' };
    case 'parallax': return { image: 'plate:cathedral', intensity: 0.5 };
    case 'audio': return { sound: 'drone' };
    case 'quote': return { text: range?.quote ?? '', trigger: 'visible' };
    case 'cinematic': return { cinematic: 'letterbox', text: '' };
    case 'flashback': return { flashback: 'sepia' };
    case 'interruption': return { interruption: 'flash' };
  }
}

export function LayersTool({
  story,
  design,
  update,
  chapterIdx,
  paragraphs,
  sceneCount,
  picked,
  pickedRange,
  onPick,
  status,
  onChapter,
}: {
  story: Story;
  design: StoryDesign;
  update: Update;
  chapterIdx: number;
  paragraphs: string[];
  sceneCount: number;
  picked?: number;
  pickedRange?: { index: number; range: TextRange };
  onPick: (p: number | undefined) => void;
  status: AiStatus | null;
  /** Switch the preview to another chapter (to edit a suggestion that lives there). */
  onChapter?: (index: number) => void;
}) {
  const chapter = story.chapters[chapterIdx];
  const layers = design.layers.filter((l) => l.chapterId === chapter.id);
  const [editing, setEditing] = useState<NarrativeLayer | null>(null);
  const [endPick, setEndPick] = useState(false);
  const fresh = (p: Partial<NarrativeLayer>): NarrativeLayer => ({ id: uid('ly'), chapterId: chapter.id, anchor: 0, anchorText: '', kind: 'margin', trigger: 'reach', approved: true, source: 'author', target: 'paragraph', motif: 'eye', side: 'right', ...p });

  // Clicking a paragraph starts a layer there, retargets the one being edited, or sets a flashback's end.
  useEffect(() => {
    if (picked === undefined) return;
    const anchorText = anchorTextOf(paragraphs[picked] ?? '');
    setEditing((cur) => {
      if (cur && endPick) return { ...cur, endAnchor: Math.max(cur.anchor, picked), endAnchorText: anchorTextOf(paragraphs[Math.max(cur.anchor, picked)] ?? '') };
      if (cur && (cur.target ?? 'paragraph') === 'paragraph') return { ...cur, anchor: picked, anchorText };
      return fresh({ anchor: picked, anchorText });
    });
    setEndPick(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);
  // Selecting words in the preview starts a text-range layer.
  useEffect(() => {
    if (!pickedRange) return;
    const p = paragraphs[pickedRange.index] ?? '';
    setEditing(fresh({ target: 'range', anchor: pickedRange.index, anchorText: anchorTextOf(p), range: pickedRange.range, kind: 'inline', ...defaults('inline', story, p) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedRange]);

  const save = (l0: NarrativeLayer) => {
    // A suggestion the writer changed keeps its origin and says it was edited.
    const before = design.layers.find((x) => x.id === l0.id);
    const strip = (x: NarrativeLayer) => JSON.stringify({ ...x, approved: undefined, edited: undefined, text: x.text?.trim() || undefined });
    const l = l0.source !== 'author' && before && strip(before) !== strip(l0) ? { ...l0, edited: true } : l0;
    update((d) => ({ ...d, layers: d.layers.some((x) => x.id === l.id) ? d.layers.map((x) => (x.id === l.id ? l : x)) : [...d.layers, l] }));
    setEditing(null);
    onPick(undefined);
  };
  const remove = (id: string) => update((d) => ({ ...d, layers: d.layers.filter((x) => x.id !== id) }));

  const e = editing;
  const set = (p: Partial<NarrativeLayer>) => setEditing((cur) => (cur ? { ...cur, ...p } : cur));
  const target: LayerTarget = e?.target ?? 'paragraph';
  const para = e ? paragraphs[e.anchor] ?? '' : '';
  const quoteOk = !e || e.kind !== 'quote' || (!!e.text?.trim() && para.includes(e.text.trim()));
  const drafts = layers.filter((l) => !l.approved);
  // Suggestions are reviewed story-wide; the ones in other chapters say which chapter they belong to.
  const allDrafts = design.layers.filter((l) => !l.approved);
  const chapterOf = (id: string) => {
    const i = story.chapters.findIndex((c) => c.id === id);
    return story.chapters[i]?.title ?? `Chapter ${i + 1}`;
  };
  const reviewItems = (): ReviewItem<NarrativeLayer>[] => allDrafts.map((l) => ({
    id: l.id,
    source: l.source,
    edited: l.edited,
    label: `${LAYER_LABELS[l.kind].label}: ${l.chapterId === chapter.id ? where(l) : `${chapterOf(l.chapterId)}, paragraph ${l.anchor + 1}`}`,
    value: l,
    detail: l.note ? <p className="hint">Why it was suggested: {l.note}</p> : undefined,
  }));
  const kinds = ALLOWED[target];
  const setTarget = (t: LayerTarget) => {
    if (!e) return;
    const kind = ALLOWED[t].includes(e.kind) ? e.kind : ALLOWED[t][0];
    set({ target: t, kind, ...defaults(kind, story, para, e.range), scene: t === 'scene' ? e.scene ?? 0 : undefined, trigger: t === 'scene' ? 'scene' : e.trigger });
  };
  const where = (l: NarrativeLayer) => {
    const t = l.target ?? 'paragraph';
    if (t === 'opening') return 'Chapter opening';
    if (t === 'transition') return 'Transition to the next chapter';
    if (t === 'scene') return `Scene ${(l.scene ?? 0) + 1}`;
    const at = resolveAnchor(paragraphs, l);
    if (at < 0) return 'Its passage was edited away. Pick a new paragraph or remove it.';
    return t === 'range' && l.range ? `“${l.range.quote.slice(0, 60)}” in paragraph ${at + 1}` : `Paragraph ${at + 1}: “${anchorTextOf(paragraphs[at])}…”`;
  };

  return (
    <div className="tool">
      <p className="tip">
        Click a paragraph in the preview, or select a few words in it, to attach a visual. You can also start one for the chapter opening, the transition to the next chapter, or a scene.
        Art Director suggestions appear as drafts and never show to readers until you approve them.
      </p>
      {!e && (
        <div className="row">
          <button type="button" className="btn btn--ghost btn--small" onClick={() => setEditing(fresh({ target: 'opening', kind: 'cinematic', ...defaults('cinematic', story, '') }))}>+ Chapter opening</button>
          <button type="button" className="btn btn--ghost btn--small" disabled={chapterIdx >= story.chapters.length - 1} onClick={() => setEditing(fresh({ target: 'transition', kind: 'cinematic', ...defaults('cinematic', story, ''), cinematic: 'fade-black' }))}>+ Chapter transition</button>
          {sceneCount > 1 && <button type="button" className="btn btn--ghost btn--small" onClick={() => setEditing(fresh({ target: 'scene', scene: 1, kind: 'cinematic', trigger: 'scene', ...defaults('cinematic', story, '') }))}>+ Scene effect</button>}
        </div>
      )}

      {e ? (
        <fieldset className="layer-form">
          <legend>{design.layers.some((x) => x.id === e.id) ? 'Edit layer' : 'New layer'}</legend>
          <Field label="Attached to">
            <select aria-label="Attached to" value={target} onChange={(ev) => setTarget(ev.target.value as LayerTarget)}>
              {(Object.keys(TARGETS) as LayerTarget[]).map((t) => (
                <option key={t} value={t} disabled={(t === 'range' && !e.range) || (t === 'transition' && chapterIdx >= story.chapters.length - 1) || (t === 'scene' && sceneCount < 2)}>
                  {TARGETS[t]}{t === 'range' && !e.range ? ' (select words in the preview)' : ''}
                </option>
              ))}
            </select>
          </Field>
          {(target === 'paragraph' || target === 'range') && <p className="layer-form__anchor">{target === 'range' && e.range ? `“${e.range.quote}”` : `Paragraph ${e.anchor + 1}: “${anchorTextOf(para)}…”`}</p>}
          {target === 'scene' && (
            <Field label="Scene">
              <select aria-label="Scene" value={e.scene ?? 0} onChange={(ev) => set({ scene: Number(ev.target.value) })}>
                {Array.from({ length: sceneCount }, (_, i) => <option key={i} value={i}>Scene {i + 1}</option>)}
              </select>
            </Field>
          )}
          <Field label="Effect">
            <select
              aria-label="Layer type"
              value={e.kind}
              onChange={(ev) => {
                const kind = ev.target.value as LayerKind;
                set({ kind, ...defaults(kind, story, para, e.range) });
              }}
            >
              {(['Inline visuals', 'Atmosphere', 'Story events'] as const).map((g) => {
                const opts = kinds.filter((k) => LAYER_LABELS[k].group === g);
                return opts.length ? (
                  <optgroup key={g} label={g}>
                    {opts.map((k) => <option key={k} value={k}>{LAYER_LABELS[k].label}</option>)}
                  </optgroup>
                ) : null;
              })}
            </select>
          </Field>
          <p className="hint">{LAYER_LABELS[e.kind].help}</p>
          {target !== 'opening' && target !== 'transition' && target !== 'scene' && e.kind !== 'flashback' && (
            <Field label="Trigger">
              <select aria-label="Trigger" value={e.trigger} onChange={(ev) => set({ trigger: ev.target.value as LayerTrigger })}>
                {(Object.keys(TRIGGERS) as LayerTrigger[]).map((k) => <option key={k} value={k}>{TRIGGERS[k]}</option>)}
              </select>
            </Field>
          )}

          {e.kind === 'margin' && (
            <>
              <Field label="Motif">
                <select aria-label="Margin motif" value={e.motif ?? 'eye'} onChange={(ev) => set({ motif: ev.target.value as MotifKey })}>
                  {(Object.keys(MOTIFS) as MotifKey[]).filter((k) => k !== 'none').map((k) => <option key={k} value={k}>{MOTIFS[k]}</option>)}
                </select>
              </Field>
              <Field label="Side">
                <div className="segmented" role="group" aria-label="Margin side">
                  {(['left', 'right'] as const).map((s) => <button key={s} type="button" aria-pressed={(e.side ?? 'right') === s} onClick={() => set({ side: s })}>{s}</button>)}
                </div>
              </Field>
              <label>Caption (optional)<input type="text" maxLength={80} value={e.caption ?? ''} onChange={(ev) => set({ caption: ev.target.value || undefined })} /></label>
            </>
          )}
          {e.kind === 'illustration' && (
            <>
              <Field label="Placement">
                <div className="segmented" role="group" aria-label="Placement">
                  {(['beside-left', 'beside-right', 'full'] as const).map((p) => <button key={p} type="button" aria-pressed={(e.placement ?? 'full') === p} onClick={() => set({ placement: p })}>{{ 'beside-left': 'Beside, left', 'beside-right': 'Beside, right', full: 'Full width' }[p]}</button>)}
                </div>
              </Field>
              <ImagePicker label="Illustration" value={e.image} status={status} prompt={e.prompt ?? ''} onPrompt={(p) => set({ prompt: p })} onChange={(ref) => set({ image: ref })} />
              <label>Caption (optional)<input type="text" maxLength={120} value={e.caption ?? ''} onChange={(ev) => set({ caption: ev.target.value || undefined })} /></label>
            </>
          )}
          {e.kind === 'inline' && (
            <Field label="How the words behave">
              <select aria-label="Living words effect" value={e.inlineEffect ?? 'glow'} onChange={(ev) => set({ inlineEffect: ev.target.value as InlineEffect })}>
                {(Object.keys(INLINE) as InlineEffect[]).map((k) => <option key={k} value={k}>{INLINE[k]}</option>)}
              </select>
            </Field>
          )}
          {e.kind === 'hotspot' && (
            <>
              <label>Card title<input type="text" maxLength={80} value={e.caption ?? ''} onChange={(ev) => set({ caption: ev.target.value })} /></label>
              <label>Card note (optional)<textarea rows={2} maxLength={400} value={e.text ?? ''} onChange={(ev) => set({ text: ev.target.value })} /></label>
              <ImagePicker label="Card image (optional)" value={e.image} status={status} size="1024x1024" onChange={(ref) => set({ image: ref })} />
            </>
          )}
          {e.kind === 'character' && (
            <>
              <label>Character name<input type="text" maxLength={60} value={e.name ?? ''} onChange={(ev) => set({ name: ev.target.value })} /></label>
              <label>Line under the portrait (optional)<input type="text" maxLength={120} value={e.caption ?? ''} onChange={(ev) => set({ caption: ev.target.value || undefined })} /></label>
              <Field label="Presentation">
                <div className="segmented" role="group" aria-label="Character presentation">
                  {(['beside-left', 'beside-right', 'reveal'] as const).map((p) => (
                    <button key={p} type="button" aria-pressed={(e.placement ?? 'beside-right') === p} onClick={() => set({ placement: p, side: p === 'beside-left' ? 'left' : 'right' })}>
                      {{ 'beside-left': 'Portrait left', 'beside-right': 'Portrait right', reveal: 'Dramatic reveal' }[p]}
                    </button>
                  ))}
                </div>
              </Field>
              <ImagePicker label="Character art" value={e.image} status={status} size="1024x1536" onChange={(ref) => set({ image: ref })} />
            </>
          )}
          {e.kind === 'quote' && (
            <label>
              Words to inscribe (copied from this paragraph)
              <textarea rows={3} value={e.text ?? ''} onChange={(ev) => set({ text: ev.target.value })} aria-invalid={!quoteOk} />
              {!quoteOk && <span className="form-error">These exact words aren't in the paragraph. Copy them from the text so the story isn't changed.</span>}
            </label>
          )}
          {e.kind === 'mood' && (
            <>
              <div className="preset-grid preset-grid--small">
                {(['gothic', 'celestial', 'cold-rain', 'rose-dawn', 'dreamscape', 'battlefield', 'seraph', 'dark-academia'] as PresetKey[]).map((p) => (
                  <button key={p} type="button" className="preset" style={{ backgroundImage: `linear-gradient(150deg, ${PRESETS[p].bg}, ${PRESETS[p].gradientTo})`, color: PRESETS[p].text }} onClick={() => set({ mood: pickMood(p) })}>
                    <span>{PRESET_LABELS[p]}</span>
                  </button>
                ))}
              </div>
              <div className="swatch-grid">
                {(['bg', 'gradientTo', 'text', 'accent'] as const).map((k) => (
                  <Field key={k} label={{ bg: 'Page', gradientTo: 'Gradient end', text: 'Text', accent: 'Accent' }[k]}>
                    <input type="color" aria-label={`Mood ${k}`} value={e.mood?.[k] ?? '#000000'} onChange={(ev) => set({ mood: { ...e.mood, [k]: ev.target.value } })} />
                  </Field>
                ))}
              </div>
              <Field label="Particles">
                <select
                  aria-label="Mood effect"
                  value={e.mood?.effect ?? 'none'}
                  onChange={(ev) => {
                    const effect = ev.target.value as EffectKey;
                    set({ mood: { ...e.mood, effect, ...(effect === 'custom' ? { customFx: e.mood?.customFx ?? defaultCustomFx(), effectIntensity: 1 } : {}) } });
                  }}
                >
                  {(Object.keys(EFFECTS) as EffectKey[]).map((k) => <option key={k} value={k}>{EFFECTS[k]}</option>)}
                </select>
              </Field>
              {e.mood?.effect === 'custom' && (
                <EffectMaker
                  storyKey={story.id}
                  value={e.mood.customFx}
                  backdrop={e.mood.bg ?? '#14111a'}
                  onChange={(fx) => set({ mood: { ...e.mood, customFx: fx, effectColor: fx.colors[0], effectIntensity: 1 } })}
                  status={status}
                />
              )}
              <Field label="Lasts">
                <select
                  aria-label="Mood lasts"
                  value={e.endAnchorText !== undefined || e.endAnchor !== undefined ? 'until' : 'scene'}
                  onChange={(ev) =>
                    ev.target.value === 'scene'
                      ? set({ endAnchor: undefined, endAnchorText: undefined })
                      : set({ endAnchor: e.anchor, endAnchorText: anchorTextOf(paragraphs[e.anchor] ?? '') })
                  }
                >
                  <option value="scene">To the end of the scene</option>
                  <option value="until">Until a paragraph I choose</option>
                </select>
              </Field>
              {(e.endAnchorText !== undefined || e.endAnchor !== undefined) && (
                <>
                  <p className="hint" role="status">
                    Runs from paragraph {e.anchor + 1} to paragraph {Math.max(e.anchor, e.endAnchor ?? e.anchor) + 1}, then the earlier look returns.
                  </p>
                  <button type="button" className={`btn btn--ghost btn--small${endPick ? ' is-on' : ''}`} aria-pressed={endPick} onClick={() => setEndPick(!endPick)}>
                    {endPick ? 'Now click the last paragraph' : 'Choose the last paragraph'}
                  </button>
                </>
              )}
              <Field label={`Desaturate ${Math.round((e.mood?.desaturate ?? 0) * 100)}%`}>
                <input type="range" aria-label="Mood desaturation" min={0} max={1} step={0.05} value={e.mood?.desaturate ?? 0} onChange={(ev) => set({ mood: { ...e.mood, desaturate: Number(ev.target.value) } })} />
              </Field>
            </>
          )}
          {e.kind === 'light' && (
            <Field label="Light">
              <select aria-label="Lighting" value={e.light ?? 'candle'} onChange={(ev) => set({ light: ev.target.value as LightKind })}>
                {(Object.keys(LIGHT) as LightKind[]).map((k) => <option key={k} value={k}>{LIGHT[k]}</option>)}
              </select>
            </Field>
          )}
          {e.kind === 'overlay' && (
            <>
              <Field label="Overlay">
                <select aria-label="Overlay" value={e.overlay ?? 'vignette'} onChange={(ev) => set({ overlay: ev.target.value as OverlayKind })}>
                  {(Object.keys(OVERLAY) as OverlayKind[]).map((k) => <option key={k} value={k}>{OVERLAY[k]}</option>)}
                </select>
              </Field>
              {e.overlay === 'wash' && <Field label="Wash color"><input type="color" aria-label="Wash color" value={e.color ?? '#3a1a10'} onChange={(ev) => set({ color: ev.target.value })} /></Field>}
            </>
          )}
          {e.kind === 'parallax' && <ImagePicker label="Backdrop image" value={e.image} status={status} size="1024x1536" onChange={(ref) => set({ image: ref })} />}
          {(e.kind === 'light' || e.kind === 'overlay' || e.kind === 'parallax') && (
            <Field label={`Strength ${Math.round((e.intensity ?? 0.5) * 100)}%`}>
              <input type="range" aria-label="Strength" min={0.1} max={1} step={0.05} value={e.intensity ?? 0.5} onChange={(ev) => set({ intensity: Number(ev.target.value) })} />
            </Field>
          )}
          {e.kind === 'audio' && (
            <Field label="Sound">
              <select aria-label="Layer sound" value={e.sound ?? 'drone'} onChange={(ev) => set({ sound: ev.target.value as AmbienceKey })}>
                {(Object.keys(AMBIENCES) as AmbienceKey[]).map((k) => <option key={k} value={k}>{AMBIENCES[k]}</option>)}
              </select>
            </Field>
          )}
          {e.kind === 'cinematic' && (
            <>
              <Field label="Style">
                <select aria-label="Cinematic style" value={e.cinematic ?? 'letterbox'} onChange={(ev) => set({ cinematic: ev.target.value as CinematicKind })}>
                  {(Object.keys(CINE) as CinematicKind[]).map((k) => <option key={k} value={k}>{CINE[k]}</option>)}
                </select>
              </Field>
              <label>Title text (optional)<input type="text" maxLength={100} value={e.text ?? ''} onChange={(ev) => set({ text: ev.target.value })} placeholder={target === 'transition' ? 'Defaults to the next chapter title' : 'e.g. Three years earlier'} /></label>
            </>
          )}
          {e.kind === 'flashback' && (
            <>
              <Field label="Memory style">
                <select aria-label="Flashback style" value={e.flashback ?? 'sepia'} onChange={(ev) => set({ flashback: ev.target.value as FlashbackKind })}>
                  {(Object.keys(FLASH) as FlashbackKind[]).map((k) => <option key={k} value={k}>{FLASH[k]}</option>)}
                </select>
              </Field>
              <p className="hint">Runs from paragraph {e.anchor + 1} to paragraph {Math.max(e.anchor, e.endAnchor ?? e.anchor) + 1}.</p>
              <button type="button" className={`btn btn--ghost btn--small${endPick ? ' is-on' : ''}`} aria-pressed={endPick} onClick={() => setEndPick(!endPick)}>
                {endPick ? 'Now click the last paragraph of the memory' : 'Choose where the memory ends'}
              </button>
            </>
          )}
          {e.kind === 'interruption' && (
            <>
              <Field label="Interruption">
                <select aria-label="Interruption" value={e.interruption ?? 'flash'} onChange={(ev) => set({ interruption: ev.target.value as InterruptionKind })}>
                  {(Object.keys(INTERRUPT) as InterruptionKind[]).map((k) => <option key={k} value={k}>{INTERRUPT[k]}</option>)}
                </select>
              </Field>
              <p className="hint">Plays once. Flashes are single and soft, and nothing plays for readers who turn off effects or ask for reduced motion.</p>
            </>
          )}
          {e.note && <p className="hint">Why it was suggested: {e.note}</p>}
          <div className="row">
            <button type="button" className="btn btn--small" disabled={!quoteOk} onClick={() => save({ ...e, approved: true, text: e.text?.trim() || undefined })}>{e.approved ? 'Save layer' : 'Approve and save'}</button>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => { setEditing(null); setEndPick(false); onPick(undefined); }}>Cancel</button>
          </div>
        </fieldset>
      ) : (
        <p className="hint">Nothing selected.</p>
      )}

      <SuggestionReview
        title={`Suggested moments (${allDrafts.length})`}
        items={reviewItems()}
        onAccept={(list) => {
          const ids = new Set(list.map((i) => i.id));
          update((d) => ({ ...d, layers: d.layers.map((x) => (ids.has(x.id) ? { ...x, approved: true } : x)) }));
        }}
        onReject={(ids) => update((d) => ({ ...d, layers: d.layers.filter((x) => !ids.includes(x.id) || x.approved) }))}
        onEdit={(it) => {
          const i = story.chapters.findIndex((c) => c.id === it.value.chapterId);
          if (i >= 0 && i !== chapterIdx) onChapter?.(i);
          setEditing(it.value);
        }}
        previewOf={(list) => {
          const ids = new Set(list.map((i) => i.id));
          // Show only the previewed suggestions as if accepted; other drafts stay as dashed markers.
          return { design: { ...design, layers: design.layers.map((x) => (ids.has(x.id) ? { ...x, approved: true } : x)) } };
        }}
      />
      {drafts.length === 0 && allDrafts.length > 0 && <p className="hint">The suggestions above are in other chapters.</p>}

      <fieldset>
        <legend>Layers in this chapter ({layers.length - drafts.length})</legend>
        {layers.length - drafts.length === 0 ? <p className="muted">None yet.</p> : (
          <ul className="layer-list">
            {layers.filter((l) => l.approved).map((l) => <LayerRow key={l.id} l={l} where={where(l)} onEdit={() => setEditing(l)} onRemove={() => remove(l.id)} />)}
          </ul>
        )}
      </fieldset>
    </div>
  );
}

function LayerRow({ l, where, onEdit, onApprove, onRemove }: { l: NarrativeLayer; where: string; onEdit: () => void; onApprove?: () => void; onRemove: () => void }) {
  return (
    <li className={`layer-row${l.approved ? '' : ' is-draft'}`}>
      <div>
        <strong>{LAYER_LABELS[l.kind].label}</strong> <OriginBadge source={l.source} edited={l.edited} />
        <p className="hint">{where} · {(l.target === 'opening' || l.target === 'transition') ? 'plays automatically' : TRIGGERS[l.trigger].toLowerCase()}</p>
        {l.note && <p className="hint">{l.note}</p>}
      </div>
      <div className="row">
        {onApprove && <button type="button" className="btn btn--small" onClick={onApprove}>Approve</button>}
        <button type="button" className="btn btn--ghost btn--small" onClick={onEdit}>Edit</button>
        <button type="button" className="link-btn link-btn--danger" onClick={onRemove}>{l.approved ? 'Delete' : 'Reject'}</button>
      </div>
    </li>
  );
}

function pickMood(p: PresetKey) {
  const x = PRESETS[p];
  return { bg: x.bg, gradientTo: x.gradientTo, text: x.text, accent: x.accent, effect: x.effect, effectColor: x.effectColor, effectIntensity: x.effectIntensity, desaturate: x.desaturate };
}
