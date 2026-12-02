import { useState, type ChangeEvent, type ReactNode } from 'react';
import { aiImage, type AiStatus } from '../ai/director';
import { dataUrlToBlob, putAsset } from '../assets';
import { Illustration, PLATES, type PlateKey } from '../components/Art';
import { prepareImage } from '../images';
import { notify } from '../storage';
import { DrawingPad } from './DrawingPad';

export function Field({ label, overridden, onReset, children }: { label: string; overridden?: boolean; onReset?: () => void; children: ReactNode }) {
  return (
    <div className={`field${overridden ? ' field--over' : ''}`}>
      <div className="field__row">
        <span className="field__label">{label}</span>
        {overridden && onReset && (
          <button type="button" className="link-btn" onClick={onReset}>Use inherited</button>
        )}
      </div>
      {children}
    </div>
  );
}

export function SourceBadge({ source }: { source: 'ai' | 'rules' | 'author' }) {
  return source === 'ai' ? (
    <span className="src src--ai">AI suggestion</span>
  ) : source === 'rules' ? (
    <span className="src src--rules" title="Keyword rules, not a language model">Rule-based suggestion</span>
  ) : (
    <span className="src">Yours</span>
  );
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    notify('Prompt copied. Paste it into your image tool, then upload the result here.');
  } catch {
    notify('Copying is blocked in this browser. Select the prompt text and copy it manually.', 'error');
  }
}

/**
 * Choose an image: built-in plate, upload, or (when a service is configured) AI generation.
 * Without a service it offers the prompt to copy instead of pretending to generate.
 */
export function ImagePicker({
  label,
  value,
  onChange,
  prompt,
  onPrompt,
  status,
  size = '1536x1024',
  maxEdge = 1600,
}: {
  label: string;
  value: string | null | undefined;
  onChange: (ref: string | null) => void;
  prompt?: string;
  onPrompt?: (p: string) => void;
  status: AiStatus | null;
  size?: '1024x1024' | '1536x1024' | '1024x1536';
  maxEdge?: number;
}) {
  const [busy, setBusy] = useState<'' | 'upload' | 'gen'>('');
  const [drawing, setDrawing] = useState(false);
  const [localPrompt, setLocalPrompt] = useState(prompt ?? '');
  const p = prompt ?? localPrompt;
  const setP = onPrompt ?? setLocalPrompt;

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('upload');
    const r = await prepareImage(file, maxEdge);
    if (!r.ok) {
      setBusy('');
      return notify(r.error, 'error');
    }
    try {
      onChange(await putAsset(await dataUrlToBlob(r.dataUrl)));
    } catch {
      notify('This browser would not store the image (storage may be full or blocked).', 'error');
    }
    setBusy('');
  };

  const generate = async () => {
    if (!p.trim()) return notify('Write or accept a prompt first.', 'error');
    setBusy('gen');
    try {
      onChange(await aiImage(p.trim(), size));
      notify('Image generated and saved on this device.');
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Image generation failed.', 'error');
    }
    setBusy('');
  };

  return (
    <fieldset className="image-picker">
      <legend>{label}</legend>
      {value ? (
        <div className="image-picker__current">
          <Illustration src={value} alt="" className="image-picker__thumb" />
          <button type="button" className="link-btn" onClick={() => onChange(null)}>Remove</button>
        </div>
      ) : (
        <p className="hint">No image chosen.</p>
      )}
      <div className="image-picker__plates" role="group" aria-label="Built-in illustrations">
        {(Object.keys(PLATES) as PlateKey[]).map((k) => (
          <button key={k} type="button" className={`plate-btn${value === `plate:${k}` ? ' is-on' : ''}`} onClick={() => onChange(`plate:${k}`)} title={PLATES[k]} aria-pressed={value === `plate:${k}`}>
            <Illustration src={`plate:${k}`} alt="" />
            <span className="sr-only">{PLATES[k]}</span>
          </button>
        ))}
      </div>
      <p className="hint">Built-in plates are drawn vector illustrations that ship with the app.</p>
      <button type="button" className="btn btn--ghost btn--small" onClick={() => setDrawing(true)} aria-label={`Draw ${label.toLowerCase()}`}>Draw it</button>
      {drawing && <DrawingPad mode="illustration" title={`Draw: ${label}`} onSave={(ref) => onChange(ref)} onClose={() => setDrawing(false)} />}
      <label className="file-btn">
        <span className="btn btn--ghost btn--small">{busy === 'upload' ? 'Preparing…' : 'Upload image'}</span>
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={upload} disabled={!!busy} className="sr-only" />
      </label>
      <label>
        Image prompt
        <textarea rows={3} value={p} onChange={(e) => setP(e.target.value)} placeholder="Describe the image. No text or lettering works best." />
      </label>
      <div className="row">
        {status?.image ? (
          <button type="button" className="btn btn--small" onClick={generate} disabled={!!busy}>
            {busy === 'gen' ? 'Generating…' : `Generate with ${status.imageModel}`}
          </button>
        ) : (
          <span className="hint">No image generator is connected. Copy the prompt into your own tool, then upload the result.</span>
        )}
        <button type="button" className="btn btn--ghost btn--small" onClick={() => copy(p)} disabled={!p.trim()}>Copy prompt</button>
      </div>
    </fieldset>
  );
}
