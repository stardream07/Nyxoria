import type { Library } from './community';
import type { Story } from './types';

/**
 * The chapter tracker: where a reader should pick up a work they've started.
 * Returns the first chapter they haven't finished, and whether it arrived since they last opened the work.
 * Works they haven't started, or have read to the end, have no tracker.
 */
export interface Tracker {
  /** Zero-based chapter index. */
  index: number;
  /** Published after the reader last opened the work. */
  isNew: boolean;
  /** Chapters past the reader's place that they haven't read, counting this one. */
  unread: number;
}

export const chapterLabel = (story: Story, i: number) => story.chapters[i]?.title ?? `Chapter ${i + 1}`;

export function trackerFor(story: Story, lib: Pick<Library, 'progress' | 'seen'>): Tracker | null {
  const p = lib.progress[story.id];
  if (!p || !story.chapters.length) return null;
  const index = story.chapters.findIndex((ch) => !p.done.includes(ch.id));
  if (index < 0) return null;
  const seen = lib.seen[story.id] ?? p.at;
  const ch = story.chapters[index];
  const isNew = !!ch.publishedAt && ch.publishedAt > seen;
  return { index, isNew, unread: story.chapters.length - index };
}
