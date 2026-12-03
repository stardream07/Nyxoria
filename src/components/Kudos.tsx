import { ownerOf, useCommunity } from '../community';
import { formatCount, storyWords } from '../text';
import type { Story } from '../types';
import { Icon } from './Icon';
import { UserChip } from './Social';

/** "Leave kudos" for a work, and who has left them. Guests may leave kudos too, once per browser. */
export function KudosBox({ story }: { story: Story }) {
  const c = useCommunity();
  const k = c.kudosFor(story.id);
  const mine = c.signedIn && ownerOf(story) === c.meId;
  const given = c.hasKudos(story.id);
  const shown = k.users.slice(0, 12);
  // "A, B and 2 guests"
  const parts = [
    ...shown.map((id) => <UserChip key={id} id={id} />),
    ...(k.users.length > shown.length ? [`${k.users.length - shown.length} more`] : []),
    ...(k.guests ? [`${k.guests} ${k.guests === 1 ? 'guest' : 'guests'}`] : []),
  ];
  return (
    <section className="kudos" aria-label="Kudos">
      <button
        type="button"
        className={`btn kudos__btn${given ? ' is-on' : ''}`}
        disabled={given || mine}
        aria-pressed={given}
        title={mine ? 'You can’t leave kudos on your own work' : undefined}
        onClick={() => c.giveKudos(story)}
      >
        <Icon name="heart" size={17} /> {given ? 'You left kudos' : mine ? 'Your work' : 'Leave kudos'}
      </button>
      {k.total === 0 ? (
        <p className="kudos__list hint">{mine ? 'No kudos yet. They’ll appear here.' : 'No kudos yet. Be the first to leave some.'}</p>
      ) : (
        <p className="kudos__list">
          <span className="kudos__label">Kudos from </span>
          {parts.map((part, i) => (
            <span key={i}>
              {i > 0 && (i === parts.length - 1 ? ' and ' : ', ')}{' '}
              {part}
            </span>
          ))}
        </p>
      )}
      {!c.signedIn && !given && <p className="hint kudos__guest">Leaving kudos as a guest counts them without your name. Sign in to leave them with it.</p>}
    </section>
  );
}

/** AO3-style numbers for a work: words, chapters, comments, kudos, bookmarks, hits. */
export function WorkStats({ story, className }: { story: Story; className?: string }) {
  const c = useCommunity();
  const n = story.chapters.length;
  const items: [string, string][] = [
    ['Words', formatCount(storyWords(story))],
    ['Chapters', `${n}/${story.status === 'complete' ? n : '?'}`],
    ['Comments', String(c.commentCount(story.id))],
    ['Kudos', String(c.kudosFor(story.id).total)],
    ['Bookmarks', String(c.bookmarkCount(story.id))],
    ['Hits', String(c.hitCount(story.id))],
  ];
  return (
    <dl className={`work-stats${className ? ` ${className}` : ''}`} aria-label="Work statistics">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt>{k}:</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}
