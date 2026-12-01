import { useState } from 'react';
import type { AiStatus } from '../ai/director';
import { coverPrompt } from '../ai/rules';
import { AMBIENCES, LANDING_LABELS, MOTIFS, uid, type AmbienceKey, type CoverDesign, type LandingBlock, type LandingBlockKind, type LandingLayout, type MotifKey, type StoryDesign } from '../design';
import { useAmbience } from '../audio';
import { FONTS } from '../themes';
import type { FontKey, Story } from '../types';
import { Field, ImagePicker } from './shared';

type Update = (fn: (d: StoryDesign) => StoryDesign) => void;

export function CoverTool({ story, design, update, status }: { story: Story; design: StoryDesign; update: Update; status: AiStatus | null }) {
  const c = design.cover;
  const set = (p: Partial<CoverDesign>) => update((d) => ({ ...d, cover: { ...d.cover, ...p } }));
  const [prompt, setPrompt] = useState(() => coverPrompt(story, ''));
  return (
    <div className="tool">
      <fieldset>
        <legend>Cover style</legend>
        <div className="segmented" role="group" aria-label="Cover style">
          {(['painted', 'engraved', 'minimal', 'image'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={c.style === s} onClick={() => set({ style: s })}>{s[0].toUpperCase() + s.slice(1)}</button>
          ))}
        </div>
        <Field label="Motif">
          <select aria-label="Cover motif" value={c.motif} onChange={(e) => set({ motif: e.target.value as MotifKey })}>
            {(Object.keys(MOTIFS) as MotifKey[]).map((m) => <option key={m} value={m}>{MOTIFS[m]}</option>)}
          </select>
        </Field>
        <Field label="Frame">
          <select aria-label="Cover frame" value={c.frame} onChange={(e) => set({ frame: e.target.value as CoverDesign['frame'] })}>
            <option value="none">None</option>
            <option value="gilded">Gilded border</option>
            <option value="thorn">Thorned border</option>
            <option value="halo">Halo ring</option>
          </select>
        </Field>
        <Field label="Title font">
          <select aria-label="Cover title font" value={c.titleFont} onChange={(e) => set({ titleFont: e.target.value as FontKey })}>
            {(Object.keys(FONTS) as FontKey[]).map((f) => <option key={f} value={f}>{FONTS[f].label}</option>)}
          </select>
        </Field>
        <Field label="Subtitle">
          <input type="text" aria-label="Cover subtitle" maxLength={80} value={c.subtitle ?? ''} onChange={(e) => set({ subtitle: e.target.value || undefined })} />
        </Field>
        <div className="swatch-grid">
          {(['bg', 'bg2', 'ink', 'accent'] as const).map((k) => (
            <Field key={k} label={{ bg: 'Cloth', bg2: 'Glow', ink: 'Ink', accent: 'Gilt' }[k]}>
              <input type="color" aria-label={`Cover ${k}`} value={c[k]} onChange={(e) => set({ [k]: e.target.value })} />
            </Field>
          ))}
        </div>
      </fieldset>
      <ImagePicker
        label="Cover artwork"
        value={c.image}
        status={status}
        size="1024x1536"
        prompt={prompt}
        onPrompt={setPrompt}
        onChange={(ref) => set({ image: ref, style: ref ? 'image' : c.style === 'image' ? 'painted' : c.style })}
      />
    </div>
  );
}

const ADDABLE: LandingBlockKind[] = ['epigraph', 'illustration', 'motif'];

export function LandingTool({ design, update, selected, onSelect, status }: { design: StoryDesign; update: Update; selected?: string; onSelect: (id: string) => void; status: AiStatus | null }) {
  const blocks = design.landing.blocks;
  const setBlocks = (fn: (b: LandingBlock[]) => LandingBlock[]) => update((d) => ({ ...d, landing: { ...d.landing, blocks: fn(d.landing.blocks) } }));
  const setBlock = (id: string, p: Partial<LandingBlock>) => setBlocks((b) => b.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const move = (i: number, dir: -1 | 1) =>
    setBlocks((b) => {
      const j = i + dir;
      if (j < 0 || j >= b.length) return b;
      const n = [...b];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const [drag, setDrag] = useState<number | null>(null);
  const sel = blocks.find((b) => b.id === selected);

  return (
    <div className="tool">
      <fieldset>
        <legend>Page layout</legend>
        <div className="layout-grid" role="group" aria-label="Landing layout">
          {(['cathedral', 'diptych', 'gallery'] as LandingLayout[]).map((l) => (
            <button key={l} type="button" className={`layout-card layout-card--${l}${design.landing.layout === l ? ' is-on' : ''}`} aria-pressed={design.landing.layout === l} onClick={() => update((d) => ({ ...d, landing: { ...d.landing, layout: l } }))}>
              <span className="layout-card__art" aria-hidden="true"><i /><i /><i /></span>
              {{ cathedral: 'Cathedral (centered)', diptych: 'Diptych (cover beside text)', gallery: 'Gallery (cover as backdrop)' }[l]}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Arrange the page</legend>
        <p className="hint">Drag to reorder, or use the arrows. Click a block in the preview to select it.</p>
        <ol className="block-list">
          {blocks.map((b, i) => (
            <li
              key={b.id}
              className={`block-item${selected === b.id ? ' is-selected' : ''}${drag === i ? ' is-drag' : ''}`}
              draggable
              onDragStart={() => setDrag(i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (drag === null || drag === i) return;
                setBlocks((list) => {
                  const n = [...list];
                  const [m] = n.splice(drag, 1);
                  n.splice(i, 0, m);
                  return n;
                });
                setDrag(null);
              }}
              onDragEnd={() => setDrag(null)}
            >
              <span className="block-item__grip" aria-hidden="true">⋮⋮</span>
              <button type="button" className="block-item__name" onClick={() => onSelect(b.id)}>{LANDING_LABELS[b.kind]}</button>
              <label className="toggle" title="Show on the page">
                <input type="checkbox" checked={b.visible} onChange={(e) => setBlock(b.id, { visible: e.target.checked })} />
                <span className="sr-only">Show {LANDING_LABELS[b.kind]}</span>
              </label>
              <button type="button" className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${LANDING_LABELS[b.kind]} up`}>↑</button>
              <button type="button" className="icon-btn" onClick={() => move(i, 1)} disabled={i === blocks.length - 1} aria-label={`Move ${LANDING_LABELS[b.kind]} down`}>↓</button>
            </li>
          ))}
        </ol>
        <div className="row">
          {ADDABLE.map((k) => (
            <button key={k} type="button" className="btn btn--ghost btn--small" onClick={() => { const id = uid(k); setBlocks((b) => [...b, { id, kind: k, visible: true, width: k === 'illustration' ? 'wide' : 'narrow', align: 'center' }]); onSelect(id); }}>
              + {LANDING_LABELS[k]}
            </button>
          ))}
        </div>
      </fieldset>
      {sel && (
        <fieldset>
          <legend>{LANDING_LABELS[sel.kind]}</legend>
          <Field label="Width">
            <div className="segmented" role="group" aria-label="Block width">
              {(['narrow', 'wide', 'full'] as const).map((w) => <button key={w} type="button" aria-pressed={sel.width === w} onClick={() => setBlock(sel.id, { width: w })}>{w}</button>)}
            </div>
          </Field>
          <Field label="Alignment">
            <div className="segmented" role="group" aria-label="Block alignment">
              {(['left', 'center'] as const).map((a) => <button key={a} type="button" aria-pressed={sel.align === a} onClick={() => setBlock(sel.id, { align: a })}>{a}</button>)}
            </div>
          </Field>
          {(sel.kind === 'epigraph' || sel.kind === 'illustration') && (
            <label>
              {sel.kind === 'epigraph' ? 'Epigraph text' : 'Caption'}
              <textarea rows={3} value={sel.text ?? ''} maxLength={400} onChange={(e) => setBlock(sel.id, { text: e.target.value })} />
            </label>
          )}
          {sel.kind === 'illustration' && <ImagePicker label="Illustration" value={sel.image} status={status} onChange={(ref) => setBlock(sel.id, { image: ref })} />}
          {ADDABLE.includes(sel.kind) && (
            <button type="button" className="link-btn link-btn--danger" onClick={() => setBlocks((b) => b.filter((x) => x.id !== sel.id))}>Remove this block</button>
          )}
        </fieldset>
      )}
    </div>
  );
}

export function ChapterTool({ design, update }: { design: StoryDesign; update: Update }) {
  const ch = design.chapter;
  const m = design.motion;
  const set = (p: Partial<StoryDesign['chapter']>) => update((d) => ({ ...d, chapter: { ...d.chapter, ...p } }));
  const setM = (p: Partial<StoryDesign['motion']>) => update((d) => ({ ...d, motion: { ...d.motion, ...p } }));
  const [hear, setHear] = useState(false);
  useAmbience(hear, design.ambience.sound, design.ambience.volume);
  return (
    <div className="tool">
      <fieldset>
        <legend>Chapter page</legend>
        <Field label="Layout">
          <div className="segmented" role="group" aria-label="Chapter layout">
            {(['classic', 'wide', 'margins'] as const).map((l) => <button key={l} type="button" aria-pressed={ch.layout === l} onClick={() => set({ layout: l })}>{{ classic: 'Classic column', wide: 'Wide', margins: 'With margins' }[l]}</button>)}
          </div>
        </Field>
        <label className="toggle"><input type="checkbox" checked={ch.dropCap} onChange={(e) => set({ dropCap: e.target.checked })} /><span>Drop cap on the first paragraph</span></label>
        <Field label="Opening">
          <select aria-label="Chapter opening" value={ch.opening} onChange={(e) => set({ opening: e.target.value as typeof ch.opening })}>
            <option value="none">None</option>
            <option value="fade">Title fades in</option>
            <option value="veil">Veil the reader lifts (interactive)</option>
            <option value="title-card">Full-screen title card</option>
          </select>
        </Field>
        <Field label="Ending">
          <select aria-label="Chapter ending" value={ch.ending} onChange={(e) => set({ ending: e.target.value as typeof ch.ending })}>
            <option value="none">Divider</option>
            <option value="seal">Wax seal</option>
            <option value="fade-out">Fade to dark</option>
            <option value="quote">Closing inscription</option>
          </select>
        </Field>
        {ch.ending === 'quote' && (
          <label>Closing inscription<textarea rows={2} maxLength={300} value={ch.endingText ?? ''} onChange={(e) => set({ endingText: e.target.value })} /></label>
        )}
        <Field label="Recurring motif (scene breaks and endings)">
          <select aria-label="Recurring motif" value={design.motif} onChange={(e) => update((d) => ({ ...d, motif: e.target.value as MotifKey }))}>
            {(Object.keys(MOTIFS) as MotifKey[]).map((k) => <option key={k} value={k}>{MOTIFS[k]}</option>)}
          </select>
        </Field>
      </fieldset>
      <fieldset>
        <legend>Motion</legend>
        <Field label="Page transition">
          <select aria-label="Page transition" value={m.pageTransition} onChange={(e) => setM({ pageTransition: e.target.value as typeof m.pageTransition })}>
            <option value="none">None</option>
            <option value="fade">Fade</option>
            <option value="veil">Veil</option>
            <option value="page">Page turn</option>
          </select>
        </Field>
        <Field label={`Scene crossfade ${m.sceneFade.toFixed(1)}s`}>
          <input type="range" aria-label="Scene crossfade" min={0.6} max={3} step={0.2} value={m.sceneFade} onChange={(e) => setM({ sceneFade: Number(e.target.value) })} />
        </Field>
        <Field label="Paragraph reveal style">
          <div className="segmented" role="group" aria-label="Reveal style">
            {(['fade', 'rise', 'blur'] as const).map((r) => <button key={r} type="button" aria-pressed={m.reveal === r} onClick={() => setM({ reveal: r })}>{r}</button>)}
          </div>
        </Field>
      </fieldset>
      <fieldset>
        <legend>Ambient sound</legend>
        <Field label="Base ambience">
          <select aria-label="Base ambience" value={design.ambience.sound} onChange={(e) => update((d) => ({ ...d, ambience: { ...d.ambience, sound: e.target.value as AmbienceKey } }))}>
            {(Object.keys(AMBIENCES) as AmbienceKey[]).map((k) => <option key={k} value={k}>{AMBIENCES[k]}</option>)}
          </select>
        </Field>
        <Field label={`Volume ${Math.round(design.ambience.volume * 100)}%`}>
          <input type="range" aria-label="Ambience volume" min={0.05} max={0.8} step={0.05} value={design.ambience.volume} onChange={(e) => update((d) => ({ ...d, ambience: { ...d.ambience, volume: Number(e.target.value) } }))} />
        </Field>
        <button type="button" className={`btn btn--ghost btn--small${hear ? ' is-on' : ''}`} aria-pressed={hear} onClick={() => setHear(!hear)} disabled={design.ambience.sound === 'none'}>
          {hear ? '■ Stop preview' : '▶ Preview sound'}
        </button>
        <p className="hint">Generated in the browser. Readers hear it only if they turn sound on.</p>
      </fieldset>
    </div>
  );
}
