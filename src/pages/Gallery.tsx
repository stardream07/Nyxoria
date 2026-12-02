import { useState, type ChangeEvent, type FormEvent } from 'react';
import { DrawingPad } from '../atelier/DrawingPad';
import { dataUrlToBlob, putAsset, useAsset } from '../assets';
import { artCommentKey, useCommunity, type Artwork } from '../community';
import { isPlate, PLATE_CHANGES } from '../content/gallery';
import { Composer, CommentTree, ReportButton, when } from '../components/CommunityPanel';
import { Icon } from '../components/Icon';
import { Engraving, Lantern, MarginNote } from '../components/Nyx';
import { UserChip } from '../components/Social';
import { RatingBadge } from '../components/StoryMeta';
import { TagPicker } from '../components/TagPicker';
import { prepareImage } from '../images';
import { hrefs } from '../router';
import { notify } from '../storage';
import { useApp } from '../store';
import { CHOSE_NOT_TO_WARN, NO_WARNINGS, RATINGS, TAG_GROUPS, WARNINGS, sameTag, uniqueSorted } from '../taxonomy';
import type { Rating } from '../types';
import { useCorridor } from './Wings';

/**
 * The Gallery: fan art shared by readers and writers. Pictures stay on this device (IndexedDB).
 * Alt text is required. Spoilers are always veiled; Mature and Explicit art is veiled unless the reader
 * chose to see it (Comfort). Only the person who shared a piece can edit or remove it.
 */

const MATURE: Rating[] = ['mature', 'explicit'];
export const isMature = (a: Pick<Artwork, 'rating'>) => MATURE.includes(a.rating);

/** Why a piece is veiled for this reader, or null. */
export function useVeil() {
  const { prefs } = useApp();
  const { myReports } = useCommunity();
  return (a: Artwork): string | null => {
    if (myReports.some((r) => r.kind === 'art' && r.targetId === a.id)) return 'You reported this piece.';
    if (a.spoiler) return 'Contains spoilers';
    if (isMature(a) && prefs.matureArt !== 'show') return `Rated ${RATINGS.find((r) => r.key === a.rating)?.label ?? a.rating}`;
    return null;
  };
}

function ArtImage({ art, className, big }: { art: Artwork; className?: string; big?: boolean }) {
  const url = useAsset(art.image);
  const veil = useVeil()(art);
  const [shown, setShown] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const covered = !!veil && !shown;
  return (
    <div className={`art-frame${covered ? ' is-veiled' : ''}${loaded ? ' is-loaded' : ''}${className ? ` ${className}` : ''}`}>
      {url ? <img src={url} alt={covered ? '' : art.alt} loading={big ? undefined : 'lazy'} decoding="async" aria-hidden={covered || undefined} onLoad={() => setLoaded(true)} /> : <div className="art-frame__missing">Picture not on this device</div>}
      {covered && (
        <div className="art-veil">
          <p>{veil}</p>
          {!veil.startsWith('You reported') && (
            <button type="button" className="btn btn--small btn--parchment" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShown(true); }}>
              Show artwork
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function GalleryPage({ query }: { query: string }) {
  const c = useCommunity();
  const ref = useCorridor<HTMLElement>();
  const params = new URLSearchParams(query);
  const fandom = params.get('fandom') ?? '';
  const sort = params.get('sort') === 'loved' ? 'loved' : 'new';
  const [q, setQ] = useState(params.get('q') ?? '');
  const from = params.get('from') === 'readers' || params.get('from') === 'plates' ? params.get('from') : '';
  const fandoms = uniqueSorted(c.art.flatMap((a) => a.fandoms));
  const artist = (a: Artwork) => (isPlate(a) ? a.credit.artist : c.displayName(a.ownerId));
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(query);
    if (v) p.set(k, v);
    else p.delete(k);
    window.location.hash = hrefs.gallery(p.toString());
  };
  const needle = q.trim().toLowerCase();
  const list = c.art
    .filter((a) => !from || (from === 'plates') === isPlate(a))
    .filter((a) => !fandom || a.fandoms.some((f) => sameTag(f, fandom)))
    .filter((a) => !needle || [a.title, a.description, ...a.tags, ...a.characters, ...a.fandoms, artist(a)].some((s) => s.toLowerCase().includes(needle)))
    .sort((a, b) => (sort === 'loved' ? c.artLikes(b.id) - c.artLikes(a.id) : 0) || b.at - a.at);

  return (
    <main id="main" className="wing gallery">
      <header ref={ref} className="wing-head gallery__head">
        <div className="wing-head__art" aria-hidden="true">
          <Engraving id="bodleian" />
        </div>
        <Lantern className="wing-head__lantern wing-head__lantern--l" size={40} />
        <div className="wing-head__text">
          <p className="eyebrow">A wing of Nyxoria</p>
          <h1>The Gallery</h1>
          <p className="lede">Fan art hung by the people who made it, beside the original illustrations of the rare books. Every picture has a description for readers who can't see it.</p>
          <a className="btn btn--parchment" href={hrefs.galleryNew()}><Icon name="plus" size={16} /> Add your artwork</a>
        </div>
      </header>
      <div className="page gallery__body">
        <div className="gallery__filters" role="search">
          <label>
            <span className="sr-only">Search the gallery</span>
            <input type="search" value={q} placeholder="Search titles, characters, artists" onChange={(e) => setQ(e.target.value)} aria-label="Search the gallery" />
          </label>
          <label>
            Fandom
            <select value={fandom} onChange={(e) => set('fandom', e.target.value)} aria-label="Fandom">
              <option value="">All fandoms</option>
              {fandoms.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>
          <div className="segmented" role="group" aria-label="Made by">
            <button type="button" aria-pressed={!from} onClick={() => set('from', '')}>Everything</button>
            <button type="button" aria-pressed={from === 'readers'} onClick={() => set('from', 'readers')}>Readers’ art</button>
            <button type="button" aria-pressed={from === 'plates'} onClick={() => set('from', 'plates')}>Old plates</button>
          </div>
          <div className="segmented" role="group" aria-label="Order">
            <button type="button" aria-pressed={sort === 'new'} onClick={() => set('sort', '')}>Newest</button>
            <button type="button" aria-pressed={sort === 'loved'} onClick={() => set('sort', 'loved')}>Most loved</button>
          </div>
          <p className="hint" role="status">{list.length} {list.length === 1 ? 'piece' : 'pieces'}</p>
        </div>
        {list.length === 0 ? (
          <section className="empty empty--small">
            <h2>{c.art.length ? 'Nothing matches' : 'The walls are bare'}</h2>
            <p>{c.art.length ? 'Try another fandom or search.' : 'Be the first to hang something.'}</p>
            <a className="btn" href={hrefs.galleryNew()}>Add your artwork</a>
          </section>
        ) : (
          <ul className="masonry">
            {list.map((a) => (
              <li key={a.id} className="masonry__item">
                <a className={`art-card${isPlate(a) ? ' art-card--plate' : ''}`} href={hrefs.art(a.id)} aria-label={`${a.title} by ${artist(a)}`}>
                  <ArtImage art={a} />
                  <span className="art-card__caption">
                    <span className="art-card__title">{a.title}</span>
                    <span className="art-card__by">{artist(a)}{isPlate(a) ? `, ${a.credit.year}` : a.fandoms[0] ? ` · ${a.fandoms[0]}` : ''}</span>
                    <span className="art-card__likes" aria-label={`${c.artLikes(a.id)} loves`}><Icon name="heart" size={14} /> {c.artLikes(a.id)}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
        <MarginNote tilt={-2} className="wing__note">mind the frames</MarginNote>
      </div>
    </main>
  );
}

export function ArtPage({ id }: { id: string }) {
  const c = useCommunity();
  const { getStory } = useApp();
  const a = c.getArt(id);
  if (!a) {
    return (
      <main id="main" className="page">
        <section className="empty">
          <h1>That picture isn't here</h1>
          <p>It may have been taken down, or it was shared on another device.</p>
          <a className="btn" href={hrefs.gallery()}>Back to the Gallery</a>
        </section>
      </main>
    );
  }
  const mine = a.ownerId === c.meId;
  const plate = isPlate(a) ? a : null;
  const loved = !!c.library.artLikes[a.id];
  const key = artCommentKey(a.id);
  const comments = c.comments.filter((x) => x.storyId === key);
  const inspired = a.storyId ? getStory(a.storyId) : undefined;
  // Plates have no keeper on this archive, so nobody moderates their comments but the commenters themselves.
  const owner = plate ? undefined : a.ownerId;
  const post = (text: string, parentId?: string) =>
    c.addComment({ storyId: key, chapterId: 'art', target: { kind: 'art', artId: a.id }, parentId, text, ownerId: owner, storyTitle: a.title, link: hrefs.art(a.id) });
  return (
    <main id="main" className="page art-page">
      <a href={hrefs.gallery()}>← The Gallery</a>
      <div className="art-page__layout">
        <ArtImage art={a} big className="art-page__frame" />
        <section className="art-page__info" aria-labelledby="art-title">
          <h1 id="art-title">{a.title}</h1>
          {plate ? (
            <p className="art-page__by">by {plate.credit.artist}, {plate.credit.year} <span className="pill">Public-domain plate</span></p>
          ) : (
            <p className="art-page__by">by <UserChip id={a.ownerId} /> · <time dateTime={new Date(a.at).toISOString()}>{when(a.at)}</time></p>
          )}
          <p className="art-page__rating"><RatingBadge rating={a.rating} /> {RATINGS.find((r) => r.key === a.rating)?.label}</p>
          {a.warnings.length > 0 && <ul className="tags tags--warn">{a.warnings.map((w) => <li key={w}>⚠ {w}</li>)}</ul>}
          {a.description && <p className="art-page__desc">{a.description}</p>}
          <details className="art-page__alt">
            <summary>Picture description</summary>
            <p>{a.alt}</p>
          </details>
          {(a.fandoms.length > 0 || a.characters.length > 0 || a.tags.length > 0) && (
            <p className="card__tags">
              {a.fandoms.map((f) => <a key={`f:${f}`} className="tag-btn tag-btn--fandom" href={hrefs.gallery(new URLSearchParams({ fandom: f }).toString())}>{f}</a>)}
              {a.characters.map((v) => <span key={`c:${v}`} className="tag-btn tag-btn--char">{v}</span>)}
              {a.tags.map((v) => <span key={`t:${v}`} className="tag-btn">{v}</span>)}
            </p>
          )}
          {inspired && <p>{plate ? 'Illustrates' : 'Inspired by'} <a href={hrefs.landing(inspired.id)}>{inspired.title}</a></p>}
          {plate && (
            <dl className="art-credit">
              <dt>First published in</dt>
              <dd>{plate.credit.origin}</dd>
              <dt>Scan</dt>
              <dd>{plate.credit.holder}</dd>
              <dt>Licence</dt>
              <dd>
                {plate.credit.license}, read from its <a href={plate.credit.page} target="_blank" rel="noreferrer">Wikimedia Commons page</a>
              </dd>
              <dt>Changed here</dt>
              <dd>{plate.credit.changes ?? PLATE_CHANGES}</dd>
            </dl>
          )}
          <div className="row">
            <button type="button" className={`btn btn--small${loved ? '' : ' btn--ghost'}`} aria-pressed={loved} onClick={() => c.toggleArtLike(a.id)} disabled={mine} title={mine ? "You can't love your own piece" : undefined}>
              <Icon name="heart" size={15} /> {loved ? 'Loved' : 'Love this'} <span className="hint">({c.artLikes(a.id)})</span>
            </button>
            {mine ? (
              <>
                <a className="btn btn--ghost btn--small" href={hrefs.artEdit(a.id)}>Edit</a>
                <button
                  type="button"
                  className="link-btn link-btn--danger"
                  onClick={() => {
                    if (!window.confirm(`Take down “${a.title}”? Its comments go with it.`)) return;
                    c.deleteArt(a.id);
                    notify(`“${a.title}” was taken down.`);
                    window.location.hash = hrefs.gallery();
                  }}
                >
                  Take down
                </button>
              </>
            ) : (
              <ReportButton kind="art" targetId={a.id} label="Report this piece" />
            )}
          </div>
        </section>
      </div>
      <section className="art-page__comments" aria-labelledby="art-comments">
        <h2 id="art-comments">Comments ({comments.filter((x) => !x.deleted).length})</h2>
        <CommentTree comments={comments} ownerId={owner} scopeId={key} onReply={(pid, t) => post(t, pid)} />
        <Composer onPost={(t) => post(t)} label="Comment on this piece" />
      </section>
    </main>
  );
}

interface Form {
  title: string;
  image: string;
  alt: string;
  description: string;
  fandoms: string[];
  characters: string[];
  tags: string[];
  rating: Rating | '';
  warnings: string[];
  spoiler: boolean;
  storyId: string;
  mine: boolean;
}
const ALT_MIN = 10;

export function ArtForm({ id }: { id?: string }) {
  const c = useCommunity();
  const { stories, fandoms: library } = useApp();
  const existing = id ? c.getArt(id) : undefined;
  const [f, setF] = useState<Form>(() =>
    existing
      ? { ...existing, rating: existing.rating, storyId: existing.storyId ?? '', mine: true }
      : { title: '', image: '', alt: '', description: '', fandoms: [], characters: [], tags: [], rating: '', warnings: [], spoiler: false, storyId: '', mine: false },
  );
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const preview = useAsset(f.image || undefined);
  const patch = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));

  if (id && (!existing || existing.ownerId !== c.meId)) {
    return (
      <main id="main" className="page">
        <section className="empty">
          <h1>{existing ? 'Only the artist can edit this' : 'That picture isn\'t here'}</h1>
          <a className="btn" href={hrefs.gallery()}>Back to the Gallery</a>
        </section>
      </main>
    );
  }

  const errors: string[] = [];
  if (!f.image) errors.push('Add a picture: upload one or draw it.');
  if (!f.title.trim()) errors.push('Give the piece a title.');
  if (f.alt.trim().length < ALT_MIN) errors.push(`Describe the picture in a sentence (at least ${ALT_MIN} characters) for readers who can't see it.`);
  if (!f.rating) errors.push('Choose a rating.');
  if (!f.warnings.length) errors.push(`Choose content warnings, or "${NO_WARNINGS}", or "${CHOSE_NOT_TO_WARN}".`);
  if (!existing && !f.mine) errors.push('Confirm that you made this, or have the right to share it.');

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    const r = await prepareImage(file, 1600);
    if (!r.ok) {
      setBusy(false);
      return notify(r.error, 'error');
    }
    try {
      patch({ image: await putAsset(await dataUrlToBlob(r.dataUrl)) });
    } catch {
      notify('This browser would not store the picture (storage may be full or blocked).', 'error');
    }
    setBusy(false);
  };
  const setWarnings = (v: string[]) => {
    const last = v[v.length - 1];
    if (last === NO_WARNINGS || last === CHOSE_NOT_TO_WARN) patch({ warnings: [last] });
    else patch({ warnings: v.filter((w) => w !== NO_WARNINGS && w !== CHOSE_NOT_TO_WARN) });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (errors.length) {
      setShown(true);
      return;
    }
    const data = {
      title: f.title.trim().slice(0, 140),
      image: f.image,
      alt: f.alt.trim().slice(0, 600),
      description: f.description.trim().slice(0, 2000),
      fandoms: f.fandoms,
      characters: f.characters,
      tags: f.tags,
      rating: f.rating as Rating,
      warnings: f.warnings,
      spoiler: f.spoiler,
      storyId: f.storyId || undefined,
    };
    if (existing) {
      c.updateArt(existing.id, data);
      notify(`Changes to “${data.title}” are saved on this device.`);
      window.location.hash = hrefs.art(existing.id);
    } else {
      const nid = c.addArt(data);
      notify(`“${data.title}” is hanging in the Gallery.`);
      window.location.hash = hrefs.art(nid);
    }
  };

  return (
    <main id="main" className="page art-form">
      <a href={existing ? hrefs.art(existing.id) : hrefs.gallery()}>← {existing ? existing.title : 'The Gallery'}</a>
      <h1>{existing ? 'Edit your piece' : 'Add your artwork'}</h1>
      <p className="lede">Share fan art you made. The picture is kept on this device. Credit other people's work only if you have their permission to post it.</p>
      <form className="panel stack" onSubmit={submit} noValidate>
        {shown && errors.length > 0 && (
          <div className="error-box" role="alert">
            <p>Before you share it:</p>
            <ul>{errors.map((m) => <li key={m}>{m}</li>)}</ul>
          </div>
        )}
        <fieldset className="art-form__picture">
          <legend>Picture (required)</legend>
          {preview ? <img className="art-form__preview" src={preview} alt="Your picture" /> : <p className="hint">No picture yet.</p>}
          <div className="row">
            <label className="file-btn">
              <span className="btn btn--ghost btn--small">{busy ? 'Preparing…' : f.image ? 'Replace picture' : 'Upload a picture'}</span>
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={upload} disabled={busy} aria-label="Upload a picture" />
            </label>
            <button type="button" className="btn btn--ghost btn--small" onClick={() => setDrawing(true)}>Draw it</button>
          </div>
          {drawing && <DrawingPad mode="illustration" title="Draw your piece" onSave={(ref) => patch({ image: ref })} onClose={() => setDrawing(false)} />}
        </fieldset>
        <label>
          Title (required)
          <input type="text" value={f.title} maxLength={140} onChange={(e) => patch({ title: e.target.value })} />
        </label>
        <label>
          Picture description (required)
          <textarea rows={3} maxLength={600} value={f.alt} onChange={(e) => patch({ alt: e.target.value })} aria-describedby="alt-help" />
          <span className="hint" id="alt-help">What's in the picture, as you'd tell a friend who can't see it: who, what they're doing, the mood. Screen readers read this aloud.</span>
        </label>
        <label>
          About this piece (optional)
          <textarea rows={3} maxLength={2000} value={f.description} onChange={(e) => patch({ description: e.target.value })} />
        </label>
        <fieldset className="ratings">
          <legend>Rating</legend>
          {RATINGS.map((r) => (
            <label key={r.key} className={`rating-option${f.rating === r.key ? ' is-on' : ''}`}>
              <input type="radio" name="art-rating" value={r.key} checked={f.rating === r.key} onChange={() => patch({ rating: r.key })} />
              <RatingBadge rating={r.key} />
              <span><strong>{r.label}</strong><small>{r.description}</small></span>
            </label>
          ))}
        </fieldset>
        <TagPicker label="Content warnings" value={f.warnings} onChange={setWarnings} groups={[{ group: 'General', options: [NO_WARNINGS, CHOSE_NOT_TO_WARN] }, { group: 'Specific warnings', options: WARNINGS }]} max={20} tone="warn" placeholder="Search warnings" />
        <label className="toggle">
          <input type="checkbox" checked={f.spoiler} onChange={(e) => patch({ spoiler: e.target.checked })} />
          <span>It shows a spoiler (keep it veiled until readers choose to look)</span>
        </label>
        <TagPicker label="Fandoms" value={f.fandoms} onChange={(v) => patch({ fandoms: v })} groups={[...new Set(library.map((x) => x.group))].map((g) => ({ group: g, options: library.filter((x) => x.group === g).map((x) => x.name) }))} max={10} placeholder="Search fandoms" />
        <TagPicker label="Characters" value={f.characters} onChange={(v) => patch({ characters: v })} groups={library.filter((x) => f.fandoms.includes(x.name) && x.characters.length).map((x) => ({ group: x.name, options: x.characters }))} max={20} placeholder="Search or add characters" />
        <TagPicker label="Tags" value={f.tags} onChange={(v) => patch({ tags: v })} groups={TAG_GROUPS} max={20} placeholder="Search or add tags" />
        <label>
          Inspired by a story (optional)
          <select value={f.storyId} onChange={(e) => patch({ storyId: e.target.value })}>
            <option value="">None</option>
            {stories.filter((s) => !f.fandoms.length || s.fandoms.some((x) => f.fandoms.includes(x))).map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
        </label>
        {!existing && (
          <label className="toggle">
            <input type="checkbox" checked={f.mine} onChange={(e) => patch({ mine: e.target.checked })} />
            <span>I made this, or I have the artist's permission to share it here.</span>
          </label>
        )}
        <div className="row">
          <button type="submit" className="btn">{existing ? 'Save changes' : 'Hang it in the Gallery'}</button>
          <a className="link-btn" href={existing ? hrefs.art(existing.id) : hrefs.gallery()}>Cancel</a>
        </div>
      </form>
    </main>
  );
}
