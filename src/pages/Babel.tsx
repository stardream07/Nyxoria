import { useState, type FormEvent } from 'react';
import { findLex, useCommunity } from '../community';
import { ReportButton, when } from '../components/CommunityPanel';
import { Icon } from '../components/Icon';
import { Engraving, Lantern, MarginNote, PaperCard } from '../components/Nyx';
import { UserChip } from '../components/Social';
import { TagPicker } from '../components/TagPicker';
import {
  LEX_LANGS,
  LEX_LIMITS,
  LEX_RELATIONS,
  LEX_SCENES,
  RELATION_KEYS,
  currentRevision,
  langOf,
  type LexEntry,
  type LexLang,
  type LexLink,
  type LexRelation,
  type LexVoice,
} from '../content/lexicon';
import { roomById } from '../content/rooms';
import { hrefs } from '../router';
import { notify } from '../storage';
import { sameTag } from '../taxonomy';
import { announce } from './Rooms';
import { useCorridor } from './Wings';

/**
 * The Babel Cabinet: words from the fiction people love, explained by the people who read and write it.
 * One shared summary per word (anyone may revise it; every revision is kept), individual voices underneath
 * (each owned by its writer), and connections across languages that always say how the words differ.
 */

/** Lower-case, without accents or tone marks, so "shizun" finds shīzūn. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const paragraphs = (s: string) => s.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
const tagOf = (e: LexEntry) => langOf(e.language).tag || undefined;

/** The term in its own script, tagged with its language so fonts and screen readers handle it. */
function Term({ e, as: Tag = 'span', className = '' }: { e: LexEntry; as?: 'span' | 'h1' | 'strong'; className?: string }) {
  return (
    <Tag className={`lex-term ${className}`} lang={tagOf(e)}>
      {e.term}
    </Tag>
  );
}

/** Links touching an entry, seen from that entry: the other end and how they relate. */
function connectionsOf(e: LexEntry, links: LexLink[], entries: LexEntry[]) {
  return links
    .filter((l) => l.from === e.id || l.to === e.id)
    .map((l) => ({ link: l, other: entries.find((x) => x.id === (l.from === e.id ? l.to : l.from))! }))
    .filter((x) => x.other);
}

/* ---------- The cabinet ---------- */

type Sort = 'az' | 'recent' | 'voices';
const SORTS: Record<Sort, string> = { az: 'A to Z', recent: 'Recently revised', voices: 'Most voices' };

export function BabelPage({ query }: { query: string }) {
  const c = useCommunity();
  const ref = useCorridor<HTMLElement>();
  const params = new URLSearchParams(query);
  const lang = (LEX_LANGS.some((l) => l.key === params.get('lang')) ? params.get('lang') : '') as LexLang | '';
  const scene = params.get('scene') ?? '';
  const sort: Sort = (params.get('sort') as Sort) in SORTS ? (params.get('sort') as Sort) : 'az';
  const [q, setQ] = useState(params.get('q') ?? '');
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(query);
    if (v) p.set(k, v);
    else p.delete(k);
    window.location.hash = hrefs.babel(p.toString());
  };
  const scenes = [...new Set(c.lexicon.flatMap((e) => e.scenes))].sort((a, b) => a.localeCompare(b));
  const needle = fold(q.trim());
  const key = (e: LexEntry) => fold(e.romanization || e.term);
  const list = c.lexicon
    .filter((e) => !lang || e.language === lang)
    .filter((e) => !scene || e.scenes.some((s) => sameTag(s, scene)))
    .filter((e) => {
      if (!needle) return true;
      const r = currentRevision(e);
      return [e.term, e.romanization, r.gloss, r.summary, ...e.scenes].some((s) => fold(s).includes(needle));
    })
    .sort((a, b) =>
      sort === 'recent' ? currentRevision(b).at - currentRevision(a).at : sort === 'voices' ? b.voices.length - a.voices.length || key(a).localeCompare(key(b)) : key(a).localeCompare(key(b)),
    );

  return (
    <main id="main" className="wing babel">
      <header ref={ref} className="wing-head babel__head">
        <div className="wing-head__art" aria-hidden="true">
          <Engraving id="drawbridge" />
        </div>
        <Lantern className="wing-head__lantern wing-head__lantern--l" size={40} />
        <div className="wing-head__text">
          <p className="eyebrow">A wing of Nyxoria</p>
          <h1>The Babel Cabinet</h1>
          <p className="lede">
            Words from the stories we love, explained by the people who read and write them. Each word has a summary everyone can improve and voices from
            individual readers. Connections show which words are close. They never claim two words mean the same thing.
          </p>
          <a className="btn btn--parchment" href={hrefs.lexNew()}><Icon name="plus" size={16} /> Add a word</a>
        </div>
      </header>
      <div className="page babel__body">
        <div className="gallery__filters babel__filters" role="search">
          <label>
            <span className="sr-only">Search the cabinet</span>
            <input type="search" value={q} placeholder="Search words or meanings" onChange={(e) => setQ(e.target.value)} aria-label="Search the cabinet" />
          </label>
          <div className="segmented" role="group" aria-label="Language">
            <button type="button" aria-pressed={!lang} onClick={() => set('lang', '')}>All</button>
            {LEX_LANGS.filter((l) => l.key !== 'other' || c.lexicon.some((e) => e.language === 'other')).map((l) => (
              <button key={l.key} type="button" aria-pressed={lang === l.key} onClick={() => set('lang', l.key)}>{l.label}</button>
            ))}
          </div>
          <label>
            Where it lives
            <select value={scene} onChange={(e) => set('scene', e.target.value)} aria-label="Where it lives">
              <option value="">Everywhere</option>
              {scenes.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label>
            Order
            <select value={sort} onChange={(e) => set('sort', e.target.value === 'az' ? '' : e.target.value)} aria-label="Order">
              {(Object.keys(SORTS) as Sort[]).map((s) => <option key={s} value={s}>{SORTS[s]}</option>)}
            </select>
          </label>
          <p className="hint" role="status">{list.length} {list.length === 1 ? 'word' : 'words'}</p>
        </div>
        {list.length === 0 ? (
          <section className="empty empty--small">
            <h2>{c.lexicon.length ? 'No word like that in the drawers' : 'The cabinet is empty'}</h2>
            <p>{needle ? 'If you know this word, you could write the first entry for it.' : 'Try another language or place.'}</p>
            <a className="btn" href={hrefs.lexNew(q.trim())}>{q.trim() ? `Add “${q.trim()}”` : 'Add a word'}</a>
          </section>
        ) : (
          <ul className="lex-cards">
            {list.map((e, i) => {
              const r = currentRevision(e);
              const links = connectionsOf(e, c.lexLinks, c.lexicon).length;
              return (
                <li key={e.id}>
                  <PaperCard as="a" href={hrefs.lex(e.id)} tilt={[-1.2, 0.6, -0.4, 1][i % 4]} className="lex-card">
                    <span className="lex-card__drawer">{langOf(e.language).label}</span>
                    <Term e={e} className="lex-card__term" />
                    {e.romanization && <span className="lex-card__roman">{e.romanization}</span>}
                    <span className="lex-card__gloss">{r.gloss}</span>
                    <span className="lex-card__meta">
                      {e.voices.length} {e.voices.length === 1 ? 'voice' : 'voices'} · {links} {links === 1 ? 'connection' : 'connections'}
                    </span>
                  </PaperCard>
                </li>
              );
            })}
          </ul>
        )}
        <MarginNote tilt={-2} className="wing__note">some words have no twin</MarginNote>
      </div>
    </main>
  );
}

/* ---------- One word ---------- */

export function LexPage({ id }: { id: string }) {
  const c = useCommunity();
  const e = c.getLex(id);
  if (!e) {
    return (
      <main id="main" className="page">
        <section className="empty">
          <h1>That drawer is empty</h1>
          <p>The word may have been removed, or it was added on another device.</p>
          <a className="btn" href={hrefs.babel()}>Back to the Babel Cabinet</a>
        </section>
      </main>
    );
  }
  return (
    <main id="main" className="page lex">
      <a href={hrefs.babel()}>← The Babel Cabinet</a>
      <header className="lex__head">
        <p className="lex__drawer">{langOf(e.language).label}</p>
        <Term e={e} as="h1" className="lex__term" />
        {e.romanization && <p className="lex__roman">{e.romanization}</p>}
        {e.scenes.length > 0 && (
          <p className="card__tags">
            {e.scenes.map((s) => <a key={s} className="tag-btn" href={hrefs.babel(new URLSearchParams({ scene: s }).toString())}>{s}</a>)}
          </p>
        )}
      </header>
      <div className="lex__layout">
        <div className="lex__main">
          <SharedSummary e={e} />
          <Voices e={e} />
        </div>
        <Connections e={e} />
      </div>
    </main>
  );
}

function SharedSummary({ e }: { e: LexEntry }) {
  const c = useCommunity();
  const r = currentRevision(e);
  const [editing, setEditing] = useState(false);
  const [history, setHistory] = useState(false);
  const [f, setF] = useState({ gloss: r.gloss, summary: r.summary, note: '' });
  const [shown, setShown] = useState(false);
  const writers = new Set(e.revisions.map((x) => x.authorId)).size;
  const errors: string[] = [];
  if (!f.gloss.trim()) errors.push('Write the one-line meaning.');
  if (f.summary.trim().length < LEX_LIMITS.summaryMin) errors.push(`Write a summary of at least ${LEX_LIMITS.summaryMin} characters.`);
  if (!f.note.trim()) errors.push('Say what you changed. It is shown in the history.');
  if (f.gloss.trim() === r.gloss && f.summary.trim() === r.summary) errors.push('Nothing has changed yet.');
  const save = (ev: FormEvent) => {
    ev.preventDefault();
    if (errors.length) return setShown(true);
    c.reviseLex(e.id, f);
    setEditing(false);
    setShown(false);
    notify(`Revision ${e.revisions.length + 1} of “${e.term}” is saved. The earlier versions stay in the history.`);
  };
  return (
    <section className="lex-summary panel" aria-labelledby="lex-summary">
      <h2 id="lex-summary">Shared summary</h2>
      {!editing ? (
        <>
          <p className="lex-summary__gloss">{r.gloss}</p>
          {paragraphs(r.summary).map((p, i) => <p key={i}>{p}</p>)}
          <p className="hint lex-summary__by">
            Revision {e.revisions.length}, by <UserChip id={r.authorId} /> on {when(r.at)}. {writers === 1 ? 'One person has' : `${writers} people have`} written this summary.
          </p>
          <div className="row">
            <button type="button" className="btn btn--ghost btn--small" onClick={() => { setF({ gloss: r.gloss, summary: r.summary, note: '' }); setEditing(true); }}>
              Improve this summary
            </button>
            <button type="button" className="btn btn--ghost btn--small" aria-expanded={history} onClick={() => setHistory((h) => !h)}>
              History ({e.revisions.length})
            </button>
            <ReportButton kind="lexicon" targetId={e.id} label="Report this entry" />
          </div>
        </>
      ) : (
        <form className="stack" onSubmit={save} noValidate>
          {shown && errors.length > 0 && (
            <div className="error-box" role="alert">
              <ul>{errors.map((m) => <li key={m}>{m}</li>)}</ul>
            </div>
          )}
          <p className="hint">This summary belongs to everyone. Your change becomes a new revision, and anyone can bring back an earlier one.</p>
          <label>
            In one line
            <input type="text" value={f.gloss} maxLength={LEX_LIMITS.gloss} onChange={(ev) => setF({ ...f, gloss: ev.target.value })} />
          </label>
          <label>
            Summary
            <textarea rows={8} value={f.summary} maxLength={LEX_LIMITS.summary} onChange={(ev) => setF({ ...f, summary: ev.target.value })} />
          </label>
          <label>
            What did you change?
            <input type="text" value={f.note} maxLength={LEX_LIMITS.note} placeholder="e.g. Added the female form of address" onChange={(ev) => setF({ ...f, note: ev.target.value })} />
          </label>
          <div className="row">
            <button type="submit" className="btn btn--small">Save revision</button>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => { setEditing(false); setShown(false); }}>Cancel</button>
          </div>
        </form>
      )}
      {history && (
        <ol className="lex-history" aria-label="Revision history" reversed>
          {[...e.revisions].reverse().map((x) => {
            const n = e.revisions.indexOf(x) + 1;
            const current = n === e.revisions.length;
            return (
              <li key={x.id}>
                <p>
                  <strong>Revision {n}</strong>{current && ' (current)'} · <UserChip id={x.authorId} /> · {when(x.at)}
                </p>
                <p className="hint">{x.note}</p>
                <details>
                  <summary>Read this version</summary>
                  <div className="lex-history__text">
                    <p className="lex-summary__gloss">{x.gloss}</p>
                    {paragraphs(x.summary).map((p, i) => <p key={i}>{p}</p>)}
                  </div>
                </details>
                {!current && (
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => {
                      c.restoreLex(e.id, x.id);
                      notify(`Revision ${n} is back as revision ${e.revisions.length + 1}. The history keeps every version.`);
                    }}
                  >
                    Restore this version
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function Voices({ e }: { e: LexEntry }) {
  const c = useCommunity();
  const [editing, setEditing] = useState<string | null>(null);
  const reported = (v: LexVoice) => c.myReports.some((r) => r.kind === 'voice' && r.targetId === v.id);
  const voices = [...e.voices].sort((a, b) => b.helpful.length - a.helpful.length || a.at - b.at);
  const mineAlready = e.voices.some((v) => v.authorId === c.meId);
  return (
    <section className="lex-voices" aria-labelledby="lex-voices">
      <h2 id="lex-voices">Voices ({e.voices.length})</h2>
      <p className="hint">How individual readers and writers know this word. Each voice belongs to the person who wrote it; only they can change it.</p>
      {voices.length === 0 && <p className="muted">No voices yet. Yours could be the first.</p>}
      <ul className="lex-voices__list">
        {voices.map((v, i) =>
          reported(v) ? (
            <li key={v.id} className="lex-voice lex-voice--reported panel"><p className="muted">You reported this voice. It stays hidden for you.</p></li>
          ) : (
            <li key={v.id}>
              <PaperCard className="lex-voice" tilt={i % 2 ? 0.5 : -0.5}>
                <p className="lex-voice__who">
                  <UserChip id={v.authorId} />
                  {v.from && <span className="lex-voice__from">{v.from}</span>}
                </p>
                {editing === v.id ? (
                  <VoiceForm
                    initial={v}
                    submitLabel="Save"
                    onSubmit={(x) => { c.updateVoice(e.id, v.id, x); setEditing(null); }}
                    onCancel={() => setEditing(null)}
                  />
                ) : (
                  paragraphs(v.text).map((p, k) => <p key={k} className="lex-voice__text">{p}</p>)
                )}
                <p className="lex-voice__foot">
                  <span className="hint">{when(v.at)}{v.updatedAt ? ' · edited' : ''}</span>
                  <button
                    type="button"
                    className={`btn btn--small${v.helpful.includes(c.meId) ? '' : ' btn--ghost'}`}
                    aria-pressed={v.helpful.includes(c.meId)}
                    disabled={v.authorId === c.meId}
                    title={v.authorId === c.meId ? "You can't mark your own voice" : undefined}
                    onClick={() => c.toggleHelpful(e.id, v.id)}
                  >
                    Helpful ({v.helpful.length})
                  </button>
                  {v.authorId === c.meId ? (
                    editing !== v.id && (
                      <>
                        <button type="button" className="link-btn" onClick={() => setEditing(v.id)}>Edit</button>
                        <button
                          type="button"
                          className="link-btn link-btn--danger"
                          onClick={() => {
                            if (!window.confirm('Remove your voice from this word?')) return;
                            c.deleteVoice(e.id, v.id);
                          }}
                        >
                          Remove
                        </button>
                      </>
                    )
                  ) : (
                    <ReportButton kind="voice" targetId={v.id} label="Report" />
                  )}
                </p>
              </PaperCard>
            </li>
          ),
        )}
      </ul>
      <div className="lex-voices__add panel">
        <h3>{mineAlready ? 'Add another voice' : 'Add your voice'}</h3>
        <p className="hint">Say how you know this word: where you met it, what it feels like to you, how you would translate it, or why you wouldn't.</p>
        <VoiceForm
          key={e.voices.length}
          initial={{ text: '', from: '' }}
          submitLabel="Add my voice"
          onSubmit={(x) => {
            c.addVoice(e.id, x);
            notify('Your voice is in the cabinet.');
          }}
        />
      </div>
    </section>
  );
}

function VoiceForm({ initial, submitLabel, onSubmit, onCancel }: { initial: { text: string; from: string }; submitLabel: string; onSubmit: (v: { text: string; from: string }) => void; onCancel?: () => void }) {
  const [v, setV] = useState(initial);
  const [err, setErr] = useState('');
  const patch = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  return (
    <form
      className="stack lex-voice-form"
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!v.text.trim()) return setErr('Write something first.');
        setErr('');
        onSubmit(v);
      }}
    >
      {err && <p className="error-box" role="alert">{err}</p>}
      <label>
        Your voice
        <textarea rows={4} value={v.text} maxLength={LEX_LIMITS.voice} onChange={(ev) => patch({ text: ev.target.value })} />
      </label>
      <label>
        Where you're reading from (optional)
        <input type="text" value={v.from} maxLength={LEX_LIMITS.from} placeholder="e.g. Reads danmei in Chinese and in fan translation" onChange={(ev) => patch({ from: ev.target.value })} />
      </label>
      <div className="row">
        <button type="submit" className="btn btn--small">{submitLabel}</button>
        {onCancel && <button type="button" className="btn btn--ghost btn--small" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function Connections({ e }: { e: LexEntry }) {
  const c = useCommunity();
  const list = connectionsOf(e, c.lexLinks, c.lexicon);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<{ to: string; relation: LexRelation | ''; note: string }>({ to: '', relation: '', note: '' });
  const [err, setErr] = useState<string[]>([]);
  const others = c.lexicon.filter((x) => x.id !== e.id);
  // Following a thread into another language opens the Translators' Alcove.
  const follow = (other: LexEntry) => {
    if (other.language !== e.language && c.discover('alcove')) announce(c.meId, roomById('alcove')!);
  };
  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    const errors: string[] = [];
    if (!f.to) errors.push('Choose the word to connect.');
    if (!f.relation) errors.push('Choose how they are related.');
    if (f.note.trim().length < LEX_LIMITS.linkNoteMin) errors.push(`Say how they are alike and how they differ (at least ${LEX_LIMITS.linkNoteMin} characters).`);
    if (!errors.length && !c.addLexLink({ from: e.id, to: f.to, relation: f.relation as LexRelation, note: f.note })) errors.push('These two words are already connected that way.');
    setErr(errors);
    if (errors.length) return;
    setF({ to: '', relation: '', note: '' });
    setOpen(false);
    notify('The connection is in the cabinet.');
  };
  return (
    <aside className="lex-links panel" aria-labelledby="lex-links">
      <h2 id="lex-links">Connections</h2>
      <p className="hint">Related words, often in other languages. A connection never means the words are the same; each note says how they differ.</p>
      {list.length === 0 ? (
        <p className="muted">Not connected to anything yet.</p>
      ) : (
        <ul className="lex-links__list">
          {list.map(({ link, other }) => (
            <li key={link.id} className="lex-link">
              <p className="lex-link__rel">{LEX_RELATIONS[link.relation].label}</p>
              <a className="lex-link__to" href={hrefs.lex(other.id)} onClick={() => follow(other)}>
                <Term e={other} />
                {other.romanization && <span className="lex-link__roman">{other.romanization}</span>}
                <span className="lex-link__lang">{langOf(other.language).label}</span>
              </a>
              <p className="lex-link__note">{link.note}</p>
              <p className="hint">
                Connected by <UserChip id={link.authorId} />
                {link.authorId === c.meId && (
                  <>
                    {' · '}
                    <button type="button" className="link-btn" onClick={() => c.removeLexLink(link.id)}>Remove</button>
                  </>
                )}
              </p>
            </li>
          ))}
        </ul>
      )}
      {!open ? (
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setOpen(true)} disabled={!others.length}>Connect another word</button>
      ) : (
        <form className="stack lex-link-form" onSubmit={submit} noValidate>
          {err.length > 0 && (
            <div className="error-box" role="alert">
              <ul>{err.map((m) => <li key={m}>{m}</li>)}</ul>
            </div>
          )}
          <label>
            Connect to
            <select value={f.to} onChange={(ev) => setF({ ...f, to: ev.target.value })}>
              <option value="">Choose a word</option>
              {LEX_LANGS.filter((l) => others.some((x) => x.language === l.key)).map((l) => (
                <optgroup key={l.key} label={l.label}>
                  {others.filter((x) => x.language === l.key).map((x) => (
                    <option key={x.id} value={x.id}>{x.term}{x.romanization ? ` (${x.romanization})` : ''}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <fieldset className="lex-rel-options">
            <legend>How are they related?</legend>
            {RELATION_KEYS.map((k) => (
              <label key={k} className="toggle">
                <input type="radio" name="lex-relation" value={k} checked={f.relation === k} onChange={() => setF({ ...f, relation: k })} />
                <span><strong>{LEX_RELATIONS[k].label}</strong> <small className="hint">{LEX_RELATIONS[k].hint}</small></span>
              </label>
            ))}
          </fieldset>
          <label>
            How are they alike, and how do they differ?
            <textarea rows={3} value={f.note} maxLength={LEX_LIMITS.linkNote} onChange={(ev) => setF({ ...f, note: ev.target.value })} />
          </label>
          <div className="row">
            <button type="submit" className="btn btn--small">Connect</button>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => { setOpen(false); setErr([]); }}>Cancel</button>
          </div>
        </form>
      )}
    </aside>
  );
}

/* ---------- A new word ---------- */

export function LexForm({ query }: { query: string }) {
  const c = useCommunity();
  const [f, setF] = useState({
    term: new URLSearchParams(query).get('term') ?? '',
    language: '' as LexLang | '',
    romanization: '',
    scenes: [] as string[],
    gloss: '',
    summary: '',
    voice: '',
    from: '',
  });
  const [shown, setShown] = useState(false);
  const patch = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const dup = f.term.trim() && f.language ? findLex(c.db, f.term, f.language) : undefined;
  const errors: string[] = [];
  if (!f.term.trim()) errors.push('Write the word or phrase.');
  if (!f.language) errors.push('Choose its language.');
  if (f.language && f.language !== 'en' && !f.romanization.trim()) errors.push('Add how it is read in Latin letters, so readers who don’t read the script can say it.');
  if (!f.gloss.trim()) errors.push('Write the one-line meaning.');
  if (f.summary.trim().length < LEX_LIMITS.summaryMin) errors.push(`Write a summary of at least ${LEX_LIMITS.summaryMin} characters.`);
  if (dup) errors.push('This word is already in the cabinet.');
  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (errors.length) return setShown(true);
    const id = c.addLex({
      term: f.term,
      romanization: f.romanization,
      language: f.language as LexLang,
      scenes: f.scenes,
      gloss: f.gloss,
      summary: f.summary,
      voice: f.voice.trim() ? { text: f.voice, from: f.from } : undefined,
    });
    if (!id) return setShown(true);
    notify(`“${f.term.trim()}” is in the Babel Cabinet. Anyone can now improve its summary or add a voice.`);
    window.location.hash = hrefs.lex(id);
  };
  return (
    <main id="main" className="page lex-form">
      <a href={hrefs.babel()}>← The Babel Cabinet</a>
      <h1>Add a word</h1>
      <p className="lede">
        Explain a word from the stories you read as you would to a friend. Write in your own words. Once it is in, the summary belongs to everyone, and your
        own voice stays yours.
      </p>
      <form className="panel stack" onSubmit={submit} noValidate>
        {shown && errors.length > 0 && (
          <div className="error-box" role="alert">
            <p>Before it goes in the cabinet:</p>
            <ul>{errors.map((m) => <li key={m}>{m}</li>)}</ul>
            {dup && <p><a href={hrefs.lex(dup.id)}>Open “{dup.term}”</a> to improve its summary or add your voice.</p>}
          </div>
        )}
        <label>
          Word or phrase (required)
          <input type="text" value={f.term} maxLength={LEX_LIMITS.term} lang={f.language ? langOf(f.language).tag || undefined : undefined} onChange={(ev) => patch({ term: ev.target.value })} />
          <span className="hint">In its own script, e.g. 师兄, 선배 or ツンデレ.</span>
        </label>
        <label>
          Language (required)
          <select value={f.language} onChange={(ev) => patch({ language: ev.target.value as LexLang })}>
            <option value="">Choose</option>
            {LEX_LANGS.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
          </select>
        </label>
        <label>
          How it is read {f.language === 'en' ? '(optional)' : '(required)'}
          <input type="text" value={f.romanization} maxLength={LEX_LIMITS.romanization} placeholder="e.g. shīxiōng, seonbae, tsundere" onChange={(ev) => patch({ romanization: ev.target.value })} />
          <span className="hint">In Latin letters: pinyin, Revised Romanization, Hepburn, or the spelling fans use.</span>
        </label>
        <TagPicker label="Where it lives" value={f.scenes} onChange={(v) => patch({ scenes: v })} groups={[{ group: 'Places', options: LEX_SCENES }]} max={8} placeholder="Search or add a place, e.g. Danmei" />
        <label>
          In one line (required)
          <input type="text" value={f.gloss} maxLength={LEX_LIMITS.gloss} onChange={(ev) => patch({ gloss: ev.target.value })} />
          <span className="hint">What it is, in plain words. Not a translation: say what it does.</span>
        </label>
        <label>
          Summary (required)
          <textarea rows={7} value={f.summary} maxLength={LEX_LIMITS.summary} onChange={(ev) => patch({ summary: ev.target.value })} />
          <span className="hint">Where it comes from, how it is used, and what gets lost in translation. Leave a blank line between paragraphs.</span>
        </label>
        <fieldset className="stack">
          <legend>Your own voice (optional)</legend>
          <label>
            Your voice
            <textarea rows={3} value={f.voice} maxLength={LEX_LIMITS.voice} onChange={(ev) => patch({ voice: ev.target.value })} />
          </label>
          <label>
            Where you're reading from
            <input type="text" value={f.from} maxLength={LEX_LIMITS.from} onChange={(ev) => patch({ from: ev.target.value })} />
          </label>
        </fieldset>
        <div className="row">
          <button type="submit" className="btn">Put it in the cabinet</button>
          <a className="btn btn--ghost" href={hrefs.babel()}>Cancel</a>
        </div>
      </form>
    </main>
  );
}
