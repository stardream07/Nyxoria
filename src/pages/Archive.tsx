import { useEffect, useMemo, useRef, useState } from 'react';
import { useCommunity } from '../community';
import { BookCover, Seraph } from '../components/Art';
import { RatingBadge, Spoiler, Summary, authorName, isSpoiler } from '../components/StoryMeta';
import { hrefs } from '../router';
import { useApp } from '../store';
import { CATEGORIES, RATINGS, STATUS_LABELS, ratingInfo, uniqueSorted } from '../taxonomy';
import { formatCount, storyWords } from '../text';
import type { Category, Rating, Story } from '../types';

type SortKey = 'updated' | 'published' | 'popular' | 'bookmarks' | 'comments' | 'words' | 'title';
const SORTS: Record<SortKey, string> = {
  updated: 'Recently updated',
  published: 'Recently published',
  popular: 'Most popular here',
  bookmarks: 'Most bookmarked',
  comments: 'Most comments',
  words: 'Longest',
  title: 'Title A to Z',
};
type Field = 'all' | 'title' | 'author' | 'fandom' | 'char' | 'tag';
const FIELDS: Record<Field, string> = { all: 'Everything', title: 'Title', author: 'Author', fandom: 'Fandom', char: 'Character', tag: 'Tag' };
type Facet = 'fandom' | 'char' | 'rel' | 'tag';
const FACETS: Facet[] = ['fandom', 'char', 'rel', 'tag'];

interface Filters {
  q: string;
  field: Field;
  inc: Record<Facet, string[]>;
  exc: Record<Facet, string[]>;
  ratings: Rating[];
  cats: Category[];
  hide: string[];
  status: '' | 'complete' | 'in-progress';
  /** '' everything, 'fan' fan works only, 'classic' public-domain books only. */
  shelf: '' | 'fan' | 'classic';
  min: string;
  max: string;
  sort: SortKey;
}

const SHELVES = { '': 'Everything', fan: 'Fan works', classic: 'Public-domain books' } as const;

const emptyFacets = (): Record<Facet, string[]> => ({ fandom: [], char: [], rel: [], tag: [] });

function parseFilters(query: string): Filters {
  const p = new URLSearchParams(query);
  const inc = emptyFacets();
  const exc = emptyFacets();
  for (const f of FACETS) {
    inc[f] = p.getAll(f);
    exc[f] = p.getAll(`x${f}`);
  }
  const sort = p.get('sort') as SortKey | null;
  const field = p.get('in') as Field | null;
  const status = p.get('status');
  const shelf = p.get('shelf');
  return {
    q: p.get('q') ?? '',
    field: field && field in FIELDS ? field : 'all',
    inc,
    exc,
    ratings: p.getAll('rating').filter((r): r is Rating => RATINGS.some((x) => x.key === r)),
    cats: p.getAll('cat').filter((c): c is Category => (CATEGORIES as readonly string[]).includes(c)),
    hide: p.getAll('hide'),
    status: status === 'complete' || status === 'in-progress' ? status : '',
    shelf: shelf === 'fan' || shelf === 'classic' ? shelf : '',
    min: p.get('min') ?? '',
    max: p.get('max') ?? '',
    sort: sort && sort in SORTS ? sort : 'updated',
  };
}

function toQuery(f: Filters): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set('q', f.q.trim());
  if (f.field !== 'all') p.set('in', f.field);
  for (const k of FACETS) {
    f.inc[k].forEach((v) => p.append(k, v));
    f.exc[k].forEach((v) => p.append(`x${k}`, v));
  }
  f.ratings.forEach((v) => p.append('rating', v));
  f.cats.forEach((v) => p.append('cat', v));
  f.hide.forEach((v) => p.append('hide', v));
  if (f.status) p.set('status', f.status);
  if (f.shelf) p.set('shelf', f.shelf);
  if (f.min) p.set('min', f.min);
  if (f.max) p.set('max', f.max);
  if (f.sort !== 'updated') p.set('sort', f.sort);
  return p.toString();
}

const facetValues = (s: Story, k: Facet) => (k === 'fandom' ? s.fandoms : k === 'char' ? s.characters : k === 'rel' ? s.relationships : s.tags);
const FACET_LABEL: Record<Facet, string> = { fandom: 'Fandoms', char: 'Characters', rel: 'Relationships', tag: 'Tags' };

/** Tri-state chip: neutral → include → exclude → neutral. */
function TriChips({ facet, counts, f, cycle, spoilers }: { facet: Facet; counts: Map<string, number>; f: Filters; cycle: (k: Facet, v: string) => void; spoilers: Set<string> }) {
  const [all, setAll] = useState(false);
  const options = uniqueSorted([...counts.keys()]);
  if (!options.length) return null;
  const shown = all ? options : options.slice(0, 12);
  return (
    <fieldset className="facet">
      <legend>{FACET_LABEL[facet]}</legend>
      <div className="chips">
        {shown.map((o) => {
          const state = f.inc[facet].includes(o) ? 'inc' : f.exc[facet].includes(o) ? 'exc' : 'off';
          const hidden = spoilers.has(o) && state === 'off';
          return (
            <button
              key={o}
              type="button"
              className={`tri tri--${state}`}
              onClick={() => cycle(facet, o)}
              aria-label={`${hidden ? 'Spoiler tag' : o}: ${state === 'inc' ? 'included' : state === 'exc' ? 'excluded' : 'not filtered'}. Click to ${state === 'off' ? 'include' : state === 'inc' ? 'exclude' : 'clear'}.`}
            >
              <span className="tri__mark" aria-hidden="true">{state === 'inc' ? '+' : state === 'exc' ? '−' : ''}</span>
              {hidden ? <span className="tri__spoiler">spoiler</span> : o} <span className="chip__count">{counts.get(o)}</span>
            </button>
          );
        })}
      </div>
      {options.length > 12 && (
        <button type="button" className="link-btn" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${options.length}`}</button>
      )}
    </fieldset>
  );
}

function Volume({ story, onPick }: { story: Story; onPick: (k: Facet, v: string) => void }) {
  const { getDesign } = useApp();
  const { library, commentCount, readerCount, bookmarkCount } = useCommunity();
  const { reactions, marks } = library;
  const words = storyWords(story);
  const p = library.progress[story.id];
  const idx = p ? story.chapters.findIndex((c) => c.id === p.chapterId) : -1;
  const tags = [...story.relationships.map((v) => ['rel', v] as const), ...story.characters.map((v) => ['char', v] as const), ...story.tags.map((v) => ['tag', v] as const)];
  const [more, setMore] = useState(false);
  const shown = more ? tags : tags.slice(0, 7);
  return (
    <li className="volume">
      <a className="volume__book" href={hrefs.landing(story.id)} aria-label={`${story.title}: open story page`}>
        <BookCover title={story.title} author={authorName(story)} cover={getDesign(story.id).cover} />
      </a>
      <div className="volume__info">
        <div className="volume__head">
          <RatingBadge rating={story.rating} />
          <div>
            <h3 className="volume__title"><a href={hrefs.landing(story.id)}>{story.title}</a></h3>
            <p className="volume__author">
              by {story.authorId ? <a href={hrefs.author(story.authorId)}>{authorName(story)}</a> : authorName(story)}
              {story.demo && <span className="pill">Demo story</span>}
              {story.publicDomain && <span className="pill pill--pd" title={`First published in ${story.publicDomain.firstPublished}`}>Public domain · {story.publicDomain.year}</span>}
              {story.source === 'local' && <span className="pill">Written on this device</span>}
            </p>
          </div>
        </div>
        <p className="volume__fandoms">
          {story.fandoms.map((f) => (
            <button key={f} type="button" className="tag-btn tag-btn--fandom" onClick={() => onPick('fandom', f)}>{f}</button>
          ))}
        </p>
        {story.warnings.length > 0 && (
          <ul className="tags tags--warn" aria-label="Archive warnings">
            {story.warnings.map((w) => <li key={w}>⚠ {w}</li>)}
          </ul>
        )}
        <div className="volume__summary"><Summary story={story} /></div>
        {tags.length > 0 && (
          <p className="volume__tags">
            {shown.map(([k, v]) =>
              isSpoiler(story, v) ? (
                <Spoiler key={k + v}><button type="button" className={`tag-btn tag-btn--${k}`} onClick={() => onPick(k, v)}>{v}</button></Spoiler>
              ) : (
                <button key={k + v} type="button" className={`tag-btn tag-btn--${k}`} onClick={() => onPick(k, v)}>{v}</button>
              ),
            )}
            {tags.length > 7 && <button type="button" className="link-btn" onClick={() => setMore(!more)}>{more ? 'fewer' : `+${tags.length - 7} more`}</button>}
          </p>
        )}
        <p className="volume__stats">
          <span>{STATUS_LABELS[story.status]}</span>
          <span>{story.chapters.length} {story.chapters.length === 1 ? 'chapter' : 'chapters'}</span>
          <span>{formatCount(words)} words</span>
          {readerCount(story.id) > 0 && <span>{readerCount(story.id)} {readerCount(story.id) === 1 ? 'reader' : 'readers'}</span>}
          {(reactions[story.id]?.length ?? 0) > 0 && <span>you reacted</span>}
          {marks[story.id] ? <span>bookmarked by you</span> : bookmarkCount(story.id) > 0 && <span>{bookmarkCount(story.id)} bookmarks</span>}
          {commentCount(story.id) > 0 && <span>{commentCount(story.id)} comments</span>}
        </p>
        <div className="volume__actions">
          <a className="btn btn--small" href={hrefs.story(story.id, 1)}>Read</a>
          {idx >= 0 && <a className="btn btn--ghost btn--small" href={hrefs.story(story.id, idx + 1, p.pct)}>Continue</a>}
          <a className="btn btn--ghost btn--small" href={hrefs.landing(story.id)}>Story page</a>
        </div>
      </div>
    </li>
  );
}

export function Archive({ query }: { query: string }) {
  const { stories, getDesign } = useApp();
  const community = useCommunity();
  const [f, setF] = useState<Filters>(() => parseFilters(query));
  const [open, setOpen] = useState(false);
  const heroRef = useRef<HTMLElement>(null);

  // The header's search button lands here with ?find=1: go to the stacks and put the cursor in the search box.
  useEffect(() => {
    if (!new URLSearchParams(query).get('find')) return;
    setOpen(true);
    const t = window.setTimeout(() => {
      document.getElementById('results')?.scrollIntoView({ block: 'start' });
      document.querySelector<HTMLInputElement>('.stacks input[type="search"]')?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const qs = toQuery(f);
    const target = hrefs.archive(qs);
    if (window.location.hash !== target && !(qs === '' && window.location.hash === '')) window.history.replaceState(null, '', target);
  }, [f]);

  // Parallax: the seraph and floating books follow the pointer and drift with scroll.
  useEffect(() => {
    const el = heroRef.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--px', String((e.clientX - r.left) / r.width - 0.5));
      el.style.setProperty('--py', String((e.clientY - r.top) / r.height - 0.5));
    };
    const scroll = () => el.style.setProperty('--sy', String(Math.min(1, window.scrollY / 600)));
    el.addEventListener('pointermove', move);
    window.addEventListener('scroll', scroll, { passive: true });
    return () => {
      el.removeEventListener('pointermove', move);
      window.removeEventListener('scroll', scroll);
    };
  }, []);

  const counts = useMemo(() => {
    const out = {} as Record<Facet | 'hide', Map<string, number>>;
    for (const k of [...FACETS, 'hide'] as const) {
      const m = new Map<string, number>();
      for (const s of stories) for (const v of new Set(k === 'hide' ? s.warnings : facetValues(s, k))) m.set(v, (m.get(v) ?? 0) + 1);
      out[k] = m;
    }
    return out;
  }, [stories]);
  // A tag counts as a spoiler in the sidebar if any story marks it.
  const spoilerSet = useMemo(() => new Set(stories.flatMap((s) => s.spoilerTags)), [stories]);

  const cycle = (k: Facet, v: string) =>
    setF((c) => {
      const inc = { ...c.inc };
      const exc = { ...c.exc };
      if (inc[k].includes(v)) {
        inc[k] = inc[k].filter((x) => x !== v);
        exc[k] = [...exc[k], v];
      } else if (exc[k].includes(v)) exc[k] = exc[k].filter((x) => x !== v);
      else inc[k] = [...inc[k], v];
      return { ...c, inc, exc };
    });
  const pick = (k: Facet, v: string) => {
    setF((c) => (c.inc[k].includes(v) ? c : { ...c, inc: { ...c.inc, [k]: [...c.inc[k], v] }, exc: { ...c.exc, [k]: c.exc[k].filter((x) => x !== v) } }));
    document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const toggleIn = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const results = useMemo(() => {
    const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const min = Number(f.min) || 0;
    const max = Number(f.max) || Infinity;
    const wc = new Map(stories.map((s) => [s.id, storyWords(s)]));
    const list = stories.filter((s) => {
      for (const k of FACETS) {
        const vals = facetValues(s, k);
        // Fandoms: any of the included ones (crossovers welcome). Others: all included must be present.
        if (k === 'fandom' ? f.inc.fandom.length > 0 && !f.inc.fandom.some((x) => vals.includes(x)) : f.inc[k].some((x) => !vals.includes(x))) return false;
        if (f.exc[k].some((x) => vals.includes(x))) return false;
      }
      if (f.ratings.length && !f.ratings.includes(s.rating ?? 'not-rated')) return false;
      if (f.cats.length && !f.cats.some((c) => s.categories.includes(c))) return false;
      if (f.hide.some((x) => s.warnings.includes(x))) return false;
      if (f.status && s.status !== f.status) return false;
      if (f.shelf === 'fan' && s.publicDomain) return false;
      if (f.shelf === 'classic' && !s.publicDomain) return false;
      const w = wc.get(s.id) ?? 0;
      if (w < min || w > max) return false;
      if (!words.length) return true;
      const by: Record<Field, string[]> = {
        all: [s.title, authorName(s), s.summary ?? '', ...s.fandoms, ...s.characters, ...s.relationships, ...s.tags],
        title: [s.title],
        author: [authorName(s)],
        fandom: s.fandoms,
        char: [...s.characters, ...s.relationships],
        tag: s.tags,
      };
      const hay = by[f.field].join(' ').toLowerCase();
      return words.every((w2) => hay.includes(w2));
    });
    const sorters: Record<SortKey, (a: Story, b: Story) => number> = {
      updated: (a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0),
      published: (a, b) => (b.publishedAt ?? 0) - (a.publishedAt ?? 0),
      popular: (a, b) => community.popularity(b.id) - community.popularity(a.id) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0),
      bookmarks: (a, b) => community.bookmarkCount(b.id) - community.bookmarkCount(a.id) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0),
      comments: (a, b) => community.commentCount(b.id) - community.commentCount(a.id) || (b.updatedAt ?? 0) - (a.updatedAt ?? 0),
      words: (a, b) => (wc.get(b.id) ?? 0) - (wc.get(a.id) ?? 0),
      title: (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }),
    };
    return [...list].sort(sorters[f.sort]);
  }, [stories, f, community]);

  const active: { label: string; remove: () => void }[] = [
    ...(f.q.trim() ? [{ label: `${FIELDS[f.field]}: “${f.q.trim()}”`, remove: () => setF((c) => ({ ...c, q: '' })) }] : []),
    ...FACETS.flatMap((k) => [
      ...f.inc[k].map((v) => ({ label: `+ ${v}`, remove: () => setF((c) => ({ ...c, inc: { ...c.inc, [k]: c.inc[k].filter((x) => x !== v) } })) })),
      ...f.exc[k].map((v) => ({ label: `− ${v}`, remove: () => setF((c) => ({ ...c, exc: { ...c.exc, [k]: c.exc[k].filter((x) => x !== v) } })) })),
    ]),
    ...f.ratings.map((v) => ({ label: ratingInfo(v).label, remove: () => setF((c) => ({ ...c, ratings: toggleIn(c.ratings, v) })) })),
    ...f.cats.map((v) => ({ label: v, remove: () => setF((c) => ({ ...c, cats: toggleIn(c.cats, v) })) })),
    ...f.hide.map((v) => ({ label: `Hiding: ${v}`, remove: () => setF((c) => ({ ...c, hide: toggleIn(c.hide, v) })) })),
    ...(f.status ? [{ label: STATUS_LABELS[f.status], remove: () => setF((c) => ({ ...c, status: '' as const })) }] : []),
    ...(f.shelf ? [{ label: SHELVES[f.shelf], remove: () => setF((c) => ({ ...c, shelf: '' as const })) }] : []),
    ...(f.min || f.max ? [{ label: `${f.min || 0} to ${f.max || '∞'} words`, remove: () => setF((c) => ({ ...c, min: '', max: '' })) }] : []),
  ];
  const clear = () => setF((c) => ({ ...parseFilters(''), sort: c.sort }));
  const fandomTiles = [...counts.fandom].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8);
  const featured = stories.slice(0, 5);

  return (
    <main id="main" className="hall">
      <section ref={heroRef} className="hall-hero" aria-labelledby="hall-title">
        <div className="hall-hero__arches" aria-hidden="true" />
        <div className="hall-hero__light" aria-hidden="true" />
        <Seraph className="hall-hero__seraph" />
        <div className="hall-hero__books" aria-hidden="true">
          {featured.map((s, i) => (
            <a key={s.id} href={hrefs.landing(s.id)} tabIndex={-1} className={`float-book float-book--${i}`}>
              <BookCover title={s.title} author={authorName(s)} cover={getDesign(s.id).cover} tilt={false} />
            </a>
          ))}
        </div>
        <div className="hall-hero__text">
          <p className="eyebrow">An archive where every story builds its own world</p>
          <h1 id="hall-title">Nyxoria</h1>
          <p className="hall-hero__lede">Wander the stacks. Each volume is dressed by its author: its own sky, its own light, its own small strange angels. Readers can always set the decoration aside.</p>
          <div className="hall-hero__actions">
            <button type="button" className="btn btn--lux" onClick={() => document.getElementById('results')?.scrollIntoView({ behavior: 'smooth' })}>Browse the stacks</button>
            <a className="btn btn--ghost" href={hrefs.fandoms()}>Fandom library</a>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setF((c) => ({ ...c, shelf: 'classic' }));
                document.getElementById('results')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              Public-domain books
            </button>
            <a className="btn btn--ghost" href={hrefs.write('new')}>Write a story</a>
          </div>
        </div>
      </section>

      <section className="hall-fandoms" aria-labelledby="fandoms-title">
        <h2 id="fandoms-title">Wings of the library</h2>
        <ul>
          {fandomTiles.map(([name, n], i) => (
            <li key={name} style={{ '--i': i } as React.CSSProperties}>
              <a className="wing-tile" href={hrefs.fandom(name)}>
                <span className="wing-tile__name">{name}</span>
                <span className="wing-tile__count">{n} {n === 1 ? 'volume' : 'volumes'}</span>
              </a>
            </li>
          ))}
          <li><a className="wing-tile wing-tile--all" href={hrefs.fandoms()}><span className="wing-tile__name">All fandoms</span><span className="wing-tile__count">browse or add one</span></a></li>
        </ul>
      </section>

      <div className="stacks" id="results">
        <aside className={`stacks__filters${open ? ' is-open' : ''}`} aria-label="Search and filters">
          <button type="button" className="filters__toggle btn btn--ghost" aria-expanded={open} onClick={() => setOpen(!open)}>
            Search and filters{active.length ? ` (${active.length})` : ''}
          </button>
          <div className="filters__body">
            <div className="search-row">
              <label className="search">
                Search
                <input type="search" placeholder="Words to find" value={f.q} onChange={(e) => setF((c) => ({ ...c, q: e.target.value }))} />
              </label>
              <label>
                In
                <select aria-label="Search in" value={f.field} onChange={(e) => setF((c) => ({ ...c, field: e.target.value as Field }))}>
                  {(Object.keys(FIELDS) as Field[]).map((k) => <option key={k} value={k}>{FIELDS[k]}</option>)}
                </select>
              </label>
            </div>
            <fieldset className="facet">
              <legend>Shelf</legend>
              <div className="segmented" role="group" aria-label="Shelf">
                {(Object.keys(SHELVES) as Filters['shelf'][]).map((k) => (
                  <button key={k || 'all'} type="button" aria-pressed={f.shelf === k} onClick={() => setF((c) => ({ ...c, shelf: k }))}>
                    {SHELVES[k]}
                  </button>
                ))}
              </div>
              <p className="hint">Public-domain books are complete source works (Dickens, Poe, Conan Doyle and others) shelved beside the fan works.</p>
            </fieldset>
            <p className="hint">Click a tag once to include it, twice to exclude it, three times to clear it.</p>
            {FACETS.map((k) => <TriChips key={k} facet={k} counts={counts[k]} f={f} cycle={cycle} spoilers={spoilerSet} />)}
            <fieldset className="facet">
              <legend>Rating</legend>
              <div className="chips">
                {RATINGS.map((r) => (
                  <label key={r.key} className="chip">
                    <input type="checkbox" checked={f.ratings.includes(r.key)} onChange={() => setF((c) => ({ ...c, ratings: toggleIn(c.ratings, r.key) }))} />
                    <span>{r.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="facet">
              <legend>Category</legend>
              <div className="chips">
                {CATEGORIES.map((c) => (
                  <label key={c} className="chip">
                    <input type="checkbox" checked={f.cats.includes(c)} onChange={() => setF((x) => ({ ...x, cats: toggleIn(x.cats, c) }))} />
                    <span>{c}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="facet">
              <legend>Hide stories with these warnings</legend>
              <div className="chips">
                {uniqueSorted([...counts.hide.keys()]).map((w) => (
                  <label key={w} className="chip chip--warn">
                    <input type="checkbox" checked={f.hide.includes(w)} onChange={() => setF((c) => ({ ...c, hide: toggleIn(c.hide, w) }))} />
                    <span>{w}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset className="facet">
              <legend>Completion and length</legend>
              <div className="segmented" role="group" aria-label="Completion status">
                {(['', 'complete', 'in-progress'] as const).map((s) => (
                  <button key={s || 'any'} type="button" aria-pressed={f.status === s} onClick={() => setF((c) => ({ ...c, status: s }))}>
                    {s ? STATUS_LABELS[s] : 'Any'}
                  </button>
                ))}
              </div>
              <div className="row">
                <label>Min words<input type="number" inputMode="numeric" min={0} value={f.min} onChange={(e) => setF((c) => ({ ...c, min: e.target.value }))} /></label>
                <label>Max words<input type="number" inputMode="numeric" min={0} value={f.max} onChange={(e) => setF((c) => ({ ...c, max: e.target.value }))} /></label>
              </div>
            </fieldset>
          </div>
        </aside>

        <section className="stacks__results" aria-label="Stories">
          <div className="results__bar">
            <p className="result-count" role="status">{results.length} of {stories.length} {stories.length === 1 ? 'volume' : 'volumes'}</p>
            <label className="sort">
              Sort
              <select value={f.sort} onChange={(e) => setF((c) => ({ ...c, sort: e.target.value as SortKey }))}>
                {(Object.keys(SORTS) as SortKey[]).map((k) => <option key={k} value={k}>{SORTS[k]}</option>)}
              </select>
            </label>
          </div>
          {f.sort === 'popular' || f.sort === 'bookmarks' || f.sort === 'comments' ? (
            <p className="hint">Popularity counts reads, reactions, bookmarks and comments made in this browser.</p>
          ) : null}
          {active.length > 0 && (
            <div className="active-filters" aria-label="Active filters">
              {active.map((a) => (
                <button key={a.label} type="button" className="active-chip" onClick={a.remove} aria-label={`Remove filter ${a.label}`}>{a.label} <span aria-hidden="true">×</span></button>
              ))}
              <button type="button" className="link-btn" onClick={clear}>Clear all</button>
            </div>
          )}
          {results.length === 0 ? (
            <section className="empty empty--small">
              <h2>Nothing on this shelf</h2>
              <p>No stories match these filters.</p>
              <button type="button" className="btn" onClick={clear}>Clear search and filters</button>
            </section>
          ) : (
            <ul className="shelf">{results.map((s) => <Volume key={s.id} story={s} onPick={pick} />)}</ul>
          )}
        </section>
      </div>
    </main>
  );
}
