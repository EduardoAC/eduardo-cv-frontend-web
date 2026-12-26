# Speaking content

## Source and preservation

- Use an official event page, publisher recording or Eduardo's material for the exact version. An appearance needs a factual title and a topic key. Use `delivered` for a verified appearance, `presentation` for a sourced deck whose event or delivery is unconfirmed, and `upcoming` for an accepted talk with an official listing and a confirmed day. An upcoming talk has a format and no slides or recording; change it to `delivered` after the talk, then add them. Keep cancelled and rescheduling-pending talks and unaccepted CFPs outside the archive. Treat a date on the cover as the deck date. Retain its precision.
- Use the official event name as the public byline and match the level of location detail in comparable appearances. Keep venue addresses in the official event listing.
- The same subject can have several appearances. Match a supplied deck to its event before importing, preserve existing appearance and slide IDs, and keep distinct revisions. The intake reports collisions and byte-identical ordered exports already in the source archive. Check a similar earlier deck before adding assets again. Use a short existing topic key for related talks or a descriptive new key for a distinct topic.
- Keep recording absent until a playable publisher URL exists. Record the verified YouTube ID when an episode or talk has a YouTube video so the existing player can load it in place on request. Use `status: "pending"` only with explicit confirmation and a brief provenance note. A talk with slides, a video, both, or neither is valid. Use the existing resource tags and let the sitemap index substantial pages.
- For recordings without a deck, check the publisher’s thumbnail for the exact episode before using a text-led preview. Store suitable artwork as a credited, optimised local `recording.thumbnail` for responsive delivery.
- Review the exact public export for private slides, presenter notes, credentials and internal material. The intake cannot assess publication rights. Opt in to each downloadable image or the full PDF only when that use is established. Keep raw inputs, request files and evidence outside public. The intake archives approved masters under content and the build exports the selected media.
- When a PDF includes notes or alternate slides, reconcile the approved image sequence with the PDF. Account for continuation or alternate pages and record which pages the public deck uses. Use the image-folder intake and keep rehearsal material outside the repository, including any copy supplied under `public/`.

## Intake

Run from the repository root. Use the inspection command for PDF page count or the exact naturally sorted PNG/JPEG filenames. PDF inspection and raster export use Poppler's `pdfinfo` and `pdftoppm`. The folder workflow works without Poppler.

```sh
npm run speaker:intake -- inspect "/path/to/export"
npm run speaker:intake -- "/path/to/request.json"
npm run speaker:intake -- "/path/to/request.json" --apply
```

- `appearance` accepts the fields in [the site model](../../lib/speaker/model.ts) except the generated `deck`. Include `title`, `status` and `familyKey` for a new talk. Supply an HTTPS `sourceUrl` when available. An explicit `id` selects an existing appearance for updates. Existing fields are preserved unless supplied. The tool can derive the initial ID, slug and date precision from the source facts. Set a shorter explicit slug if the derived one exceeds 64 characters.
- For slides, add a `deck` object with `source`, `exportStatus: "approved-public"` and ordered `slides`. Paths are relative to the request JSON or absolute. Optional fields are `talkSlug`, `id`, `revision`, `credit` and `downloadPdf`. Choose a deck slug under the [SEO naming workflow](../skills/web-quality/references/seo.md#choose-and-verify-a-name) and use a distinct appearance for a different event or deck revision.
- Each slide needs `id`, `title`, `alt` and `caption`. Image-folder entries also need the exact `filename` reported by inspection. PDF entries follow page order. `download: true` enables the slide PNG. The alt text describes what is visible. The caption explains why it matters in the talk. Keep stable, descriptive IDs because they are used in share URLs and analytics.
- The public routes remain `/speaker` and `/speaker/[slug]#slide-[id]`. For imported decks, the build writes numbered WebPs, responsive variants and permitted PNGs to `public/slides/[talk-date]/` and serves them from `/slides/[talk-date]/`. Intake copies original folder images byte-for-byte into `content/speaker/deck-sources/`. The build checks their ordered filenames and SHA-256 checksums before generating the public versions. A whole PDF is public only when the request explicitly enables its download. Preserve old paths with permanent redirects when renaming a published asset.
- Preserve published talk slugs during routine intake. For an approved URL migration, keep the appearance ID, dry-run the migration planner and record the old route and deck slugs in `content/speaker/url-migrations.json`. Check the generated Cloudflare rules against the previous export, including both route variants, responsive previews and approved downloads.

This example imports a single public image. Use one entry per source slide and replace the example details with verified facts.

```json
{
  "appearance": {
    "title": "Testing the release journey",
    "status": "presentation",
    "familyKey": "outside-in-testing",
    "date": "2027-01"
  },
  "deck": {
    "source": "./approved-slides",
    "exportStatus": "approved-public",
    "talkSlug": "testing-the-release-journey",
    "slides": [
      {
        "filename": "slide-1.png",
        "id": "opening",
        "title": "The release journey",
        "alt": "Diagram from pull request to production",
        "caption": "The diagram identifies the handoffs that need coverage."
      }
    ]
  }
}
```

For a later recording, use only `appearance.id` and `appearance.recording` with the verified publisher URL. The dry run lists changed fields and their values so you can catch a mistaken link or date.

## Visual references

The [archive](../../app/speaker/SpeakerArchive.tsx) and [invitation](../../app/speaker/SpeakerContent.tsx) are approved references for spacing, panel colour and action hierarchy. Their [styles](../../app/speaker/Speaker.module.scss) use the shared editorial mixins. Use [scoped baseline comparisons](../skills/visual-regression/references/protected-sections.md) for regions outside the requested change. Blog article sharing controls are the reference for viewer utilities.

- **Discovery.** Choose the lead in [editorial selections](../../content/speaker/editorial.json) using Eduardo’s delivery and a grounded technical outcome. Show up to three other dated video appearances by newest event date and include video podcasts. Use the opening slide as the cover and initial slide, and open named slides when directly linked. Use approved artwork without a deck and keep a clear watch action if no artwork exists. On desktop the lead image sits left of the copy. On mobile and in smaller cards it sits above the copy. Keep the archive chronological and give every appearance the same compact, text-only row with the event, date, format, official title and plain resource links. Stack event and date and preserve date precision. Keep demonstrations out of discovery and preserve their public detail URLs.

- **Detail.** Give the title and premise the full detail column. Follow with the recording, framed slides, takeaways, conclusion and related reading. Use a primary recording action when available and match the secondary slides and copy controls. Keep deck credit with the slides and [slide notes](../../app/speaker/SlideNotes.tsx) in the static export. Keep the conclusion outside the takeaways panel and related links at body scale. Preserve the in-page player, slide navigation and same-tab publisher links.
- **Invitation.** Reuse `SpeakerInvitation` on both routes with Eduardo’s approved community story and enquiry action. Link to `#speaker-invitation` and retain `#organisers`. Keep the title bold at heading scale. Fill the copy column, align the [illustration](../../public/images/speaker/eduardo-speaking-welcome.webp) to the right and leave space above the actions.

## Outside-in gate

Run `npm run speaker:check` to build the real static site and check it against the current Git HEAD. Set `SPEAKER_BASE_REF` to the previous reviewed commit if the change is already committed. The existing pull request workflow runs the same suite against the base parent after its build. Browser tests use the existing Playwright Chromium installation. Run `npx playwright install chromium` when it is missing. Use `npm run test:speaker` to recheck the current export without rebuilding.

Pair changes to pinned facts in `tests/fixtures/speaker-inventory.json` with their source. The Git comparison checks existing recording artwork, stable slide numbers, source identity and redirects for published slide asset URLs. The browser suite checks responsive posters on representative recording pages.

The minimum visitor journey is archive → talk → intended slide → usable link or download. CLI integration protects the intake boundary, and export tests check rendered availability, canonical metadata, routes, source files and asset bytes across the catalogue. A small Chromium suite keeps the real pages, viewer and local HTTP responses while simulating only a failed image, denied clipboard, or the analytics boundary. This applies Eduardo’s *Building Confidence at the Boundaries* principle of choosing the user journey first and preserving the real execution path up to the external boundary.
