# Nyxoria

A fan fiction archive laid out as a labyrinth of books, lit for twilight by default (with a daylight option).
Every story can build its own world: writers dress their stories with palettes, particle effects, illustrations
and narrative layers, and readers can always set the decoration aside.

What's inside:

- **The Threshold and its wings**: a doorway entrance (skippable, shown once unless you choose otherwise), wings for
  fandoms, genres, new arrivals, rare books, curated shelves and author studies, and hidden rooms found by reading
  and exploring.
- **Reading Room**: immersive or distraction-free reading, passage and word-level comments, bookmarks, and glossary
  notes on words writers explain.
- **Write and the Atelier**: a five-step writing flow in plain text or optional Markdown (toolbar, Ctrl+B / Ctrl+I,
  preview), then a design studio for palettes, covers, chapter motion, narrative layers, custom particle effects,
  drawings and glossary notes, with undo and redo.
- **Appreciation and statistics**: kudos with names, AO3-style counts on every work, a chapter tracker that opens
  the first chapter you haven't read, and writer statistics (hits per chapter, entire-work views counted apart,
  downloads, how many readers finished). Works download as standalone HTML.
- **Sign-in**: demo-grade accounts kept in this browser (salted password hashes). Guests read freely and are asked
  to sign in before they write, comment, follow or bookmark.
- **Fandom library**: 209 well-known fandoms on nine shelves with their famous ships and ship names (search
  "Drarry" or "Destiel"). Readers add their own fandoms, characters, ships and ship names, and list favourite ships
  on their profile.
- **The Gallery**: fan art shared by readers, beside public-domain illustrations from the rare books. Every
  picture has a description; spoilers and mature art are veiled until the reader chooses to look.
- **The Babel Cabinet**: a community lexicon of words from Chinese, Korean, Japanese and English fan fiction. Each
  word has one shared summary (every revision kept) and individual voices underneath, plus connections across
  languages that always say how the words differ.
- **Community**: profiles, follows, messages, notifications, discussions, reports, blocking and moderation.

**Live demo:** https://stardream07.github.io/Nyxoria/ (judge accounts are listed on the sign-in page).
Licence: MIT (see `LICENSE`). Built with Kiro: steering and specs are in `.kiro/`.
Third-party content keeps its own terms: public-domain and CC0 images from Wikimedia Commons, CC0 texts from
Standard Ebooks, and fonts under the SIL Open Font License. Every source is listed on the in-app Credits page.

Built with Vite, React 19 and TypeScript. There is no backend yet: stories, designs, comments, follows and
uploaded images are saved in your browser (localStorage and IndexedDB). Several local profiles can share
one device, switched from the user menu.

## Scripts

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Type-check, then build to `dist/` |
| `npm start` | Serve `dist/` with the AI proxy (`PORT`, default 4173) |
| `npm run test:e2e` | Start a dev server on a free port and run every browser suite in `tests/e2e/` |

`npm run test:e2e -- library` runs only the suites whose file name contains "library".
Playwright needs a browser the first time: `npx playwright install chromium`.

## Deploying

Pushes to `main` build and publish to GitHub Pages via `.github/workflows/deploy.yml`. One-time setup on GitHub:
Settings → Pages → Build and deployment → Source: **GitHub Actions**. The build uses relative paths, so it works from
the `/Nyxoria/` sub-path (checked by `tests/e2e/t-pages.mjs`). On Pages there is no AI server, so the app offers its
labelled rule-based helpers instead.

## AI (optional)

Copy `.env.example` to `.env` and fill in an OpenAI-compatible key and model ids. Keys stay on the server
(`server/ai.mjs`). Without a key, the app offers clearly labelled rule-based suggestions instead, and it never
pretends an image or suggestion came from a model.

AI never changes a writer's work on its own. Every suggestion is previewed on a copy, labelled "AI-suggested",
and applied only when the writer accepts it (all at once or one by one). Accepted suggestions the writer edits
stay labelled "AI-suggested, edited by you"; glossary notes written with AI help say "AI-assisted, written by…".

## Content

- Demo fan works in `src/content/stories.json` and `src/content/text/`.
- Public-domain books in `src/content/library/`, converted from Standard Ebooks editions (CC0).
- Public-domain engravings, botanical plates and gallery illustrations from Wikimedia Commons, each credited with
  its source file and licence on the Credits page (`#/credits`).
- The fandom, ship and genre list in `src/content/fandomSeed.ts` is a curated demo list with AO3-style names. It was
  not checked against AO3's live canonical tags.

More detail on the architecture is in `NOTES.md`.
