import { SEED_TAG_GROUPS } from './content/fandomSeed';
import type { Fandom, Rating } from './types';

export const RATINGS: { key: Rating; label: string; short: string; description: string }[] = [
  { key: 'general', label: 'General Audiences', short: 'G', description: 'Suitable for everyone.' },
  { key: 'teen', label: 'Teen And Up', short: 'T', description: 'Some violence, language, or upsetting themes.' },
  { key: 'mature', label: 'Mature', short: 'M', description: 'Strong themes, violence, or sexual content, not graphic.' },
  { key: 'explicit', label: 'Explicit', short: 'E', description: 'Graphic violence or sexual content.' },
  { key: 'not-rated', label: 'Not Rated', short: '?', description: 'No rating chosen. Readers should be cautious.' },
];
export const ratingInfo = (r: Rating | undefined) =>
  RATINGS.find((x) => x.key === (r ?? 'not-rated')) ?? RATINGS[RATINGS.length - 1];

export const NO_WARNINGS = 'No warnings apply';
export const CHOSE_NOT_TO_WARN = 'Author chose not to warn';

export const WARNINGS = [
  'Character death',
  'Death of a parent',
  'Grief and loss',
  'Suicidal ideation',
  'Self-harm',
  'Violence',
  'Graphic violence',
  'Blood and injury',
  'Abuse',
  'Child abuse',
  'Sexual content',
  'Substance use',
  'Eating disorders',
  'Panic attacks',
  'Strong language',
];

export const ORIGINAL_WORK = 'Original Work';

export const FANDOM_GROUPS: { group: string; options: string[] }[] = [
  {
    group: 'Web novels, manhwa and donghua',
    options: [
      "Trash of the Count's Family",
      "Omniscient Reader's Viewpoint",
      'Solo Leveling',
      'The Beginning After the End',
      'Lord of the Mysteries',
      'Tower of God',
      "The Novel's Extra",
      'Mo Dao Zu Shi',
      'Tian Guan Ci Fu',
      "The Scum Villain's Self-Saving System",
    ],
  },
  {
    group: 'Anime & Manga',
    options: [
      'Jujutsu Kaisen',
      'Naruto',
      'One Piece',
      'My Hero Academia',
      'Attack on Titan',
      'Demon Slayer',
      'Haikyuu!!',
      'Bungo Stray Dogs',
      "Frieren: Beyond Journey's End",
      'Spy x Family',
    ],
  },
  {
    group: 'Books & Literature',
    options: [
      'Harry Potter',
      'Percy Jackson and the Olympians',
      'The Lord of the Rings',
      'A Song of Ice and Fire',
      'Six of Crows',
      'The Hunger Games',
    ],
  },
  {
    group: 'Video Games',
    options: ['Genshin Impact', 'Honkai: Star Rail', 'The Legend of Zelda', 'Final Fantasy VII', "Baldur's Gate 3", 'Undertale'],
  },
  {
    group: 'TV & Web Series',
    options: ['Marvel Cinematic Universe', 'Sherlock', 'Supernatural', 'Doctor Who', 'Star Wars', 'Good Omens', 'Arcane'],
  },
  {
    group: 'Classics',
    options: [
      'Frankenstein',
      'The Iliad',
      'Sherlock Holmes',
      'Dracula',
      'Pride and Prejudice',
      'Alice in Wonderland',
      'Peter Pan',
      'A Christmas Carol',
      'Strange Case of Dr Jekyll and Mr Hyde',
      'The Legend of Sleepy Hollow',
      'Tales of Edgar Allan Poe',
      'The Happy Prince and Other Tales',
      'O. Henry Stories',
      "The Monkey's Paw",
    ],
  },
  { group: 'Other', options: [ORIGINAL_WORK] },
];

export const CATEGORIES = ['Gen', 'F/M', 'M/M', 'F/F', 'Multi', 'Other'] as const;
export const CATEGORY_HELP: Record<(typeof CATEGORIES)[number], string> = {
  Gen: 'No romantic or sexual relationships, or they are not the focus',
  'F/M': 'Female/male relationships',
  'M/M': 'Male/male relationships',
  'F/F': 'Female/female relationships',
  Multi: 'More than one kind of relationship, or a relationship with multiple partners',
  Other: 'Other relationships',
};

export const STATUS_LABELS = { complete: 'Complete', 'in-progress': 'In progress' } as const;

/** "A/B" is romantic, "A & B" is platonic. */
export const relationshipKind = (r: string) => (r.includes('/') ? 'romantic' : 'platonic');

const BASE_TAG_GROUPS: { group: string; options: string[] }[] = [
  {
    group: 'Genre',
    options: ['Angst', 'Fluff', 'Hurt/Comfort', 'Humor', 'Drama', 'Romance', 'Horror', 'Mystery', 'Adventure', 'Tragedy', 'Slice of Life', 'Action'],
  },
  {
    group: 'Tropes',
    options: [
      'Found Family',
      'Parallel Worlds',
      'Dream Meetings',
      'Mentor/Student',
      'Time Travel',
      'Reincarnation',
      'Transmigration',
      'Alternate Universe',
      'Canon Divergence',
      'Fix-It',
      'Slow Burn',
      'Enemies to Lovers',
      'Protective Characters',
      'Child Character',
      'Grief',
      'Healing',
      'Whump',
      'Crack',
    ],
  },
  { group: 'Mood', options: ['Bittersweet', 'Cozy', 'Dark', 'Melancholic', 'Hopeful', 'Eerie', 'Wholesome'] },
];

/** Nyxoria's own genre, trope and mood tags, plus the well-known AO3-style tags in content/fandomSeed.ts. Each tag appears once. */
export const TAG_GROUPS: { group: string; options: string[] }[] = (() => {
  const out = BASE_TAG_GROUPS.map((g) => ({ ...g, options: [...g.options] }));
  const seen = (t: string) => out.some((g) => g.options.some((o) => sameTag(o, t)));
  for (const g of SEED_TAG_GROUPS) {
    const fresh = g.options.filter((o) => !seen(o));
    const cur = out.find((x) => x.group === g.group);
    if (cur) cur.options.push(...fresh);
    else if (fresh.length) out.push({ group: g.group, options: fresh });
  }
  return out;
})();

/** Character suggestions per fandom. Writers can always type their own. */
export const CHARACTER_SUGGESTIONS: Record<string, string[]> = {
  "Trash of the Count's Family": [
    'Cale Henituse',
    'Kim Rok Soo',
    'Choi Han',
    'Raon Miru',
    'Ron Molan',
    'Beacrox Molan',
    'Alberu Crossman',
    'Deruth Henituse',
    'Jour Henituse',
    'Violan Henituse',
    'Basen Henituse',
    'Lily Henituse',
    'Eruhaben',
    'Rosalyn',
    'Lock',
    'On',
    'Hong',
    'God of Death',
  ],
  Frankenstein: ['Victor Frankenstein', "Frankenstein's Creature", 'Elizabeth Lavenza', 'Henry Clerval', 'Agatha De Lacey', 'Felix De Lacey', 'Safie', 'Robert Walton'],
  'The Iliad': ['Achilles', 'Patroclus', 'Hector', 'Andromache', 'Briseis', 'Agamemnon', 'Odysseus', 'Thetis'],
  'Sherlock Holmes': ['Sherlock Holmes', 'John Watson', 'Mrs. Hudson', 'Irene Adler', 'Mycroft Holmes', 'Inspector Lestrade'],
  Dracula: ['Count Dracula', 'Mina Harker', 'Jonathan Harker', 'Abraham Van Helsing', 'Lucy Westenra', 'R. M. Renfield'],
  'Pride and Prejudice': ['Elizabeth Bennet', 'Fitzwilliam Darcy', 'Jane Bennet', 'Charles Bingley', 'Georgiana Darcy', 'Mr. Bennet'],
  'Alice in Wonderland': ['Alice', 'White Rabbit', 'Cheshire Cat', 'The Hatter', 'March Hare', 'Dormouse', 'Queen of Hearts', 'Caterpillar', 'Mock Turtle', 'Duchess'],
  'A Christmas Carol': ['Ebenezer Scrooge', 'Jacob Marley', 'Bob Cratchit', 'Tiny Tim', 'Fred', 'Belle', 'Mr. Fezziwig', 'Ghost of Christmas Past', 'Ghost of Christmas Present', 'Ghost of Christmas Yet to Come'],
  'Strange Case of Dr Jekyll and Mr Hyde': ['Henry Jekyll', 'Edward Hyde', 'Gabriel John Utterson', 'Hastie Lanyon', 'Richard Enfield', 'Poole'],
  'The Legend of Sleepy Hollow': ['Ichabod Crane', 'Katrina Van Tassel', 'Brom Bones', 'Baltus Van Tassel', 'The Headless Horseman'],
  'Tales of Edgar Allan Poe': ['Prince Prospero', 'The Red Death', 'Roderick Usher', 'Madeline Usher', 'Narrator', 'C. Auguste Dupin'],
  'The Happy Prince and Other Tales': ['The Happy Prince', 'The Swallow', 'The Nightingale', 'The Selfish Giant'],
  'O. Henry Stories': ['Della Young', 'Jim Young'],
  "The Monkey's Paw": ['Mr. White', 'Mrs. White', 'Herbert White', 'Sergeant-Major Morris'],
};

export const RELATIONSHIP_SUGGESTIONS: Record<string, string[]> = {
  "Trash of the Count's Family": ['Cale Henituse & Choi Han', 'Cale Henituse & Raon Miru', 'Cale Henituse & Ron Molan', 'Cale Henituse & Alberu Crossman'],
  Frankenstein: ["Victor Frankenstein & Frankenstein's Creature", 'Victor Frankenstein/Elizabeth Lavenza', "Agatha De Lacey & Frankenstein's Creature"],
  'The Iliad': ['Achilles/Patroclus', 'Hector/Andromache', 'Achilles & Briseis'],
  'Sherlock Holmes': ['Sherlock Holmes & John Watson', 'Sherlock Holmes/John Watson', 'Sherlock Holmes & Irene Adler'],
  Dracula: ['Jonathan Harker/Mina Harker', 'Mina Harker & Lucy Westenra', 'Count Dracula & Mina Harker'],
  'Pride and Prejudice': ['Elizabeth Bennet/Fitzwilliam Darcy', 'Jane Bennet/Charles Bingley', 'Elizabeth Bennet & Jane Bennet'],
  'A Christmas Carol': ['Ebenezer Scrooge & Bob Cratchit', 'Ebenezer Scrooge & Jacob Marley', 'Ebenezer Scrooge & Fred', 'Ebenezer Scrooge/Belle'],
  'Strange Case of Dr Jekyll and Mr Hyde': ['Gabriel John Utterson & Henry Jekyll', 'Henry Jekyll & Hastie Lanyon', 'Henry Jekyll & Edward Hyde'],
  'The Legend of Sleepy Hollow': ['Ichabod Crane/Katrina Van Tassel', 'Brom Bones/Katrina Van Tassel', 'Ichabod Crane & Brom Bones'],
  'Tales of Edgar Allan Poe': ['Roderick Usher & Madeline Usher', 'Narrator & Roderick Usher'],
  'The Happy Prince and Other Tales': ['The Happy Prince & The Swallow'],
  'O. Henry Stories': ['Della Young/Jim Young'],
  "The Monkey's Paw": ['Mr. White/Mrs. White', 'Herbert White & Mr. White'],
};

export const FANDOM_DESCRIPTIONS: Record<string, string> = {
  "Trash of the Count's Family": 'Korean web novel by Yu Ryeo Han. A man wakes up as a minor villain in a fantasy novel and tries very hard to live a lazy life.',
  Frankenstein: "Mary Shelley's 1818 novel of a scientist, the life he makes, and everything he refuses to look at. Public domain.",
  'The Iliad': "Homer's epic of the Trojan War, wrath, grief and the cost of glory. Public domain.",
  'Sherlock Holmes': "Arthur Conan Doyle's consulting detective and his doctor, Baker Street, fog and deduction. Public domain.",
  Dracula: "Bram Stoker's 1897 epistolary horror novel. Public domain.",
  'Pride and Prejudice': "Jane Austen's 1813 comedy of manners, first impressions and second chances. Public domain.",
  'Alice in Wonderland': "Lewis Carroll's dream logic, curious girls and impossible tea parties. Public domain.",
  'Peter Pan': 'J. M. Barrie\'s boy who would not grow up. Public domain.',
  'A Christmas Carol': "Charles Dickens's 1843 ghost story of a miser, a dead partner and three spirits. Public domain.",
  'Strange Case of Dr Jekyll and Mr Hyde': "Robert Louis Stevenson's 1886 novella of a respectable doctor and the man who uses his door. Public domain.",
  'The Legend of Sleepy Hollow': "Washington Irving's 1820 tale of a schoolmaster, an heiress and a headless horseman. Public domain.",
  'Tales of Edgar Allan Poe': "Poe's tales of terror, plague, madness and detection, 1830s and 1840s. Public domain.",
  'The Happy Prince and Other Tales': "Oscar Wilde's 1888 fairy tales: a statue, a swallow, a nightingale and a selfish giant. Public domain.",
  'O. Henry Stories': "O. Henry's short stories of shop girls, clerks and con men, famous for their twist endings. Public domain.",
  "The Monkey's Paw": "W. W. Jacobs's 1902 horror story about three wishes and their price. Public domain.",
  [ORIGINAL_WORK]: 'Stories with their own worlds and characters.',
};

/** Up to 100 characters: ship tags with full names run long ("Dimitri Alexandre Blaiddyd/Female Byleth"). */
export const cleanTag = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 100);
export function sameTag(a: string, b: string) {
  return a.localeCompare(b, undefined, { sensitivity: 'base' }) === 0;
}

/** Fan nicknames for a relationship in a fandom ("Drarry"), matched case-insensitively. */
export function shipNamesOf(f: Pick<Fandom, 'shipNames'> | undefined, rel: string): string[] {
  if (!f?.shipNames) return [];
  const key = Object.keys(f.shipNames).find((k) => sameTag(k, rel));
  return key ? f.shipNames[key] : [];
}
export const uniqueSorted = (items: string[]) => {
  const out: string[] = [];
  for (const i of items) if (!out.some((o) => sameTag(o, i))) out.push(i);
  return out.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
};
