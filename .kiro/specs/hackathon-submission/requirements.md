# Requirements: Nyxoria hackathon submission

## Introduction
Make Nyxoria a complete Kiroween submission (Costume Contest): a public URL, an open-source licence, the `.kiro`
folder, and the features AO3 writers and readers asked for in the problem statement (a Reddit thread and AO3's own
posting and works pages): sign-in, kudos and public counts, a chapter tracker, writer statistics with hits per
chapter and downloads, and Markdown writing. Plus a demo video under three minutes.

## Requirement 1: Submission compliance
**User story:** As an entrant, I want the repository to meet the hackathon rules, so that the submission is valid.
1. THE repository SHALL contain an MIT `LICENSE` file at its root that GitHub detects.
2. THE repository SHALL contain a `/.kiro` directory with steering and specs, and `.gitignore` SHALL NOT exclude it.
3. WHEN changes are pushed to `main`, THE deploy workflow SHALL build the app and publish it to GitHub Pages.
4. WHEN the app is served from a sub-path, THE app SHALL load its assets and deep links SHALL open the right page.

## Requirement 2: Demo sign-in
**User story:** As a judge, I want to sign in with given credentials, so that I can test the reader and writer sides.
1. WHEN a visitor signs up with a handle and password, THE system SHALL create an account and sign them in.
2. IF the handle is taken, too short or has other characters than letters, digits and dashes, THEN THE system SHALL
   refuse it and say why.
3. IF the password is shorter than 8 characters or the confirmation differs, THEN THE system SHALL refuse it.
4. WHEN a user signs in with a wrong password, THE system SHALL refuse and SHALL NOT reveal which part was wrong.
5. THE system SHALL store only a salted hash of each password, never the password.
6. WHILE no one is signed in, THE system SHALL let the visitor read and browse, and SHALL ask them to sign in before
   writing, commenting, leaving bookmarks, following, messaging or sharing art.
7. THE sign-in page SHALL list the judge accounts and SHALL say that accounts live only in this browser.
8. WHEN a user signs out, THE system SHALL return to guest mode without deleting any data.
9. WHERE data existed before sign-in was added, THE system SHALL keep the existing profile signed in.

## Requirement 3: Kudos and public counts
**User story:** As a reader, I want to leave kudos, so that the author knows I liked the work.
1. WHEN a signed-in reader leaves kudos, THE system SHALL record one per account per work.
2. WHEN a guest leaves kudos, THE system SHALL record one per browser and count it as a guest.
3. THE system SHALL show who left kudos, with guests as a number.
4. IF the reader is the work's author, THEN THE kudos button SHALL be disabled with a reason.
5. WHEN kudos are left, THE system SHALL notify the author.
6. THE archive cards and story pages SHALL show words, chapters, comments, kudos, bookmarks and hits.

## Requirement 4: Chapter tracker
**User story:** As a reader of a work in progress, I want to jump to the newest chapter I haven't read.
1. WHEN a reader has read some but not all chapters, THE system SHALL show "Continue at chapter N" linking there.
2. WHEN a chapter was published after the reader last opened the work, THE system SHALL mark it "New".
3. THE tracker SHALL appear in My Library, the Following feed and archive cards.
4. WHEN the reader has read every chapter, THE system SHALL show no tracker.

## Requirement 5: Writer statistics and downloads
**User story:** As a writer, I want to see how many readers reach each chapter, so that I know where they stop.
1. THE system SHALL count hits per chapter, and SHALL count "Entire work" views separately.
2. THE system SHALL offer an HTML download of each work and SHALL count downloads.
3. THE statistics page SHALL list only the signed-in writer's works, with hits, entire-work views, kudos, bookmarks,
   comments, downloads and readers who finished, and a per-chapter chart.
4. WHERE numbers include seeded demo readers, THE page SHALL say so.

## Requirement 6: Markdown writing
**User story:** As a writer, I want to write in Markdown, so that I don't have to convert it myself.
1. THE writer SHALL be able to choose plain text or Markdown for each story.
2. THE editor SHALL offer a toolbar and keyboard shortcuts that wrap the selection in Markdown.
3. WHEN a Markdown story is read, THE Reading Room SHALL show bold, italic, strikethrough, links, quotes and dividers.
4. IF a link is not http or https, THEN THE system SHALL NOT make it a link.
5. Plain-text stories SHALL render exactly as before.

## Requirement 7: Demo video
**User story:** As an entrant, I need a demo video under three minutes showing the app working.
1. THE recording SHALL be under 3 minutes, 1280×720, with captions and no copyrighted audio.
2. THE narration script SHALL match the recording's scenes and timing.
