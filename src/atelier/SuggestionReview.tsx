import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { StoryDesign } from '../design';
import { useApp } from '../store';
import type { StoryAppearance } from '../types';

/**
 * Reviewing suggestions. Nothing an AI (or the rule-based helper) proposes touches the story until the writer
 * accepts it. Each item can be previewed on a copy, edited, accepted or rejected; "Accept all" and "Reject all"
 * cover the whole list. Edited items keep their origin: "AI-suggested, edited by you".
 */

export type Origin = 'ai' | 'rules' | 'author';

export function OriginBadge({ source, edited }: { source: Origin; edited?: boolean }) {
  if (source === 'author') return <span className="src">Yours</span>;
  const base = source === 'ai' ? 'AI-suggested' : 'Rule-based suggestion';
  return (
    <span className={`src src--${source}${edited ? ' src--edited' : ''}`} title={source === 'rules' ? 'Keyword rules, not a language model' : undefined}>
      {edited ? `${source === 'ai' ? 'AI-suggested' : 'Rule-based'}, edited by you` : base}
    </span>
  );
}

/* ---------- Preview on a copy ---------- */

export interface LookPreview {
  appearance?: StoryAppearance;
  design?: StoryDesign;
  label: string;
}
const PreviewCtx = createContext<{ preview: LookPreview | null; setPreview: (p: LookPreview | null) => void }>({ preview: null, setPreview: () => {} });
export const PreviewProvider = PreviewCtx.Provider;
export const usePreview = () => useContext(PreviewCtx);

/* ---------- The review list ---------- */

export interface ReviewItem<T> {
  id: string;
  source: Origin;
  /** What it changes, e.g. "Chapter 1, scene 2". */
  label: string;
  detail?: ReactNode;
  value: T;
  edited?: boolean;
}

export function SuggestionReview<T>({
  title,
  items,
  onAccept,
  onReject,
  onUpdate,
  previewOf,
  renderEdit,
  onEdit,
  footer,
}: {
  title: string;
  items: ReviewItem<T>[];
  /** Apply these to the story and take them off the list. Called with one item or with all of them. */
  onAccept: (items: ReviewItem<T>[]) => void;
  /** Drop these suggestions. */
  onReject: (ids: string[]) => void;
  /** An inline edit; the caller should mark the item `edited`. */
  onUpdate?: (id: string, value: T) => void;
  /** The story as it would look with these items applied, on a copy. */
  previewOf?: (items: ReviewItem<T>[]) => Omit<LookPreview, 'label'>;
  /** Inline editor for one item's value (needs onUpdate). */
  renderEdit?: (value: T, set: (v: T) => void) => ReactNode;
  /** Opens an editor elsewhere (used by Layers, which has its own full editor). */
  onEdit?: (item: ReviewItem<T>) => void;
  footer?: ReactNode;
}) {
  const { preview, setPreview } = usePreview();
  const [editing, setEditing] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState<string | null>(null);
  const mine = useRef(false);

  // Stop previewing when the list goes away (or the preview was replaced by someone else).
  useEffect(() => {
    if (previewing && !preview) setPreviewing(null);
  }, [preview, previewing]);
  useEffect(
    () => () => {
      if (mine.current) setPreview(null);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const show = (id: string | null) => {
    setPreviewing(id);
    if (!id || !previewOf) {
      mine.current = false;
      return setPreview(null);
    }
    const list = id === '*' ? items : items.filter((i) => i.id === id);
    if (!list.length) return setPreview(null);
    mine.current = true;
    setPreview({ ...previewOf(list), label: id === '*' ? `all ${items.length} suggestions in “${title}”` : list[0].label });
  };
  // Keep an open preview in step with edits. Keyed on the items' content, not the array: callers often build the
  // list inline, and re-previewing on every new array would re-render the preview owner forever.
  const itemsKey = JSON.stringify(items.map((i) => [i.id, i.edited ?? false, i.value]));
  useEffect(() => {
    if (previewing) show(items.some((i) => i.id === previewing) || previewing === '*' ? previewing : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemsKey]);

  if (!items.length) return null;
  const accept = (list: ReviewItem<T>[]) => {
    show(null);
    onAccept(list);
    setEditing(null);
  };
  const reject = (ids: string[]) => {
    if (previewing && (previewing === '*' || ids.includes(previewing))) show(null);
    onReject(ids);
    setEditing(null);
  };
  const set = (id: string, v: T) => onUpdate?.(id, v);

  return (
    <section className="suggestion review" aria-label={title}>
      <header className="review__head">
        <strong>{title}</strong>
        <span className="hint">{items.length} waiting. Nothing changes until you accept.</span>
      </header>
      <ul className="review__list">
        {items.map((it) => (
          <li key={it.id} className={`review__item${previewing === it.id ? ' is-previewing' : ''}`}>
            <div className="review__what">
              <OriginBadge source={it.source} edited={it.edited} />
              <p className="review__label">{it.label}</p>
              {it.detail}
            </div>
            {editing === it.id && renderEdit && onUpdate && <div className="review__edit">{renderEdit(it.value, (v) => set(it.id, v))}</div>}
            <div className="row review__actions">
              <button type="button" className="btn btn--small" onClick={() => accept([it])} aria-label={`Accept ${it.label}`}>Accept</button>
              {renderEdit && onUpdate && (
                <button type="button" className="btn btn--ghost btn--small" aria-pressed={editing === it.id} onClick={() => setEditing(editing === it.id ? null : it.id)} aria-label={`Edit ${it.label}`}>
                  {editing === it.id ? 'Done editing' : 'Edit'}
                </button>
              )}
              {onEdit && (
                <button type="button" className="btn btn--ghost btn--small" onClick={() => onEdit(it)} aria-label={`Edit ${it.label}`}>Edit</button>
              )}
              {previewOf && (
                <button type="button" className="btn btn--ghost btn--small" aria-pressed={previewing === it.id} onClick={() => show(previewing === it.id ? null : it.id)} aria-label={`${previewing === it.id ? 'Stop previewing' : 'Preview'} ${it.label}`}>
                  {previewing === it.id ? 'Stop preview' : 'Preview'}
                </button>
              )}
              <button type="button" className="link-btn link-btn--danger" onClick={() => reject([it.id])} aria-label={`Reject ${it.label}`}>Reject</button>
            </div>
          </li>
        ))}
      </ul>
      <div className="row review__all">
        <button type="button" className="btn btn--ghost btn--small" onClick={() => accept(items)}>Accept all</button>
        {previewOf && items.length > 1 && (
          <button type="button" className="btn btn--ghost btn--small" aria-pressed={previewing === '*'} onClick={() => show(previewing === '*' ? null : '*')}>
            {previewing === '*' ? 'Stop preview' : 'Preview all'}
          </button>
        )}
        <button type="button" className="link-btn link-btn--danger" onClick={() => reject(items.map((i) => i.id))}>Reject all</button>
        {footer}
      </div>
    </section>
  );
}

/* ---------- Undo and redo for a story's whole look ---------- */

interface Snap {
  a: StoryAppearance;
  d: StoryDesign;
}
const HISTORY_MAX = 30;

/**
 * Records the story's appearance and design whenever any tool changes them, so every edit (and every
 * accepted suggestion) can be undone and redone. Rapid changes, like dragging a slider, count as one step.
 */
export function useLookHistory(storyId: string) {
  const { getAppearance, getDesign, setAppearance, updateDesign } = useApp();
  const cur: Snap = { a: getAppearance(storyId), d: getDesign(storyId) };
  const key = JSON.stringify(cur);
  const past = useRef<Snap[]>([]);
  const future = useRef<Snap[]>([]);
  const last = useRef({ snap: cur, key });
  const applying = useRef<string | null>(null);
  // `applying` is set only by undo/redo, which always write a state different from the current one.
  const burst = useRef<number | undefined>(undefined);
  const [, bump] = useState(0);

  useEffect(() => {
    if (key === last.current.key) return;
    if (applying.current !== null) {
      // The change came from undo or redo itself.
      applying.current = null;
    } else {
      if (burst.current === undefined) {
        past.current.push(last.current.snap);
        if (past.current.length > HISTORY_MAX) past.current.shift();
        future.current = [];
      }
      window.clearTimeout(burst.current);
      burst.current = window.setTimeout(() => (burst.current = undefined), 700);
    }
    last.current = { snap: cur, key };
    bump((n) => n + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => () => window.clearTimeout(burst.current), []);

  const write = (s: Snap) => {
    applying.current = JSON.stringify(s);
    window.clearTimeout(burst.current);
    burst.current = undefined;
    setAppearance((all) => ({ ...all, [storyId]: s.a }));
    updateDesign(storyId, () => s.d);
  };
  return {
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
    steps: past.current.length,
    undo: () => {
      const s = past.current.pop();
      if (!s) return;
      future.current.push(last.current.snap);
      write(s);
    },
    redo: () => {
      const s = future.current.pop();
      if (!s) return;
      past.current.push(last.current.snap);
      write(s);
    },
  };
}
