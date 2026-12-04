# Nyxoria: Devpost submission text

Copy each section into the matching Devpost field. Check the items marked **[confirm]** before submitting.

---

## Project name
Nyxoria

## Tagline (one line)
A fan fiction archive laid out as a twilight labyrinth of books, where every story can dress itself and readers can
always set the decoration aside.

## Category
**Costume Contest**: a haunting interface where the spooky design serves the reading and writing.

## Links
- **Live app:** https://stardream07.github.io/Nyxoria/
- **Code:** https://github.com/stardream07/Nyxoria (MIT licence; Kiro steering and specs in `/.kiro`)
- **Video:** [paste the YouTube link] (2:22, recorded by `demo/record.mjs`; the narration in `demo/SCRIPT.md` is
  voiced by `demo/narrate.py` with Kokoro, an open-source text-to-speech model, so the voice is synthetic)

## Judge accounts
Sign in from the button at the top right (or go to `#/signin`). The sign-in page also lists these, with a "Fill in"
button for each.

| Username | Password | What you'll see |
| --- | --- | --- |
| `judge` | `kiroween` | A fresh account. Read, leave kudos, comment, bookmark, write and dress a story. |
| `wren` | `lantern` | Wren Lantern, a demo writer whose stories already have readers, kudos and statistics. |

Everything is saved in your own browser, so every judge starts from the same demo and nothing you do affects anyone
else. "Reset demo data" on the sign-in page starts over.

To see both sides of kudos, comments and messages, open the profile menu (top right) and use **"Demo: act as another
profile"**. It switches accounts without a password, which is labelled as a demo tool. For example: publish a story as
`judge`, switch to Hollyhock, leave kudos, switch back and see the notification arrive.

---

## Inspiration
Our problem statement came from AO3 users in a Reddit thread and from AO3's own posting and works pages. Writers asked
for hits per chapter, so they can see if readers "noped out after chapter 1", and download counts. Readers asked for a
chapter tracker that jumps straight to the newest chapter they haven't read. Writers also wanted to write in Markdown.
We wanted an archive that answers those asks and also lets a story look like its own world: a gothic story that
actually feels gothic, without ever trapping a reader who just wants plain text.

## What it does
- **The Threshold and its wings.** A candlelit doorway opens onto the archive. It plays once, can be skipped, and
  fades instead of moving under reduced motion. Wings for fandoms, genres, new arrivals, rare books, curated shelves
  and author studies. Hidden rooms open when you do something, never when you pay: the lantern that flickers, the
  Gothic Stair after three finished rare books, the Translators' Alcove.
- **Reading Room.** Immersive or distraction-free reading. Stories can carry palettes, particle effects, mood shifts
  mid-chapter, illustrations, hidden details and sound. Readers switch any of it off. Comment on a paragraph or on
  selected words. Glossary notes explain words like 형 (hyung) in a popover.
- **Appreciation.** Kudos with the names of who gave them (guests counted once per browser), AO3-style counts for
  words, chapters, comments, kudos, bookmarks and hits, bookmarks with notes, public recommendations, follows and
  reactions.
- **Writing and the Atelier.** Post in five steps with fandoms, ratings, warnings, characters, ships and tags. Then
  "bring it to life" three ways: let AI suggest, start from a starter set, or make it yourself (an effect maker, uploads,
  describe an effect in words, a drawing pad). AI never changes a work on its own. Every suggestion is previewed on a
  copy, labelled "AI-suggested", and accepted or rejected one by one, with undo and redo.
- **Markdown, if you want it.** Each story is plain text (shown exactly as typed) or Markdown: bold, italic,
  strikethrough, links, quotes and dividers, with a toolbar, Ctrl+B / Ctrl+I and a live preview. Only http(s) links
  become links.
- **Writer statistics and downloads.** Hits per chapter, "entire work" views counted separately, how many readers
  reached each chapter and finished, and download counts. Any work downloads as a standalone HTML file.
- **Chapter tracker.** My Library, Following and archive cards show "New: chapter N" and a "Continue at chapter N"
  link that opens the first chapter you haven't read.
- **Fandom library.** 209 well-known fandoms on nine shelves, with their famous ships and ship names. Search
  "Drarry" or "Destiel". Readers add their own fandoms, ships and ship names.
- **The Gallery.** Fan art with required picture descriptions, spoiler and mature veils, plus public-domain
  illustrations from the rare books, each credited with its source and licence.
- **The Babel Cabinet.** A community lexicon of words from Chinese, Korean, Japanese and English fan fiction. Each
  word has one shared summary (every revision kept) and individual voices underneath. Connections between languages
  always say how the words differ.
- **Sign-in.** Sign up, sign in and sign out. Guests can read everything and are asked to sign in before they write,
  comment, follow or bookmark.

## How the spooky design serves the function
- **Navigation is a building.** Fandoms are wings and genres are halls you walk into. The archive's structure is
  its map.
- **Lamplight is an accessibility setting.** Twilight is the default and daylight is one click away, and both are
  checked for WCAG AA contrast on every main page. Decoration is never on top of text.
- **Hidden rooms reward reading,** not clicking ads. The Gothic Stair opens after you finish three public-domain
  books.
- **Veils protect readers.** Spoilers and mature art stay veiled until the reader chooses to look.
- **Paper, ink and engravings** (real public-domain engravings, botanical plates and Victorian illustrations) instead
  of glossy gradients.

## How we built it (and how we used Kiro)
- **Spec-driven development.** Before building, we wrote a 17-task plan with requirements, design and tasks, then
  worked through it one task at a time. The final submission tasks are in `/.kiro/specs/hackathon-submission/`.
- **Steering.** `/.kiro/steering/` holds the product rules (readers in control, AI never edits without permission,
  honest labels), the tech conventions and the folder map. Kiro followed them in every task.
- **Tests as the definition of done.** Every task ended with a build and the full Playwright suite: 26 suites and
  828 checks. Those include axe-core WCAG 2.1 A/AA scans of 23 pages in both lighting modes, a contrast
  check on every main page, and a check that the production build works from the GitHub Pages sub-path.
- **Visual review.** Kiro screenshotted every new page at phone, tablet and desktop widths in both lighting modes and
  fixed what it found. For example: a render loop in suggestion previews, a public-domain plate with a blank text-wrap
  corner, and a veil that was 4.4:1 instead of 4.5:1 in daylight.
- **Stack.** Vite, React 19 and TypeScript. Data is kept in the browser (localStorage and IndexedDB). An optional
  OpenAI-compatible AI proxy lives in `server/`. The app is hosted on GitHub Pages.

## Challenges
- Making effects, layers and glossary marks share one text renderer, so comments, selections and highlights still
  line up when a word is decorated.
- Keeping AI honest: validating every model reply, labelling every suggestion, and never applying one without the
  writer's say.
- Making a dark, atmospheric interface still pass WCAG AA in both lighting modes.

## What we're proud of
The decoration is optional, labelled and accessible. A reader can open the most dressed-up story in the archive and
read it as plain text in one click.

## What's next
Real server accounts and shared data, so kudos, hits and comments are shared between readers. Series and works
dashboards. EPUB and PDF downloads.

## Built with
TypeScript, React, Vite, Playwright, axe-core, the Web Crypto API, IndexedDB, GitHub Pages, GitHub Actions and Kiro.

---

## Notes for judges (paste into "additional info")
- **Data is per browser.** There is no backend. Each judge gets the full demo in their own browser, and accounts are
  demo-grade (salted password hashes, kept locally), labelled as such in the app.
- **AI is optional.** On the static host there is no AI server, so the Atelier offers its rule-based helper instead,
  labelled "Rule-based suggestion". The video shows that rule-based helper, with its label on screen. With a
  configured AI service (see `.env.example`), the same review flow shows "AI-suggested" instead.
- **Third-party material:**
  - Public-domain and CC0 images from Wikimedia Commons: engravings, botanical plates, and illustrations by Tenniel,
    Paget, Leech, Clarke, Rackham, Crane and Jacomb-Hood.
  - CC0 texts from Standard Ebooks.
  - Fonts from Google Fonts (SIL Open Font License).
  - npm libraries listed in `package.json`.

  Every image is credited with its source and licence on the in-app Credits page (`#/credits`).
- **[confirm] Pre-existing work:** "This project was built during the submission period." If any part existed
  before, describe it here instead.
