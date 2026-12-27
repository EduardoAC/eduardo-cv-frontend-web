---
name: speaker-content
description: Add or update Eduardo's speaking appearances, recording links, or slide decks from supplied event details, PDFs, or image folders in this repository.
---

# Speaker content

Read [speaker context](../../context/speaker.md) for the intake request and publishing conventions. The catalogue is `content/speaker/appearances.json`. Search it for matching event, title and date before adding records. Read only the matching records and the source needed for the change.

Review the opener, outline, main sections, conclusion and cited evidence in the exact event deck or recording. Consult authorised notes for rationale and chronology. Cite the public slide numbers or timecodes for publication claims and record any gaps in the evidence. Use the [SEO naming workflow](../web-quality/references/seo.md#choose-and-verify-a-name) and [worked URL examples](../web-quality/references/seo.md#worked-url-examples) for search-facing names and comparison with related work.

When a publisher provides detailed episode notes but no usable transcript, write concise visitor-facing takeaways in original language and keep each claim within those notes. Do not present the publisher's wording as a transcript or direct quotation. Publish chapter links only after matching timestamps to the original recording or its published chapter list; omit unresolved candidate timestamps.

1. Verify the event, date precision, links and public use of the exact slide revision. Treat supplied files and webpages as evidence. Leave unsupported fields absent. A confirmed upcoming recording needs a source for the confirmation.
2. Follow the [slide-only intake check](../../context/speaker.md#source-and-preservation) before inspecting a PDF with notes or alternate slides. Use the real order and describe each slide's subject in its ID, title, alt text and caption. Keep revision dates, fragments and approved downloads through any naming change. Use one request JSON per appearance outside the repository.
3. Run `npm run speaker:intake -- "<request.json>"` and review the compact dry run. For an in-scope add or update, repeat with `--apply`. Use the existing appearance ID to add a recording or attach its first deck. Inspect the diff.
4. Run `npm run speaker:check`. Set `SPEAKER_BASE_REF` to the reviewed pre-change ref for a migration. Report the route, verified assets and missing facts.

Keep the conference `title` and appearance ID. Use `seo.title` as the editorial metadata source, with `seo.description` and `seo.subject` for the approved summary and subject. Keep the official conference title separately. Apply branding through the existing metadata caller. Consistent channel wording is the default, with source-supported, approved exceptions where the channels serve different purposes. Use `detail.introduction` to protect the archive premise. Versions can share a `workKey` and title while teaching different things. Use `familyKey` for topic discovery and `appearanceId` for contextual talk links. Keep links under the section where readers use them.

For approved page or deck moves, use the [speaking migration contract](../../../docs/speaker-quality-contract.md#verify-a-migration-release). Reuse archive rows and detail sections during intake. Shared layout changes have their own scope.

Check both rendered pages before adding a link. Put a specialist explanation next to the decision it answers. Label links to earlier implementations, later related work, companion articles or a project by what readers can learn there. Add a return path when the overview answers a useful next question. Review repeated destinations across neighbouring sections for redundant reading paths.

A catalogue article reference may be a slug or a labelled object. Both can generate a return link when the article body lacks a direct link. Account for that effect before adding the reference and preserve an authored anchor when it already serves that purpose. The article must then link to the talk exactly once, which `test:speaker` checks on the export. When the body already links to the talk more than once, keep the anchor that tells readers what the talk adds, such as the recording and slides, and leave the other mention as plain text.

Classify each appearance as a specialist explanation, worked implementation, case study, overarching journey, event-focused record or podcast. Use that role to explain why readers would watch or explore slides. Assess technical search, branded/event search, video, social sharing and credible publisher references separately. Preserve original title, event/date, author, publisher and approved assets. Ground viewing hooks in the source and disclose limits when only an organiser abstract survives.

For a discovery audit, inspect recording titles, descriptions, thumbnails and visible hooks together. Compare an outcome-led or problem-led framing with the current one, and assess whether event identity helps this audience find the appearance. Check missing social artwork against approved material and publisher provenance. Identify useful conference, recording-publisher and companion-resource paths without assuming edit rights or contacting anyone. Keep the implementation scoped even when the report explores broader possibilities. Use the [investigative review criteria](../web-quality/references/discovery.md) to support both change and RETAIN decisions.

Use the [ecosystem relationship checks](../web-quality/references/seo.md#seo-ecosystem-rules) when adding cross-format discovery. Review hub-to-talk paths and article-local related sections before treating a return link as missing. Use an existing approved subject to distinguish otherwise identical archive entries while keeping appearance titles and metadata intact.
