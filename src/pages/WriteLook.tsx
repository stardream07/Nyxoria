import { useMemo, useState } from 'react';
import { aiIdentity, aiMoments, useAiStatus, type AiStatus } from '../ai/director';
import { rulesIdentity } from '../ai/rules';
import { ThemeEditor } from '../atelier/DirectorTool';
import { EffectMaker } from '../atelier/EffectMaker';
import { Field } from '../atelier/shared';
import { OriginBadge, PreviewProvider, SuggestionReview, type LookPreview, type ReviewItem } from '../atelier/SuggestionReview';
import { ChapterView } from '../components/ChapterView';
import { normalizeCustomFx } from '../customFx';
import { LAYER_LABELS, defaultDesign, type NarrativeLayer } from '../design';
import { baseAppearance, useApp } from '../store';
import { notify } from '../storage';
import { parseChapter } from '../text';
import { EFFECTS, PRESETS, PRESET_LABELS, defaultTheme, normalizeTheme } from '../themes';
import type { CustomEffect, PresetKey, Story, StoryAppearance, ThemeSettings } from '../types';

/**
 * Write, step 5: "Bring it to life". Four ways, all optional:
 * an AI preview (only suggestions until accepted), a starter set, making it yourself, or deciding later.
 * The choice lives in the draft (kindly.draft.v1) and is applied when the story is saved.
 */

export type LookMode = 'ai' | 'starter' | 'self' | 'later';
export type LookValue = { kind: 'theme'; theme: Partial<ThemeSettings> } | { kind: 'layer'; layer: NarrativeLayer };
/** Stored suggestions (no React nodes, so they survive in localStorage). */
export type LookItem = Omit<ReviewItem<LookValue>, 'detail'>;

export interface DraftLook {
  mode: LookMode;
  brief: string;
  pending: LookItem[];
  accepted: LookItem[];
  starter?: PresetKey;
  self?: { bg: string; text: string; accent: string; fx: CustomEffect | null };
}

export const emptyLook = (): DraftLook => ({ mode: 'later', brief: '', pending: [], accepted: [] });
export function normalizeLook(v: unknown): DraftLook {
  const o = v && typeof v === 'object' ? (v as Partial<DraftLook>) : {};
  const mode: LookMode = o.mode && ['ai', 'starter', 'self', 'later'].includes(o.mode) ? o.mode : 'later';
  const items = (x: unknown) => (Array.isArray(x) ? (x as LookItem[]).filter((i) => i && i.id && i.value && (i.value.kind === 'theme' || i.value.kind === 'layer')) : []);
  return {
    mode,
    brief: typeof o.brief === 'string' ? o.brief.slice(0, 2000) : '',
    pending: items(o.pending),
    accepted: items(o.accepted),
    starter: o.starter && o.starter in PRESETS ? o.starter : undefined,
    self: o.self ? { bg: o.self.bg ?? '#1b1722', text: o.self.text ?? '#efe6d6', accent: o.self.accent ?? '#d8b36a', fx: o.self.fx ? normalizeCustomFx(o.self.fx) : null } : undefined,
  };
}

/** Step 5 errors: suggestions must be decided before saving, so nothing is applied without permission. */
export function validateLook(l: DraftLook): string[] {
  if (l.mode === 'ai' && l.pending.length) return [`Accept or reject each suggestion (${l.pending.length} waiting), or choose "Decide later".`];
  return [];
}

/** The theme and layers a look adds, applied to a copy of an appearance. */
export function lookOnto(a: StoryAppearance, l: DraftLook, extra: LookItem[] = []): { appearance: StoryAppearance; layers: NarrativeLayer[] } {
  let theme = a.theme;
  const layers: NarrativeLayer[] = [];
  if (l.mode === 'starter' && l.starter) theme = normalizeTheme({ ...theme, ...PRESETS[l.starter], preset: l.starter });
  if (l.mode === 'self' && l.self) {
    const fx = l.self.fx;
    theme = normalizeTheme({
      ...theme,
      preset: 'custom',
      bg: l.self.bg,
      gradientTo: l.self.bg,
      panel: l.self.bg,
      text: l.self.text,
      accent: l.self.accent,
      background: 'solid',
      effect: fx ? 'custom' : 'none',
      customFx: fx ?? undefined,
      effectColor: fx?.colors[0] ?? theme.effectColor,
      effectIntensity: fx ? 1 : theme.effectIntensity,
    });
  }
  if (l.mode === 'ai')
    for (const it of [...l.accepted, ...extra]) {
      if (it.value.kind === 'theme') theme = normalizeTheme({ ...theme, ...it.value.theme, preset: 'custom' });
      else layers.push({ ...it.value.layer, approved: true, edited: it.edited || it.value.layer.edited });
    }
  return { appearance: { ...a, theme }, layers };
}

/** Writes the chosen look onto a saved story. Effects saved in the maker under `fromKey` move with it. */
export function useApplyLook() {
  const { setAppearance, updateDesign, getDesign } = useApp();
  return (storyId: string, l: DraftLook, fromKey: string) => {
    if (l.mode === 'later') return;
    setAppearance((all) => ({ ...all, [storyId]: lookOnto(baseAppearance(all, storyId), l).appearance }));
    const moved = fromKey !== storyId ? getDesign(fromKey).effects : [];
    const layers = lookOnto({ theme: defaultTheme(), chapters: {}, scenes: {} }, l).layers;
    if (layers.length || moved.length)
      updateDesign(storyId, (d) => ({
        ...d,
        layers: [...d.layers.filter((x) => !layers.some((y) => y.id === x.id)), ...layers],
        effects: [...d.effects, ...moved.filter((m) => !d.effects.some((e) => e.id === m.id))],
      }));
    if (moved.length) updateDesign(fromKey, (d) => ({ ...d, effects: [] }));
  };
}

const MODES: { key: LookMode; title: string; line: string }[] = [
  { key: 'ai', title: 'Let the AI suggest', line: 'It reads your story and proposes a palette and effects. You preview each one and choose.' },
  { key: 'starter', title: 'Starter set', line: 'Pick a ready-made atmosphere. Everything stays editable in the Atelier.' },
  { key: 'self', title: 'Make it yourself', line: 'Choose colours and build your own effect, draw it or describe it.' },
  { key: 'later', title: 'Decide later', line: 'Publish plainly now. You can dress it in the Atelier any time.' },
];

function aiReason(s: AiStatus | null): string | null {
  if (!s) return 'Checking for an AI service…';
  if (s.text) return null;
  return s.reachable ? 'No AI service is configured on this server, so this option is off.' : 'The AI server is not running here (static hosting), so this option is off.';
}

const label = (v: LookValue, chapterTitle: (id: string) => string) =>
  v.kind === 'theme' ? 'Palette, type and effect' : `${LAYER_LABELS[v.layer.kind].label}: ${chapterTitle(v.layer.chapterId)}, paragraph ${v.layer.anchor + 1}`;

export function LookStep({ look, setLook, story, storyKey }: { look: DraftLook; setLook: (fn: (l: DraftLook) => DraftLook) => void; story: Story; storyKey: string }) {
  const status = useAiStatus();
  const { prefs } = useApp();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<LookPreview | null>(null);
  const reason = aiReason(status);
  const suggested = useMemo(() => {
    const p = rulesIdentity(story, '').theme.preset;
    return p && p !== 'custom' ? p : undefined;
    // Only the tags and text matter here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story.tags.join(), story.fandoms.join(), story.summary, story.chapters.map((c) => c.body.length).join()]);
  const chapterTitle = (id: string) => {
    const i = story.chapters.findIndex((c) => c.id === id);
    return story.chapters[i]?.title || `Chapter ${i + 1}`;
  };
  const set = (p: Partial<DraftLook>) => setLook((l) => ({ ...l, ...p }));

  const suggest = async () => {
    setBusy(true);
    try {
      const [id, moments] = await Promise.all([aiIdentity(story, look.brief), aiMoments(story, look.brief)]);
      const items: LookItem[] = [
        { id: id.id, source: 'ai', label: 'Palette, type and effect', value: { kind: 'theme', theme: id.theme } },
        ...moments.map((m) => ({ id: m.id, source: 'ai' as const, label: label({ kind: 'layer', layer: m }, chapterTitle), value: { kind: 'layer' as const, layer: m } })),
      ];
      set({ pending: items });
    } catch (e) {
      notify(e instanceof Error ? e.message : 'The AI service did not answer.', 'error');
    }
    setBusy(false);
  };

  // The preview: chapter 1 with the accepted look, plus whatever is being previewed.
  const base: StoryAppearance = { theme: defaultTheme(), chapters: {}, scenes: {} };
  const shown = preview?.appearance ? { appearance: preview.appearance, layers: preview.design?.layers ?? [] } : lookOnto(base, look);
  const first = story.chapters[0];
  const blocks = first?.body.trim() ? parseChapter(first.body, story.format).blocks : [];

  return (
    <PreviewProvider value={{ preview, setPreview }}>
      <div className="look-step">
        <fieldset className="look-modes">
          <legend>How should it come to life?</legend>
          {MODES.map((m) => {
            const off = m.key === 'ai' && !!reason;
            return (
              <label key={m.key} className={`look-mode${look.mode === m.key ? ' is-on' : ''}${off ? ' is-off' : ''}`}>
                <input type="radio" name="look-mode" value={m.key} checked={look.mode === m.key} disabled={off} onChange={() => set({ mode: m.key })} />
                <span className="look-mode__title">{m.title}</span>
                <span className="look-mode__line">{m.line}</span>
                {off && <span className="look-mode__why">{reason}</span>}
              </label>
            );
          })}
        </fieldset>

        {look.mode === 'ai' && (
          <section className="look-panel" aria-label="AI suggestions">
            <label>
              What should it feel like? (optional)
              <textarea rows={3} maxLength={2000} value={look.brief} onChange={(e) => set({ brief: e.target.value })} placeholder="e.g. gentle at first, then quietly eerie" />
            </label>
            <button type="button" className="btn btn--ghost" onClick={suggest} disabled={busy || !status?.text}>{busy ? 'Reading your story…' : look.pending.length ? 'Suggest again' : 'Suggest effects'}</button>
            <SuggestionReview<LookValue>
              title="AI suggestions"
              items={look.pending.map((i) => ({ ...i, detail: i.value.kind === 'layer' && i.value.layer.note ? <p className="hint">{i.value.layer.note}</p> : undefined }))}
              onAccept={(list) => setLook((l) => ({ ...l, pending: l.pending.filter((p) => !list.some((x) => x.id === p.id)), accepted: [...l.accepted, ...list.map(({ detail: _d, ...x }) => x)] }))}
              onReject={(ids) => setLook((l) => ({ ...l, pending: l.pending.filter((p) => !ids.includes(p.id)) }))}
              onUpdate={(id, value) => setLook((l) => ({ ...l, pending: l.pending.map((p) => (p.id === id ? { ...p, value, edited: true } : p)) }))}
              renderEdit={(v, setV) =>
                v.kind === 'theme' ? (
                  <ThemeEditor theme={v.theme} set={(theme) => setV({ kind: 'theme', theme })} />
                ) : (
                  <Field label="Shows">
                    <select aria-label="When it shows" value={v.layer.trigger} onChange={(e) => setV({ kind: 'layer', layer: { ...v.layer, trigger: e.target.value as NarrativeLayer['trigger'] } })}>
                      <option value="visible">When it scrolls into view</option>
                      <option value="reach">When the reader reaches it</option>
                      <option value="click">When the reader taps it</option>
                    </select>
                  </Field>
                )
              }
              previewOf={(list) => {
                const r = lookOnto(base, look, list);
                return { appearance: r.appearance, design: { ...defaultDesign(), layers: r.layers } };
              }}
            />
            {look.accepted.length > 0 && (
              <section className="look-accepted" aria-label="Accepted">
                <h3>Accepted ({look.accepted.length})</h3>
                <ul>
                  {look.accepted.map((it) => (
                    <li key={it.id}>
                      <OriginBadge source={it.source} edited={it.edited} /> {it.label}
                      <button type="button" className="link-btn" onClick={() => setLook((l) => ({ ...l, accepted: l.accepted.filter((x) => x.id !== it.id), pending: [...l.pending, it] }))} aria-label={`Undo accepting ${it.label}`}>Undo</button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </section>
        )}

        {look.mode === 'starter' && (
          <section className="look-panel" aria-label="Starter sets">
            <div className="preset-grid" role="group" aria-label="Starter sets">
              {(Object.keys(PRESETS) as PresetKey[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`preset${look.starter === p ? ' is-on' : ''}`}
                  aria-pressed={look.starter === p}
                  onClick={() => set({ starter: p })}
                  style={{ backgroundImage: `linear-gradient(150deg, ${PRESETS[p].bg}, ${PRESETS[p].gradientTo})`, color: PRESETS[p].text }}
                >
                  <span>{PRESET_LABELS[p]}</span>
                  <small style={{ color: PRESETS[p].accent }}>{EFFECTS[PRESETS[p].effect]}</small>
                  {suggested === p && <small className="preset__hint">Matches your tags (rule-based)</small>}
                </button>
              ))}
            </div>
          </section>
        )}

        {look.mode === 'self' && (
          <section className="look-panel" aria-label="Make it yourself">
            <div className="swatch-grid">
              {(['bg', 'text', 'accent'] as const).map((k) => (
                <Field key={k} label={{ bg: 'Page', text: 'Text', accent: 'Accent' }[k]}>
                  <input type="color" aria-label={`Your ${{ bg: 'page', text: 'text', accent: 'accent' }[k]} colour`} value={(look.self ?? normalizeLook({ self: {} }).self!)[k]} onChange={(e) => set({ self: { ...(look.self ?? normalizeLook({ self: {} }).self!), [k]: e.target.value } })} />
                </Field>
              ))}
            </div>
            <label className="toggle">
              <input type="checkbox" checked={!!look.self?.fx} onChange={(e) => set({ self: { ...(look.self ?? normalizeLook({ self: {} }).self!), fx: e.target.checked ? normalizeCustomFx({}) : null } })} />
              <span>Add an animated effect</span>
            </label>
            {look.self?.fx && (
              <EffectMaker storyKey={storyKey} value={look.self.fx} backdrop={look.self.bg} status={status} onChange={(fx) => set({ self: { ...look.self!, fx } })} />
            )}
          </section>
        )}

        {look.mode === 'later' && <p className="tip">Nothing is added. Open the Atelier from your story page whenever you like.</p>}

        {look.mode !== 'later' && (
          <section className="look-preview" aria-label="Preview of chapter 1">
            <h3>Preview {preview ? `(with ${preview.label})` : ''}</h3>
            {blocks.length ? (
              <div className="look-preview__frame">
                <ChapterView
                  contained
                  blocks={blocks}
                  sceneThemes={[shown.appearance.theme]}
                  layers={shown.layers.filter((l) => l.chapterId === first.id)}
                  design={defaultDesign()}
                  prefs={{ ...prefs, mode: 'immersive', ownColors: false, storyEffects: true, layers: true, interactive: true }}
                  title={first.title || story.title || 'Chapter 1'}
                />
              </div>
            ) : (
              <p className="hint">Write chapter 1 to see a preview.</p>
            )}
          </section>
        )}
      </div>
    </PreviewProvider>
  );
}

/** Key for effects saved in the maker before the story has an id. */
export const DRAFT_KEY = 'draft';
