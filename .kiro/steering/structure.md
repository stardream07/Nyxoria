---
inclusion: always
---

# Structure

- `src/App.tsx`: app shell, routes to pages (lazy-loaded chunks), header, librarian, toasts, entrance.
- `src/pages/`: one file per area. Threshold and Wings, Archive (the stacks), Reader (story page and Reading Room),
  Write and WriteLook (posting, step 5 "Bring it to life"), Atelier, Fandoms, Gallery, Babel (lexicon), Rooms
  (hidden rooms), Community and SocialPages (profiles, library, inbox, notifications), Credits.
- `src/components/`: shared UI. `ChapterView.tsx` is the single chapter renderer used by the Atelier and the
  Reading Room (marks for comments, layers and glossary words go through `splitMarks`).
- `src/atelier/`: Atelier tools (Art Director, effects, drawing pad, layers, glossary, suggestion review).
- `src/ai/`: AI client (`director.ts`), output validators (`shapes.ts`) and the rule-based fallback (`rules.ts`).
- `src/content/`: bundled data. Demo stories, public-domain library, fandom/ship seed, lexicon, gallery plates,
  rooms, credits, social seed.
- `server/`: production static server and the AI proxy.
- `tests/e2e/`: Playwright suites (`t-*.mjs`), the runner `run.mjs`, and `mock-ai.mjs`.
- `demo/`: the script that records the demo video, and the narration script.
- `.kiro/specs/`: feature specs written before building.
