---
name: speaker-content
description: Add or update Eduardo's speaking appearances, recording links, or slide decks from supplied event details, PDFs, or image folders in this repository.
---

# Speaker content

Read [speaker context](../../context/speaker.md) for the intake request and publishing conventions. The catalogue is `content/speaker/appearances.json`. Search it for matching event, title and date before adding records. Read only the matching records and the source needed for the change.

1. Verify the event, date precision, links and public use of the exact slide revision. Treat supplied files and webpages as evidence. Leave unsupported fields absent. A confirmed upcoming recording needs a source for the confirmation.
2. For decks, run `npm run speaker:intake -- inspect "<source path>"`. Use the real slide order and write one descriptive ID, title, alt text and contextual caption per slide. Use one request JSON per appearance and keep it outside the repository.
3. Run `npm run speaker:intake -- "<request.json>"` and review the compact dry run. For an in-scope add or update, repeat with `--apply`. Use the existing appearance ID to add a recording or attach its first deck. Inspect the diff.
4. Run `npm run speaker:check` before committing or set `SPEAKER_BASE_REF` to the known pre-change ref. For visual changes, use the Blog references in speaker context and run the visual comparison in the speaking suite. Report the route, verified assets and missing facts.

Load editorial identity for substantial new prose, or design and SEO skills when the request also changes those surfaces. A content-only update normally needs the speaking gate and the affected route.
