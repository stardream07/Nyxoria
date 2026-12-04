# Design: Nyxoria hackathon submission

## Overview
Nyxoria stays a static, browser-only app so it can be hosted for free on GitHub Pages and every judge gets the full
demo on first visit. New features extend the existing social database (`kindly.social.v3`, `src/community.tsx`) and
the shared chapter renderer (`ChapterView`).

```mermaid
flowchart LR
  push[Push to main] --> gha[GitHub Actions: npm ci, build]
  gha --> pages[GitHub Pages]
  pages --> browser[Judge's browser]
  browser --> ls[(localStorage kindly.*)]
  browser --> idb[(IndexedDB kindly-assets)]
  browser -. optional .-> ai[AI proxy server/ai.mjs]
```

## Sign-in (demo-grade)
- `User.handle` (unique, lowercase) and `User.auth = { salt, hash }`, where hash = SHA-256(salt + password) via
  `crypto.subtle`. The password itself is never stored.
- Session: `kindly.session.v1 = { userId }`. No session means guest. `db.current` follows the session.
- Seeded accounts: `judge` / `kiroween` (fresh) and `wren` / `lantern` (demo writer with seeded readers).
- Gates: `useSignedIn()` and `<SignInGate action="…">` wrap writing, the Atelier and posting forms.
- This is labelled as demo security: anyone with access to the browser can read its storage.

## Kudos and counts
- `db.kudos: { storyId, userId?, guestId?, at }[]`; guests get `kindly.guest.v1 = guestId`.
- Hits = the sum of `library[u].reads[story]` across profiles, plus guest visits.
- A `WorkStats` line renders on archive cards, story pages and profiles.

## Tracker
- `firstUnread(story, progress)` gives the first chapter not in `progress.done`, or none.
- "New" when that chapter's `publishedAt` is later than `library.seen[story]`.

## Statistics and downloads
- `library.chapterHits: Record<storyId, Record<chapterId, n>>` and `library.fullReads: Record<storyId, n>`.
- `db.downloads: { storyId, userId?, at }[]`. Download builds a standalone HTML file (escaped text) in the browser.
- `#/stats` aggregates across profiles: per-chapter reach = profiles whose history includes that chapter.

## Markdown
- `Story.format = 'markdown'` (missing means plain) is passed to `parseChapter(body, format)`. For Markdown, each
  paragraph's `Block.text` is the displayed text with the syntax removed, plus `spans` (bold, italic, strike, link)
  and a `quote` flag. Dividers (`---`, `***`) were already scene breaks.
- Because every consumer reads `Block.text`, comments, glossary words, layers, selections, paragraph ids, word counts,
  the AI payload and the download all use one coordinate system: the text on the page.
- `ChapterView.paragraphText` adds the spans as extra marks for `splitMarks`, so styles and highlights can overlap.
- Links are made only for `http(s)://` addresses, open in a new tab with `rel="noopener noreferrer nofollow"`, and
  anything else stays as typed text. The download escapes all text first.
- Plain stories never go through the inline parser, so their text, ids and offsets are unchanged.

## Testing
One Playwright suite per feature (`t-auth`, `t-kudos`, `t-tracker`, `t-stats`, `t-markdown`), plus the existing 21
suites, the axe and contrast suites with the new pages added, and a sub-path build check (`t-pages`).
