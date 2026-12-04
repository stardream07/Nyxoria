import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { aiGloss, type AiStatus } from '../ai/director';
import type { GlossSuggestion } from '../ai/shapes';
import { useCommunity } from '../community';
import { LEX_LANGS, langOf, type LexLang } from '../content/lexicon';
import { uid, type StoryDesign } from '../design';
import { GLOSS_LIMITS, cabinetWordsIn, countTerm, fold, langTag, noteFromCabinet, type GlossNote } from '../glossary';
import { hrefs } from '../router';
import { notify } from '../storage';
import { parseChapter } from '../text';
import type { Story } from '../types';
import { OriginBadge } from './SuggestionReview';

interface Form {
  id?: string;
  term: string;
  romanization: string;
  language: LexLang | '';
  note: string;
  lexId: string;
  source: 'author' | 'ai';
}
const blank = (term = ''): Form => ({ term, romanization: '', language: '', note: '', lexId: '', source: 'author' });

/** The sentence a word first appears in, for AI context. Only this sentence is sent, never the story. */
function sentenceWith(text: string, term: string): string {
  const i = text.toLowerCase().indexOf(term.toLowerCase());
  if (i < 0) return '';
  const start = Math.max(text.lastIndexOf('.', i), text.lastIndexOf('\n', i), text.lastIndexOf('。', i)) + 1;
  const ends = ['.', '!', '?', '\n', '。'].map((c) => text.indexOf(c, i + term.length)).filter((n) => n >= 0);
  return text.slice(start, ends.length ? Math.min(...ends) + 1 : undefined).trim().slice(0, 500);
}

function aiReason(s: AiStatus | null): string | null {
  if (!s) return 'Checking for an AI service…';
  if (s.text) return null;
  return s.reachable ? 'No AI service is configured on this server.' : 'The AI server is not running here (static hosting).';
}

/**
 * Glossary notes for a story. The writer explains words readers may not know; each note can link to a
 * Babel Cabinet entry. Cabinet words already in the story are offered as starting points, and AI help is
 * a suggestion the writer can use or dismiss.
 */
export function GlossaryTool({ story, design, update, status, prefill, onPrefillUsed }: { story: Story; design: StoryDesign; update: (fn: (d: StoryDesign) => StoryDesign) => void; status: AiStatus | null; prefill?: string; onPrefillUsed: () => void }) {
  const c = useCommunity();
  const [f, setF] = useState<Form | null>(null);
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ai, setAi] = useState<GlossSuggestion | null>(null);
  const notes = design.glossary;
  const text = useMemo(() => story.chapters.map((ch) => parseChapter(ch.body, story.format).blocks.filter((b) => b.kind === 'p').map((b) => b.text).join('\n\n')).join('\n\n'), [story]);
  const fromCabinet = useMemo(
    () => cabinetWordsIn(text, c.lexicon).filter(({ entry, found }) => !notes.some((n) => n.lexId === entry.id || fold(n.term) === fold(found))),
    [text, c.lexicon, notes],
  );
  const reason = aiReason(status);

  // Words selected in the preview open the form.
  useEffect(() => {
    if (!prefill) return;
    const existing = notes.find((n) => fold(n.term) === fold(prefill));
    setF(existing ? { ...existing, lexId: existing.lexId ?? '' } : blank(prefill.trim().slice(0, GLOSS_LIMITS.term)));
    setAi(null);
    setShown(false);
    onPrefillUsed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  const patch = (p: Partial<Form>) => setF((x) => (x ? { ...x, ...p } : x));
  const count = f ? countTerm(text, f.term) : 0;
  const errors: string[] = [];
  if (f) {
    if (!f.term.trim()) errors.push('Write the word or phrase, as it appears in the story.');
    if (!f.note.trim()) errors.push('Write the note readers will see.');
    if (notes.some((n) => n.id !== f.id && fold(n.term) === fold(f.term))) errors.push('This word already has a note. Edit that one instead.');
  }

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!f || errors.length) return setShown(true);
    const now = Date.now();
    const old = f.id ? notes.find((n) => n.id === f.id) : undefined;
    const note: GlossNote = {
      id: f.id ?? uid('gl'),
      term: f.term.trim().slice(0, GLOSS_LIMITS.term),
      note: f.note.trim().slice(0, GLOSS_LIMITS.note),
      romanization: f.romanization.trim().slice(0, GLOSS_LIMITS.romanization),
      language: f.language,
      lexId: f.lexId || undefined,
      authorId: old?.authorId ?? c.meId,
      // Once AI helped write a note it stays labelled, even after edits.
      source: old?.source === 'ai' || f.source === 'ai' ? 'ai' : 'author',
      at: old?.at ?? now,
      updatedAt: old ? now : undefined,
    };
    update((d) => ({ ...d, glossary: old ? d.glossary.map((n) => (n.id === old.id ? note : n)) : [...d.glossary, note] }));
    notify(count ? `The note on “${note.term}” is saved. Readers see it where the word first appears in each chapter.` : `The note on “${note.term}” is saved. The word isn't in the story yet, so readers won't see it until it is.`);
    setF(null);
    setAi(null);
    setShown(false);
  };

  const suggest = async () => {
    if (!f?.term.trim()) return setShown(true);
    setBusy(true);
    try {
      setAi(await aiGloss(f.term.trim(), sentenceWith(text, f.term.trim()), c.lexicon.map((e) => ({ id: e.id, term: e.term, language: e.language }))));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'The AI service did not answer.', 'error');
    }
    setBusy(false);
  };

  return (
    <div className="tool glossary-tool stack">
      <p className="hint">
        Explain words readers may not know. A marked word opens your note; it shows in both reading modes and readers can turn marks off. Select words in the
        preview to start a note on them.
      </p>

      {!f && fromCabinet.length > 0 && (
        <section className="panel glossary-tool__found" aria-labelledby="gloss-found">
          <h3 id="gloss-found">Babel Cabinet words in this story</h3>
          <ul className="glossary-tool__list">
            {fromCabinet.map(({ entry, found, count: n }) => (
              <li key={entry.id}>
                <span>
                  <strong>{found}</strong>
                  {found !== entry.term && <> (<span lang={langTag(entry.language)}>{entry.term}</span>)</>} · {n} {n === 1 ? 'time' : 'times'}
                </span>
                <button type="button" className="btn btn--ghost btn--small" onClick={() => { setF({ ...blank(), ...noteFromCabinet(entry, found), lexId: entry.id }); setAi(null); }}>
                  Start from the cabinet
                </button>
              </li>
            ))}
          </ul>
          <p className="hint">This copies the cabinet's one-line meaning into a note for you to read and change. Nothing is added until you save.</p>
        </section>
      )}

      {f ? (
        <form className="panel stack glossary-tool__form" onSubmit={save} noValidate aria-labelledby="gloss-form">
          <h3 id="gloss-form">{f.id ? `Edit the note on “${f.term}”` : 'New glossary note'}</h3>
          {shown && errors.length > 0 && (
            <div className="error-box" role="alert">
              <ul>{errors.map((m) => <li key={m}>{m}</li>)}</ul>
            </div>
          )}
          <label>
            Word or phrase
            <input type="text" value={f.term} maxLength={GLOSS_LIMITS.term} lang={langTag(f.language)} onChange={(e) => patch({ term: e.target.value })} />
            <span className="hint" role="status">{f.term.trim() ? (count ? `Appears ${count} ${count === 1 ? 'time' : 'times'} in the story.` : 'Not in the story text yet.') : 'Spell it as it appears in the story.'}</span>
          </label>
          <label>
            Reading (optional)
            <input type="text" value={f.romanization} maxLength={GLOSS_LIMITS.romanization} placeholder="e.g. hyeong, shīzūn" onChange={(e) => patch({ romanization: e.target.value })} />
          </label>
          <label>
            Language
            <select value={f.language} onChange={(e) => patch({ language: e.target.value as LexLang | '' })}>
              <option value="">Not set</option>
              {LEX_LANGS.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}
            </select>
          </label>
          <label>
            Note
            <textarea rows={3} value={f.note} maxLength={GLOSS_LIMITS.note} onChange={(e) => patch({ note: e.target.value })} />
            <span className="hint">{f.note.length} / {GLOSS_LIMITS.note}</span>
          </label>
          <label>
            Babel Cabinet entry (optional)
            <select value={f.lexId} onChange={(e) => patch({ lexId: e.target.value })}>
              <option value="">None</option>
              {LEX_LANGS.filter((l) => c.lexicon.some((e) => e.language === l.key)).map((l) => (
                <optgroup key={l.key} label={l.label}>
                  {c.lexicon.filter((e) => e.language === l.key).map((e) => <option key={e.id} value={e.id}>{e.term}{e.romanization ? ` (${e.romanization})` : ''}</option>)}
                </optgroup>
              ))}
            </select>
            <span className="hint">Readers can follow it to the cabinet's shared summary and voices. <a href={hrefs.lexNew(f.term.trim())}>Not there? Add the word.</a></span>
          </label>

          <div className="glossary-tool__ai">
            <button type="button" className="btn btn--ghost btn--small" onClick={suggest} disabled={busy || !!reason}>{busy ? 'Asking…' : 'Suggest with AI'}</button>
            {reason ? <span className="hint">{reason}</span> : <span className="hint">Sends only this word and its sentence. You choose what to keep.</span>}
          </div>
          {ai && (
            <section className="suggestion glossary-tool__suggestion" aria-label="AI suggestion">
              <p><OriginBadge source="ai" /></p>
              {ai.romanization && <p><strong>Reading:</strong> {ai.romanization}</p>}
              <p>{ai.gloss}</p>
              {ai.related.length > 0 && (
                <p className="hint">
                  Related in the cabinet:{' '}
                  {ai.related.map((id, i) => {
                    const e = c.getLex(id);
                    return e ? <span key={id}>{i > 0 && ', '}<a href={hrefs.lex(id)} lang={langTag(e.language)}>{e.term}</a></span> : null;
                  })}
                </p>
              )}
              <div className="row">
                <button
                  type="button"
                  className="btn btn--small"
                  onClick={() => {
                    patch({ note: ai.gloss, romanization: f.romanization || ai.romanization, lexId: f.lexId || ai.related[0] || '', source: 'ai' });
                    setAi(null);
                  }}
                >
                  Use this
                </button>
                <button type="button" className="btn btn--ghost btn--small" onClick={() => setAi(null)}>Dismiss</button>
              </div>
            </section>
          )}
          {f.source === 'ai' && <p className="hint"><OriginBadge source="ai" edited /> Readers will see “AI-assisted, written by {c.displayName(c.meId)}”.</p>}

          <div className="row">
            <button type="submit" className="btn">{f.id ? 'Save note' : 'Add note'}</button>
            <button type="button" className="btn btn--ghost" onClick={() => { setF(null); setAi(null); setShown(false); }}>Cancel</button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn btn--small" onClick={() => setF(blank())}>+ New note</button>
      )}

      <section aria-labelledby="gloss-notes">
        <h3 id="gloss-notes">Notes in this story ({notes.length})</h3>
        {notes.length === 0 ? (
          <p className="muted">None yet.</p>
        ) : (
          <ul className="glossary-tool__notes">
            {notes.map((n) => {
              const lex = n.lexId ? c.getLex(n.lexId) : undefined;
              const k = countTerm(text, n.term);
              return (
                <li key={n.id} className="panel">
                  <p className="glossary-tool__term">
                    <strong lang={langTag(n.language)}>{n.term}</strong>
                    {n.romanization && <span className="muted"> {n.romanization}</span>}
                    {n.language && <span className="hint"> · {langOf(n.language).label}</span>}
                  </p>
                  <p>{n.note}</p>
                  <p className="hint">
                    {n.source === 'ai' ? `AI-assisted, written by ${c.displayName(n.authorId)}` : `Note by ${c.displayName(n.authorId)}`} · {k ? `marked in the text (${k} ${k === 1 ? 'time' : 'times'})` : 'not in the text yet'}
                    {lex && <> · links to <a href={hrefs.lex(lex.id)} lang={langTag(lex.language)}>{lex.term}</a></>}
                  </p>
                  <div className="row">
                    <button type="button" className="link-btn" onClick={() => { setF({ ...n, lexId: n.lexId ?? '' }); setAi(null); setShown(false); }}>Edit</button>
                    <button
                      type="button"
                      className="link-btn link-btn--danger"
                      onClick={() => {
                        if (!window.confirm(`Remove the note on “${n.term}”?`)) return;
                        update((d) => ({ ...d, glossary: d.glossary.filter((x) => x.id !== n.id) }));
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
