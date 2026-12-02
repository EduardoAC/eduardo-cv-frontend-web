---
name: speaker-content
description: Add or update Eduardo's speaking appearances, recording links, or slide decks from supplied event details, PDFs, or image folders in this repository.
---

# Speaker content

Read [speaker context](../../context/speaker.md) for the intake request and publishing conventions. The catalogue is `content/speaker/appearances.json`. Search it for matching event, title and date before adding records. Read only the matching records and the source needed for the change.

Before implementing a new appearance, compare it with the nearest existing talk in the archive and on its detail page. Reuse the shared archive row and deck intake. Treat changes to those conventions as shared feature work with its own scope.

1. Verify the event, date precision, links and public use of the exact slide revision. Treat supplied files and webpages as evidence. Leave unsupported fields absent. A confirmed upcoming recording needs a source for the confirmation.
2. Confirm which source can be published. For a PDF with speaker notes or alternate slides, follow the [slide-only intake check](../../context/speaker.md#source-and-preservation) before running `npm run speaker:intake -- inspect "<source path>"`. Use the real slide order and write one descriptive ID, title, alt text and contextual caption per slide. Use one request JSON per appearance and keep it outside the repository.
3. Run `npm run speaker:intake -- "<request.json>"` and review the compact dry run. For an in-scope add or update, repeat with `--apply`. Use the existing appearance ID to add a recording or attach its first deck. Inspect the diff.
4. Run `npm run speaker:check` before committing or set `SPEAKER_BASE_REF` to the known pre-change ref. Use the visual and media ordering rules in speaker context and run the relevant browser checks. Report the route, verified assets and missing facts.

For a proposed route move, use `npm run speaker:verify -- --plan <plan.json>` and the [dry-run example](../../../docs/speaker-quality-pilot.json). Use `deckSlug` when the route plan also moves the slide directory. Keep the original title and appearance ID. Score proposed names against the [editorial scorecard](../../../docs/speaker-quality-contract.md#editorial-scorecard), and preserve public asset URLs where the migration does not move media.

Use `seo.title` without the author suffix, plus `seo.description` and `seo.subject`, for approved search-specific metadata. Use `detail.introduction` for detail-page copy when the existing premise is part of protected speaking curation. Resolve contextual talk links by `appearanceId`.

Use the same `workKey` for versions of one talk and keep `familyKey` for topic discovery. Use each dated deck to decide what that appearance uniquely teaches and to distinguish the scope, metric and time window of each reported result. Let the version links connect appearances, and use related reading for an article that takes a specific lesson further. Check both details and the speaker filter canonical when reviewing indexability.

Load editorial identity for substantial new prose, or design and SEO skills when the request also changes those surfaces. A content-only update normally needs the speaking gate and the affected route.
