import { useRef, useState, type ReactNode } from 'react';
import { RatingBadge } from '../components/StoryMeta';
import { TagPicker, type PickerGroup } from '../components/TagPicker';
import { fandomPickerGroups, shipPickerGroups } from '../fandomPickers';
import { hrefs } from '../router';
import { useCommunity } from '../community';
import { useApp } from '../store';
import { notify, usePersisted } from '../storage';
import {
  CATEGORIES,
  CATEGORY_HELP,
  CHOSE_NOT_TO_WARN,
  NO_WARNINGS,
  RATINGS,
  STATUS_LABELS,
  TAG_GROUPS,
  WARNINGS,
  sameTag,
  uniqueSorted,
} from '../taxonomy';
import { chapterWords, formatCount, parseChapter, stylePieces, type Span } from '../text';
import type { Category, Rating, Status, Story } from '../types';
import { DRAFT_KEY, LookStep, emptyLook, normalizeLook, useApplyLook, validateLook, type DraftLook } from './WriteLook';

type MdTool = 'bold' | 'italic' | 'strike' | 'link' | 'quote' | 'divider';
const MD_WRAP = { bold: '**', italic: '*', strike: '~~' } as const;
const MD_PLACEHOLDER = { bold: 'bold words', italic: 'italic words', strike: 'struck words' } as const;
const MD_TOOLS: { kind: MdTool; label: string; show: string; keys?: string }[] = [
  { kind: 'bold', label: 'Bold', show: 'B', keys: 'Control+B' },
  { kind: 'italic', label: 'Italic', show: 'I', keys: 'Control+I' },
  { kind: 'strike', label: 'Strikethrough', show: 'S' },
  { kind: 'link', label: 'Link', show: 'Link' },
  { kind: 'quote', label: 'Quote', show: '“ ”' },
  { kind: 'divider', label: 'Scene divider', show: '* * *' },
];

/** One paragraph with its Markdown styles. Links are http(s) only; the parser refuses anything else. */
function Styled({ text, spans }: { text: string; spans?: Span[] }) {
  return (
    <>
      {stylePieces(text, spans).map((p, k) => {
        let n: ReactNode = p.text;
        if (p.b) n = <strong>{n}</strong>;
        if (p.i) n = <em>{n}</em>;
        if (p.s) n = <s>{n}</s>;
        if (p.href) n = <a href={p.href} target="_blank" rel="noopener noreferrer nofollow">{n}</a>;
        return <span key={k}>{n}</span>;
      })}
    </>
  );
}

/** How a Markdown chapter will read, shown under the text box while writing. */
function MarkdownPreview({ body, label }: { body: string; label: string }) {
  const { blocks } = parseChapter(body, 'markdown');
  return (
    <section className="md-preview" aria-label={label}>
      {blocks.length === 0 && <p className="hint">Nothing to preview yet.</p>}
      {blocks.map((b, k) =>
        b.kind === 'break' ? (
          <p key={k} className="md-preview__break" role="separator" aria-label="Scene break"><span aria-hidden="true">{b.text}</span></p>
        ) : (
          <p key={k} className={b.quote ? 'md-preview__quote' : undefined}><Styled text={b.text} spans={b.spans} /></p>
        ),
      )}
    </section>
  );
}

interface DraftChapter {
  id: string;
  title: string;
  body: string;
  note: string;
  publishedAt?: number;
}
interface Draft {
  fandoms: string[];
  rating: Rating | '';
  warnings: string[];
  categories: Category[];
  characters: string[];
  relationships: string[];
  tags: string[];
  spoilerTags: string[];
  spoilerSummary: boolean;
  status: Status;
  title: string;
  author: string;
  summary: string;
  authorNote: string;
  /** Plain text is shown exactly as typed; Markdown reads **bold**, *italic*, links, quotes and dividers. */
  format: 'plain' | 'markdown';
  chapters: DraftChapter[];
  /** Step 5: how the story comes to life (applied on save). */
  look: DraftLook;
}

const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const emptyChapter = (): DraftChapter => ({ id: uid('c'), title: '', body: '', note: '' });
const emptyDraft = (): Draft => ({
  fandoms: [],
  rating: '',
  warnings: [],
  categories: [],
  characters: [],
  relationships: [],
  tags: [],
  spoilerTags: [],
  spoilerSummary: false,
  status: 'in-progress',
  title: '',
  author: '',
  summary: '',
  authorNote: '',
  format: 'plain',
  chapters: [emptyChapter()],
  look: emptyLook(),
});
/** Drafts saved by older versions have no `look`; fill it in. */
const normalizeDraft = (d: Draft): Draft => ({ ...emptyDraft(), ...d, look: normalizeLook(d?.look) });

const fromStory = (s: Story): Draft => ({
  fandoms: s.fandoms,
  rating: s.rating ?? 'not-rated',
  warnings: s.warnings,
  categories: s.categories,
  characters: s.characters,
  relationships: s.relationships,
  tags: s.tags,
  spoilerTags: s.spoilerTags,
  spoilerSummary: !!s.spoilerSummary,
  status: s.status,
  title: s.title,
  author: s.author ?? '',
  summary: s.summary ?? '',
  authorNote: s.authorNote ?? '',
  format: s.format === 'markdown' ? 'markdown' : 'plain',
  chapters: s.chapters.map((c) => ({ id: c.id, title: c.title ?? '', body: c.body, note: c.note ?? '', publishedAt: c.publishedAt })),
  look: emptyLook(),
});

const STEPS = ['Fandoms', 'Rating and tags', 'Details', 'Chapters', 'Bring it to life'];
const TITLE_MAX = 200;
const SUMMARY_MAX = 1250;

function validate(d: Draft): string[][] {
  const e: string[][] = [[], [], [], [], validateLook(d.look)];
  if (d.fandoms.length === 0) e[0].push('Choose at least one fandom, or "Original Work" if it is not fanfiction.');
  if (!d.rating) e[1].push('Choose a rating.');
  if (d.warnings.length === 0) e[1].push(`Choose content warnings, or "${NO_WARNINGS}", or "${CHOSE_NOT_TO_WARN}".`);
  if (!d.title.trim()) e[2].push('Give your story a title.');
  if (d.title.length > TITLE_MAX) e[2].push(`Titles can be up to ${TITLE_MAX} characters.`);
  if (d.summary.length > SUMMARY_MAX) e[2].push(`Summaries can be up to ${SUMMARY_MAX} characters. This one is ${d.summary.length}.`);
  if (d.chapters.length === 0) e[3].push('Add at least one chapter.');
  d.chapters.forEach((c, i) => {
    if (!c.body.trim()) e[3].push(`Chapter ${i + 1} has no text yet. Write something or remove it.`);
  });
  return e;
}

function slug(title: string) {
  const s = title.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return s || 'story';
}

/** Turns a draft into a Story. Pure: the caller saves it. `who` is the current profile. */
export function buildStory(draft: Draft, existing: Story | undefined, id: string, who: { id: string; name: string }, now = Date.now()): Story {
  const tagSet = [...draft.characters, ...draft.relationships, ...draft.tags];
  return {
    id,
    title: draft.title.trim(),
    author: draft.author.trim() || who.name.trim() || undefined,
    authorId: existing?.authorId ?? who.id,
    ownerId: existing?.ownerId ?? existing?.authorId ?? who.id,
    summary: draft.summary.trim() || undefined,
    rating: draft.rating || 'not-rated',
    fandoms: draft.fandoms,
    characters: draft.characters,
    relationships: draft.relationships,
    categories: draft.categories,
    tags: draft.tags,
    warnings: draft.warnings,
    // Spoiler marks only apply to tags still on the story; warnings can never be hidden.
    spoilerTags: draft.spoilerTags.filter((t) => tagSet.includes(t)),
    spoilerSummary: draft.spoilerSummary,
    status: draft.status,
    chapters: draft.chapters.map((c) => ({ id: c.id, title: c.title.trim() || undefined, body: c.body, note: c.note.trim() || undefined, publishedAt: c.publishedAt ?? now })),
    format: draft.format === 'markdown' ? 'markdown' : undefined,
    authorNote: draft.authorNote.trim() || undefined,
    source: 'local',
    publishedAt: existing?.publishedAt ?? now,
    updatedAt: now,
  };
}

type Setter = (u: Draft | ((d: Draft) => Draft)) => void;

function StoryForm({ draft, setDraft, existing, onSaved }: { draft: Draft; setDraft: Setter; existing?: Story; onSaved: (s: Story) => void }) {
  const { stories, saveStory, fandoms, getFandom, saveFandom, addToFandom } = useApp();
  const social = useCommunity();
  const applyLook = useApplyLook();
  const [step, setStep] = useState(0);
  const [shown, setShown] = useState<string[]>([]);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const errors = validate(draft);
  const visibleErrors = shown.filter((m) => errors[step].includes(m));
  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));

  const go = (n: number) => {
    setShown([]);
    setStep(n);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => headingRef.current?.focus());
  };
  const next = () => (errors[step].length ? setShown(errors[step]) : go(step + 1));

  const save = () => {
    const bad = errors.findIndex((e) => e.length > 0);
    if (bad >= 0) {
      if (bad !== step) go(bad);
      requestAnimationFrame(() => setShown(errors[bad]));
      return;
    }
    let id = existing?.id;
    if (!id) {
      id = slug(draft.title);
      while (stories.some((s) => s.id === id)) id = `${slug(draft.title)}-${Math.random().toString(36).slice(2, 6)}`;
    }
    const story = buildStory(draft, existing, id, { id: social.meId, name: social.me.name });
    // New fandoms, characters and relationships join the shared fandom library.
    for (const f of draft.fandoms) if (!getFandom(f)) saveFandom({ name: f, group: 'Added by writers', aliases: [], characters: [], relationships: [], source: 'local' });
    if (draft.fandoms.length === 1) {
      draft.characters.forEach((c) => addToFandom(draft.fandoms[0], 'characters', c));
      draft.relationships.forEach((r) => addToFandom(draft.fandoms[0], 'relationships', r));
    }
    saveStory(story);
    // Only what the writer chose or accepted in step 5 is applied.
    applyLook(story.id, draft.look, existing ? existing.id : DRAFT_KEY);
    // Followers of the author, the story and its fandoms hear about new stories and chapters.
    social.onStorySaved(story, existing);
    onSaved(story);
  };

  // Suggestions: the fandom library first, then anything already used in the archive.
  const used = (pick: (s: Story) => string[], known: string[]) =>
    uniqueSorted(stories.flatMap(pick)).filter((v) => !known.some((k) => sameTag(k, v)));
  const fandomGroups: PickerGroup[] = fandomPickerGroups(fandoms);

  const chosen = draft.fandoms.map((f) => getFandom(f)).filter((f): f is NonNullable<typeof f> => !!f);
  const charGroups: PickerGroup[] = chosen.filter((f) => f.characters.length).map((f) => ({ group: f.name, options: f.characters }));
  const knownChars = charGroups.flatMap((g) => g.options);
  const extraChars = used((s) => (s.fandoms.some((f) => draft.fandoms.includes(f)) ? s.characters : []), knownChars);
  if (extraChars.length) charGroups.push({ group: 'Used in these fandoms', options: extraChars });
  const relGroups: PickerGroup[] = shipPickerGroups(chosen);
  const extraRels = used((s) => (s.fandoms.some((f) => draft.fandoms.includes(f)) ? s.relationships : []), relGroups.flatMap((g) => g.options));
  if (extraRels.length) relGroups.push({ group: 'Used in these fandoms', options: extraRels });
  // Pairings built from the chosen characters.
  if (draft.characters.length >= 2) {
    const pairs: string[] = [];
    for (let i = 0; i < Math.min(draft.characters.length, 5); i++)
      for (let j = i + 1; j < Math.min(draft.characters.length, 5); j++) pairs.push(`${draft.characters[i]} & ${draft.characters[j]}`, `${draft.characters[i]}/${draft.characters[j]}`);
    relGroups.push({ group: 'From your characters', options: pairs });
  }

  const tagGroups: PickerGroup[] = [...TAG_GROUPS];
  const extraTags = used((s) => s.tags, TAG_GROUPS.flatMap((g) => g.options));
  if (extraTags.length) tagGroups.push({ group: 'Used in this archive', options: extraTags });

  const setWarnings = (v: string[]) => {
    const last = v[v.length - 1];
    if (last === NO_WARNINGS || last === CHOSE_NOT_TO_WARN) patch({ warnings: [last] });
    else patch({ warnings: v.filter((w) => w !== NO_WARNINGS && w !== CHOSE_NOT_TO_WARN) });
  };

  const setChapter = (i: number, p: Partial<DraftChapter>) =>
    setDraft((d) => ({ ...d, chapters: d.chapters.map((c, j) => (j === i ? { ...c, ...p } : c)) }));
  const moveChapter = (i: number, dir: -1 | 1) =>
    setDraft((d) => {
      const list = [...d.chapters];
      const j = i + dir;
      if (j < 0 || j >= list.length) return d;
      [list[i], list[j]] = [list[j], list[i]];
      return { ...d, chapters: list };
    });
  const removeChapter = (i: number) => {
    const c = draft.chapters[i];
    if (c.body.trim() && !window.confirm(`Remove chapter ${i + 1}? Its text will be lost.`)) return;
    setDraft((d) => ({ ...d, chapters: d.chapters.filter((_, j) => j !== i) }));
  };

  const md = draft.format === 'markdown';
  const fmt = md ? 'markdown' : undefined;
  const totalWords = draft.chapters.reduce((n, c) => n + chapterWords(c.body, fmt), 0);
  const [previewing, setPreviewing] = useState<string[]>([]);

  /** Wraps the selected words (or a placeholder) in Markdown, then selects the words again so typing replaces them. */
  const format = (i: number, kind: MdTool) => {
    const ta = document.getElementById(`chapter-body-${draft.chapters[i].id}`) as HTMLTextAreaElement | null;
    if (!ta) return;
    const { selectionStart: a, selectionEnd: z, value } = ta;
    const sel = value.slice(a, z);
    let from = a;
    let insert: string;
    let selA: number;
    let selZ: number;
    if (kind === 'quote') {
      from = value.lastIndexOf('\n', a - 1) + 1;
      insert = value.slice(from, z).split('\n').map((l) => (/^\s*>/.test(l) ? l : `> ${l}`)).join('\n');
      [selA, selZ] = [from, from + insert.length];
    } else if (kind === 'divider') {
      insert = `${value.slice(0, a).trim() ? '\n\n' : ''}---\n\n`;
      selA = selZ = a + insert.length;
    } else if (kind === 'link') {
      const t = sel || 'link text';
      insert = `[${t}](https://)`;
      selA = a + t.length + 3;
      selZ = selA + 'https://'.length;
    } else {
      const w = MD_WRAP[kind];
      const t = sel || MD_PLACEHOLDER[kind];
      insert = `${w}${t}${w}`;
      selA = a + w.length;
      selZ = selA + t.length;
    }
    setChapter(i, { body: value.slice(0, from) + insert + value.slice(z) });
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(selA, selZ);
    });
  };
  const last = step === STEPS.length - 1;

  return (
    <div className="editor">
      <ol className="steps" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button type="button" onClick={() => go(i)} aria-current={i === step ? 'step' : undefined} className={errors[i].length === 0 ? 'is-done' : ''}>
              <span className="steps__n" aria-hidden="true">{errors[i].length === 0 ? '✓' : i + 1}</span>
              {s}
              {errors[i].length === 0 && <span className="sr-only"> (complete)</span>}
            </button>
          </li>
        ))}
      </ol>

      <div className="editor__layout">
        <form className="editor__form panel" onSubmit={(e) => { e.preventDefault(); if (last) save(); else next(); }} noValidate>
          <h2 ref={headingRef} tabIndex={-1}>
            Step {step + 1}: {STEPS[step]}
          </h2>

          {visibleErrors.length > 0 && (
            <div className="error-box" role="alert">
              <p>Before you continue:</p>
              <ul>{visibleErrors.map((m) => <li key={m}>{m}</li>)}</ul>
            </div>
          )}

          {step === 0 && (
            <TagPicker
              label="Fandoms"
              hint="Pick every fandom your story belongs to. Two or more makes it a crossover. Can't find yours? Type it and press Enter."
              value={draft.fandoms}
              onChange={(v) => patch({ fandoms: v })}
              groups={fandomGroups}
              max={10}
              placeholder="Search fandoms"
            />
          )}

          {step === 1 && (
            <>
              <fieldset className="ratings">
                <legend>Rating</legend>
                {RATINGS.map((r) => (
                  <label key={r.key} className={`rating-option${draft.rating === r.key ? ' is-on' : ''}`}>
                    <input type="radio" name="rating" value={r.key} checked={draft.rating === r.key} onChange={() => patch({ rating: r.key })} />
                    <RatingBadge rating={r.key} />
                    <span>
                      <strong>{r.label}</strong>
                      <small>{r.description}</small>
                    </span>
                  </label>
                ))}
              </fieldset>
              <TagPicker
                label="Content warnings"
                hint="Readers use these to stay safe. Pick every warning that applies, or one of the two general options."
                value={draft.warnings}
                onChange={setWarnings}
                groups={[{ group: 'General', options: [NO_WARNINGS, CHOSE_NOT_TO_WARN] }, { group: 'Specific warnings', options: WARNINGS }]}
                max={20}
                tone="warn"
                placeholder="Search warnings"
              />
              <TagPicker
                label="Characters"
                hint={charGroups.length ? 'Suggestions come from your fandoms. Type any name to add it.' : 'Type a name and press Enter.'}
                value={draft.characters}
                onChange={(v) => patch({ characters: v })}
                groups={charGroups}
                max={30}
                placeholder="Search or add characters"
              />
              <TagPicker
                label="Relationships"
                hint='Use "A/B" for romantic and "A & B" for platonic relationships. You can search by ship name, like Drarry or Destiel.'
                value={draft.relationships}
                onChange={(v) => patch({ relationships: v })}
                groups={relGroups}
                max={20}
                placeholder="Search or add relationships"
              />
              <fieldset>
                <legend>Category</legend>
                <div className="chips">
                  {CATEGORIES.map((c) => (
                    <label key={c} className="chip" title={CATEGORY_HELP[c]}>
                      <input type="checkbox" checked={draft.categories.includes(c)} onChange={() => patch({ categories: draft.categories.includes(c) ? draft.categories.filter((x) => x !== c) : [...draft.categories, c] })} />
                      <span>{c}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <TagPicker
                label="Tags"
                hint="Genres, tropes and moods help readers find the story they're in the mood for."
                value={draft.tags}
                onChange={(v) => patch({ tags: v })}
                groups={tagGroups}
                max={40}
                placeholder="Search or add tags"
              />
              {[...draft.characters, ...draft.relationships, ...draft.tags].length > 0 && (
                <fieldset className="spoiler-pick">
                  <legend>Mark spoilers</legend>
                  <p className="hint">Readers who hide spoilers will see these blurred until they click. Archive warnings are never hidden.</p>
                  <div className="chips">
                    {[...draft.characters, ...draft.relationships, ...draft.tags].map((t) => (
                      <label key={t} className="chip chip--spoiler">
                        <input type="checkbox" checked={draft.spoilerTags.includes(t)} onChange={() => patch({ spoilerTags: draft.spoilerTags.includes(t) ? draft.spoilerTags.filter((x) => x !== t) : [...draft.spoilerTags, t] })} />
                        <span>{t}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
            </>
          )}

          {step === 2 && (
            <div className="stack">
              <label>
                Title (required)
                <input type="text" value={draft.title} maxLength={TITLE_MAX} onChange={(e) => patch({ title: e.target.value })} />
              </label>
              <label>
                Author display name
                <input type="text" value={draft.author} maxLength={60} placeholder="Anonymous" onChange={(e) => patch({ author: e.target.value })} />
                <span className="hint">Leave blank to post as Anonymous.</span>
              </label>
              <label>
                Summary
                <textarea rows={5} value={draft.summary} onChange={(e) => patch({ summary: e.target.value })} />
                <span className={`hint${draft.summary.length > SUMMARY_MAX ? ' form-error' : ''}`}>
                  {draft.summary.length} / {SUMMARY_MAX} characters
                </span>
              </label>
              <label className="toggle">
                <input type="checkbox" checked={draft.spoilerSummary} onChange={(e) => patch({ spoilerSummary: e.target.checked })} />
                <span>The summary contains spoilers (hide it until readers choose to see it)</span>
              </label>
              <fieldset>
                <legend>Completion</legend>
                <div className="segmented" role="group" aria-label="Completion status">
                  {(['in-progress', 'complete'] as Status[]).map((s) => (
                    <button key={s} type="button" aria-pressed={draft.status === s} onClick={() => patch({ status: s })}>{STATUS_LABELS[s]}</button>
                  ))}
                </div>
              </fieldset>
              <label>
                Author's note (optional, shown before chapter 1)
                <textarea rows={3} value={draft.authorNote} onChange={(e) => patch({ authorNote: e.target.value })} />
              </label>
            </div>
          )}

          {step === 3 && (
            <div className="stack">
              <p className="tip">
                Leave a blank line between paragraphs. A line made only of dots (<code>......</code>) or <code>***</code> starts a new
                scene. In the Appearance Studio each scene can get its own sky, colors and effect.
              </p>
              <fieldset className="format-pick">
                <legend>How you write</legend>
                <label className="check">
                  <input type="radio" name="text-format" checked={!md} onChange={() => patch({ format: 'plain' })} />
                  Plain text <span className="hint">shown exactly as you type it</span>
                </label>
                <label className="check">
                  <input type="radio" name="text-format" checked={md} onChange={() => patch({ format: 'markdown' })} />
                  Markdown <span className="hint">
                    <code>**bold**</code>, <code>*italic*</code>, <code>~~strike~~</code>, <code>[link](https://…)</code>, <code>&gt; quote</code>, <code>---</code> divider
                  </span>
                </label>
              </fieldset>
              {draft.chapters.map((c, i) => {
                const pc = parseChapter(c.body, fmt);
                const bodyId = `chapter-body-${c.id}`;
                const showing = md && previewing.includes(c.id);
                return (
                  <fieldset key={c.id} className="chapter-edit">
                    <legend>Chapter {i + 1}</legend>
                    <div className="chapter-edit__tools">
                      <button type="button" className="link-btn" disabled={i === 0} onClick={() => moveChapter(i, -1)} aria-label={`Move up, chapter ${i + 1}`}>Move up</button>
                      <button type="button" className="link-btn" disabled={i === draft.chapters.length - 1} onClick={() => moveChapter(i, 1)} aria-label={`Move down, chapter ${i + 1}`}>Move down</button>
                      {draft.chapters.length > 1 && (
                        <button type="button" className="link-btn link-btn--danger" onClick={() => removeChapter(i)} aria-label={`Remove chapter ${i + 1}`}>Remove</button>
                      )}
                    </div>
                    <label>
                      Chapter title (optional)
                      <input type="text" value={c.title} maxLength={200} onChange={(e) => setChapter(i, { title: e.target.value })} />
                    </label>
                    {md && (
                      <div className="md-tools" role="toolbar" aria-label={`Formatting for chapter ${i + 1}`} aria-controls={bodyId}>
                        {MD_TOOLS.map((t) => (
                          <button
                            key={t.kind}
                            type="button"
                            className={`md-tools__btn md-tools__btn--${t.kind}`}
                            aria-label={t.label}
                            title={t.keys ? `${t.label} (${t.keys.replace('Control', 'Ctrl')})` : t.label}
                            {...(t.keys ? { 'aria-keyshortcuts': t.keys } : {})}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => format(i, t.kind)}
                          >
                            {t.show}
                          </button>
                        ))}
                        <button
                          type="button"
                          className="md-tools__btn md-tools__preview"
                          aria-pressed={showing}
                          onClick={() => setPreviewing((v) => (v.includes(c.id) ? v.filter((x) => x !== c.id) : [...v, c.id]))}
                        >
                          Preview
                        </button>
                      </div>
                    )}
                    <label>
                      Text
                      <textarea
                        id={bodyId}
                        className="chapter-edit__body"
                        rows={16}
                        value={c.body}
                        onChange={(e) => setChapter(i, { body: e.target.value })}
                        onKeyDown={(e) => {
                          if (!md || !(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
                          const k = e.key.toLowerCase();
                          if (k === 'b' || k === 'i') {
                            e.preventDefault();
                            format(i, k === 'b' ? 'bold' : 'italic');
                          }
                        }}
                      />
                    </label>
                    {showing && <MarkdownPreview body={c.body} label={`Preview of chapter ${i + 1}`} />}
                    <p className="hint">
                      {formatCount(chapterWords(c.body, fmt))} words · {pc.sceneCount} {pc.sceneCount === 1 ? 'scene' : 'scenes'}
                      {md && ' · Ctrl+B bold, Ctrl+I italic'}
                    </p>
                    <label>
                      Chapter note (optional)
                      <textarea rows={2} value={c.note} onChange={(e) => setChapter(i, { note: e.target.value })} />
                    </label>
                  </fieldset>
                );
              })}
              <button type="button" className="btn btn--ghost" onClick={() => setDraft((d) => ({ ...d, chapters: [...d.chapters, emptyChapter()] }))}>
                + Add chapter
              </button>
            </div>
          )}

          {step === 4 && (
            <LookStep
              look={draft.look}
              setLook={(fn) => setDraft((d) => ({ ...d, look: fn(d.look) }))}
              story={buildStory(draft, existing, existing?.id ?? DRAFT_KEY, { id: social.meId, name: social.me.name })}
              storyKey={existing?.id ?? DRAFT_KEY}
            />
          )}

          <div className="editor__nav">
            {step > 0 ? <button type="button" className="btn btn--ghost" onClick={() => go(step - 1)}>← Back</button> : <span />}
            <button type="submit" className="btn">{last ? (existing ? 'Save changes' : 'Save to the archive') : 'Next →'}</button>
          </div>
        </form>

        <aside className="editor__preview panel" aria-label="How readers will see your story">
          <h2>How readers will see it</h2>
          <div className="card card--mini">
            <div className="card__head">
              <RatingBadge rating={draft.rating || undefined} />
              <div>
                <p className="card__title">{draft.title.trim() || 'Untitled'}</p>
                <p className="card__author">by {draft.author.trim() || 'Anonymous'}</p>
              </div>
            </div>
            {draft.fandoms.length > 0 && <p className="card__fandoms">{draft.fandoms.map((f) => <span key={f} className="tag-btn tag-btn--fandom">{f}</span>)}</p>}
            {draft.warnings.length > 0 && <ul className="tags tags--warn">{draft.warnings.map((w) => <li key={w}>⚠ {w}</li>)}</ul>}
            {draft.summary.trim() && <p className="card__summary">{draft.summary.trim().slice(0, 240)}{draft.summary.trim().length > 240 ? '…' : ''}</p>}
            {(draft.characters.length > 0 || draft.tags.length > 0) && (
              <p className="card__tags">
                {draft.characters.map((v) => <span key={`c:${v}`} className="tag-btn tag-btn--char">{v}</span>)}
                {draft.tags.map((v) => <span key={`t:${v}`} className="tag-btn">{v}</span>)}
              </p>
            )}
            <p className="card__meta">
              {draft.chapters.length} {draft.chapters.length === 1 ? 'chapter' : 'chapters'} · {formatCount(totalWords)} words
            </p>
          </div>
          {!existing && <p className="hint">Your draft is saved on this device as you type.</p>}
        </aside>
      </div>
    </div>
  );
}

function NewStory() {
  const [raw, setRaw] = usePersisted<Draft>('kindly.draft.v1', emptyDraft());
  const draft = normalizeDraft(raw);
  const setDraft: Setter = (u) => setRaw((d) => (typeof u === 'function' ? u(normalizeDraft(d)) : u));
  return (
    <main id="main" className="page write">
      <a href={hrefs.write()}>← Your stories</a>
      <h1>New story</h1>
      <p className="lede">Start with where your story belongs: fandoms, rating and tags. Then write.</p>
      <StoryForm
        draft={draft}
        setDraft={setDraft}
        onSaved={(s) => {
          setDraft(emptyDraft());
          notify(`"${s.title}" is saved on this device. Use "Style this story" to give it an atmosphere.`, 'info');
          window.location.hash = hrefs.story(s.id, 1);
        }}
      />
    </main>
  );
}

function EditStory({ id }: { id: string }) {
  const { getStory } = useApp();
  const story = getStory(id);
  const [draft, setDraft] = useState<Draft>(() => (story ? fromStory(story) : emptyDraft()));
  if (!story || story.source !== 'local') {
    return (
      <main id="main" className="page">
        <section className="empty">
          <h1>{story ? 'This story cannot be edited here' : 'Story not found'}</h1>
          <p>{story ? 'Supplied stories are read-only. You can still change how it looks in the Appearance Studio.' : 'It may have been deleted from this device.'}</p>
          <a className="btn" href={hrefs.write()}>Back to your stories</a>
        </section>
      </main>
    );
  }
  return (
    <main id="main" className="page write">
      <a href={hrefs.write()}>← Your stories</a>
      <h1>Edit “{story.title}”</h1>
      <StoryForm
        draft={draft}
        setDraft={setDraft}
        existing={story}
        onSaved={(s) => {
          notify(`Changes to "${s.title}" are saved on this device.`, 'info');
          window.location.hash = hrefs.story(s.id, 1);
        }}
      />
    </main>
  );
}

function MyStories() {
  const { stories, deleteStory } = useApp();
  const mine = stories.filter((s) => s.source === 'local').sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  return (
    <main id="main" className="page write">
      <h1>Write</h1>
      <p className="lede">Choose your fandoms and tags first, then write your chapters. Stories you write here are saved only in this browser.</p>
      <a className="btn" href={hrefs.write('new')}>Start a new story</a>
      <section className="mine" aria-labelledby="mine-title">
        <h2 id="mine-title">Your stories on this device</h2>
        {mine.length === 0 ? (
          <p className="muted">Nothing yet. Your stories will appear here after you save them.</p>
        ) : (
          <ul className="mine__list">
            {mine.map((s) => (
              <li key={s.id} className="panel">
                <div className="card__head">
                  <RatingBadge rating={s.rating} />
                  <div>
                    <p className="card__title">{s.title}</p>
                    <p className="card__author">{s.fandoms.join(', ')} · {s.chapters.length} {s.chapters.length === 1 ? 'chapter' : 'chapters'}</p>
                  </div>
                </div>
                <div className="card__actions">
                  <a className="btn btn--small" href={hrefs.story(s.id, 1)}>Read</a>
                  <a className="btn btn--ghost btn--small" href={hrefs.write(s.id)}>Edit</a>
                  <a className="btn btn--ghost btn--small" href={hrefs.studio(s.id)}>Style</a>
                  <button
                    type="button"
                    className="btn btn--ghost btn--small btn--danger"
                    onClick={() => {
                      if (window.confirm(`Delete "${s.title}" from this device? This can't be undone.`)) {
                        deleteStory(s.id);
                        notify(`"${s.title}" was deleted.`, 'info');
                      }
                    }}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export function Write({ id }: { id?: string }) {
  if (!id) return <MyStories />;
  if (id === 'new') return <NewStory />;
  return <EditStory id={id} />;
}
