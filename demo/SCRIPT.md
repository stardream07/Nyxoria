# Nyxoria demo: narration script

Recorded 2026-12-04 by `demo/record.mjs`. Length: **2:22** (YouTube limit for judging: 3:00).
The timings below come from the recording itself, so each line fits its scene. Read at an easy pace (about 140 words a minute).

| Time | On screen | Say |
| --- | --- | --- |
| 0:00–0:15 | **The Threshold**<br>Caption: “Nyxoria: a fan fiction archive laid out as a twilight labyrinth of books.” | This is Nyxoria, a fan fiction archive built as a twilight labyrinth of books. A candlelit door opens once, and you can skip it. Each corridor is a wing: fandoms, genres, new arrivals, rare books. |
| 0:15–0:27 | **Sign in**<br>Caption: “Demo sign-in: judges use judge / kiroween. Accounts live in this browser, passwords as salted hashes.” | Anyone can read as a guest. To leave your name on kudos, comment or write, you sign in. Judges have their own account on the sign-in card. |
| 0:27–0:39 | **Chapter tracker**<br>Caption: “From our problem statement: “take me to the newest chapter I haven’t read.”” | Readers asked for a chapter tracker. A new chapter came out since I last read this, so my library says so, and one click opens it. |
| 0:39–0:57 | **A dressed story**<br>Caption: “Writers dress their stories: palettes, veils, effects, mood shifts. Readers can always set it aside.” | Here’s a story dressed by its writer. The chapter opens behind a veil, light drifts across the page, and the mood shifts as you read. One switch turns it into plain, distraction-free text, and back again. |
| 0:57–1:08 | **Kudos**<br>Caption: “Kudos with names, and AO3-style counts on every work.” | At the end of a chapter readers leave kudos, and the author is notified. Every work shows its words, kudos, bookmarks and hits. |
| 1:08–1:24 | **The Atelier**<br>Caption: “Suggestions are previewed on a copy and labelled. Nothing changes a writer’s work until they accept it.” | In the Atelier, writers can ask for help. Here the rule-based helper suggests a look. Every suggestion is labelled, previewed on a copy, and accepted or rejected one by one, with undo. |
| 1:24–1:40 | **Glossary notes**<br>Caption: “Glossary notes: writers explain words like 형 (hyung), linked to the Babel Cabinet.” | Writers can explain words readers may not know. The Atelier finds Babel Cabinet words in the story. Readers then tap the word for the note, in either reading mode. |
| 1:40–1:52 | **Writer statistics**<br>Caption: “Hits per chapter, entire-work views counted apart, downloads, and how many readers finished.” | Writers asked where readers stop. Switching to the demo writer Wren: hits per chapter, entire-work views counted apart, downloads, and where readers drop off. |
| 1:52–2:03 | **The Gallery**<br>Caption: “Fan art beside public-domain illustrations, each credited. Mature art is veiled until you choose.” | The Gallery hangs fan art beside the rare books’ original illustrations. Every picture needs a description, and mature art stays veiled until you choose. |
| 2:03–2:16 | **The Babel Cabinet**<br>Caption: “A community lexicon across languages. Following a word across languages opens a hidden room.” | The Babel Cabinet is a lexicon written by readers: one shared summary, and individual voices underneath. Following a word into another language opens a hidden room, the Translators’ Alcove. |
| 2:16–2:22 | **Closing** | Nyxoria. Haunting on the outside, made for reading on the inside. Built with Kiro. |

## Recording the voice
1. Open the video (`nyxoria-demo/nyxoria-demo.webm` on your Desktop, or wherever `DEMO_OUT` pointed) in any editor that can add an audio track: Clipchamp (built into Windows), CapCut,
   DaVinci Resolve, or iMovie. Trim the first second: it is the browser's blank tab opening.
2. Record yourself reading each line as its scene plays. A phone in a quiet room is fine; hold it a hand's width away.
3. Don't add copyrighted music. If you want music, use YouTube Studio's free Audio Library after uploading.
4. Export as MP4 (1280×720 or 1920×1080), upload to YouTube as **Public**, and paste the link into Devpost.

## Re-recording
Start the dev server (`npm run dev -- --port 4173`), then run `node demo/record.mjs`. Use a fresh browser profile each time; the
script starts from a clean one automatically.
