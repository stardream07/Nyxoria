import { useCommunity } from '../community';
import { hrefs } from '../router';
import { trackerFor } from '../tracker';
import type { Story } from '../types';

/** "New: chapter 2" and "Continue at chapter 2" for a work the reader has started but not finished. */
export function TrackerLink({ story, small = true }: { story: Story; small?: boolean }) {
  const { library } = useCommunity();
  const t = trackerFor(story, library);
  if (!t) return null;
  const n = t.index + 1;
  const p = library.progress[story.id];
  // Pick up mid-chapter where they stopped; a new chapter starts at the top.
  const at = p && p.chapterId === story.chapters[t.index].id && !t.isNew ? p.pct : undefined;
  return (
    <span className="tracker">
      {t.isNew && <span className="tracker__new">New: chapter {n}</span>}
      <a className={`btn${small ? ' btn--small' : ''}${t.isNew ? '' : ' btn--ghost'}`} href={hrefs.story(story.id, n, at)}>
        Continue at chapter {n}
      </a>
    </span>
  );
}
