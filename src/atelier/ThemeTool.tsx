import type { AiStatus } from '../ai/director';
import { defaultCustomFx } from '../customFx';
import { baseAppearance, sceneKey, useApp } from '../store';
import { EffectMaker } from './EffectMaker';
import { DIVIDERS, EFFECTS, FONTS, PRESETS, PRESET_LABELS, pickScene, themeContrast } from '../themes';
import type { BackgroundKey, DividerKey, EffectKey, FontKey, PresetKey, StoryAppearance, ThemeSettings } from '../types';
import { Field, ImagePicker } from './shared';

export type Scope = { kind: 'story' } | { kind: 'chapter'; chapterId: string } | { kind: 'scene'; chapterId: string; scene: number };

export function parseScope(v: string): Scope {
  const [kind, id, n] = v.split('|');
  if (kind === 'ch' && id) return { kind: 'chapter', chapterId: id };
  if (kind === 'sc' && id) return { kind: 'scene', chapterId: id, scene: Number(n) || 0 };
  return { kind: 'story' };
}

/** Font pairings that read well together. */
const PAIRS: { label: string; heading: FontKey; body: FontKey }[] = [
  { label: 'Cathedral', heading: 'cinzel', body: 'garamond' },
  { label: 'Seraph', heading: 'cormorant', body: 'spectral' },
  { label: 'Old print', heading: 'fell', body: 'spectral' },
  { label: 'Gothic', heading: 'blackletter', body: 'garamond' },
  { label: 'Love letter', heading: 'script', body: 'cormorant' },
  { label: 'Plain', heading: 'serif', body: 'sans' },
];

export function useThemeEditing(storyKey: string, scope: Scope) {
  const { getAppearance, setAppearance } = useApp();
  const a = getAppearance(storyKey);
  const chOver: Partial<ThemeSettings> = scope.kind !== 'story' ? (a.chapters[scope.chapterId] ?? {}) : {};
  const scOver: Partial<ThemeSettings> = scope.kind === 'scene' ? (a.scenes[sceneKey(scope.chapterId, scope.scene)] ?? {}) : {};
  const editing: ThemeSettings =
    scope.kind === 'story' ? a.theme : scope.kind === 'chapter' ? { ...a.theme, ...chOver } : { ...a.theme, ...chOver, ...pickScene(scOver) };
  const overrides = scope.kind === 'chapter' ? chOver : scope.kind === 'scene' ? scOver : {};
  const commit = (fn: (x: StoryAppearance) => StoryAppearance) => setAppearance((all) => ({ ...all, [storyKey]: fn(baseAppearance(all, storyKey)) }));

  const update = (patch: Partial<ThemeSettings>) => {
    const p: Partial<ThemeSettings> = { preset: 'custom', ...patch };
    commit((x) => {
      if (scope.kind === 'story') return { ...x, theme: { ...x.theme, ...p } };
      if (scope.kind === 'chapter') return { ...x, chapters: { ...x.chapters, [scope.chapterId]: { ...(x.chapters[scope.chapterId] ?? {}), ...p } } };
      const k = sceneKey(scope.chapterId, scope.scene);
      return { ...x, scenes: { ...x.scenes, [k]: { ...(x.scenes[k] ?? {}), ...pickScene(p) } } };
    });
  };
  const bucketKey = () => (scope.kind === 'chapter' ? (['chapters', scope.chapterId] as const) : scope.kind === 'scene' ? (['scenes', sceneKey(scope.chapterId, scope.scene)] as const) : null);
  const reset = (field: keyof ThemeSettings) => {
    const bk = bucketKey();
    if (!bk) return;
    commit((x) => {
      const [bucket, k] = bk;
      const { [field]: _gone, ...rest } = x[bucket][k] ?? {};
      void _gone;
      const next = { ...x[bucket] };
      if (Object.keys(rest).length === 0) delete next[k];
      else next[k] = rest;
      return { ...x, [bucket]: next };
    });
  };
  const clearScope = () => {
    const bk = bucketKey();
    if (!bk) return;
    commit((x) => {
      const [bucket, k] = bk;
      const next = { ...x[bucket] };
      delete next[k];
      return { ...x, [bucket]: next };
    });
  };
  return { appearance: a, editing, overrides, update, reset, clearScope, isOver: (k: keyof ThemeSettings) => scope.kind !== 'story' && k in overrides };
}

export function ThemeTool({ storyKey, scope, status }: { storyKey: string; scope: Scope; status: AiStatus | null }) {
  const { editing, update, reset, isOver } = useThemeEditing(storyKey, scope);
  const scene = scope.kind === 'scene';
  const ratio = themeContrast(editing);
  const color = (k: 'bg' | 'gradientTo' | 'text' | 'accent' | 'panel' | 'effectColor', label: string) => (
    <Field key={k} label={label} overridden={isOver(k)} onReset={() => reset(k)}>
      <input type="color" aria-label={label} value={editing[k]} onChange={(e) => update({ [k]: e.target.value })} />
    </Field>
  );

  return (
    <div className="tool">
      <fieldset>
        <legend>Presets</legend>
        <div className="preset-grid">
          {(Object.keys(PRESETS) as PresetKey[]).map((p) => (
            <button
              key={p}
              type="button"
              className={`preset${editing.preset === p ? ' is-on' : ''}`}
              aria-pressed={editing.preset === p}
              onClick={() => update({ ...PRESETS[p], preset: p })}
              style={{ backgroundImage: `linear-gradient(150deg, ${PRESETS[p].bg}, ${PRESETS[p].gradientTo})`, color: PRESETS[p].text }}
            >
              <span>{PRESET_LABELS[p]}</span>
              <small style={{ color: PRESETS[p].accent }}>{EFFECTS[PRESETS[p].effect]}</small>
            </button>
          ))}
        </div>
        <p className="hint">{scene ? 'In a scene, presets change colors, background and effect only.' : 'Presets set colors, fonts, background, divider and effect.'}</p>
      </fieldset>

      <fieldset>
        <legend>Palette</legend>
        <div className="swatch-grid">
          {color('bg', 'Page')}
          {color('gradientTo', 'Gradient end')}
          {color('text', 'Text')}
          {color('accent', 'Accent')}
          {color('panel', 'Panels')}
        </div>
        <p className={`contrast ${ratio >= 4.5 ? 'contrast--ok' : 'contrast--low'}`} role="status">
          Text contrast {ratio.toFixed(1)}:1 {ratio >= 4.5 ? '(readable)' : '(low: 4.5:1 or more is recommended)'}
        </p>
        <Field label="Background" overridden={isOver('background')} onReset={() => reset('background')}>
          <select aria-label="Background style" value={editing.background} onChange={(e) => update({ background: e.target.value as BackgroundKey })}>
            <option value="solid">Solid color</option>
            <option value="gradient">Gradient</option>
            <option value="image" disabled={!editing.bgImage}>Image{editing.bgImage ? '' : ' (choose one below)'}</option>
          </select>
        </Field>
        <ImagePicker
          label="Background image"
          value={editing.bgImage}
          status={status}
          onChange={(ref) => update(ref ? { bgImage: ref, background: 'image' } : { bgImage: null, background: 'gradient' })}
        />
        {editing.background === 'image' && editing.bgImage && (
          <Field label={`Image dimming ${Math.round(editing.bgDim * 100)}%`} overridden={isOver('bgDim')} onReset={() => reset('bgDim')}>
            <input type="range" aria-label="Image dimming" min={0} max={0.9} step={0.05} value={editing.bgDim} onChange={(e) => update({ bgDim: Number(e.target.value) })} />
          </Field>
        )}
        <Field label={`Desaturate backdrop ${Math.round(editing.desaturate * 100)}%`} overridden={isOver('desaturate')} onReset={() => reset('desaturate')}>
          <input type="range" aria-label="Desaturate backdrop" min={0} max={1} step={0.05} value={editing.desaturate} onChange={(e) => update({ desaturate: Number(e.target.value) })} />
        </Field>
      </fieldset>

      <fieldset>
        <legend>Atmosphere</legend>
        <Field label="Animated effect" overridden={isOver('effect')} onReset={() => reset('effect')}>
          <select
            aria-label="Animated effect"
            value={editing.effect}
            onChange={(e) => {
              const effect = e.target.value as EffectKey;
              update(effect === 'custom' ? { effect, customFx: editing.customFx ?? defaultCustomFx() } : { effect });
            }}
          >
            {(Object.keys(EFFECTS) as EffectKey[]).map((k) => <option key={k} value={k}>{EFFECTS[k]}</option>)}
          </select>
        </Field>
        {editing.effect !== 'none' && editing.effect !== 'custom' && (
          <>
            <Field label={`Amount ${Math.round(editing.effectIntensity * 100)}%`} overridden={isOver('effectIntensity')} onReset={() => reset('effectIntensity')}>
              <input type="range" aria-label="Effect amount" min={0.2} max={1} step={0.1} value={editing.effectIntensity} onChange={(e) => update({ effectIntensity: Number(e.target.value) })} />
            </Field>
            {color('effectColor', 'Effect color')}
          </>
        )}
        {editing.effect === 'custom' && (
          <EffectMaker
            storyKey={storyKey}
            value={editing.customFx}
            backdrop={editing.bg}
            onChange={(fx) => update({ customFx: fx, effectColor: fx.colors[0], effectIntensity: 1 })}
            status={status}
          />
        )}
      </fieldset>

      <fieldset disabled={scene}>
        <legend>Typography, artwork and dividers</legend>
        {scene && <p className="hint">Set per chapter, so text never shifts while someone reads.</p>}
        <div className="pair-grid" role="group" aria-label="Font pairings">
          {PAIRS.map((p) => (
            <button
              key={p.label}
              type="button"
              className={`pair${editing.headingFont === p.heading && editing.bodyFont === p.body ? ' is-on' : ''}`}
              onClick={() => update({ headingFont: p.heading, bodyFont: p.body })}
            >
              <span style={{ fontFamily: FONTS[p.heading].stack }}>{p.label}</span>
              <small style={{ fontFamily: FONTS[p.body].stack }}>The lantern flame bent toward it.</small>
            </button>
          ))}
        </div>
        <Field label="Heading font" overridden={isOver('headingFont')} onReset={() => reset('headingFont')}>
          <select aria-label="Heading font" value={editing.headingFont} onChange={(e) => update({ headingFont: e.target.value as FontKey })}>
            {(Object.keys(FONTS) as FontKey[]).map((f) => <option key={f} value={f}>{FONTS[f].label}</option>)}
          </select>
        </Field>
        <Field label="Body font" overridden={isOver('bodyFont')} onReset={() => reset('bodyFont')}>
          <select aria-label="Body font" value={editing.bodyFont} onChange={(e) => update({ bodyFont: e.target.value as FontKey })}>
            {(Object.keys(FONTS) as FontKey[]).map((f) => <option key={f} value={f}>{FONTS[f].label}</option>)}
          </select>
        </Field>
        <Field label="Divider" overridden={isOver('divider')} onReset={() => reset('divider')}>
          <select aria-label="Divider" value={editing.divider} onChange={(e) => update({ divider: e.target.value as DividerKey })}>
            {(Object.keys(DIVIDERS) as (keyof typeof DIVIDERS)[]).map((d) => <option key={d} value={d}>{DIVIDERS[d].label}</option>)}
            <option value="custom">Custom symbols</option>
          </select>
        </Field>
        {editing.divider === 'custom' && (
          <Field label="Custom divider" overridden={isOver('customDivider')} onReset={() => reset('customDivider')}>
            <input type="text" aria-label="Custom divider symbols" maxLength={12} value={editing.customDivider} onChange={(e) => update({ customDivider: e.target.value })} />
          </Field>
        )}
        <label className="toggle">
          <input type="checkbox" checked={editing.reveal} onChange={(e) => update({ reveal: e.target.checked })} />
          <span>Fade paragraphs in as readers scroll</span>
        </label>
        {!scene && (
          <ImagePicker label="Chapter header artwork" value={editing.artwork} status={status} onChange={(ref) => update({ artwork: ref })} />
        )}
      </fieldset>
    </div>
  );
}
