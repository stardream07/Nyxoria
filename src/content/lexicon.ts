/**
 * The Babel Cabinet: a lexicon of words from the fiction people love, written by the people who read and write it.
 *
 * Each entry has one shared summary that anyone can revise (every revision is kept and can be restored, which itself
 * makes a new revision), and any number of individual voices underneath, each owned by its writer. Connections link
 * entries across languages; every connection carries a note on how the two words differ, because a connection is
 * never a claim that two words mean the same thing.
 *
 * The demo entries below are seeded once into the local database and are then ordinary community data.
 */

export type LexLang = 'zh' | 'ko' | 'ja' | 'en' | 'other';
export const LEX_LANGS: { key: LexLang; label: string; /** BCP 47 tag for the term, so screen readers and fonts get it right. */ tag: string }[] = [
  { key: 'zh', label: 'Chinese', tag: 'zh-Hans' },
  { key: 'ko', label: 'Korean', tag: 'ko' },
  { key: 'ja', label: 'Japanese', tag: 'ja' },
  { key: 'en', label: 'English', tag: 'en' },
  { key: 'other', label: 'Other languages', tag: '' },
];
export const langOf = (k: LexLang) => LEX_LANGS.find((l) => l.key === k) ?? LEX_LANGS[4];

export type LexRelation = 'kin' | 'root' | 'trope' | 'pair' | 'contrast';
export const LEX_RELATIONS: Record<LexRelation, { label: string; hint: string }> = {
  kin: { label: 'Close in feeling', hint: 'Used in similar ways, but not the same word.' },
  root: { label: 'Shares a root', hint: 'Written with the same characters, or one was made from the other.' },
  trope: { label: 'Same trope, another tradition', hint: 'Names a similar story shape in a different fiction culture.' },
  pair: { label: 'Goes together with', hint: 'Usually found side by side, or as counterparts.' },
  contrast: { label: 'Easily confused, but different', hint: 'Readers mix them up. The note says how they differ.' },
};
export const RELATION_KEYS = Object.keys(LEX_RELATIONS) as LexRelation[];

/** Where a word lives. Free text is allowed too; these are the suggestions. */
export const LEX_SCENES = ['Danmei', 'Xianxia and cultivation', 'Chinese web novels', 'Korean web novels', 'Manhwa and webtoons', 'BL', 'Anime and manga', 'Fanfic tags', 'Reader slang'];

export interface LexRevision {
  id: string;
  authorId: string;
  at: number;
  /** One line: what it is, in plain words. */
  gloss: string;
  summary: string;
  /** What changed, in the reviser's words. */
  note: string;
  /** Set when this revision brings back an earlier one. */
  restoredFrom?: string;
}
export interface LexVoice {
  id: string;
  authorId: string;
  at: number;
  updatedAt?: number;
  /** Where the writer is reading from, e.g. "Reads danmei in Chinese and in fan translation". Optional. */
  from: string;
  text: string;
  /** Profiles that marked it helpful. */
  helpful: string[];
}
export interface LexEntry {
  id: string;
  term: string;
  /** Empty for English terms. */
  romanization: string;
  language: LexLang;
  scenes: string[];
  createdBy: string;
  at: number;
  /** Oldest first; the last one is current. Never empty. */
  revisions: LexRevision[];
  voices: LexVoice[];
  hidden?: boolean;
}
export interface LexLink {
  id: string;
  from: string;
  to: string;
  relation: LexRelation;
  /** Required: how the two are alike and how they differ. */
  note: string;
  authorId: string;
  at: number;
}

export const LEX_LIMITS = { term: 60, romanization: 80, gloss: 160, summaryMin: 40, summary: 3000, note: 200, voice: 2000, from: 100, linkNoteMin: 15, linkNote: 400 } as const;

export const currentRevision = (e: LexEntry) => e.revisions[e.revisions.length - 1];

/* ---------- Demo entries ---------- */

const day = (m: number, d: number) => Date.UTC(2026, m - 1, d, 12);
type SeedEntry = Omit<LexEntry, 'revisions' | 'voices' | 'createdBy' | 'at'> & {
  by: string;
  at: number;
  gloss: string;
  summary: string;
  /** A later revision by someone else, to show the history. */
  revised?: { by: string; at: number; gloss?: string; summary: string; note: string };
  voices: { by: string; at: number; from: string; text: string; helpful?: string[] }[];
};

const SEED: SeedEntry[] = [
  {
    id: 'lx-shizun',
    term: '师尊',
    romanization: 'shīzūn',
    language: 'zh',
    scenes: ['Danmei', 'Xianxia and cultivation'],
    by: 'inkwell',
    at: day(3, 2),
    gloss: 'A disciple’s most respectful word for their master in cultivation stories.',
    summary:
      '师 means teacher and 尊 means honoured. In xianxia and cultivation fiction a disciple calls their master 师尊 to show deep respect, often for a powerful elder of the sect.\n\n' +
      'It is more formal than 师父 (shīfu), whose 父 (father) gives it a warmer, parental feeling. Many fan translations keep the word as “shizun”: English “master” can suggest ownership, and “teacher” loses the reverence and the lifelong bond between master and disciple.',
    revised: {
      by: 'hollyhock',
      at: day(4, 18),
      summary:
        '师 means teacher and 尊 means honoured. In xianxia and cultivation fiction a disciple calls their master 师尊 to show deep respect, often for a powerful elder of the sect.\n\n' +
        'It is more formal than 师父 (shīfu), whose 父 (father) gives it a warmer, parental feeling. Many fan translations keep the word as “shizun”: English “master” can suggest ownership, and “teacher” loses the reverence and the lifelong bond between master and disciple.\n\n' +
        'In danmei the master and disciple pairing is a trope of its own, so the word often carries the weight of that whole relationship, including its power imbalance.',
      note: 'Added a paragraph on the danmei master and disciple trope.',
    },
    voices: [
      { by: 'inkwell', at: day(3, 2), from: 'Reads cultivation novels in Chinese', text: 'When a character switches from 师尊 to 师父 mid-scene, it is almost always the moment the formality cracks. I wish translations showed that switch instead of flattening both to “Master”.', helpful: ['wren', 'hollyhock'] },
      { by: 'wren', at: day(3, 20), from: 'Reads danmei in fan translation', text: 'I learned this word from footnotes. Leaving it untranslated felt strange at first, and now “Master” reads wrong to me in these stories.', helpful: ['ilios'] },
    ],
  },
  {
    id: 'lx-shixiong',
    term: '师兄',
    romanization: 'shīxiōng',
    language: 'zh',
    scenes: ['Danmei', 'Xianxia and cultivation'],
    by: 'inkwell',
    at: day(3, 4),
    gloss: 'Senior brother: a fellow disciple, usually male, who joined the same master or sect before you.',
    summary:
      'Disciples of one master or sect rank each other by who entered first, not by age. A senior brother is 师兄, a senior sister 师姐 (shījiě), a junior brother 师弟 (shīdì) and a junior sister 师妹 (shīmèi).\n\n' +
      'The words make a sect feel like a family, which is why they matter so much in stories about loyalty, rivalry and longing between fellow disciples. English “senior brother” is a common rendering, but it can sound like a blood relation.',
    voices: [
      { by: 'hollyhock', at: day(3, 9), from: 'Writes cultivation fanfic in English', text: 'The seniority-by-entry rule is great for drama: a younger character can outrank an older one just by arriving first.', helpful: ['inkwell'] },
    ],
  },
  {
    id: 'lx-gege',
    term: '哥哥',
    romanization: 'gēge',
    language: 'zh',
    scenes: ['Danmei', 'Chinese web novels'],
    by: 'wren',
    at: day(3, 6),
    gloss: 'Older brother; also an affectionate, sometimes flirtatious, way to address an older man.',
    summary:
      'Inside a family 哥哥 means older brother. Outside it, the word can be fond, teasing or openly romantic, depending on who says it and how. In danmei, one character calling another 哥哥 is often a sign of devotion, as when Hua Cheng calls Xie Lian “gege” in Heaven Official’s Blessing (天官赐福).\n\n' +
      'Because English “brother” sounds only familial, many translators and fans keep “gege”.',
    voices: [
      { by: 'wren', at: day(3, 6), from: 'Reads danmei in fan translation', text: 'This is the word I most often see left in Chinese in English fic. The tone does all the work, and English has nothing that carries both the respect and the flirting.', helpful: ['ilios', 'hollyhock'] },
      { by: 'ilios', at: day(3, 22), from: 'Chinese speaker, reads in both languages', text: 'Worth saying: in everyday life it is ordinary and not romantic at all. Little cousins call me 哥哥. The romance comes from context, so I would not tag every use as flirting.', helpful: ['wren', 'inkwell'] },
    ],
  },
  {
    id: 'lx-hyeong',
    term: '형',
    romanization: 'hyeong (often spelled hyung)',
    language: 'ko',
    scenes: ['BL', 'Manhwa and webtoons'],
    by: 'ilios',
    at: day(3, 8),
    gloss: 'Older brother, as said by a younger man to a brother or a close older male friend.',
    summary:
      'Korean chooses the word for an older sibling by the speaker’s gender as well as the listener’s. A younger man says 형 to an older man; a younger woman says 오빠 (oppa). Both are used far beyond the family, for friends, seniors and partners.\n\n' +
      'In BL manhwa, when a character starts or stops calling someone 형, it can mark a change in how close they are.',
    voices: [
      { by: 'ilios', at: day(3, 8), from: 'Reads BL manhwa in Korean', text: 'Translations that turn 형 into the character’s name lose the whole age gap. I would rather keep “hyung” and let readers learn it.', helpful: ['wren'] },
    ],
  },
  {
    id: 'lx-seonbae',
    term: '선배',
    romanization: 'seonbae (also sunbae)',
    language: 'ko',
    scenes: ['Korean web novels', 'Manhwa and webtoons'],
    by: 'ilios',
    at: day(3, 10),
    gloss: 'A senior: someone who entered your school, workplace or field before you.',
    summary:
      'A 선배 is anyone ahead of you in the same school, company or profession, counted by when they started, not by age. The junior is 후배 (hubae). It is used as a form of address on its own or after a name.\n\n' +
      'It is written 先輩 in Chinese characters, the same as Japanese senpai, and many school and office romances turn on the gap between the two.',
    voices: [
      { by: 'hollyhock', at: day(4, 2), from: 'Reads webtoons in English', text: 'The first time I saw a character keep calling her boyfriend 선배 after they started dating, I thought it was a translation slip. Apparently it is very normal and quite sweet.' },
    ],
  },
  {
    id: 'lx-senpai',
    term: '先輩',
    romanization: 'senpai (also sempai)',
    language: 'ja',
    scenes: ['Anime and manga'],
    by: 'hollyhock',
    at: day(3, 12),
    gloss: 'A senior at school, in a club or at work; the junior is 後輩 (kōhai).',
    summary:
      'Like Korean 선배, 先輩 counts seniority by who joined first. It works as a title on its own or after a family name, as in Yamada-senpai.\n\n' +
      'In English-speaking fandom “notice me, senpai” became a joke about longing for an older crush’s attention, so the word can carry a romantic tint in English that it does not have in Japanese.',
    voices: [
      { by: 'hollyhock', at: day(3, 12), from: 'Learning Japanese, reads manga', text: 'In Japanese it is mostly about club and school hierarchy. Writing it in fic as if it always means “crush” bothers me a little.', helpful: ['ilios'] },
    ],
  },
  {
    id: 'lx-hoegwi',
    term: '회귀',
    romanization: 'hoegwi',
    language: 'ko',
    scenes: ['Korean web novels', 'Manhwa and webtoons'],
    by: 'ilios',
    at: day(3, 14),
    gloss: 'Regression: the hero goes back to an earlier point in their own life, keeping their memories.',
    summary:
      '회귀 literally means “return” (回歸). In a regression story (회귀물), the protagonist dies or fails and wakes up years earlier in their own life, remembering everything. The person is a 회귀자 (hoegwija), a regressor.\n\n' +
      'English fans usually say “regression” or “regressor”, which in everyday English means something quite different.',
    voices: [
      { by: 'ilios', at: day(3, 14), from: 'Reads Korean web novels', text: 'What I love about regression is the second chance with full knowledge. The best ones make the hero’s memory a burden as well as an advantage.', helpful: ['inkwell'] },
    ],
  },
  {
    id: 'lx-chongsheng',
    term: '重生',
    romanization: 'chóngshēng',
    language: 'zh',
    scenes: ['Chinese web novels', 'Danmei'],
    by: 'inkwell',
    at: day(3, 16),
    gloss: 'Rebirth: after death the hero wakes up as their younger self and lives their life again.',
    summary:
      '重 means again and 生 means life. In a rebirth story the protagonist usually dies and wakes up at an earlier point in their own life, with memories of the first one, and sets out to do things differently.\n\n' +
      'Some stories use the word more loosely, for waking in another body. Readers who care about the difference ask which kind it is before they start.',
    voices: [
      { by: 'inkwell', at: day(3, 16), from: 'Reads Chinese web novels', text: 'Rebirth plots are often revenge plots. The first life is the wound, the second is the answer.' },
    ],
  },
  {
    id: 'lx-bingui',
    term: '빙의',
    romanization: 'bingui',
    language: 'ko',
    scenes: ['Korean web novels', 'Manhwa and webtoons'],
    by: 'hollyhock',
    at: day(3, 18),
    gloss: 'Possession: the hero’s soul ends up inside a character’s body, often in a book or game they knew.',
    summary:
      '빙의 literally means possession (憑依). In web novels and manhwa it names stories (빙의물) where the protagonist wakes up as someone inside a novel, game or webtoon, often a side character or the villain, and uses what they know of the plot to survive.',
    voices: [
      { by: 'hollyhock', at: day(3, 18), from: 'Reads manhwa in English', text: 'The “I became the villainess” manhwa are nearly all 빙의. Knowing the word made it much easier to find more of them.', helpful: ['wren', 'ilios'] },
    ],
  },
  {
    id: 'lx-chuanshu',
    term: '穿书',
    romanization: 'chuānshū',
    language: 'zh',
    scenes: ['Chinese web novels', 'Danmei'],
    by: 'wren',
    at: day(3, 24),
    gloss: 'Transmigrating into a book: the hero finds themself living inside a novel they once read.',
    summary:
      '穿 means to pass through and 书 means book. It is one branch of 穿越 (chuānyuè), the wider family of stories about crossing into another time or world. The protagonist usually wakes as a minor character or the villain and tries to change the story they already know.\n\n' +
      'A well-known danmei example is The Scum Villain’s Self-Saving System (人渣反派自救系统), whose hero wakes as the villain of a novel he hated.',
    voices: [
      { by: 'wren', at: day(3, 24), from: 'Reads danmei in fan translation', text: 'The fun is the hero arguing with a story they think they know, and slowly learning the characters are more than the book allowed them to be.', helpful: ['hollyhock'] },
    ],
  },
  {
    id: 'lx-goguma',
    term: '고구마',
    romanization: 'goguma',
    language: 'ko',
    scenes: ['Reader slang', 'Korean web novels'],
    by: 'ilios',
    at: day(4, 1),
    gloss: 'Sweet potato: a stifling stretch of plot where the hero keeps suffering and nothing is resolved.',
    summary:
      'Readers compare a frustrating, slow, unfair stretch of story to eating dry sweet potato without anything to drink: it sticks in your chest. Comment sections often warn of “고구마 chapters” ahead.\n\n' +
      'Its counterpart is 사이다, the relief that follows.',
    voices: [
      { by: 'ilios', at: day(4, 1), from: 'Reads Korean web novels', text: 'A little 고구마 is fine. Too much and readers drop the story, which is why authors time the 사이다 carefully.' },
    ],
  },
  {
    id: 'lx-saida',
    term: '사이다',
    romanization: 'saida',
    language: 'ko',
    scenes: ['Reader slang', 'Korean web novels'],
    by: 'ilios',
    at: day(4, 1),
    gloss: 'Cider: the refreshing moment when the hero finally answers back and the story pays off.',
    summary:
      'In Korea 사이다 is a clear, fizzy lemon-lime soda. Readers use it for the satisfying moment that washes away the frustration of 고구마: the villain is exposed, the hero speaks up, justice lands. A “사이다 story” is one that delivers this often.',
    voices: [
      { by: 'wren', at: day(4, 9), from: 'Reads webtoons in English', text: 'I now say “that was so cider” about my own fic’s confrontation scenes and nobody in my group chat knows what I mean.', helpful: ['ilios', 'hollyhock'] },
    ],
  },
  {
    id: 'lx-tsundere',
    term: 'ツンデレ',
    romanization: 'tsundere',
    language: 'ja',
    scenes: ['Anime and manga'],
    by: 'hollyhock',
    at: day(3, 26),
    gloss: 'A character who is prickly and cold on the surface, and sweet or affectionate underneath.',
    summary:
      'The word joins ツンツン (tsuntsun, aloof and prickly) and デレデレ (deredere, lovestruck and soft). A tsundere character snaps, denies their feelings or acts cold, while showing affection in private or over time.\n\n' +
      'It spread from Japanese games and anime into fandom slang around the world.',
    voices: [
      { by: 'hollyhock', at: day(3, 26), from: 'Reads manga', text: 'A good tsundere is not just rude. The reader has to see the care leaking out, or it is only meanness.', helpful: ['inkwell'] },
    ],
  },
  {
    id: 'lx-aojiao',
    term: '傲娇',
    romanization: 'àojiāo',
    language: 'zh',
    scenes: ['Danmei', 'Chinese web novels'],
    by: 'inkwell',
    at: day(3, 28),
    gloss: 'Proud and contrary on the outside, soft on the inside; the Chinese rendering of tsundere.',
    summary:
      '傲 means proud and 娇 means delicate or coy. The word was made to render Japanese ツンデレ, and it is now used everywhere in Chinese fandom, in danmei and beyond, for characters who would rather die than admit they care.\n\n' +
      'In use it leans a little more towards pride and haughtiness than tsundere does.',
    voices: [
      { by: 'inkwell', at: day(3, 28), from: 'Reads danmei in Chinese', text: 'Readers call a character 傲娇 with real fondness. It is almost always a compliment.' },
    ],
  },
  {
    id: 'lx-fixit',
    term: 'Fix-It',
    romanization: '',
    language: 'en',
    scenes: ['Fanfic tags'],
    by: 'wren',
    at: day(4, 4),
    gloss: 'A fan work that changes canon events to repair something, such as a death or an unhappy ending.',
    summary:
      'Writers tag a story Fix-It when it rewrites part of canon that they felt went wrong: a character survives, a misunderstanding is cleared up, an ending is changed. Some fix-its change one moment; others rebuild the whole plot.\n\n' +
      'Many use time travel or a second chance to get there, which is where the tag meets regression and rebirth stories.',
    voices: [
      { by: 'wren', at: day(4, 4), from: 'Writes fanfic in English', text: 'Fix-it is love with a red pen. You only bother fixing what you care about.', helpful: ['ilios', 'inkwell', 'hollyhock'] },
    ],
  },
];

const LINKS: Omit<LexLink, 'id' | 'at'>[] = [
  { from: 'lx-seonbae', to: 'lx-senpai', relation: 'root', authorId: 'ilios', note: 'Both are written 先輩 and count seniority by who started first. In English fandom senpai picked up a romantic joke that seonbae does not carry.' },
  { from: 'lx-shixiong', to: 'lx-seonbae', relation: 'kin', authorId: 'inkwell', note: 'Both rank people by when they joined, not by age. 师兄 belongs to a sect that behaves like a family; 선배 to schools and workplaces.' },
  { from: 'lx-shixiong', to: 'lx-senpai', relation: 'kin', authorId: 'hollyhock', note: 'Seniority by entry in both. 师兄 is a brother within one master’s household; senpai is anyone ahead of you in a club, school or job.' },
  { from: 'lx-gege', to: 'lx-hyeong', relation: 'kin', authorId: 'ilios', note: 'Both mean older brother and reach beyond family. 형 is only said by men; the flirtatious use of 哥哥 is closer to Korean 오빠, said by women.' },
  { from: 'lx-shizun', to: 'lx-shixiong', relation: 'pair', authorId: 'inkwell', note: 'The same sect household: 师尊 is the master at its head, 师兄 the disciples beside you.' },
  { from: 'lx-hoegwi', to: 'lx-chongsheng', relation: 'trope', authorId: 'ilios', note: 'Both send the hero back into their own earlier life with their memories. Korean regression stories often lean on game-like systems; Chinese rebirth stories often on revenge and family drama.' },
  { from: 'lx-bingui', to: 'lx-chuanshu', relation: 'trope', authorId: 'hollyhock', note: 'Both put the hero inside a story they already know. 빙의 can also mean a game or webtoon; 穿书 is specifically a book.' },
  { from: 'lx-chongsheng', to: 'lx-chuanshu', relation: 'contrast', authorId: 'wren', note: 'Rebirth returns you to your own life; transmigration puts you in someone else’s, inside a book. Some stories mix both, which is why readers ask.' },
  { from: 'lx-hoegwi', to: 'lx-bingui', relation: 'contrast', authorId: 'ilios', note: 'Regression is your own life again; possession is another person’s body. Both are common in the same web novel platforms.' },
  { from: 'lx-goguma', to: 'lx-saida', relation: 'pair', authorId: 'ilios', note: 'The frustration and the relief. Readers expect the second to follow the first.' },
  { from: 'lx-tsundere', to: 'lx-aojiao', relation: 'root', authorId: 'inkwell', note: '傲娇 was coined to render ツンデレ. It leans a little more towards pride, and is used for a wider range of characters.' },
  { from: 'lx-fixit', to: 'lx-hoegwi', relation: 'pair', authorId: 'wren', note: 'A fix-it changes canon from outside it; a regression lets the hero change it from inside. Many fix-its borrow the regression shape.' },
  { from: 'lx-fixit', to: 'lx-chongsheng', relation: 'pair', authorId: 'wren', note: 'Rebirth gives a character a second life to repair; a fix-it gives the writer a second draft of canon.' },
];

/** Builds the demo lexicon. Revision and voice ids are stable so links and tests can refer to them. */
export function seedLexicon(): { entries: LexEntry[]; links: LexLink[] } {
  const entries = SEED.map((s): LexEntry => {
    const revisions: LexRevision[] = [{ id: `${s.id}-r1`, authorId: s.by, at: s.at, gloss: s.gloss, summary: s.summary, note: 'First version.' }];
    if (s.revised) revisions.push({ id: `${s.id}-r2`, authorId: s.revised.by, at: s.revised.at, gloss: s.revised.gloss ?? s.gloss, summary: s.revised.summary, note: s.revised.note });
    return {
      id: s.id,
      term: s.term,
      romanization: s.romanization,
      language: s.language,
      scenes: s.scenes,
      createdBy: s.by,
      at: s.at,
      revisions,
      voices: s.voices.map((v, i) => ({ id: `${s.id}-v${i + 1}`, authorId: v.by, at: v.at, from: v.from, text: v.text, helpful: v.helpful ?? [] })),
    };
  });
  const links = LINKS.map((l, i) => ({ ...l, id: `lxl-${i + 1}`, at: day(4, 10) }));
  return { entries, links };
}
