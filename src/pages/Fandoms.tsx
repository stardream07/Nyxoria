import { useState, type FormEvent } from 'react';
import { useCommunity } from '../community';
import { BookCover } from '../components/Art';
import { authorName } from '../components/StoryMeta';
import { GROUP_ORDER } from '../content/fandomSeed';
import { hrefs } from '../router';
import { useApp } from '../store';
import { notify } from '../storage';
import { cleanTag, relationshipKind, sameTag, shipNamesOf } from '../taxonomy';
import type { Fandom } from '../types';

const OWN_SHELF = '__own';
/** Shelves with more fandoms than this show the first ones and a "Show all" button, unless you are searching. */
const SHELF_PREVIEW = 24;
const isShip = (v: string) => /\/|\s&\s/.test(v);
const SHIP_HINT = 'Write a relationship as "A/B" (romantic) or "A & B" (platonic).';

function AddFandom({ onDone }: { onDone: (name: string) => void }) {
  const { fandoms, getFandom, saveFandom } = useApp();
  const shelves = [...new Set([...GROUP_ORDER, ...fandoms.map((f) => f.group)])];
  const [name, setName] = useState('');
  const [shelf, setShelf] = useState('');
  const [ownShelf, setOwnShelf] = useState('');
  const [description, setDescription] = useState('');
  const [aliases, setAliases] = useState('');
  const [characters, setCharacters] = useState('');
  const [ships, setShips] = useState([{ ship: '', nick: '' }]);
  const [error, setError] = useState('');
  const setShip = (i: number, p: Partial<{ ship: string; nick: string }>) => setShips((all) => all.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = cleanTag(name);
    if (!n) return setError('Give the fandom a name.');
    const existing = getFandom(n);
    if (existing) return setError(`"${existing.name}" is already in the library${sameTag(existing.name, n) ? '' : ' (as another name)'}. Open it to add characters and ships.`);
    const group = shelf === OWN_SHELF ? cleanTag(ownShelf) : shelf;
    if (!group) return setError(shelf === OWN_SHELF ? 'Name your shelf.' : 'Choose a shelf.');
    const list = ships.map((s) => ({ ship: cleanTag(s.ship), nick: cleanTag(s.nick) })).filter((s) => s.ship || s.nick);
    if (list.some((s) => !s.ship)) return setError('A ship name needs its relationship, e.g. "Draco Malfoy/Harry Potter".');
    const bad = list.find((s) => !isShip(s.ship));
    if (bad) return setError(`"${bad.ship}": ${SHIP_HINT}`);
    const chars = characters.split(',').map(cleanTag).filter(Boolean);
    for (const s of list) for (const c of s.ship.split(/\s*(?:\/|\s&\s)\s*/)) if (c && !chars.some((x) => sameTag(x, c))) chars.push(c);
    const shipNames: Record<string, string[]> = {};
    for (const s of list) if (s.nick) shipNames[s.ship] = [...(shipNames[s.ship] ?? []), s.nick];
    saveFandom({
      name: n,
      group,
      description: description.trim() || undefined,
      aliases: aliases.split(',').map(cleanTag).filter(Boolean),
      characters: chars,
      relationships: [...new Set(list.map((s) => s.ship))],
      shipNames,
      source: 'local',
    });
    notify(`"${n}" is in the fandom library on this device.`);
    onDone(n);
  };
  return (
    <form className="panel add-fandom" onSubmit={submit} noValidate aria-labelledby="add-fandom">
      <h2 id="add-fandom">Add a fandom</h2>
      <label>Name<input type="text" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} /></label>
      <label>
        Shelf
        <select value={shelf} onChange={(e) => setShelf(e.target.value)}>
          <option value="">Choose a shelf</option>
          {shelves.map((g) => <option key={g} value={g}>{g}</option>)}
          <option value={OWN_SHELF}>A shelf of my own…</option>
        </select>
      </label>
      {shelf === OWN_SHELF && <label>Your shelf's name<input type="text" value={ownShelf} maxLength={60} placeholder="e.g. Audio dramas" onChange={(e) => setOwnShelf(e.target.value)} /></label>}
      <label>Other names (comma separated)<input type="text" value={aliases} placeholder="e.g. the full title, an abbreviation" onChange={(e) => setAliases(e.target.value)} /></label>
      <label>Description<textarea rows={3} value={description} maxLength={400} onChange={(e) => setDescription(e.target.value)} /></label>
      <label>Characters (comma separated)<input type="text" value={characters} onChange={(e) => setCharacters(e.target.value)} /></label>
      <fieldset className="add-fandom__ships">
        <legend>Ships (optional)</legend>
        <p className="hint">{SHIP_HINT} A ship name is the nickname fans use, like Drarry or Destiel. Characters in a ship are added for you.</p>
        {ships.map((s, i) => (
          <div key={i} className="add-fandom__ship">
            <label>Relationship<input type="text" value={s.ship} maxLength={100} placeholder="A/B or A & B" onChange={(e) => setShip(i, { ship: e.target.value })} /></label>
            <label>Ship name<input type="text" value={s.nick} maxLength={40} placeholder="optional" onChange={(e) => setShip(i, { nick: e.target.value })} /></label>
            {ships.length > 1 && <button type="button" className="link-btn" aria-label={`Remove ship ${i + 1}`} onClick={() => setShips((all) => all.filter((_, j) => j !== i))}>Remove</button>}
          </div>
        ))}
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setShips((all) => [...all, { ship: '', nick: '' }])}>+ Another ship</button>
      </fieldset>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button type="submit" className="btn">Add to the library</button>
    </form>
  );
}

export function FandomLibrary() {
  const { fandoms, stories } = useApp();
  const [q, setQ] = useState('');
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string[]>([]);
  const count = (f: Fandom) => stories.filter((s) => s.fandoms.some((x) => sameTag(x, f.name) || f.aliases.some((a) => sameTag(a, x)))).length;
  const lower = q.trim().toLowerCase();
  /** What the search matched besides the name, shown under the spine ("ship: Drarry"). */
  const why = (f: Fandom): string | null => {
    if (!lower || f.name.toLowerCase().includes(lower)) return null;
    const alias = f.aliases.find((a) => a.toLowerCase().includes(lower));
    if (alias) return alias;
    const nick = f.relationships.flatMap((r) => shipNamesOf(f, r).map((n) => ({ r, n }))).find((x) => x.n.toLowerCase().includes(lower));
    if (nick) return `${nick.n}: ${nick.r}`;
    const rel = f.relationships.find((r) => r.toLowerCase().includes(lower));
    if (rel) return rel;
    return f.characters.find((c) => c.toLowerCase().includes(lower)) ?? null;
  };
  const list = fandoms.filter((f) => !lower || f.name.toLowerCase().includes(lower) || why(f) !== null);
  const groups = [...new Set(list.map((f) => f.group))];
  const mineCount = fandoms.filter((f) => f.source === 'local').length;
  return (
    <main id="main" className="page library">
      <header className="library__head">
        <p className="eyebrow">The wings of the archive</p>
        <h1>Fandom library</h1>
        <p className="lede">
          {fandoms.length} fandoms, each with its own wing. Search by fandom, character or ship name (try Drarry), or add yours if it isn't here yet.
          {mineCount > 0 && ` ${mineCount} were added by readers on this device.`}
        </p>
      </header>
      <div className="library__tools">
        <label className="search">
          Search fandoms
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Fandom, character or ship" />
        </label>
        <button type="button" className="btn" aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? 'Close' : '+ Add a fandom'}</button>
      </div>
      {adding && <AddFandom onDone={(n) => { setAdding(false); window.location.hash = hrefs.fandom(n); }} />}
      {!lower && groups.length > 1 && (
        <nav className="library__shelves" aria-label="Shelves">
          {groups.map((g) => <a key={g} href={`#wing-${encodeURIComponent(g)}`} onClick={(e) => { e.preventDefault(); document.getElementById(`wing-${g}`)?.scrollIntoView({ behavior: 'smooth' }); }}>{g}</a>)}
        </nav>
      )}
      {groups.length === 0 && <p className="muted">No fandoms match. You can add it.</p>}
      {groups.map((g) => {
        const shelf = list.filter((f) => f.group === g);
        const full = !!lower || open.includes(g) || shelf.length <= SHELF_PREVIEW;
        return (
          <section key={g} className="library__wing" aria-labelledby={`wing-${g}`}>
            <h2 id={`wing-${g}`}>{g} <span className="library__n">{shelf.length}</span></h2>
            <ul className="spines">
              {(full ? shelf : shelf.slice(0, SHELF_PREVIEW)).map((f, i) => {
                const n = count(f);
                const w = why(f);
                return (
                  <li key={f.name} style={{ '--h': `${70 + ((i * 37) % 30)}%`, '--hue': `${(i * 47) % 360}` } as React.CSSProperties}>
                    <a className={`spine${n ? ' has-stories' : ''}${f.source === 'local' ? ' spine--local' : ''}`} href={hrefs.fandom(f.name)} aria-label={`${f.name}${w ? ` (${w})` : ''}, ${n} ${n === 1 ? 'story' : 'stories'}`}>
                      <span className="spine__name">{f.name}</span>
                      {w && <span className="spine__why">{w}</span>}
                      <span className="spine__count">{n}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
            {!full && (
              <button type="button" className="btn btn--ghost btn--small" onClick={() => setOpen((o) => [...o, g])}>
                Show all {shelf.length} on this shelf
              </button>
            )}
          </section>
        );
      })}
    </main>
  );
}

function ManageList({ fandom, kind }: { fandom: Fandom; kind: 'characters' | 'relationships' }) {
  const { addToFandom, addShipName } = useApp();
  const [v, setV] = useState('');
  const [nick, setNick] = useState('');
  const [hint, setHint] = useState('');
  const ships = kind === 'relationships';
  const add = (e: FormEvent) => {
    e.preventDefault();
    const val = cleanTag(v);
    const nn = cleanTag(nick);
    if (!val) return setHint(ships && nn ? 'Write the relationship the ship name belongs to.' : '');
    if (ships && !isShip(val)) return setHint(SHIP_HINT);
    const listed = fandom[kind].find((x) => sameTag(x, val));
    if (ships && nn) {
      if (shipNamesOf(fandom, val).some((x) => sameTag(x, nn))) return setHint(`"${nn}" is already a name for ${listed ?? val}.`);
      addShipName(fandom.name, listed ?? val, nn);
      for (const c of val.split(/\s*(?:\/|\s&\s)\s*/)) if (c && !fandom.characters.some((x) => sameTag(x, c))) addToFandom(fandom.name, 'characters', c);
    } else {
      if (listed) return setHint(`"${listed}" is already listed.${ships ? ' Add a ship name to name it.' : ''}`);
      addToFandom(fandom.name, kind, val);
    }
    setV('');
    setNick('');
    setHint('');
  };
  return (
    <section className="panel fandom-list">
      <h2>{ships ? 'Ships' : 'Characters'}</h2>
      {fandom[kind].length === 0 ? (
        <p className="muted">None listed yet.</p>
      ) : (
        <ul className="tags">
          {fandom[kind].map((c) => {
            const names = ships ? shipNamesOf(fandom, c) : [];
            return (
              <li key={c} className={ships ? `tag--${relationshipKind(c)}` : undefined}>
                <a href={hrefs.filter(ships ? 'rel' : 'char', c)}>{c}{names.length > 0 && <span className="tag__nick"> · {names.join(', ')}</span>}</a>
              </li>
            );
          })}
        </ul>
      )}
      <form className={`fandom-list__add${ships ? ' fandom-list__add--ship' : ''}`} onSubmit={add}>
        <input type="text" aria-label={ships ? 'New relationship' : 'New character'} placeholder={ships ? 'A/B or A & B' : 'Add a character'} value={v} maxLength={100} onChange={(e) => setV(e.target.value)} />
        {ships && <input type="text" aria-label="Ship name (optional)" placeholder="Ship name, e.g. Drarry" value={nick} maxLength={40} onChange={(e) => setNick(e.target.value)} />}
        <button type="submit" className="btn btn--ghost btn--small">Add</button>
      </form>
      {ships && <p className="hint">Name a ship that's already listed by typing it with its ship name.</p>}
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
