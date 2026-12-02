import { useState, type ChangeEvent, type ReactNode } from 'react';
import { dataUrlToBlob, putAsset, useAsset } from '../assets';
import { EffectCanvas, useReducedMotion } from '../components/Effects';
import { FX_MOTIONS, FX_SHAPES, FX_STARTERS, normalizeCustomFx, type SavedEffect } from '../customFx';
import { uid } from '../design';
import { prepareImage } from '../images';
import { notify } from '../storage';
import { useApp } from '../store';
import type { CustomEffect, FxMotion, FxShape } from '../types';
import { Field } from './shared';

/** Largest edge of an uploaded particle picture. Sprites are drawn small, so this keeps storage light. */
export const SPRITE_EDGE = 256;

function Range({ label, value, min, max, step, onChange, show }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show: (v: number) => string }) {
  return (
    <Field label={`${label}: ${show(value)}`}>
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </Field>
  );
}

/** A picture of the sprite, so the writer can see what was uploaded or drawn. */
function SpriteThumb({ value }: { value: string }) {
  const url = useAsset(value);
  return url ? <img className="fx-maker__sprite" src={url} alt="Your particle picture" /> : null;
}

/**
 * The Effect maker: shape, motion, speed, size, amount, colours, glow, spin and wind,
 * with a live preview. Works on a copy; every change is passed up at once so the Atelier preview follows.
 * Writers can save an effect by name and reuse it in other chapters, scenes and mood shifts.
 */
export function EffectMaker({
  storyKey,
  value,
  onChange,
  backdrop,
  extra,
}: {
  storyKey: string;
  value: CustomEffect | undefined;
  onChange: (fx: CustomEffect) => void;
  /** Page colour behind the preview. */
  backdrop: string;
  /** Extra ways to make a sprite (the drawing pad, described in words). */
  extra?: (set: (patch: Partial<CustomEffect>) => void, fx: CustomEffect) => ReactNode;
}) {
  const fx = normalizeCustomFx(value);
  const { getDesign, updateDesign } = useApp();
  const saved = getDesign(storyKey).effects;
  const reduced = useReducedMotion();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<CustomEffect>) => onChange(normalizeCustomFx({ ...fx, ...patch }));

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    const r = await prepareImage(file, SPRITE_EDGE);
    if (!r.ok) {
      setBusy(false);
      return notify(r.error, 'error');
    }
    try {
      set({ shape: 'image', image: await putAsset(await dataUrlToBlob(r.dataUrl)) });
    } catch {
      notify('This browser would not store the picture (storage may be full or blocked).', 'error');
    }
    setBusy(false);
  };

  const save = () => {
    const n = name.trim();
    if (!n) return;
    const existing = saved.find((s) => s.name.toLowerCase() === n.toLowerCase());
    const entry: SavedEffect = { id: existing?.id ?? uid('fx'), name: n.slice(0, 60), fx };
    updateDesign(storyKey, (d) => ({ ...d, effects: existing ? d.effects.map((s) => (s.id === existing.id ? entry : s)) : [...d.effects, entry] }));
    setName('');
    notify(existing ? `Updated “${entry.name}”.` : `Saved “${entry.name}” to this story's effects.`);
  };
  const remove = (s: SavedEffect) => {
    if (!window.confirm(`Delete the saved effect “${s.name}”? Scenes already using it keep their copy.`)) return;
    updateDesign(storyKey, (d) => ({ ...d, effects: d.effects.filter((x) => x.id !== s.id) }));
  };

  return (
    <div className="fx-maker">
      <div className="fx-maker__preview" style={{ backgroundColor: backdrop }} aria-label="Effect preview" role="img">
        {reduced ? (
          <p className="fx-maker__still">Animation is off on this device (reduced motion). Readers who allow motion will see the effect.</p>
        ) : (
          <EffectCanvas effect="custom" color={fx.colors[0]} intensity={1} custom={fx} active />
        )}
      </div>

      <div className="fx-maker__starters" role="group" aria-label="Start from">
        {FX_STARTERS.map((s) => (
          <button key={s.name} type="button" className="fx-chip" onClick={() => onChange({ ...s.fx })}>{s.name}</button>
        ))}
      </div>

      <div className="pair-grid fx-maker__grid">
        <Field label="Shape">
          <select aria-label="Particle shape" value={fx.shape} onChange={(e) => set({ shape: e.target.value as FxShape })}>
            {(Object.keys(FX_SHAPES) as FxShape[]).map((k) => (
              <option key={k} value={k} disabled={k === 'image' && !fx.image}>{FX_SHAPES[k]}{k === 'image' && !fx.image ? ' (add one below)' : ''}</option>
            ))}
          </select>
        </Field>
        <Field label="Motion">
          <select aria-label="Particle motion" value={fx.motion} onChange={(e) => set({ motion: e.target.value as FxMotion })}>
            {(Object.keys(FX_MOTIONS) as FxMotion[]).map((k) => <option key={k} value={k}>{FX_MOTIONS[k]}</option>)}
          </select>
        </Field>
      </div>

      <div className="fx-maker__sprite-row">
        {fx.image && <SpriteThumb value={fx.image} />}
        <label className="file-btn">
          <span className="btn btn--ghost btn--small">{busy ? 'Preparing…' : fx.image ? 'Replace picture' : 'Upload a picture'}</span>
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={upload} disabled={busy} className="sr-only" aria-label="Upload a particle picture" />
        </label>
        {extra?.(set, fx)}
        {fx.image && (
          <>
            <label className="toggle">
              <input type="checkbox" checked={fx.tint} onChange={(e) => set({ tint: e.target.checked })} />
              <span>Colour the picture with the effect colours</span>
            </label>
            <button type="button" className="link-btn" onClick={() => set({ image: null, shape: fx.shape === 'image' ? 'dot' : fx.shape })}>Remove picture</button>
          </>
        )}
      </div>
      <p className="hint">Transparent PNG or WebP pictures work best. They are shrunk to {SPRITE_EDGE} px and kept on this device.</p>

      <div className="fx-maker__ranges">
        <Range label="Speed" value={fx.speed} min={0.2} max={3} step={0.1} onChange={(v) => set({ speed: v })} show={(v) => `${v.toFixed(1)}×`} />
        <Range label="Size" value={fx.size} min={2} max={40} step={1} onChange={(v) => set({ size: v })} show={(v) => `${v} px`} />
        <Range label="Amount" value={fx.density} min={0.1} max={1} step={0.05} onChange={(v) => set({ density: v })} show={(v) => `${Math.round(v * 100)}%`} />
        <Range label="Glow" value={fx.glow} min={0} max={1} step={0.05} onChange={(v) => set({ glow: v })} show={(v) => (v ? `${Math.round(v * 100)}%` : 'off')} />
        <Range label="Spin" value={fx.spin} min={0} max={1} step={0.05} onChange={(v) => set({ spin: v })} show={(v) => (v ? `${Math.round(v * 100)}%` : 'none')} />
        <Range label="Wind" value={fx.wind} min={-1} max={1} step={0.05} onChange={(v) => set({ wind: v })} show={(v) => (Math.abs(v) < 0.05 ? 'still' : v < 0 ? `${Math.round(-v * 100)}% to the left` : `${Math.round(v * 100)}% to the right`)} />
      </div>

      <fieldset className="fx-maker__colors">
        <legend>Colours</legend>
        <div className="swatch-grid">
          {fx.colors.map((c, i) => (
            <div key={i} className="fx-maker__color">
              <input type="color" aria-label={`Effect colour ${i + 1}`} value={c} onChange={(e) => set({ colors: fx.colors.map((x, j) => (j === i ? e.target.value : x)) })} />
              {fx.colors.length > 1 && (
                <button type="button" className="link-btn" aria-label={`Remove colour ${i + 1}`} onClick={() => set({ colors: fx.colors.filter((_, j) => j !== i) })}>Remove</button>
              )}
            </div>
          ))}
          {fx.colors.length < 3 && (
            <button type="button" className="btn btn--ghost btn--small" onClick={() => set({ colors: [...fx.colors, fx.colors[fx.colors.length - 1]] })}>Add a colour</button>
          )}
        </div>
      </fieldset>

      <fieldset className="fx-maker__save">
        <legend>Saved effects for this story</legend>
        {saved.length === 0 ? (
          <p className="hint">Save this effect to reuse it in other chapters, scenes or atmosphere shifts.</p>
        ) : (
          <ul className="fx-saved">
            {saved.map((s) => (
              <li key={s.id}>
                <span className="fx-saved__name">{s.name}</span>
                <span className="hint">{FX_SHAPES[s.fx.shape]}, {FX_MOTIONS[s.fx.motion].toLowerCase()}</span>
                <button type="button" className="btn btn--ghost btn--small" onClick={() => onChange({ ...s.fx })} aria-label={`Use ${s.name}`}>Use</button>
                <button type="button" className="link-btn link-btn--danger" onClick={() => remove(s)} aria-label={`Delete ${s.name}`}>Delete</button>
              </li>
            ))}
          </ul>
        )}
        <div className="fx-maker__namerow">
          <label>Name<input type="text" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Lantern sparks" /></label>
          <button type="button" className="btn btn--small" onClick={save} disabled={!name.trim()}>Save effect</button>
        </div>
      </fieldset>
    </div>
  );
}
