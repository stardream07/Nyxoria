import type { DB } from '../community';
import { anchorTextOf, paragraphIds } from '../narrative';
import { parseChapter } from '../text';
import { bundledStories } from './index';

/**
 * Demo social data between the demo profiles, so the platform isn't empty on first open.
 * Everything here belongs to profiles marked "Demo profile".
 */
const day = 86_400_000;

function paraTarget(storyId: string, chapterId: string, index: number) {
  const s = bundledStories.find((x) => x.id === storyId);
  const ch = s?.chapters.find((c) => c.id === chapterId);
  if (!ch) return null;
  const paras = parseChapter(ch.body).blocks.filter((b) => b.kind === 'p').map((b) => b.text);
  const ids = paragraphIds(paras);
  if (!paras[index]) return null;
  return { kind: 'para' as const, paraId: ids[index], index, anchorText: anchorTextOf(paras[index]), text: paras[index] };
}

export function seedSocial(db: DB) {
  const t0 = Date.parse('2026-11-25T12:00:00Z');
  const f = (id: string) => (db.follows[id] ??= { authors: [], fandoms: [], stories: [] });
  f('wren').authors.push('hollyhock', 'inkwell');
  f('hollyhock').authors.push('wren', 'ilios');
  f('inkwell').authors.push('wren');
  f('ilios').authors.push('inkwell', 'hollyhock');
  f('hollyhock').fandoms.push('Pride and Prejudice');
  f('wren').fandoms.push('Frankenstein', 'Dracula');
  f('inkwell').fandoms.push('Sherlock Holmes', 'Dracula');
  f('ilios').fandoms.push('The Iliad');
  db.users.wren.fandoms = ['Frankenstein', 'Dracula'];
  db.users.ilios.fandoms = ['The Iliad'];
  db.users.inkwell.fandoms = ['Sherlock Holmes', 'Dracula'];
  db.users.hollyhock.fandoms = ['Pride and Prejudice'];
  db.users.wren.accent = '#7a6a8f';
  db.users.ilios.accent = '#8a7a5c';
  db.users.inkwell.accent = '#4a5a6a';
  db.users.hollyhock.accent = '#7b4559';

  db.announcements.push(
    { id: 'an-inkwell', authorId: 'inkwell', text: 'Chapter three of Tea for the Recently Deceased is with our beta reader. Expect onions.', at: t0 - 2 * day, storyId: 'tea-for-the-recently-deceased' },
    { id: 'an-wren', authorId: 'wren', text: 'Thank you for reading the Lantern Room. If you spotted the eye in the margins, yes, it was watching you too.', at: t0 - 6 * day, storyId: 'angel-lantern-room' },
  );

  const add = (id: string, storyId: string, chapterId: string, index: number, authorId: string, text: string, at: number, parentId?: string, quote?: string) => {
    const t = paraTarget(storyId, chapterId, index);
    if (!t) return;
    const start = quote ? t.text.indexOf(quote) : -1;
    db.comments.push({
      id, storyId, chapterId, authorId, text, at, parentId,
      target: { kind: 'para', paraId: t.paraId, index, anchorText: t.anchorText, range: start >= 0 && quote ? { start, end: start + quote.length, quote } : undefined },
    });
  };
  add('c-demo-1', 'angel-lantern-room', 'c2', 4, 'hollyhock', 'The cut-out letter image is so good. Kind and wrong at the same time.', t0 - 5 * day, undefined, 'put together the way a child puts together a letter from cut-out words');
  add('c-demo-2', 'angel-lantern-room', 'c2', 4, 'wren', 'That line took me a week. Thank you for noticing it.', t0 - 5 * day + 3_600_000, 'c-demo-1');
  add('c-demo-3', 'angel-lantern-room', 'c2', 8, 'inkwell', 'One word and I had to put the phone down.', t0 - 4 * day);
  add('c-demo-4', 'what-the-dust-remembers', 'c1', 6, 'hollyhock', 'The colour of nothing. I am not okay.', t0 - 20 * day);
  add('c-demo-5', 'tea-for-the-recently-deceased', 'c2', 6, 'wren', 'Mrs. Hudson leaving the second cup is the whole story, honestly.', t0 - 3 * day);

  db.threads.push({
    id: 't-demo-1',
    scope: { kind: 'fandom', fandom: 'Frankenstein' },
    title: 'Kind monster fics: recommendations?',
    authorId: 'hollyhock',
    at: t0 - 8 * day,
    posts: [
      { id: 'p-demo-1', authorId: 'hollyhock', text: 'Looking for stories where the Creature is gentle and the humans are the problem. Go!', at: t0 - 8 * day },
      { id: 'p-demo-2', authorId: 'wren', text: 'Self-promotion, but The Angel in the Lantern Room is exactly this.', at: t0 - 8 * day + 7_200_000, parentId: 'p-demo-1' },
    ],
  });

  db.conversations.push({
    id: 'cv-demo-welcome',
    members: ['wren', 'me'],
    messages: [{ id: 'm-demo-1', from: 'wren', text: 'Welcome to the archive! This is a demo message. Reply, or switch to my profile from your menu and you can answer as me.', at: t0 }],
    lastRead: { wren: t0 },
  });
  db.notifications.push({ id: 'n-demo-1', userId: 'me', kind: 'message', at: t0, read: false, actorId: 'wren', text: 'Wren Lantern: Welcome to the archive! This is a demo message…', href: '#/inbox/cv-demo-welcome' });

  db.activity.push(
    { id: 'a-demo-1', userId: 'hollyhock', kind: 'rec', at: t0 - 5 * day, storyId: 'angel-lantern-room', text: 'Read it at night. Then read it again in daylight.' },
    { id: 'a-demo-2', userId: 'inkwell', kind: 'announce', at: t0 - 2 * day, storyId: 'tea-for-the-recently-deceased', text: 'Chapter three is with our beta reader.' },
    { id: 'a-demo-3', userId: 'ilios', kind: 'comment', at: t0 - 9 * day, storyId: 'small-garden-after-rain', text: 'Darcy kneeling in the puddle is canon now.' },
  );
  db.library.hollyhock = { progress: {}, history: [], marks: { 'angel-lantern-room': { at: t0 - 5 * day, note: 'Read it at night. Then read it again in daylight.', rec: true, private: false } }, placeMarks: {}, reactions: { 'angel-lantern-room': ['chills'] }, reads: { 'angel-lantern-room': 2 }, seen: {}, discoveries: {}, artLikes: {}, chapterHits: { 'angel-lantern-room': { c1: 1, c2: 1 } }, fullReads: {} };
  db.collections.push({ id: 'col-demo-1', ownerId: 'wren', name: 'Gentle horrors', description: 'Monsters who mean well.', storyIds: ['angel-lantern-room', 'tea-for-the-recently-deceased'], at: t0 - 10 * day, isPublic: true });
}
