import { useState } from 'react';
import { hrefs, type FilterKind } from '../router';
import { useApp } from '../store';
import { STATUS_LABELS, ratingInfo, relationshipKind } from '../taxonomy';
import { formatCount, storyWords } from '../text';
import type { Rating, Story } from '../types';

export function RatingBadge({ rating }: { rating?: Rating }) {
  const r = ratingInfo(rating);
  return (
    <span className={`rating rating--${r.key}`} title={r.label}>
      <span aria-hidden="true">{r.short}</span>
      <span className="sr-only">Rating: {r.label}</span>
    </span>
  );
}

export const authorName = (s: Story) => s.author ?? 'Anonymous';

/** A value the author marked as a spoiler. Hidden until clicked unless the reader shows spoilers. */
export function Spoiler({ children, label = 'Spoiler' }: { children: React.ReactNode; label?: string }) {
  const { prefs } = useApp();
  const [shown, setShown] = useState(false);
  if (prefs.spoilers === 'show' || shown) return <span className="spoiler is-shown">{children}</span>;
  return (
    <button type="button" className="spoiler" onClick={() => setShown(true)} aria-label={`${label}: hidden. Reveal`}>
      <span aria-hidden="true">{label}</span>
    </button>
  );
}

export const isSpoiler = (s: Story, v: string) => s.spoilerTags.includes(v);

function LinkList({ story, kind, items, label }: { story: Story; kind: FilterKind; items: string[]; label: string }) {
  return (
    <ul className="tags" aria-label={label}>
      {items.map((t) => (
        <li key={t} className={kind === 'rel' ? `tag--${relationshipKind(t)}` : undefined}>
          {isSpoiler(story, t) ? (
            <Spoiler>
              <a href={hrefs.filter(kind, t)}>{t}</a>
            </Spoiler>
          ) : (
            <a href={hrefs.filter(kind, t)}>{t}</a>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Rating, warnings, fandoms, relationships, characters, tags and stats, linked to archive filters. */
export function StoryMeta({ story }: { story: Story }) {
  const r = ratingInfo(story.rating);
  const words = storyWords(story);
  // Rating, warnings, fandom and stats are always visible; the long tag lists fold away.
  const more = story.relationships.length + story.characters.length + story.tags.length;
  return (
    <>
    <dl className="meta">
      <dt>Rating</dt>
      <dd>
        <a href={hrefs.filter('rating', r.key)} className="meta__rating">
          <RatingBadge rating={story.rating} /> {r.label}
        </a>
      </dd>
      <dt>Archive warnings</dt>
      <dd>
        {story.warnings.length ? (
          <ul className="tags tags--warn" aria-label="Content warnings">
            {story.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        ) : (
          <span className="muted">None listed</span>
        )}
      </dd>
      {story.categories.length > 0 && (
        <>
          <dt>Category</dt>
          <dd>{story.categories.join(', ')}</dd>
        </>
      )}
      {story.fandoms.length > 0 && (
        <>
          <dt>{story.fandoms.length > 1 ? 'Fandoms' : 'Fandom'}</dt>
          <dd>
            <ul className="tags" aria-label="Fandoms">
              {story.fandoms.map((f) => (
                <li key={f} className="tag--fandom">
                  <a href={hrefs.fandom(f)}>{f}</a>
                </li>
              ))}
            </ul>
          </dd>
        </>
      )}
      {story.publicDomain && (
        <>
          <dt>Source</dt>
          <dd><PublicDomainNote story={story} /></dd>
        </>
      )}
      <dt>Stats</dt>
      <dd>
        {STATUS_LABELS[story.status]} · {story.chapters.length} {story.chapters.length === 1 ? 'chapter' : 'chapters'} · {formatCount(words)} words
        {story.publicDomain
          ? ` · first published ${story.publicDomain.year}`
          : story.updatedAt
            ? ` · updated ${new Date(story.updatedAt).toLocaleDateString(undefined, { dateStyle: 'medium' })}`
            : ''}
      </dd>
    </dl>
    {more > 0 && (
      <details className="meta-more">
        <summary>
          Characters, relationships and tags <span className="hint">({more})</span>
        </summary>
        <dl className="meta">
          {story.relationships.length > 0 && (
            <>
              <dt>Relationships</dt>
              <dd><LinkList story={story} kind="rel" items={story.relationships} label="Relationships" /></dd>
            </>
          )}
          {story.characters.length > 0 && (
            <>
              <dt>Characters</dt>
              <dd><LinkList story={story} kind="char" items={story.characters} label="Characters" /></dd>
            </>
          )}
          {story.tags.length > 0 && (
            <>
              <dt>Tags</dt>
              <dd><LinkList story={story} kind="tag" items={story.tags} label="Tags" /></dd>
            </>
          )}
        </dl>
      </details>
    )}
    </>
  );
}

/** Where a public-domain book comes from and why it can be shared. */
export function PublicDomainNote({ story }: { story: Story }) {
  const pd = story.publicDomain;
  if (!pd) return null;
  return (
    <p className="pd-note">
      <span className="pill pill--pd">Public domain</span> First published in {pd.firstPublished}. Text from the{' '}
      <a href={pd.editionUrl} target="_blank" rel="noreferrer">{pd.edition}</a>, which its volunteers dedicate to the public domain (CC0).
      Italic emphasis from that edition is shown as plain text here.
    </p>
  );
}

/** Shown while the public-domain library chunk is still arriving, instead of "not found". */
export function LibraryLoading() {
  return (
    <main id="main" className="page">
      <section className="empty" role="status">
        <h1>Fetching the volume…</h1>
        <p>The library shelves are still loading.</p>
      </section>
    </main>
  );
}

/** Summary, hidden behind a spoiler veil when the author marked it. */
export function Summary({ story }: { story: Story }) {
  if (!story.summary) return <p className="muted">No summary provided.</p>;
  return story.spoilerSummary ? (
    <p>
      <Spoiler label="Summary contains spoilers">{story.summary}</Spoiler>
    </p>
  ) : (
    <p>{story.summary}</p>
  );
}
