import { useId, useState } from 'react';
import { cleanTag, sameTag } from '../taxonomy';

export interface PickerGroup {
  group: string;
  options: string[];
  /** Extra searchable words shown beside an option, e.g. a ship's nickname ("Drarry"). */
  notes?: Record<string, string>;
  /** Searchable but not shown, e.g. a fandom's other names. */
  keywords?: Record<string, string[]>;
}

interface Props {
  label: string;
  hint?: string;
  value: string[];
  onChange: (next: string[]) => void;
  groups: PickerGroup[];
  max?: number;
  allowCustom?: boolean;
  placeholder?: string;
  error?: string;
  tone?: 'warn';
}

/** Search-and-pick tag selector with grouped suggestions and optional custom entries. */
export function TagPicker({ label, hint, value, onChange, groups, max = 30, allowCustom = true, placeholder, error, tone }: Props) {
  const id = useId();
  const [q, setQ] = useState('');
  const [limitMsg, setLimitMsg] = useState('');
  const query = cleanTag(q);
  const has = (t: string) => value.some((v) => sameTag(v, t));

  const toggle = (t: string) => {
    if (has(t)) {
      setLimitMsg('');
      onChange(value.filter((v) => !sameTag(v, t)));
    } else if (value.length >= max) {
      setLimitMsg(`You can choose up to ${max}. Remove one to add another.`);
    } else {
      setLimitMsg('');
      onChange([...value, t]);
    }
  };

  const all = groups.flatMap((g) => g.options);
  const lower = query.toLowerCase();
  const noteOf = (g: PickerGroup, o: string) => g.notes?.[o] ?? '';
  const wordsOf = (g: PickerGroup, o: string) => [...noteOf(g, o).split(/,\s*/), ...(g.keywords?.[o] ?? [])].filter(Boolean);
  const hit = (g: PickerGroup, o: string) => !lower || o.toLowerCase().includes(lower) || wordsOf(g, o).some((w) => w.toLowerCase().includes(lower));
  const filtered = groups.map((g) => ({ ...g, options: g.options.filter((o) => hit(g, o)) })).filter((g) => g.options.length > 0);
  // Typing a nickname or other name exactly ("drarry") picks the option it names.
  const byNote = groups.flatMap((g) => g.options.filter((o) => wordsOf(g, o).some((n) => sameTag(n, query))));
  const exists = all.some((o) => sameTag(o, query)) || byNote.length > 0 || has(query);

  const add = () => {
    if (!query) return;
    const match = all.find((o) => sameTag(o, query)) ?? byNote[0] ?? filtered[0]?.options.find((o) => o.toLowerCase().startsWith(lower));
    if (match) toggle(match);
    else if (allowCustom) toggle(query);
    else return;
    setQ('');
  };

  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;

  return (
    <fieldset className={`picker${tone ? ` picker--${tone}` : ''}`} aria-describedby={[hintId, errId].filter(Boolean).join(' ') || undefined}>
      <legend>{label}</legend>
      {hint && <p className="hint" id={hintId}>{hint}</p>}
      {value.length > 0 && (
        <ul className="picker__chosen" aria-label={`Chosen: ${label}`}>
          {value.map((v) => (
            <li key={v}>
              <span>{v}</span>
              <button type="button" onClick={() => toggle(v)} aria-label={`Remove ${v}`}>×</button>
            </li>
          ))}
        </ul>
      )}
      <div className="picker__search">
        <input
          type="search"
          value={q}
          placeholder={placeholder ?? 'Search or type your own'}
          aria-label={`Search ${label}`}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        {allowCustom && query && !exists && (
          <button type="button" className="btn btn--ghost btn--small" onClick={add}>
            Add “{query}”
          </button>
        )}
      </div>
      <div className="picker__options">
        {filtered.map((g) => (
          <div key={g.group} className="picker__group">
            <p className="picker__group-name">{g.group}</p>
            <div className="chips">
              {g.options.map((o) => (
                <label key={o} className={`chip${tone ? ` chip--${tone}` : ''}`}>
                  <input type="checkbox" checked={has(o)} onChange={() => toggle(o)} />
                  <span>
                    {o}
                    {noteOf(g, o) && <small className="chip__note">{noteOf(g, o)}</small>}
                  </span>
                </label>
              ))}
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="muted">No suggestions match.{allowCustom && query ? ' Press Enter to add it as your own.' : ''}</p>
        )}
      </div>
      {limitMsg && <p className="form-error" role="status">{limitMsg}</p>}
      {error && <p className="form-error" id={errId} role="alert">{error}</p>}
    </fieldset>
  );
}
