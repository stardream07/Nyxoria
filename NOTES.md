# Nyxoria: architecture notes

(Formerly "The Kindly Archive". Storage keys keep the old `kindly.*` prefix so saved data carries over.)

Vite + React 19 + TypeScript. Hash routing. localStorage for data, IndexedDB for images.
`server/ai.mjs` proxies AI requests (keys stay server-side). `npm run dev`, or `npm run build && npm start`.

## Social layer (local profiles)
No backend yet. Several profiles live on this device: you, the four demo authors, and any you create
(user menu, "Switch profile"; no passwords). Messages, follows, replies, notifications, reports and moderation
are real data passing between those profiles, persisted in `kindly.social.v3`.
All reads/writes go through `src/community.tsx` (`useCommunity`), so a server API can replace it later.
Older data (community v1/v2, progress v1, bookmarks v1) is migrated into the "me" profile on first load.
Demo data: `src/content/seed.ts` (follows, announcements, passage comments, a fandom thread, a welcome message).

## Sections
Archive, Fandoms, Write, Story Atelier, Community (discussions, fandom boards, popular + recs + public
collections, reader activity, author updates); user menu: My Profile (`#/profile`), My Library
(reading, bookmarks, completed, history, collections), Following (updates feed, authors, fandoms,
subscriptions, followers), Inbox (`#/inbox/:id`), Notifications (filters + moderation queue). Mobile drawer.

## Paragraph comments
- Every paragraph gets a stable id: FNV hash of its normalized text plus an occurrence counter (`narrative.ts`).
- Comments store `paraId`, index, opening words and an optional text range `{start, end, quote}`. They are
  re-anchored by id, then by opening words, then by position; text ranges are re-found by quote. Notes whose
  passage was edited away are listed under the chapter discussion.
- Reader: hover control and count indicator beside each paragraph, panel opens under the paragraph,
  threaded replies, select words -> "Comment on these words", highlights on commented words,
  chapter-wide discussion, deep links (`?para=&c=`) from notifications.
- Moderation: story owner (`ownerId` or `authorId`) can turn comments / passage comments off, hide or delete
  comments, and works a reports queue. Readers can report comments, posts, messages and profiles, and block
  people (their comments disappear for you; they can't message you).

## Narrative visual layers (v2)
Targets: paragraph, selected words, chapter opening, chapter transition, scene.
Kinds: margin motif, illustration (beside or full), living words (glow, shimmer, ink, whisper, tremble,
redacted), hidden detail cards, character art and dramatic reveal, atmosphere shift, lighting, overlays,
parallax backdrop, sound change, inscription, cinematic (letterbox, iris, fade, title card),
memory/flashback spans, interruptions (single soft flash, tremor, tear, static, blackout).
All run through `ChapterView` (shared by Atelier and Reading Room). Distraction-free mode, the reader's
layer/effect toggles and reduced motion turn them off. Atelier Layers tool supports click-to-place and
select-words-to-attach.

## Public-domain library
Ten complete source works shelved beside the fan works, marked "Public domain · year" and filterable with the
Archive's Shelf control (`?shelf=classic` / `?shelf=fan`):
A Scandal in Bohemia (Conan Doyle, 1891), The Happy Prince (Wilde, 1888), The Gift of the Magi (O. Henry, 1905),
The Masque of the Red Death (Poe, 1842), The Fall of the House of Usher (Poe, 1839), The Legend of Sleepy Hollow
(Irving, 1820), A Christmas Carol (Dickens, 1843), Strange Case of Dr Jekyll and Mr Hyde (Stevenson, 1886),
The Monkey's Paw (Jacobs, 1902), Alice's Adventures in Wonderland (Carroll, 1865). About 120,000 words.
- Text source: Standard Ebooks editions (standardebooks.org). Standard Ebooks dedicates its editions to the public
  domain (CC0); the underlying texts are US public domain. Every author died before 1944, so the works are also
  public domain in countries with life+70 or shorter terms. Each book's page links to the exact edition.
- Conversion: XHTML to the archive's plain-text format (blank line between paragraphs, verse keeps its line breaks
  and indentation, `* * *` for scene breaks). Wording is unchanged and a word-count check confirmed nothing was
  dropped. Italic emphasis is not reproduced, because the reader renders plain text; the story page says so.
  Authors' footnotes (Usher, Sleepy Hollow) are kept as chapter "Notes"; Dickens's preface and Carroll's prefatory
  poem appear where an author's note would. Tenniel's Alice illustrations are not included.
- Files: `src/content/library/catalog.json` (metadata) and `src/content/library/text/*.txt`, loaded by
  `src/content/library.ts` as a separate chunk (~695 KB, 256 KB gzipped) right after first render, so the main
  bundle stays the same size. Story, reader and Atelier pages show "Fetching the volume…" until it arrives.
- The local "me" profile is the curator (`ownerId: "me"`) and moderates comments on these books, as with Dreams.
  Looks for each book are in `appearance.json` / `design.json` like any other story and can be changed in the Atelier.

## Lighting, entrance, wings and hidden rooms
- Twilight is the default (`:root`); daylight is `html[data-theme="daylight"]`. Story pages tint the header with the
  story's own colours (`--room-*`). Both modes are contrast-checked (WCAG AA) on every main page.
- The doorway entrance (`components/Entrance.tsx`) plays on the Threshold once (`kindly.entrance.v1`), or every visit,
  or never (Comfort menu). It is skippable and fades under reduced motion.
- Wings (`pages/Wings.tsx`): fandoms, genre halls, new arrivals, rare books, curated shelves, author studies.
- Hidden rooms (`content/rooms.ts`, `pages/Rooms.tsx`), saved per profile in `library.discoveries`:
  the Lamplighter's Room (the flickering lantern on the Threshold), the Gothic Stair (finish 3 rare books), and
  the Translators' Alcove (follow a Babel Cabinet connection into another language).

## Effects, drawings and AI review
- Three ways to bring a story to life (Write step 5 and the Atelier): let AI or the rule-based helper suggest,
  start from a starter set, or make it yourself (effect maker with shapes, motions and colours, describe-in-words,
  uploads, and a drawing pad for sprites and illustrations).
- `atelier/SuggestionReview.tsx`: every suggestion is previewed on a copy and accepted or rejected one by one or all
  at once; edits keep their origin label. `useLookHistory` gives 30 undo steps for a story's whole look and design.

## Fandoms, ships and ship names
- `content/fandomSeed.ts`: 209 fandoms (merged with the original catalog in `taxonomy.ts`), ships per fandom with
  common ship names (`"A/B = Nickname"`), and grouped genre/AU/trope/theme tags. Cleaning notes are at the top of
  the file (duplicates merged, a typo fixed, one adult/parent-figure pairing not pre-filled).
- `Fandom.shipNames` maps a relationship to its nicknames. Local additions (`kindly.fandoms.v1`) merge over the
  bundled list. Ship names are searchable in the fandom library, the Write and profile pickers (Enter on "Drarry"
  picks the ship) and the archive search. `User.ships` holds a profile's favourite ships.

## Gallery
- Readers' art (`db.art`) with required descriptions, ratings, warnings, spoiler veils, owner-only edits, likes,
  comments and reports. Mature and explicit art is veiled unless the reader turns that off.
- Public-domain plates (`content/gallery/index.ts`) are merged in at read time and never stored. Each credits its
  artist, first publication, scan holder, licence (read from its Commons page) and what was changed.

## Babel Cabinet and glossary notes
- `content/lexicon.ts` and `db.lexicon` / `db.lexLinks`: entries with one shared summary (revisions kept; restoring
  adds a new revision), voices owned by their writers (helpful marks, reports), and connections that require a note
  on how the words differ. Search ignores tone marks ("shizun" finds 师尊).
- `glossary.ts` and `StoryDesign.glossary`: writers' notes on words in a story, optionally linked to a cabinet entry.
  `ChapterView` marks each word where it first appears in a chapter (the text itself is unchanged) and opens a
  popover (Enter, Escape, focus returns to the word). Notes show in distraction-free mode; readers can turn them off.
  AI help (`gloss` task) sends only the word and its sentence.

## Performance
Pages beyond the Threshold, wings and stacks load as their own chunks (`App.tsx`) and are fetched in the background
once the first page is up. Main bundle: 318 KB (98 KB gzipped), down from 766 KB. The public-domain book text stays a
separate 695 KB chunk loaded after first render; it is the one chunk Vite still warns about, and it is never on the
critical path.

## Verified (Playwright, Nov 30 2026)
95 checks for navigation, social, inbox, notifications, library, paragraph/range comments, moderation,
blocking, narrative layers, Atelier range attach, reduced motion and mobile; 24 regression checks for earlier
features. AI path was tested earlier against a mock OpenAI-compatible server.
Dec 1 2026: 37 checks for the public-domain library (catalog, shelf filter, source notes, verse and footnotes,
passage comments on a book, Atelier shelf, cold deep links); all 95 + 24 earlier checks still pass.

Dec 3 2026: 699 checks in 21 suites, all passing. They include axe-core (WCAG 2.1 A and AA rules) on 19 pages in
both lighting modes, contrast on every main page, and a sweep at 390, 768, 1024 and 1440 px in both modes with no
sideways overflow and no gap under the footer.

Dec 4 2026 (hackathon plan, `.kiro/specs/hackathon-submission`): 828 checks in 26 suites, all passing. New suites
cover demo sign-in (`t-auth`), kudos (`t-kudos`), the chapter tracker (`t-tracker`), statistics and downloads
(`t-stats`), Markdown (`t-markdown`) and the GitHub Pages sub-path build (`t-pages`). axe now scans 23 pages in both
lighting modes.

## Markdown
- Per story: `Story.format = 'markdown'`, or missing for plain text. Plain text is never parsed, so older stories
  and their comment anchors are unchanged.
- `parseChapter(body, format)` removes the syntax and returns spans, so comments, layers, glossary marks and
  selections all use the displayed text. Supported: `**bold**`, `*italic*` / `_italic_`, `~~strike~~`,
  `[text](https://…)`, `> quote` paragraphs, `---` dividers (scene breaks), and `\` escapes.
- Not supported: headings, lists, images, code, tables and raw HTML. They show as typed.
- Changing an existing story from plain to Markdown (or back) changes its displayed text, so comments on words that
  contained syntax may move to the first matching words or drop their highlight.

## Limits
- Single device, no sync. Accounts are demo-grade (salted SHA-256 in localStorage, no server), and "Demo: act as
  another profile" switches without a password. "Popular" counts activity from profiles on this device.
- Kudos, hits and downloads count profiles in this browser plus the labelled demo readers.
- Babel Cabinet voices and connections on the demo entries are written as the demo profiles, like the demo stories.
- The fandom and ship list is a curated demo seed, not a live AO3 tag export.
- AI features need a configured OpenAI-compatible service; without one, only labelled rule-based help is offered.
