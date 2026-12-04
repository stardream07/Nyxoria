import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { bundledAuthors } from './content';
import { ARCHIVE_PLATES } from './content/gallery';
import { LEX_LIMITS, RELATION_KEYS, seedLexicon, type LexEntry, type LexLang, type LexLink, type LexRelation } from './content/lexicon';
import { seedSocial } from './content/seed';
import { SEED_CREDENTIALS, SESSION_KEY, checkPassword, cleanHandle, makeCredentials, type Credentials } from './auth';
import { uid, type TextRange } from './design';
import { readJSON, usePersisted } from './storage';
import type { Rating, Story } from './types';

/**
 * The social layer: profiles, follows, inbox, notifications, comments (chapter, story, paragraph and
 * text-range), discussions, moderation, library and activity.
 *
 * This is a local demo with several profiles on one device (you, the demo authors, and any you create).
 * Switching profile lets you act as another person, so messages, follows, replies and notifications
 * really flow between accounts. Everything persists in this browser under kindly.social.v3.
 * All reads and writes go through this module, so a server API could replace it without touching pages.
 */

export const REACTIONS = {
  candle: { icon: 'candle', label: 'Light a candle' },
  heart: { icon: 'heart', label: 'Loved it' },
  tears: { icon: 'tear', label: 'Made me cry' },
  chills: { icon: 'snow', label: 'Gave me chills' },
  laugh: { icon: 'smile', label: 'Made me laugh' },
} as const;
export type ReactionKey = keyof typeof REACTIONS;

export type MessagePolicy = 'everyone' | 'followers' | 'following' | 'nobody';
export interface User {
  id: string;
  name: string;
  pronouns: string;
  bio: string;
  avatar: string | null;
  banner: string | null;
  accent: string;
  joined: number;
  demo?: boolean;
  /** Who may start a conversation with this user. */
  messages: MessagePolicy;
  /** Show this user's public activity on their profile and in Community. */
  showActivity: boolean;
  /** Fandoms the user lists on their profile (works add theirs automatically). */
  fandoms: string[];
  /** Favourite ships ("A/B" or "A & B") the user lists on their profile. */
  ships: string[];
  /** Username for signing in (lowercase, unique). Profiles without one can only be reached with the demo switch. */
  handle?: string;
  /** Salted password hash (demo-grade, see auth.ts). */
  auth?: Credentials;
}
export interface Follows {
  authors: string[];
  fandoms: string[];
  /** Story subscriptions. */
  stories: string[];
}
export interface Message {
  id: string;
  from: string;
  text: string;
  at: number;
}
export interface Conversation {
  id: string;
  members: [string, string];
  messages: Message[];
  lastRead: Record<string, number>;
}
export type NotificationKind = 'chapter' | 'story' | 'reply' | 'para-reply' | 'comment' | 'follower' | 'announcement' | 'message' | 'story-update' | 'report' | 'art' | 'lexicon' | 'kudos';
export interface Notification {
  id: string;
  userId: string;
  kind: NotificationKind;
  at: number;
  read: boolean;
  actorId?: string;
  text: string;
  href: string;
}
export interface Announcement {
  id: string;
  authorId: string;
  text: string;
  at: number;
  storyId?: string;
}
export type CommentTarget =
  | { kind: 'chapter' }
  | { kind: 'story' }
  | { kind: 'para'; paraId: string; index: number; anchorText: string; range?: TextRange }
  /** Comments on fan art use storyId `art:<id>`, so they never count towards a story. */
  | { kind: 'art'; artId: string };
export interface Comment {
  id: string;
  storyId: string;
  chapterId: string;
  target: CommentTarget;
  parentId?: string;
  authorId: string;
  text: string;
  at: number;
  /** Hidden by the story's author (moderation). */
  hidden?: boolean;
  deleted?: boolean;
}
/** oice and lexicon are reports on the Babel Cabinet (a voice, or a whole entry). */
export type ReportKind = 'comment' | 'message' | 'user' | 'post' | 'art' | 'voice' | 'lexicon';
/** A piece of fan art. Pictures live in IndexedDB; `image` is the asset reference. */
export interface Artwork {
  id: string;
  ownerId: string;
  title: string;
  image: string;
  /** Required: describes the picture for people who can't see it. */
  alt: string;
  description: string;
  fandoms: string[];
  characters: string[];
  tags: string[];
  rating: Rating;
  warnings: string[];
  /** Veiled until a reader chooses to look. */
  spoiler: boolean;
  /** The story that inspired it, if any. */
  storyId?: string;
  at: number;
  updatedAt?: number;
  /** Removed after a report. */
  hidden?: boolean;
}
export const artCommentKey = (artId: string) => `art:${artId}`;
export interface Report {
  id: string;
  reporterId: string;
  kind: ReportKind;
  targetId: string;
  /** Who reviews it: the story owner for comments, otherwise the archive (shown to the reporter as filed). */
  reviewerId?: string;
  storyId?: string;
  reason: string;
  at: number;
  status: 'open' | 'dismissed' | 'removed';
}
export interface Post {
  id: string;
  authorId: string;
  text: string;
  at: number;
  parentId?: string;
  hidden?: boolean;
}
export type ThreadScope = { kind: 'story'; storyId: string } | { kind: 'fandom'; fandom: string };
export interface Thread {
  id: string;
  scope: ThreadScope;
  title: string;
  authorId: string;
  at: number;
  posts: Post[];
}
export interface StoryMark {
  at: number;
  note: string;
  rec: boolean;
  private: boolean;
}
export interface Collection {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  storyIds: string[];
  at: number;
  isPublic: boolean;
}
export interface Progress {
  chapterId: string;
  pct: number;
  done: string[];
  at: number;
}
export interface PlaceMark {
  id: string;
  chapterId: string;
  pct: number;
  at: number;
}
export interface Library {
  progress: Record<string, Progress>;
  history: { storyId: string; chapterId: string; at: number }[];
  marks: Record<string, StoryMark>;
  placeMarks: Record<string, PlaceMark[]>;
  reactions: Record<string, ReactionKey[]>;
  reads: Record<string, number>;
  /** Last time each story was opened: drives "new" badges. */
  seen: Record<string, number>;
  /** Hidden rooms this profile has found (room id → when). */
  discoveries: Record<string, number>;
  /** Fan art this profile liked (art id → when). */
  artLikes: Record<string, number>;
  /** Visits to each chapter (story id → chapter id → count), for writers' statistics. */
  chapterHits: Record<string, Record<string, number>>;
  /** Visits to the one-page "Entire work" view, counted apart from chapter hits. */
  fullReads: Record<string, number>;
}
/** Seeded numbers from imaginary demo readers, so writers' charts aren't empty. Always labelled on the stats page. */
export interface DemoReaders {
  /** Readers who opened each chapter, by chapter index. */
  reached: number[];
  /** Hits on each chapter, by chapter index. */
  chapterHits: number[];
  finished: number;
  fullReads: number;
  downloads: number;
}
export type ActivityKind = 'comment' | 'rec' | 'follow' | 'collection' | 'publish' | 'chapter' | 'announce' | 'thread' | 'reaction' | 'art' | 'lexicon' | 'kudos';
export interface Activity {
  id: string;
  userId: string;
  kind: ActivityKind;
  at: number;
  storyId?: string;
  targetId?: string;
  fandom?: string;
  text?: string;
}
export interface StorySettings {
  comments: boolean;
  paragraphComments: boolean;
}
export interface DB {
  v: 3;
  current: string;
  users: Record<string, User>;
  follows: Record<string, Follows>;
  blocks: Record<string, string[]>;
  conversations: Conversation[];
  notifications: Notification[];
  announcements: Announcement[];
  comments: Comment[];
  reports: Report[];
  threads: Thread[];
  collections: Collection[];
  library: Record<string, Library>;
  activity: Activity[];
  storySettings: Record<string, StorySettings>;
  /** Fan art shared in the Gallery. */
  art: Artwork[];
  /** The Babel Cabinet: entries and the connections between them. */
  lexicon: LexEntry[];
  lexLinks: LexLink[];
  /** Kudos: one per account per work, or one per browser for guests. */
  kudos: Kudos[];
  downloads: { storyId: string; userId?: string; at: number }[];
  demoReaders: Record<string, DemoReaders>;
}
export interface WorkNumbers {
  hits: number;
  /** Per chapter: hits, and readers who opened it. */
  chapters: { id: string; title: string; hits: number; reached: number }[];
  started: number;
  finished: number;
  fullReads: number;
  downloads: number;
  kudos: number;
  bookmarks: number;
  comments: number;
  /** How many of the readers are seeded demo readers (0 when none). */
  demoReaders: number;
}
export interface Kudos {
  storyId: string;
  userId?: string;
  guestId?: string;
  at: number;
}

export const ME_ID = 'me';
const now = () => Date.now();
export const emptyLibrary = (): Library => ({ progress: {}, history: [], marks: {}, placeMarks: {}, reactions: {}, reads: {}, seen: {}, discoveries: {}, artLikes: {}, chapterHits: {}, fullReads: {} });

/** Demo readers for the demo stories: where imaginary readers stopped. Shown only on writers' statistics, labelled. */
const DEMO_READERS: Record<string, DemoReaders> = {
  'angel-lantern-room': { reached: [41, 26], chapterHits: [58, 33], finished: 22, fullReads: 9, downloads: 6 },
  'tea-for-the-recently-deceased': { reached: [33, 17], chapterHits: [44, 19], finished: 14, fullReads: 4, downloads: 3 },
  'what-the-dust-remembers': { reached: [24], chapterHits: [30], finished: 19, fullReads: 0, downloads: 2 },
  'small-garden-after-rain': { reached: [29], chapterHits: [35], finished: 25, fullReads: 0, downloads: 4 },
  dreams: { reached: [12], chapterHits: [15], finished: 8, fullReads: 0, downloads: 1 },
};
export const emptyFollows = (): Follows => ({ authors: [], fandoms: [], stories: [] });
export const newUser = (id: string, name: string, extra: Partial<User> = {}): User => ({
  id, name, pronouns: '', bio: '', avatar: null, banner: null, accent: '#8a6b2f', joined: now(), messages: 'everyone', showActivity: true, fandoms: [], ships: [], ...extra,
});

/** Builds the first v3 database: demo profiles and demo activity, plus anything saved by older versions. */
function initialDB(): DB {
  const db: DB = {
    v: 3, current: ME_ID, users: {}, follows: {}, blocks: {}, conversations: [], notifications: [], announcements: [], comments: [],
    reports: [], threads: [], collections: [], library: {}, activity: [], storySettings: {}, art: [], lexicon: [], lexLinks: [], kudos: undefined as unknown as Kudos[], downloads: [], demoReaders: structuredClone(DEMO_READERS),
  };
  const lex = seedLexicon();
  db.lexicon = lex.entries;
  db.lexLinks = lex.links;
  db.users[ME_ID] = newUser(ME_ID, '', { accent: '#5f4b8b' });
  for (const a of bundledAuthors) {
    db.users[a.id] = newUser(a.id, a.name, { pronouns: a.pronouns ?? '', bio: a.bio ?? '', demo: true, joined: a.joined ? Date.parse(a.joined) : now() });
  }
  seedSocial(db);

  // Migrate the single-profile data of earlier versions into "me".
  const v2 = readJSON<Record<string, any>>('kindly.community.v2', {});
  const v1 = readJSON<Record<string, any>>('kindly.community.v1', {});
  const lib = (db.library[ME_ID] ??= emptyLibrary());
  const f = (db.follows[ME_ID] ??= emptyFollows());
  if (v2.me) Object.assign(db.users[ME_ID], { name: v2.me.name ?? '', pronouns: v2.me.pronouns ?? '', bio: v2.me.bio ?? '' });
  if (v2.follows) {
    f.authors = [...new Set([...(v2.follows.authors ?? []), ...f.authors])];
    f.stories = [...new Set([...(v2.follows.stories ?? []), ...f.stories])];
    f.fandoms = [...new Set([...(v2.follows.fandoms ?? []), ...f.fandoms])];
  }
  Object.assign(lib.marks, v2.marks ?? {});
  Object.assign(lib.reactions, v2.reactions ?? {});
  for (const [k, v] of Object.entries(v1.candles ?? {})) if (v) lib.reactions[k] = [...new Set([...(lib.reactions[k] ?? []), 'candle' as ReactionKey])];
  Object.assign(lib.reads, v2.reads ?? {});
  Object.assign(lib.seen, v2.seen ?? {});
  for (const c of (v2.collections ?? []) as any[]) db.collections.push({ id: c.id, ownerId: ME_ID, name: c.name, description: c.description ?? '', storyIds: c.storyIds ?? [], at: c.at ?? now(), isPublic: false });
  const oldComments = { ...(v1.comments ?? {}), ...(v2.comments ?? {}) } as Record<string, any[]>;
  for (const [key, list] of Object.entries(oldComments)) {
    const [storyId, chapterId] = key.split(':');
    for (const c of list ?? []) db.comments.push({ id: c.id ?? uid('c'), storyId, chapterId, target: chapterId === 'story' ? { kind: 'story' } : { kind: 'chapter' }, authorId: ME_ID, text: c.text, at: c.at ?? now() });
  }
  for (const [storyId, list] of Object.entries((v2.threads ?? {}) as Record<string, any[]>))
    for (const t of list) db.threads.push({ id: t.id, scope: { kind: 'story', storyId }, title: t.title, authorId: ME_ID, at: t.at, posts: (t.posts ?? []).map((p: any) => ({ id: p.id, authorId: ME_ID, text: p.text, at: p.at })) });
  const progress = readJSON<Record<string, any>>('kindly.progress.v1', {});
  for (const [sid, p] of Object.entries(progress)) lib.progress[sid] = { chapterId: p.chapterId, pct: p.pct ?? 0, done: p.done ?? [], at: now() };
  const places = readJSON<Record<string, any[]>>('kindly.bookmarks.v1', {});
  for (const [sid, list] of Object.entries(places)) lib.placeMarks[sid] = list;
  return db;
}

/** Kudos from the demo profiles on each other's demo stories (only for profiles that exist). */
function seedKudos(db: DB): Kudos[] {
  const t0 = Date.parse('2026-11-26T12:00:00Z');
  const given: [string, string[]][] = [
    ['angel-lantern-room', ['hollyhock', 'inkwell', 'ilios']],
    ['tea-for-the-recently-deceased', ['wren', 'hollyhock']],
    ['what-the-dust-remembers', ['hollyhock', 'wren', 'inkwell']],
    ['small-garden-after-rain', ['ilios', 'wren']],
  ];
  return given.flatMap(([storyId, who], i) => who.filter((u) => db.users[u]).map((userId, j) => ({ storyId, userId, at: t0 - (i * 3 + j) * 3_600_000 })));
}

/** Judge accounts and usernames for the demo profiles. Runs on every load, so older saves get them too. */
function seedAccounts(db: DB) {
  if (!db.users.judge) {
    db.users.judge = newUser('judge', 'Judge', { bio: 'Visiting the archive for Kiroween. Reads by lamplight.', accent: '#3f6f6a', joined: Date.parse('2026-12-01T12:00:00Z') });
    // A work in progress the judge read in October; its second chapter arrived in November (the chapter tracker shows it).
    const read = Date.parse('2026-10-28T20:00:00Z');
    db.library.judge = {
      ...emptyLibrary(),
      progress: { 'tea-for-the-recently-deceased': { chapterId: 'c1', pct: 1, done: ['c1'], at: read } },
      history: [{ storyId: 'tea-for-the-recently-deceased', chapterId: 'c1', at: read }],
      reads: { 'tea-for-the-recently-deceased': 1 },
      seen: { 'tea-for-the-recently-deceased': read },
      marks: { 'tea-for-the-recently-deceased': { at: read, note: 'Waiting for chapter two.', rec: false, private: true } },
    };
    db.follows.judge = { ...emptyFollows(), stories: ['tea-for-the-recently-deceased'] };
  }
  const handles: Record<string, string> = { judge: 'judge', wren: 'wren', ilios: 'ilios', inkwell: 'inkwell', hollyhock: 'hollyhock' };
  for (const [id, h] of Object.entries(handles)) {
    const u = db.users[id];
    if (!u) continue;
    u.handle ??= h;
    if (!u.auth && SEED_CREDENTIALS[id]) u.auth = SEED_CREDENTIALS[id];
  }
}

/** Same spelling in the same language counts as the same entry (case-insensitive, Unicode-normalised). */
const sameTerm = (a: string, b: string) => a.trim().normalize('NFC').toLowerCase() === b.trim().normalize('NFC').toLowerCase();
export const findLex = (db: Pick<DB, 'lexicon'>, term: string, language: LexLang) => db.lexicon.find((e) => !e.hidden && e.language === language && sameTerm(e.term, term));

function normalize(db: DB): DB {
  for (const id of Object.keys(db.users)) {
    db.users[id] = { ...newUser(id, db.users[id].name), ...db.users[id] };
    db.library[id] = { ...emptyLibrary(), ...(db.library[id] ?? {}) };
    db.follows[id] = { ...emptyFollows(), ...(db.follows[id] ?? {}) };
  }
  if (!db.users[db.current]) db.current = ME_ID;
  if (!Array.isArray(db.art)) db.art = [];
  // The demo lexicon is seeded once (new and older databases alike); after that it is ordinary community data.
  if (!Array.isArray(db.lexicon)) {
    const seed = seedLexicon();
    db.lexicon = seed.entries;
    db.lexLinks = seed.links;
  }
  if (!Array.isArray(db.lexLinks)) db.lexLinks = [];
  seedAccounts(db);
  // Demo kudos are seeded once, for new and older saves alike.
  if (!Array.isArray(db.kudos)) db.kudos = seedKudos(db);
  if (!Array.isArray(db.downloads)) db.downloads = [];
  if (!db.demoReaders || typeof db.demoReaders !== 'object') db.demoReaders = structuredClone(DEMO_READERS);
  return db;
}

export interface SocialState {
  db: DB;
  me: User;
  meId: string;
  users: User[];
  getUser: (id: string | undefined) => User | undefined;
  displayName: (id?: string) => string;
  /** Demo tool: act as another profile on this device (signs in as them). */
  switchUser: (id: string) => void;
  createUser: (name: string) => string;
  /** False for guests: they can read and browse, but must sign in to write, comment, follow or bookmark. */
  signedIn: boolean;
  /** Resolves to an error message, or null on success. */
  signIn: (handle: string, password: string) => Promise<string | null>;
  signUp: (f: { name: string; handle: string; password: string }) => Promise<string | null>;
  signOut: () => void;
  handleTaken: (handle: string) => boolean;
  updateMe: (p: Partial<User>) => void;

  follows: Follows;
  followsOf: (userId: string) => Follows;
  followersOf: (userId: string) => string[];
  isFollowing: (kind: keyof Follows, id: string) => boolean;
  toggleFollow: (kind: keyof Follows, id: string) => void;

  isBlocked: (userId: string) => boolean;
  blockedMe: (userId: string) => boolean;
  toggleBlock: (userId: string) => void;
  report: (r: Omit<Report, 'id' | 'reporterId' | 'at' | 'status'>) => void;
  reportsToReview: Report[];
  myReports: Report[];
  resolveReport: (id: string, status: 'dismissed' | 'removed') => void;

  conversations: Conversation[];
  canMessage: (userId: string) => { ok: boolean; reason?: string };
  startConversation: (userId: string) => string | null;
  sendMessage: (conversationId: string, text: string) => void;
  markConversationRead: (id: string) => void;
  unreadIn: (c: Conversation) => number;
  unreadMessages: number;

  notifications: Notification[];
  unreadNotifications: number;
  markNotificationsRead: (ids?: string[]) => void;
  clearNotification: (id: string) => void;

  announcements: Announcement[];
  postAnnouncement: (text: string, storyId?: string) => void;
  deleteAnnouncement: (id: string) => void;

  comments: Comment[];
  /** `link` is where notifications about this comment should lead (the comment id is appended). */
  addComment: (c: { storyId: string; chapterId: string; target: CommentTarget; parentId?: string; text: string; ownerId?: string; storyTitle?: string; link: string }) => string;
  deleteComment: (id: string) => void;
  setCommentHidden: (id: string, hidden: boolean) => void;
  storySettings: (storyId: string) => StorySettings;
  setStorySettings: (storyId: string, p: Partial<StorySettings>) => void;

  threads: Thread[];
  addThread: (scope: ThreadScope, title: string, text: string) => string;
  addPost: (threadId: string, text: string, parentId?: string) => void;
  setPostHidden: (threadId: string, postId: string, hidden: boolean) => void;

  library: Library;
  libraryOf: (userId: string) => Library;
  setProgress: (storyId: string, p: Omit<Progress, 'at'>) => void;
  recordVisit: (storyId: string, chapterId: string) => void;
  markSeen: (storyId: string) => void;
  removeFromLibrary: (storyId: string) => void;
  clearHistory: () => void;
  setMark: (storyId: string, m: StoryMark | null) => void;
  addPlaceMark: (storyId: string, m: Omit<PlaceMark, 'id' | 'at'>) => void;
  removePlaceMark: (storyId: string, id: string) => void;
  toggleReaction: (storyId: string, r: ReactionKey) => void;
  /** Records a hidden room as found. Returns true only the first time. */
  discover: (roomId: string) => boolean;

  /** Fan art visible to the current profile (blocked people's art and removed art are left out). */
  art: Artwork[];
  getArt: (id: string) => Artwork | undefined;
  /** Shares a new piece; returns its id. */
  addArt: (a: Omit<Artwork, 'id' | 'ownerId' | 'at'>) => string;
  /** Only the person who shared it may change or remove it. */
  updateArt: (id: string, patch: Partial<Omit<Artwork, 'id' | 'ownerId' | 'at'>>) => void;
  deleteArt: (id: string) => void;
  toggleArtLike: (id: string) => void;
  artLikes: (id: string) => number;

  /** Babel Cabinet entries (hidden ones and voices from blocked profiles are left out). */
  lexicon: LexEntry[];
  /** Connections between visible entries. */
  lexLinks: LexLink[];
  getLex: (id: string) => LexEntry | undefined;
  /** Adds an entry with its first shared summary (and optionally the writer's own voice). Returns its id, or null if invalid. */
  addLex: (e: { term: string; romanization: string; language: LexLang; scenes: string[]; gloss: string; summary: string; voice?: { text: string; from: string } }) => string | null;
  /** Anyone may revise the shared summary; every revision is kept. */
  reviseLex: (id: string, r: { gloss: string; summary: string; note: string }) => void;
  /** Brings back an earlier revision as a new revision, so nothing in the history is lost. */
  restoreLex: (id: string, revisionId: string) => void;
  addVoice: (id: string, v: { text: string; from: string }) => void;
  /** Only a voice's writer may change or remove it. */
  updateVoice: (id: string, voiceId: string, v: { text: string; from: string }) => void;
  deleteVoice: (id: string, voiceId: string) => void;
  toggleHelpful: (id: string, voiceId: string) => void;
  /** Connects two entries. The note is required. Returns the link id, or null if invalid or already there. */
  addLexLink: (l: { from: string; to: string; relation: LexRelation; note: string }) => string | null;
  /** Only the person who made a connection may remove it. */
  removeLexLink: (id: string) => void;

  collections: Collection[];
  saveCollection: (c: Omit<Collection, 'ownerId'> & { ownerId?: string }) => void;
  deleteCollection: (id: string) => void;
  toggleInCollection: (collectionId: string, storyId: string) => void;

  activity: Activity[];
  onStorySaved: (story: Story, previous: Story | undefined) => void;

  popularity: (storyId: string) => number;
  bookmarkCount: (storyId: string) => number;
  commentCount: (storyId: string) => number;
  readerCount: (storyId: string) => number;
  /** Visits across every profile on this device (guests included). */
  hitCount: (storyId: string) => number;
  /** Who left kudos: signed-in names, and how many guests. */
  kudosFor: (storyId: string) => { users: string[]; guests: number; total: number };
  hasKudos: (storyId: string) => boolean;
  /** Leaves kudos once. Returns false if already given (or it's the reader's own work). */
  giveKudos: (story: Story) => boolean;
  /** A visit to the one-page "Entire work" view. */
  recordFullRead: (storyId: string) => void;
  recordDownload: (storyId: string) => void;
  /** Everything a writer sees about one work, across this device's profiles plus labelled demo readers. */
  workStats: (story: Story) => WorkNumbers;
}

const Ctx = createContext<SocialState | null>(null);

export function CommunityProvider({ children }: { children: ReactNode }) {
  // Browsers that already had data before sign-in existed stay signed in as their profile; new visitors are guests.
  const [hadData] = useState(() => readJSON<{ current?: string } | null>('kindly.social.v3', null));
  const [raw, setRaw] = usePersisted<DB>('kindly.social.v3', initialDB());
  const [session, setSession] = usePersisted<{ userId: string | null }>(SESSION_KEY, { userId: hadData ? hadData.current ?? ME_ID : null });
  useEffect(() => {
    // Write the starting session once, so a guest stays a guest after their first visit.
    if (window.localStorage.getItem(SESSION_KEY) === null) setSession((s) => s);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const db = useMemo(() => normalize(structuredClone(raw)), [raw]);
  // Guests leave kudos once per browser.
  const [guestId] = useState(() => {
    let g = window.localStorage.getItem('kindly.guest.v1');
    if (!g) {
      g = uid('g');
      window.localStorage.setItem('kindly.guest.v1', g);
    }
    return g;
  });
  const signedIn = !!session.userId && !!db.users[session.userId];
  // Guests act through the local "me" profile for reading progress, but can't post as it.
  const meId = signedIn ? session.userId! : ME_ID;
  if (db.current !== meId) db.current = meId;
  const me = db.users[meId];

  const mutate = (fn: (d: DB) => void) =>
    setRaw((cur) => {
      const next = normalize(structuredClone(cur));
      next.current = meId;
      fn(next);
      return next;
    });
  const findHandle = (h: string) => Object.values(db.users).find((u) => u.handle === cleanHandle(h));
  const userName = (d: DB, id?: string) => (id && d.users[id]?.name.trim()) || (id === ME_ID ? 'You (no name yet)' : 'A reader');
  /** Adds a notification unless it's to yourself or the recipient blocked the actor. */
  const push = (d: DB, userId: string | undefined, n: Omit<Notification, 'id' | 'at' | 'read' | 'userId'>) => {
    if (!userId || !d.users[userId] || userId === n.actorId) return;
    if (n.actorId && d.blocks[userId]?.includes(n.actorId)) return;
    d.notifications.unshift({ ...n, id: uid('n'), at: now(), read: false, userId });
    if (d.notifications.length > 600) d.notifications.length = 600;
  };
  const log = (d: DB, a: Omit<Activity, 'id' | 'at' | 'userId'>) => {
    d.activity.unshift({ ...a, id: uid('a'), at: now(), userId: d.current });
    if (d.activity.length > 400) d.activity.length = 400;
  };
  const followersIn = (d: DB, userId: string) => Object.entries(d.follows).filter(([, f]) => f.authors.includes(userId)).map(([id]) => id);
  const blocked = (d: DB, a: string, b: string) => !!d.blocks[a]?.includes(b);

  const canMessageIn = (d: DB, from: string, to: string): { ok: boolean; reason?: string } => {
    const u = d.users[to];
    if (!u) return { ok: false, reason: 'That profile no longer exists.' };
    if (to === from) return { ok: false, reason: "You can't message yourself." };
    if (blocked(d, to, from)) return { ok: false, reason: `${u.name || 'This person'} isn't accepting messages from you.` };
    if (blocked(d, from, to)) return { ok: false, reason: 'You blocked this person. Unblock them to send a message.' };
    if (u.messages === 'nobody') return { ok: false, reason: `${u.name} has turned off messages.` };
    if (u.messages === 'followers' && !d.follows[from]?.authors.includes(to)) return { ok: false, reason: `${u.name} only accepts messages from followers.` };
    if (u.messages === 'following' && !d.follows[to]?.authors.includes(from)) return { ok: false, reason: `${u.name} only accepts messages from people they follow.` };
    return { ok: true };
  };

  const visible = <T extends { authorId: string }>(x: T) => !blocked(db, meId, x.authorId);
  const libraryOf = (id: string) => db.library[id] ?? emptyLibrary();
  const library = libraryOf(meId);
  const myConversations = db.conversations
    .filter((c) => c.members.includes(meId))
    .sort((a, b) => (b.messages.at(-1)?.at ?? 0) - (a.messages.at(-1)?.at ?? 0));
  const unreadIn = (c: Conversation) => c.messages.filter((m) => m.from !== meId && m.at > (c.lastRead[meId] ?? 0)).length;
  const myNotifications = db.notifications.filter((n) => n.userId === meId);
  const allLibs = Object.values(db.library);
  // A plate reported and removed by the archive's review stays hidden for everyone on this device.
  const removedPlates = new Set(db.reports.filter((r) => r.kind === 'art' && r.status === 'removed' && r.targetId.startsWith('pd-')).map((r) => r.targetId));
  const lexicon = db.lexicon.filter((e) => !e.hidden).map((e) => ({ ...e, voices: e.voices.filter((v) => !blocked(db, meId, v.authorId)) }));
  const lexIds = new Set(lexicon.map((e) => e.id));
  const lexHref = (id: string) => `#/babel/${encodeURIComponent(id)}`;
  /** Tells everyone who has written the shared summary (and the entry's starter) about a change to it. */
  const tellContributors = (d: DB, e: LexEntry, text: string) => {
    for (const u of new Set([e.createdBy, ...e.revisions.map((r) => r.authorId)])) push(d, u, { kind: 'lexicon', actorId: d.current, text, href: lexHref(e.id) });
  };

  const value: SocialState = {
    db,
    me,
    meId,
    users: Object.values(db.users),
    getUser: (id) => (id ? db.users[id] : undefined),
    displayName: (id = meId) => userName(db, id),
    switchUser: (id) => {
      if (!db.users[id]) return;
      setSession({ userId: id });
      setRaw((cur) => ({ ...cur, current: id }));
    },
    createUser: (name) => {
      const id = uid('u');
      setRaw((cur) => {
        const next = normalize(structuredClone(cur));
        next.users[id] = newUser(id, name.trim() || 'New reader');
        next.current = id;
        return next;
      });
      setSession({ userId: id });
      return id;
    },
    signedIn,
    handleTaken: (h) => !!findHandle(h),
    signIn: async (handle, password) => {
      const u = findHandle(handle);
      // Same message either way, so it doesn't reveal which usernames exist.
      if (!u || !(await checkPassword(u.auth, password))) return 'That username and password don’t match an account in this browser.';
      setSession({ userId: u.id });
      setRaw((cur) => ({ ...cur, current: u.id }));
      return null;
    },
    signUp: async ({ name, handle, password }) => {
      const h = cleanHandle(handle);
      if (findHandle(h)) return 'That username is taken. Try another.';
      const auth = await makeCredentials(password);
      const id = uid('u');
      setRaw((cur) => {
        const next = normalize(structuredClone(cur));
        next.users[id] = newUser(id, name.trim().slice(0, 40), { handle: h, auth });
        next.current = id;
        return next;
      });
      setSession({ userId: id });
      return null;
    },
    signOut: () => {
      setSession({ userId: null });
      setRaw((cur) => ({ ...cur, current: ME_ID }));
    },
    updateMe: (p) => mutate((d) => { d.users[d.current] = { ...d.users[d.current], ...p, id: d.current }; }),

    follows: db.follows[meId],
    followsOf: (id) => db.follows[id] ?? emptyFollows(),
    followersOf: (id) => followersIn(db, id),
    isFollowing: (kind, id) => db.follows[meId][kind].includes(id),
    toggleFollow: (kind, id) =>
      mutate((d) => {
        const f = d.follows[d.current];
        const on = f[kind].includes(id);
        f[kind] = on ? f[kind].filter((x) => x !== id) : [...f[kind], id];
        if (!on && kind === 'authors') {
          push(d, id, { kind: 'follower', actorId: d.current, text: `${userName(d, d.current)} started following you.`, href: `#/author/${encodeURIComponent(d.current)}` });
          log(d, { kind: 'follow', targetId: id });
        }
        if (!on && kind === 'stories') d.library[d.current].seen[id] ??= now();
      }),

    isBlocked: (id) => blocked(db, meId, id),
    blockedMe: (id) => blocked(db, id, meId),
    toggleBlock: (id) =>
      mutate((d) => {
        const list = d.blocks[d.current] ?? [];
        const on = list.includes(id);
        d.blocks[d.current] = on ? list.filter((x) => x !== id) : [...list, id];
        // Blocking also removes the follow in both directions.
        if (!on) {
          d.follows[d.current].authors = d.follows[d.current].authors.filter((x) => x !== id);
          if (d.follows[id]) d.follows[id].authors = d.follows[id].authors.filter((x) => x !== d.current);
        }
      }),
    report: (r) =>
      mutate((d) => {
        d.reports.unshift({ ...r, id: uid('r'), reporterId: d.current, at: now(), status: 'open' });
        if (r.reviewerId) push(d, r.reviewerId, { kind: 'report', actorId: d.current, text: `A reader reported a ${r.kind} on your story for review.`, href: '#/notifications?tab=moderation' });
      }),
    reportsToReview: db.reports.filter((r) => r.reviewerId === meId),
    myReports: db.reports.filter((r) => r.reporterId === meId),
    resolveReport: (id, status) =>
      mutate((d) => {
        const r = d.reports.find((x) => x.id === id);
        if (!r || r.reviewerId !== d.current) return;
        r.status = status;
        if (status === 'removed' && r.kind === 'comment') {
          const c = d.comments.find((x) => x.id === r.targetId);
          if (c) c.hidden = true;
        }
        if (status === 'removed' && r.kind === 'post') for (const t of d.threads) for (const p of t.posts) if (p.id === r.targetId) p.hidden = true;
        if (status === 'removed' && r.kind === 'art') {
          const a = d.art.find((x) => x.id === r.targetId);
          if (a) a.hidden = true;
        }
      }),

    conversations: myConversations,
    canMessage: (id) => canMessageIn(db, meId, id),
    startConversation: (id) => {
      const existing = db.conversations.find((c) => c.members.includes(meId) && c.members.includes(id));
      if (existing) return existing.id;
      if (!canMessageIn(db, meId, id).ok) return null;
      const cid = uid('cv');
      mutate((d) => d.conversations.push({ id: cid, members: [d.current, id], messages: [], lastRead: { [d.current]: now() } }));
      return cid;
    },
    sendMessage: (cid, text) =>
      mutate((d) => {
        const c = d.conversations.find((x) => x.id === cid);
        const body = text.trim().slice(0, 4000);
        if (!c || !body || !c.members.includes(d.current)) return;
        const other = c.members.find((m) => m !== d.current)!;
        if (!canMessageIn(d, d.current, other).ok && c.messages.length === 0) return;
        if (blocked(d, other, d.current) || blocked(d, d.current, other)) return;
        c.messages.push({ id: uid('m'), from: d.current, text: body, at: now() });
        c.lastRead[d.current] = now();
        push(d, other, { kind: 'message', actorId: d.current, text: `${userName(d, d.current)}: ${body.slice(0, 80)}${body.length > 80 ? '…' : ''}`, href: `#/inbox/${cid}` });
      }),
    markConversationRead: (cid) =>
      mutate((d) => {
        const c = d.conversations.find((x) => x.id === cid);
        if (c) c.lastRead[d.current] = now();
        for (const n of d.notifications) if (n.userId === d.current && n.kind === 'message' && n.href === `#/inbox/${cid}`) n.read = true;
      }),
    unreadIn,
    // Guests have no inbox or notifications of their own, so they see no counts.
    unreadMessages: signedIn ? myConversations.reduce((n, c) => n + unreadIn(c), 0) : 0,

    notifications: myNotifications,
    unreadNotifications: signedIn ? myNotifications.filter((n) => !n.read).length : 0,
    markNotificationsRead: (ids) => mutate((d) => { for (const n of d.notifications) if (n.userId === d.current && (!ids || ids.includes(n.id))) n.read = true; }),
    clearNotification: (id) => mutate((d) => { d.notifications = d.notifications.filter((n) => !(n.id === id && n.userId === d.current)); }),

    announcements: [...db.announcements].sort((a, b) => b.at - a.at),
    postAnnouncement: (text, storyId) =>
      mutate((d) => {
        const body = text.trim().slice(0, 1200);
        if (!body) return;
        d.announcements.push({ id: uid('an'), authorId: d.current, text: body, at: now(), storyId });
        for (const f of followersIn(d, d.current)) push(d, f, { kind: 'announcement', actorId: d.current, text: `${userName(d, d.current)}: ${body.slice(0, 90)}${body.length > 90 ? '…' : ''}`, href: `#/author/${encodeURIComponent(d.current)}` });
        log(d, { kind: 'announce', text: body.slice(0, 120), storyId });
      }),
    deleteAnnouncement: (id) => mutate((d) => { d.announcements = d.announcements.filter((a) => !(a.id === id && a.authorId === d.current)); }),

    comments: db.comments.filter((c) => visible(c)),
    addComment: ({ storyId, chapterId, target, parentId, text, ownerId, storyTitle, link }) => {
      const id = uid('c');
      mutate((d) => {
        const body = text.trim().slice(0, 4000);
        const s = d.storySettings[storyId] ?? { comments: true, paragraphComments: true };
        if (!body || !s.comments || (target.kind === 'para' && !s.paragraphComments)) return;
        d.comments.push({ id, storyId, chapterId, target, parentId, authorId: d.current, text: body, at: now() });
        const href = `${link}${link.includes('?') ? '&' : '?'}c=${id}`;
        const parent = parentId ? d.comments.find((c) => c.id === parentId) : undefined;
        if (parent) {
          push(d, parent.authorId, {
            kind: target.kind === 'para' ? 'para-reply' : 'reply',
            actorId: d.current,
            text: `${userName(d, d.current)} replied to your ${target.kind === 'para' ? 'passage note' : 'comment'}${storyTitle ? ` on ${storyTitle}` : ''}: ${body.slice(0, 80)}`,
            href,
          });
        }
        if (ownerId && ownerId !== parent?.authorId)
          push(d, ownerId, { kind: 'comment', actorId: d.current, text: `${userName(d, d.current)} commented${target.kind === 'para' ? ' on a passage' : ''}${storyTitle ? ` in ${storyTitle}` : ''}: ${body.slice(0, 80)}`, href });
        log(d, { kind: 'comment', storyId, text: body.slice(0, 120) });
      });
      return id;
    },
    deleteComment: (id) =>
      mutate((d) => {
        const c = d.comments.find((x) => x.id === id);
        if (!c) return;
        // Replies stay readable; the deleted comment keeps its place in the thread.
        if (d.comments.some((x) => x.parentId === id)) {
          c.deleted = true;
          c.text = '';
        } else d.comments = d.comments.filter((x) => x.id !== id);
      }),
    setCommentHidden: (id, hidden) => mutate((d) => { const c = d.comments.find((x) => x.id === id); if (c) c.hidden = hidden; }),
    storySettings: (id) => ({ comments: true, paragraphComments: true, ...(db.storySettings[id] as Partial<StorySettings> | undefined) }),
    setStorySettings: (id, p) =>
      mutate((d) => {
        d.storySettings[id] = { comments: true, paragraphComments: true, ...(d.storySettings[id] as Partial<StorySettings> | undefined), ...p };
      }),

    threads: db.threads.map((t) => ({ ...t, posts: t.posts.filter((p) => !blocked(db, meId, p.authorId)) })).filter((t) => visible(t)),
    addThread: (scope, title, text) => {
      const id = uid('t');
      mutate((d) => {
        d.threads.push({ id, scope, title: title.trim().slice(0, 140) || 'Untitled discussion', authorId: d.current, at: now(), posts: [{ id: uid('p'), authorId: d.current, text: text.trim().slice(0, 4000), at: now() }] });
        log(d, { kind: 'thread', storyId: scope.kind === 'story' ? scope.storyId : undefined, fandom: scope.kind === 'fandom' ? scope.fandom : undefined, text: title.slice(0, 120) });
      });
      return id;
    },
    addPost: (tid, text, parentId) =>
      mutate((d) => {
        const t = d.threads.find((x) => x.id === tid);
        const body = text.trim().slice(0, 4000);
        if (!t || !body) return;
        t.posts.push({ id: uid('p'), authorId: d.current, text: body, at: now(), parentId });
        const notifyIds = new Set([t.authorId, ...(parentId ? [t.posts.find((p) => p.id === parentId)?.authorId] : [])]);
        for (const u of notifyIds) if (u) push(d, u, { kind: 'reply', actorId: d.current, text: `${userName(d, d.current)} replied in “${t.title}”: ${body.slice(0, 80)}`, href: t.scope.kind === 'fandom' ? `#/community/discussions?t=${t.id}` : `#/story/${encodeURIComponent(t.scope.storyId)}?t=${t.id}` });
      }),
    setPostHidden: (tid, pid, hidden) => mutate((d) => { const p = d.threads.find((t) => t.id === tid)?.posts.find((x) => x.id === pid); if (p) p.hidden = hidden; }),

    library,
    libraryOf,
    setProgress: (sid, p) => mutate((d) => { d.library[d.current].progress[sid] = { ...p, at: now() }; }),
    recordVisit: (sid, cid) =>
      mutate((d) => {
        const l = d.library[d.current];
        l.history = [{ storyId: sid, chapterId: cid, at: now() }, ...l.history.filter((h) => !(h.storyId === sid && h.chapterId === cid))].slice(0, 200);
        l.reads[sid] = (l.reads[sid] ?? 0) + 1;
        l.seen[sid] = now();
        const ch = (l.chapterHits[sid] ??= {});
        ch[cid] = (ch[cid] ?? 0) + 1;
      }),
    markSeen: (sid) => mutate((d) => { d.library[d.current].seen[sid] = now(); }),
    removeFromLibrary: (sid) =>
      mutate((d) => {
        const l = d.library[d.current];
        delete l.progress[sid];
        delete l.marks[sid];
        delete l.placeMarks[sid];
        l.history = l.history.filter((h) => h.storyId !== sid);
      }),
    clearHistory: () => mutate((d) => { d.library[d.current].history = []; }),
    setMark: (sid, m) =>
      mutate((d) => {
        const l = d.library[d.current];
        const was = l.marks[sid];
        if (m) l.marks[sid] = m;
        else delete l.marks[sid];
        if (m?.rec && !m.private && !was?.rec) log(d, { kind: 'rec', storyId: sid, text: m.note.slice(0, 160) });
      }),
    addPlaceMark: (sid, m) => mutate((d) => { const l = d.library[d.current]; l.placeMarks[sid] = [...(l.placeMarks[sid] ?? []), { ...m, id: uid('pm'), at: now() }]; }),
    removePlaceMark: (sid, id) => mutate((d) => { const l = d.library[d.current]; l.placeMarks[sid] = (l.placeMarks[sid] ?? []).filter((x) => x.id !== id); }),
    toggleReaction: (sid, r) =>
      mutate((d) => {
        const l = d.library[d.current];
        const cur = l.reactions[sid] ?? [];
        l.reactions[sid] = cur.includes(r) ? cur.filter((x) => x !== r) : [...cur, r];
        if (!cur.includes(r)) log(d, { kind: 'reaction', storyId: sid, text: r });
      }),
    discover: (roomId) => {
      if (library.discoveries[roomId]) return false;
      mutate((d) => { d.library[d.current].discoveries[roomId] ??= now(); });
      return true;
    },

    // Public-domain plates are merged in at read time; they are never stored in a profile.
    art: [...db.art.filter((a) => !a.hidden && !blocked(db, meId, a.ownerId)), ...ARCHIVE_PLATES.filter((a) => !removedPlates.has(a.id))].sort((a, b) => b.at - a.at),
    getArt: (id) =>
      db.art.find((a) => a.id === id && (!a.hidden || a.ownerId === meId) && !blocked(db, meId, a.ownerId)) ?? (removedPlates.has(id) ? undefined : ARCHIVE_PLATES.find((a) => a.id === id)),
    addArt: (a) => {
      const id = uid('art');
      mutate((d) => {
        d.art.unshift({ ...a, id, ownerId: d.current, at: now() });
        log(d, { kind: 'art', targetId: id, text: a.title.slice(0, 120), fandom: a.fandoms[0] });
        for (const f of followersIn(d, d.current)) push(d, f, { kind: 'art', actorId: d.current, text: `${userName(d, d.current)} shared fan art: ${a.title}`, href: `#/art/${id}` });
      });
      return id;
    },
    updateArt: (id, patch) =>
      mutate((d) => {
        const a = d.art.find((x) => x.id === id);
        if (!a || a.ownerId !== d.current) return;
        Object.assign(a, patch, { id: a.id, ownerId: a.ownerId, at: a.at, updatedAt: now() });
      }),
    deleteArt: (id) =>
      mutate((d) => {
        const a = d.art.find((x) => x.id === id);
        if (!a || a.ownerId !== d.current) return;
        d.art = d.art.filter((x) => x.id !== id);
        d.comments = d.comments.filter((c) => c.storyId !== artCommentKey(id));
        for (const l of Object.values(d.library)) delete l.artLikes[id];
      }),
    toggleArtLike: (id) =>
      mutate((d) => {
        const a = d.art.find((x) => x.id === id) ?? ARCHIVE_PLATES.find((x) => x.id === id);
        const l = d.library[d.current];
        if (!a) return;
        if (l.artLikes[id]) delete l.artLikes[id];
        else {
          l.artLikes[id] = now();
          push(d, a.ownerId, { kind: 'art', actorId: d.current, text: `${userName(d, d.current)} loved your fan art “${a.title}”.`, href: `#/art/${id}` });
        }
      }),
    artLikes: (id) => allLibs.filter((l) => l.artLikes?.[id]).length,

    lexicon: lexicon,
    lexLinks: db.lexLinks.filter((l) => lexIds.has(l.from) && lexIds.has(l.to) && !blocked(db, meId, l.authorId)),
    getLex: (id) => lexicon.find((e) => e.id === id),
    addLex: (e) => {
      const term = e.term.trim().slice(0, LEX_LIMITS.term);
      const gloss = e.gloss.trim().slice(0, LEX_LIMITS.gloss);
      const summary = e.summary.trim().slice(0, LEX_LIMITS.summary);
      if (!term || !gloss || summary.length < LEX_LIMITS.summaryMin) return null;
      if (findLex(db, term, e.language)) return null;
      const id = uid('lx');
      mutate((d) => {
        const at = now();
        const voice = e.voice?.text.trim().slice(0, LEX_LIMITS.voice);
        d.lexicon.push({
          id,
          term,
          romanization: e.romanization.trim().slice(0, LEX_LIMITS.romanization),
          language: e.language,
          scenes: [...new Set(e.scenes.map((s) => s.trim()).filter(Boolean))].slice(0, 8),
          createdBy: d.current,
          at,
          revisions: [{ id: uid('lxr'), authorId: d.current, at, gloss, summary, note: 'First version.' }],
          voices: voice ? [{ id: uid('lxv'), authorId: d.current, at, from: (e.voice?.from ?? '').trim().slice(0, LEX_LIMITS.from), text: voice, helpful: [] }] : [],
        });
        log(d, { kind: 'lexicon', targetId: id, text: term });
      });
      return id;
    },
    reviseLex: (id, r) =>
      mutate((d) => {
        const e = d.lexicon.find((x) => x.id === id && !x.hidden);
        const gloss = r.gloss.trim().slice(0, LEX_LIMITS.gloss);
        const summary = r.summary.trim().slice(0, LEX_LIMITS.summary);
        const note = r.note.trim().slice(0, LEX_LIMITS.note);
        if (!e || !gloss || summary.length < LEX_LIMITS.summaryMin || !note) return;
        const cur = e.revisions[e.revisions.length - 1];
        if (cur.gloss === gloss && cur.summary === summary) return;
        e.revisions.push({ id: uid('lxr'), authorId: d.current, at: now(), gloss, summary, note });
        tellContributors(d, e, `${userName(d, d.current)} revised the shared summary of “${e.term}”: ${note.slice(0, 80)}`);
        log(d, { kind: 'lexicon', targetId: id, text: e.term });
      }),
    restoreLex: (id, revisionId) =>
      mutate((d) => {
        const e = d.lexicon.find((x) => x.id === id && !x.hidden);
        const i = e ? e.revisions.findIndex((r) => r.id === revisionId) : -1;
        if (!e || i < 0 || i === e.revisions.length - 1) return;
        const old = e.revisions[i];
        e.revisions.push({ id: uid('lxr'), authorId: d.current, at: now(), gloss: old.gloss, summary: old.summary, note: `Restored revision ${i + 1}.`, restoredFrom: old.id });
        tellContributors(d, e, `${userName(d, d.current)} restored an earlier summary of “${e.term}”.`);
      }),
    addVoice: (id, v) =>
      mutate((d) => {
        const e = d.lexicon.find((x) => x.id === id && !x.hidden);
        const text = v.text.trim().slice(0, LEX_LIMITS.voice);
        if (!e || !text) return;
        e.voices.push({ id: uid('lxv'), authorId: d.current, at: now(), from: v.from.trim().slice(0, LEX_LIMITS.from), text, helpful: [] });
        push(d, e.createdBy, { kind: 'lexicon', actorId: d.current, text: `${userName(d, d.current)} added a voice to “${e.term}”: ${text.slice(0, 80)}`, href: lexHref(id) });
        log(d, { kind: 'lexicon', targetId: id, text: e.term });
      }),
    updateVoice: (id, voiceId, v) =>
      mutate((d) => {
        const voice = d.lexicon.find((x) => x.id === id)?.voices.find((x) => x.id === voiceId);
        const text = v.text.trim().slice(0, LEX_LIMITS.voice);
        if (!voice || voice.authorId !== d.current || !text) return;
        Object.assign(voice, { text, from: v.from.trim().slice(0, LEX_LIMITS.from), updatedAt: now() });
      }),
    deleteVoice: (id, voiceId) =>
      mutate((d) => {
        const e = d.lexicon.find((x) => x.id === id);
        if (e) e.voices = e.voices.filter((v) => !(v.id === voiceId && v.authorId === d.current));
      }),
    toggleHelpful: (id, voiceId) =>
      mutate((d) => {
        const e = d.lexicon.find((x) => x.id === id);
        const v = e?.voices.find((x) => x.id === voiceId);
        if (!e || !v || v.authorId === d.current) return;
        if (v.helpful.includes(d.current)) v.helpful = v.helpful.filter((x) => x !== d.current);
        else {
          v.helpful = [...v.helpful, d.current];
          push(d, v.authorId, { kind: 'lexicon', actorId: d.current, text: `${userName(d, d.current)} found your voice on “${e.term}” helpful.`, href: lexHref(id) });
        }
      }),
    addLexLink: (l) => {
      const note = l.note.trim().slice(0, LEX_LIMITS.linkNote);
      const a = lexicon.find((e) => e.id === l.from);
      const b = lexicon.find((e) => e.id === l.to);
      if (!a || !b || a.id === b.id || !RELATION_KEYS.includes(l.relation) || note.length < LEX_LIMITS.linkNoteMin) return null;
      const pair = (x: LexLink) => (x.from === a.id && x.to === b.id) || (x.from === b.id && x.to === a.id);
      if (db.lexLinks.some((x) => pair(x) && x.relation === l.relation)) return null;
      const id = uid('lxl');
      mutate((d) => {
        d.lexLinks.push({ id, from: a.id, to: b.id, relation: l.relation, note, authorId: d.current, at: now() });
        for (const e of [a, b]) push(d, e.createdBy, { kind: 'lexicon', actorId: d.current, text: `${userName(d, d.current)} connected “${a.term}” and “${b.term}”.`, href: lexHref(e.id) });
      });
      return id;
    },
    removeLexLink: (id) => mutate((d) => { d.lexLinks = d.lexLinks.filter((l) => !(l.id === id && l.authorId === d.current)); }),

    collections: db.collections,
    saveCollection: (c) =>
      mutate((d) => {
        const existing = d.collections.find((x) => x.id === c.id);
        if (existing && existing.ownerId !== d.current) return;
        const next: Collection = { ...c, ownerId: existing?.ownerId ?? d.current };
        d.collections = existing ? d.collections.map((x) => (x.id === c.id ? next : x)) : [...d.collections, next];
        if (!existing && next.isPublic) log(d, { kind: 'collection', targetId: next.id, text: next.name });
      }),
    deleteCollection: (id) => mutate((d) => { d.collections = d.collections.filter((c) => !(c.id === id && c.ownerId === d.current)); }),
    toggleInCollection: (cid, sid) =>
      mutate((d) => {
        const c = d.collections.find((x) => x.id === cid && x.ownerId === d.current);
        if (c) c.storyIds = c.storyIds.includes(sid) ? c.storyIds.filter((x) => x !== sid) : [...c.storyIds, sid];
      }),

    activity: db.activity.filter((a) => db.users[a.userId]?.showActivity !== false && !blocked(db, meId, a.userId)),
    onStorySaved: (story, prev) =>
      mutate((d) => {
        const author = story.authorId ?? d.current;
        const fresh = story.chapters.filter((c) => !prev?.chapters.some((p) => p.id === c.id));
        const href = `#/story/${encodeURIComponent(story.id)}`;
        const audience = new Set<string>([
          ...followersIn(d, author),
          ...Object.entries(d.follows).filter(([, f]) => f.stories.includes(story.id) || story.fandoms.some((x) => f.fandoms.includes(x))).map(([id]) => id),
        ]);
        if (!prev) {
          for (const u of audience) push(d, u, { kind: 'story', actorId: author, text: `${userName(d, author)} published a new story: ${story.title}`, href });
          log(d, { kind: 'publish', storyId: story.id, text: story.title });
          return;
        }
        if (fresh.length) {
          for (const u of audience) push(d, u, { kind: 'chapter', actorId: author, text: `New chapter in ${story.title}: ${fresh.map((c) => c.title ?? `Chapter ${story.chapters.indexOf(c) + 1}`).join(', ')}`, href: `#/story/${encodeURIComponent(story.id)}/${story.chapters.indexOf(fresh[0]) + 1}` });
          log(d, { kind: 'chapter', storyId: story.id, text: fresh[0].title ?? story.title });
          return;
        }
        const changes: string[] = [];
        if (prev.status !== story.status) changes.push(story.status === 'complete' ? 'marked complete' : 'marked in progress');
        if (prev.title !== story.title) changes.push('retitled');
        if (prev.summary !== story.summary || prev.tags.join() !== story.tags.join() || prev.warnings.join() !== story.warnings.join()) changes.push('details updated');
        if (changes.length) {
          const subs = Object.entries(d.follows).filter(([, f]) => f.stories.includes(story.id)).map(([id]) => id);
          for (const u of subs) push(d, u, { kind: 'story-update', actorId: author, text: `${story.title} was ${changes.join(' and ')}.`, href });
        }
      }),

    popularity: (sid) =>
      allLibs.reduce((n, l) => n + (l.reads[sid] ?? 0) + 3 * (l.reactions[sid]?.length ?? 0) + 5 * (l.marks[sid] ? 1 : 0), 0) +
      5 * db.collections.filter((c) => c.storyIds.includes(sid)).length +
      2 * db.comments.filter((c) => c.storyId === sid && !c.deleted).length,
    bookmarkCount: (sid) => allLibs.filter((l) => l.marks[sid]).length + db.collections.filter((c) => c.storyIds.includes(sid)).length,
    commentCount: (sid) => db.comments.filter((c) => c.storyId === sid && !c.deleted && !c.hidden).length,
    readerCount: (sid) => allLibs.filter((l) => (l.reads[sid] ?? 0) > 0).length,
    hitCount: (sid) => {
      const demo = db.demoReaders[sid];
      const fromDemo = demo ? demo.chapterHits.reduce((a, b) => a + b, 0) + demo.fullReads : 0;
      return allLibs.reduce((n, l) => n + (l.reads[sid] ?? 0) + (l.fullReads[sid] ?? 0), 0) + fromDemo;
    },
    recordFullRead: (sid) =>
      mutate((d) => {
        const l = d.library[d.current];
        l.fullReads[sid] = (l.fullReads[sid] ?? 0) + 1;
        l.seen[sid] = now();
      }),
    recordDownload: (sid) => mutate((d) => { d.downloads.push({ storyId: sid, userId: signedIn ? d.current : undefined, at: now() }); }),
    workStats: (story) => {
      const sid = story.id;
      const demo = db.demoReaders[sid];
      const libs = Object.values(db.library);
      const opened = (l: Library, cid: string) => (l.chapterHits[sid]?.[cid] ?? 0) > 0 || l.history.some((h) => h.storyId === sid && h.chapterId === cid) || !!l.progress[sid]?.done.includes(cid);
      const chapters = story.chapters.map((ch, i) => ({
        id: ch.id,
        title: ch.title ?? `Chapter ${i + 1}`,
        hits: libs.reduce((n, l) => n + (l.chapterHits[sid]?.[ch.id] ?? 0), 0) + (demo?.chapterHits[i] ?? 0),
        reached: libs.filter((l) => opened(l, ch.id)).length + (demo?.reached[i] ?? 0),
      }));
      const finished = libs.filter((l) => story.chapters.length > 0 && story.chapters.every((ch) => l.progress[sid]?.done.includes(ch.id))).length + (demo?.finished ?? 0);
      const started = libs.filter((l) => !!l.progress[sid] || (l.reads[sid] ?? 0) > 0 || (l.fullReads[sid] ?? 0) > 0).length + (demo?.reached[0] ?? 0);
      return {
        hits: value.hitCount(sid),
        chapters,
        started,
        finished,
        fullReads: libs.reduce((n, l) => n + (l.fullReads[sid] ?? 0), 0) + (demo?.fullReads ?? 0),
        downloads: db.downloads.filter((x) => x.storyId === sid).length + (demo?.downloads ?? 0),
        kudos: value.kudosFor(sid).total,
        bookmarks: value.bookmarkCount(sid),
        comments: value.commentCount(sid),
        demoReaders: demo?.reached[0] ?? 0,
      };
    },
    kudosFor: (sid) => {
      const list = db.kudos.filter((k) => k.storyId === sid);
      const users = list.filter((k) => k.userId && db.users[k.userId] && !blocked(db, meId, k.userId)).map((k) => k.userId!);
      const guests = list.filter((k) => !k.userId).length;
      return { users, guests, total: users.length + guests };
    },
    hasKudos: (sid) => db.kudos.some((k) => k.storyId === sid && (signedIn ? k.userId === meId : k.guestId === guestId)),
    giveKudos: (story) => {
      const sid = story.id;
      const author = ownerOf(story);
      if (signedIn && author === meId) return false;
      if (db.kudos.some((k) => k.storyId === sid && (signedIn ? k.userId === meId : k.guestId === guestId))) return false;
      mutate((d) => {
        d.kudos.push(signedIn ? { storyId: sid, userId: meId, at: now() } : { storyId: sid, guestId, at: now() });
        const who = signedIn ? userName(d, meId) : 'A guest';
        push(d, author, { kind: 'kudos', actorId: signedIn ? meId : undefined, text: `${who} left kudos on ${story.title}.`, href: `#/story/${encodeURIComponent(sid)}` });
        if (signedIn) log(d, { kind: 'kudos', storyId: sid });
      });
      return true;
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCommunity(): SocialState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCommunity must be used inside CommunityProvider');
  return v;
}

/** Latest chapters from followed stories, authors and fandoms, newest first. */
export function updatesFor(stories: Story[], c: Pick<SocialState, 'follows' | 'library'>) {
  const followed = stories.filter(
    (s) => c.follows.stories.includes(s.id) || (s.authorId && c.follows.authors.includes(s.authorId)) || s.fandoms.some((f) => c.follows.fandoms.includes(f)),
  );
  return followed
    .flatMap((s) => s.chapters.map((ch, i) => ({ story: s, chapter: ch, index: i, at: ch.publishedAt ?? s.updatedAt ?? 0 })))
    .sort((a, b) => b.at - a.at)
    .map((u) => ({ ...u, isNew: u.at > (c.library.seen[u.story.id] ?? 0) }));
}

/** The person who manages a story on this archive (moderation, settings). */
export const ownerOf = (s: Story) => s.ownerId ?? s.authorId;
