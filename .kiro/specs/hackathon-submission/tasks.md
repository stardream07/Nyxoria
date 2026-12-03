# Tasks: Nyxoria hackathon submission

A valid submission exists after task 4. Task 8 is dropped first if time runs short; the video never is.
Every task ends with a build, the full test suite, a feature commit and a tests commit.

- [ ] 1. Compliance and hosting
  - MIT `LICENSE`, `.kiro/steering`, this spec, `.github/workflows/deploy.yml` for GitHub Pages
  - Check the build works from a sub-path (`t-pages`)
  - _Requirements: 1.1, 1.2, 1.3, 1.4_
- [ ] 2. Demo sign-in
  - Handles, salted password hashes, session, guest gates, sign-in and sign-up pages, judge accounts, reset demo
  - Tests: `t-auth`; every existing suite signs in at start
  - _Requirements: 2.1–2.9_
- [ ] 3. Kudos and public counts
  - One per account or browser, names and guest count, author notified, counts on cards and story pages
  - Tests: `t-kudos`
  - _Requirements: 3.1–3.6_
- [ ] 4. Devpost text and live check
  - `SUBMISSION.md` with features, Kiro usage, judge credentials, asset disclosure
- [ ] 5. Chapter tracker
  - "Continue at chapter N", "New" badge in My Library, Following and archive cards
  - Tests: `t-tracker`
  - _Requirements: 4.1–4.4_
- [ ] 6. Writer statistics and downloads
  - Hits per chapter, entire-work view and its count, HTML download and count, `#/stats`
  - Tests: `t-stats`
  - _Requirements: 5.1–5.4_
- [ ] 7. Demo video and narration script
  - `demo/record.mjs` (Playwright recording with captions), `demo/SCRIPT.md`
  - _Requirements: 7.1, 7.2_
- [ ] 8. Markdown writing
  - Format choice, toolbar and shortcuts, preview, reader rendering, safe links
  - Tests: `t-markdown`
  - _Requirements: 6.1–6.5_
