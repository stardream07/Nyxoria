import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { putAsset } from '../assets';
import { notify } from '../storage';

/** Canvas sizes: small transparent sprites for particle effects, wide plates for illustrations. */
export const PAD_SIZES = {
  sprite: { w: 256, h: 256, brush: 10, maxBrush: 40, undo: 30 },
  illustration: { w: 1600, h: 1000, brush: 14, maxBrush: 90, undo: 12 },
} as const;
export type PadMode = keyof typeof PAD_SIZES;

const PAPER = '#f3ead3';

interface Snap {
  img: ImageData;
  ink: boolean;
}

/**
 * A simple drawing pad in a modal dialog: pen, eraser, brush size, colour, undo and clear.
 * Sprites are always transparent; illustrations can be drawn on paper or on a clear sheet.
 * Saves a PNG to this device (IndexedDB) and hands back its asset reference.
 */
export function DrawingPad({ mode, title, onSave, onClose }: { mode: PadMode; title: string; onSave: (ref: string) => void; onClose: () => void }) {
  const cfg = PAD_SIZES[mode];
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const undoStack = useRef<Snap[]>([]);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState(mode === 'sprite' ? '#f6cf7d' : '#3b2a1a');
  const [size, setSize] = useState<number>(cfg.brush);
  const [paper, setPaper] = useState(mode === 'illustration');
  const [ink, setInk] = useState(false);
  const [undoCount, setUndoCount] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    return () => d?.close();
  }, []);

  const ctx = () => canvas.current?.getContext('2d', { willReadFrequently: true }) ?? null;
  const snapshot = () => {
    const c = ctx();
    if (!c) return;
    undoStack.current.push({ img: c.getImageData(0, 0, cfg.w, cfg.h), ink });
    if (undoStack.current.length > cfg.undo) undoStack.current.shift();
    setUndoCount(undoStack.current.length);
  };
  const undo = () => {
    const s = undoStack.current.pop();
    const c = ctx();
    if (!s || !c) return;
    c.putImageData(s.img, 0, 0);
    setInk(s.ink);
    setUndoCount(undoStack.current.length);
  };
  const clear = () => {
    const c = ctx();
    if (!c || !ink) return;
    snapshot();
    c.clearRect(0, 0, cfg.w, cfg.h);
    setInk(false);
  };

  const point = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * cfg.w, y: ((e.clientY - r.top) / r.height) * cfg.h };
  };
  const stroke = (from: { x: number; y: number }, to: { x: number; y: number }, pressure: number) => {
    const c = ctx();
    if (!c) return;
    c.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    c.strokeStyle = color;
    c.fillStyle = color;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = size * pressure;
    c.beginPath();
    if (from.x === to.x && from.y === to.y) {
      c.arc(to.x, to.y, (size * pressure) / 2, 0, Math.PI * 2);
      c.fill();
    } else {
      c.moveTo(from.x, from.y);
      c.lineTo(to.x, to.y);
      c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
  };
  const pressureOf = (e: ReactPointerEvent) => (e.pointerType === 'pen' && e.pressure > 0 ? 0.35 + e.pressure : 1);

  const down = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    snapshot();
    const p = point(e);
    last.current = p;
    stroke(p, p, pressureOf(e));
    if (tool === 'pen') setInk(true);
  };
  const move = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!last.current) return;
    const p = point(e);
    stroke(last.current, p, pressureOf(e));
    last.current = p;
  };
  const up = () => {
    last.current = null;
  };

  const save = async () => {
    const src = canvas.current;
    if (!src || !ink) return;
    setSaving(true);
    let out = src;
    if (mode === 'illustration' && paper) {
      out = document.createElement('canvas');
      out.width = cfg.w;
      out.height = cfg.h;
      const c = out.getContext('2d')!;
      c.fillStyle = PAPER;
      c.fillRect(0, 0, cfg.w, cfg.h);
      c.drawImage(src, 0, 0);
    }
    try {
      const blob = await new Promise<Blob>((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error('empty'))), 'image/png'));
      onSave(await putAsset(blob));
      notify(mode === 'sprite' ? 'Your drawing is now the particle picture.' : 'Drawing saved on this device.');
      onClose();
    } catch {
      notify('This browser would not store the drawing (storage may be full or blocked).', 'error');
    }
    setSaving(false);
  };

  return (
    <dialog
      ref={dialog}
      className={`drawpad drawpad--${mode}`}
      aria-labelledby="drawpad-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
          e.preventDefault();
          undo();
        }
      }}
    >
      <div className="drawpad__head">
        <h2 id="drawpad-title">{title}</h2>
        <button type="button" className="link-btn" onClick={onClose}>Close without saving</button>
      </div>
      <div className="drawpad__tools">
        <div className="segmented" role="group" aria-label="Drawing tool">
          <button type="button" aria-pressed={tool === 'pen'} onClick={() => setTool('pen')}>Pen</button>
          <button type="button" aria-pressed={tool === 'eraser'} onClick={() => setTool('eraser')}>Eraser</button>
        </div>
        <label className="drawpad__field">
          Colour
          <input type="color" aria-label="Pen colour" value={color} onChange={(e) => setColor(e.target.value)} />
        </label>
        <label className="drawpad__field">
          Brush {size} px
          <input type="range" aria-label="Brush size" min={1} max={cfg.maxBrush} value={size} onChange={(e) => setSize(Number(e.target.value))} />
        </label>
        {mode === 'illustration' && (
          <label className="toggle">
            <input type="checkbox" checked={paper} onChange={(e) => setPaper(e.target.checked)} />
            <span>Paper background</span>
          </label>
        )}
        <button type="button" className="btn btn--ghost btn--small" onClick={undo} disabled={undoCount === 0}>Undo stroke</button>
        <button type="button" className="btn btn--ghost btn--small" onClick={clear} disabled={!ink}>Clear</button>
      </div>
      <div className={`drawpad__sheet${paper && mode === 'illustration' ? ' is-paper' : ''}`}>
        <canvas
          ref={canvas}
          width={cfg.w}
          height={cfg.h}
          role="img"
          aria-label={`Drawing area, ${cfg.w} by ${cfg.h} pixels`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onLostPointerCapture={up}
        />
      </div>
      <p className="hint">
        {mode === 'sprite' ? 'Draw one small shape; it becomes every particle. The sheet is transparent.' : 'Draws at 1600 × 1000 pixels.'} Drawing needs a mouse, pen or touch; you can upload a
        picture instead. Ctrl+Z undoes.
      </p>
      <div className="drawpad__actions">
        <button type="button" className="btn" onClick={save} disabled={!ink || saving}>{saving ? 'Saving…' : 'Use this drawing'}</button>
        {!ink && <span className="hint" role="status">Draw something first.</span>}
      </div>
    </dialog>
  );
}
