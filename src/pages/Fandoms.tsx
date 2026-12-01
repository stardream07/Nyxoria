import { useState, type FormEvent } from 'react';
import { useCommunity } from '../community';
import { BookCover } from '../components/Art';
import { authorName } from '../components/StoryMeta';
import { hrefs } from '../router';
import { useApp } from '../store';
import { notify } from '../storage';
import { cleanTag, relationshipKind, sameTag } from '../taxonomy';
import type { Fandom } from '../types';

function AddFandom({ onDone }: { onDone: (name: string) => void }) {
  const { getFandom, saveFandom } = useApp();
  const [name, setName] = useState('');
  const [group, setGroup] = useState('Added by writers');
  const [description, setDescription] = useState('');
  const [aliases, setAliases] = useState('');
  const [error, setError] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = cleanTag(name);
    if (!n) return setError('Give the fandom a name.');
    const existing = getFandom(n);
    if (existing) return setError(`"${existing.name}" is already in the library${sameTag(existing.name, n) ? '' : ` (as an alias)`}.`);
    saveFandom({
      name: n,
      group: cleanTag(group) || 'Added by writers',
      description: description.trim() || undefined,
      aliases: aliases.split(',').map(cleanTag).filter(Boolean),
      characters: [],
      relationships: [],
      source: 'local',
    });
    notify(`"${n}" was added to the fandom library on this device.`);
    onDone(n);
  };
  return (
    <form className="panel add-fandom" onSubmit={submit} noValidate>
      <h2>Add a fandom</h2>
      <label>Name<input type="text" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
      <label>
        Shelf
        <input type="text" value={group} maxLength={60} list="fandom-groups" onChange={(e) => setGroup(e.target.value)} />
      </label>
      <label>Other names (comma separated)<input type="text" value={aliases} onChange={(e) => setAliases(e.target.value)} /></label>
      <label>Description<textarea rows={3} value={description} maxLength={400} onChange={(e) => setDescription(e.target.value)} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="submit" className="btn">Add to the library</button>
    </form>
  );
}

export function FandomLibrary() {
  const { fandoms, stories } = useApp();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const count = (f: Fandom) => stories.filter((s) => s.fandoms.some((x) => sameTag(x, f.name))).length;
  const lower = q.trim().toLowerCase();
  const list = fandoms.filter((f) => !lower || f.name.toLowerCase().includes(lower) || f.aliases.some((a) => a.toLowerCase().includes(lower)));
  const groups = [...new Set(list.map((f) => f.group))];
  return (
    <main id="main" className="page library">
      <header className="library__head">
        <p className="eyebrow">The wings of the archive</p>
        <h1>Fandom library</h1>
        <p className="lede">Every fandom has its own wing. Find yours, or add one if it isn't here yet.</p>
      </header>
      <datalist id="fandom-groups">{[...new Set(fandoms.map((f) => f.group))].map((g) => <option key={g} value={g} />)}</datalist>
      <div className="library__tools">
        <label className="search">
          Search fandoms
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or other name" />
        </label>
        <button type="button" className="btn" aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? 'Close' : '+ Add a fandom'}</button>
      </div>
      {adding && <AddFandom onDone={(n) => { setAdding(false); window.location.hash = hrefs.fandom(n); }} />}
      {groups.length === 0 && <p className="muted">No fandoms match. You can add it.</p>}
      {groups.map((g) => (
        <section key={g} className="library__wing" aria-labelledby={`wing-${g}`}>
          <h2 id={`wing-${g}`}>{g}</h2>
          <ul className="spines">
            {list.filter((f) => f.group === g).map((f, i) => {
              const n = count(f);
              return (
                <li key={f.name} style={{ '--h': `${70 + ((i * 37) % 30)}%`, '--hue': `${(i * 47) % 360}` } as React.CSSProperties}>
                  <a className={`spine${n ? ' has-stories' : ''}`} href={hrefs.fandom(f.name)}>
                    <span className="spine__name">{f.name}</span>
                    <span className="spine__count">{n}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </main>
  );
}

function ManageList({ fandom, kind }: { fandom: Fandom; kind: 'characters' | 'relationships' }) {
  const { addToFandom } = useApp();
  const [v, setV] = useState('');
  const [hint, setHint] = useState('');
  const add = (e: FormEvent) => {
    e.preventDefault();
    const val = cleanTag(v);
    if (!val) return;
    if (kind === 'relationships' && !/[/&]/.test(val)) return setHint('Use "A/B" for a romantic relationship or "A & B" for a platonic one.');
    if (fandom[kind].some((x) => sameTag(x, val))) return setHint(`"${val}" is already listed.`);
    addToFandom(fandom.name, kind, val);
    setV('');
    setHint('');
  };
  return (
    <section className="panel fandom-list">
      <h2>{kind === 'characters' ? 'Characters' : 'Relationships'}</h2>
      {fandom[kind].length === 0 ? (
        <p className="muted">None listed yet.</p>
      ) : (
        <ul className="tags">
          {fandom[kind].map((c) => (
            <li key={c} className={kind === 'relationships' ? `tag--${relationshipKind(c)}` : undefined}>
              <a href={hrefs.filter(kind === 'characters' ? 'char' : 'rel', c)}>{c}</a>
            </li>
          ))}
        </ul>
      )}
      <form className="row" onSubmit={add}>
        <input type="text" aria-label={kind === 'characters' ? 'New character' : 'New relationship'} placeholder={kind === 'characters' ? 'Add a character' : 'Add, e.g. A/B or A & B'} value={v} maxLength={80} onChange={(e) => setV(e.target.value)} />
        <button type="submit" className="btn btn--ghost btn--small">Add</button>
      </form>
      {hint && <p className="form-error" role="status">{hint}</p>}
    </section>
  );
}

export function FandomPage({ name }: { name: string }) {
  const { getFandom, stories, getDesign, saveFandom } = useApp();
  const { isFollowing, toggleFollow } = useCommunity();
  const f = getFandom(name);
  const [editing, setEditing] = useState(false);
  const [desc, setDesc] = useState(f?.description ?? '');
  if (!f) {
    return (
      <main id="main" className="page">
        <section className="empty">
          <h1>No wing called “{name}”</h1>
          <p>It may not have been added yet.</p>
          <a className="btn" href={hrefs.fandoms()}>Fandom library</a>
        </section>
      </main>
    );
  }
  const inside = stories.filter((s) => s.fandoms.some((x) => sameTag(x, f.name) || f.aliases.some((a) => sameTag(a, x))));
  const following = isFollowing('fandoms', f.name);
  return (
    <main id="main" className="page fandom-page">
      <a href={hrefs.fandoms()}>← Fandom library</a>
      <header className="fandom-page__head">
        <p className="eyebrow">{f.group}</p>
        <h1>{f.name}</h1>
        {f.aliases.length > 0 && <p className="muted">Also known as {f.aliases.join(', ')}</p>}
        {editing ? (
          <div className="stack">
            <textarea rows={3} value={desc} maxLength={400} aria-label="Description" onChange={(e) => setDesc(e.target.value)} />
            <div className="row">
              <button type="button" className="btn btn--small" onClick={() => { saveFandom({ ...f, description: desc.trim() || undefined }); setEditing(false); }}>Save</button>
              <button type="button" className="btn btn--ghost btn--small" onClick={() => setEditing(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <p className="fandom-page__desc">
            {f.description ?? <span className="muted">No description yet.</span>}{' '}
            <button type="button" className="link-btn" onClick={() => setEditing(true)}>Edit</button>
          </p>
        )}
        <div className="row">
          <a className="btn" href={hrefs.filter('fandom', f.name)}>Search its stories</a>
          <button type="button" className={`btn btn--ghost${following ? ' is-on' : ''}`} aria-pressed={following} onClick={() => toggleFollow('fandoms', f.name)}>
            {following ? '✓ Following this fandom' : '+ Follow fandom'}
          </button>
          <a className="btn btn--ghost" href={hrefs.write('new')}>Write in this fandom</a>
        </div>
      </header>
      <div className="fandom-page__grid">
        <ManageList fandom={f} kind="characters" />
        <ManageList fandom={f} kind="relationships" />
      </div>
      <section aria-labelledby="fandom-stories">
        <h2 id="fandom-stories">Volumes in this wing ({inside.length})</h2>
        {inside.length === 0 ? (
          <p className="muted">No stories yet.</p>
        ) : (
          <ul className="book-row">
            {inside.map((s) => (
              <li key={s.id}>
                <a href={hrefs.landing(s.id)} aria-label={s.title}>
                  <BookCover title={s.title} author={authorName(s)} cover={getDesign(s.id).cover} />
                </a>
                <p className="book-row__title"><a href={hrefs.landing(s.id)}>{s.title}</a></p>
                <p className="muted">by {authorName(s)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
