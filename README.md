# Nyxoria

A fanfiction archive where every story builds its own world. Writers dress their stories with palettes,
particle effects, illustrations and narrative layers; readers can always set the decoration aside.
Passage-level comments, follows, messages, a public-domain library and an AI-assisted design studio
(the Atelier) are included.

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

## AI (optional)

Copy `.env.example` to `.env` and fill in an OpenAI-compatible key and model ids. Keys stay on the server
(`server/ai.mjs`). Without a key, the app offers clearly labelled rule-based suggestions instead, and it never
pretends an image or suggestion came from a model.

## Content

- Demo fan works in `src/content/stories.json` and `src/content/text/`.
- Public-domain books in `src/content/library/`, converted from Standard Ebooks editions (CC0).

More detail on the architecture is in `NOTES.md`.
