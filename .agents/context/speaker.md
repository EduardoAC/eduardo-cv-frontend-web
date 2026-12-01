# Speaking content

## Source and preservation

- Use an official event page, publisher recording or Eduardo's material for the exact version. An appearance needs a factual title and a topic key. Use `delivered` for a verified appearance and `presentation` for a sourced deck whose event or delivery is unconfirmed. Keep cancelled and rescheduling-pending talks and unaccepted CFPs outside the archive. Treat a date on the cover as the deck date. Retain its precision.
- The same subject can have several appearances. Match a supplied deck to its event before importing, preserve existing appearance and slide IDs, and keep distinct revisions. The intake reports collisions and byte-identical ordered exports already in the source archive. Check a similar earlier deck before adding assets again. Use a short existing topic key for related talks or a descriptive new key for a distinct topic.
- Keep recording absent until a playable publisher URL exists. Record the verified YouTube ID when an episode or talk has a YouTube video so the existing player can load it in place on request. Use `status: "pending"` only with explicit confirmation and a brief provenance note. A talk with slides, a video, both, or neither is valid. Use the existing resource tags and let the sitemap index substantial pages.
- Review the exact public export for private slides, presenter notes, credentials and internal material. The intake cannot assess publication rights. Opt in to each downloadable image or the full PDF only when that use is established. Keep raw inputs, request files and evidence outside public. The intake archives approved masters under content and the build exports the selected media.

## Intake

Run from the repository root. Use the inspection command for PDF page count or the exact naturally sorted PNG/JPEG filenames. PDF inspection and raster export use Poppler's `pdfinfo` and `pdftoppm`. The folder workflow works without Poppler.

```sh
npm run speaker:intake -- inspect "/path/to/export"
npm run speaker:intake -- "/path/to/request.json"
npm run speaker:intake -- "/path/to/request.json" --apply
```

- `appearance` accepts the fields in [the site model](../../lib/speaker/model.ts) except the generated `deck`. Include `title`, `status` and `familyKey` for a new talk. Supply an HTTPS `sourceUrl` when available. An explicit `id` selects an existing appearance for updates. Existing fields are preserved unless supplied. The tool can derive the initial ID, slug and date precision from the source facts. Set a shorter explicit slug if the derived one exceeds 64 characters.
- For slides, add a `deck` object with `source`, `exportStatus: "approved-public"` and ordered `slides`. Paths are relative to the request JSON or absolute. Optional fields are `talkSlug`, `id`, `revision`, `credit` and `downloadPdf`. Use a short talk slug for long titles and a distinct appearance for a different event or deck revision.
- Each slide needs `id`, `title`, `alt` and `caption`. Image-folder entries also need the exact `filename` reported by inspection. PDF entries follow page order. `download: true` enables the slide PNG. The alt text describes what is visible. The caption explains why it matters in the talk. Keep stable, descriptive IDs because they are used in share URLs and analytics.
- The public routes remain `/speaker` and `/speaker/[slug]#slide-[id]`. A build derives numbered WebPs, responsive variants and permitted PNG downloads under `/slides/[talk-date]/` from slide masters stored under `content/speaker/deck-sources/`. Original folder images are copied byte-for-byte. The build checks their ordered filenames and SHA-256 checksums before publishing them. A whole PDF is public only when the request explicitly enables its download. Preserve old paths with permanent redirects when renaming a published asset.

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

The [archive](../../app/speaker/SpeakerArchive.tsx) and [invitation](../../app/speaker/SpeakerContent.tsx) are approved references for spacing, panel colour, and action hierarchy. Their styles come from [Speaker.module.scss](../../app/speaker/Speaker.module.scss) and the [shared editorial mixins](../../styles/utilities/_editorial.scss). When a task targets the introduction or featured area, compare `#archive` and `#speaker-invitation` in both themes, including a selected archive filter. Blog article sharing controls are the reference for viewer utilities.

Use [editorial selections](../../content/speaker/editorial.json) to choose the lead and the order of the featured row. Lead with the clearest example of Eduardo's delivery and a grounded technical outcome. Keep the archive chronological for visitors looking for the latest appearances. Use the opening slide for every deck cover and as the initial viewer slide. Explicit slide links still open their named slide. Use approved artwork for appearances without a deck. Place the featured image on the left on desktop and above the copy on mobile. Smaller previews place full-width artwork above the official title, premise, availability labels and actions. Stack event and date in both previews and archive rows. Preserve the source's date precision and use text-only archive actions. Exclude demonstrations from the landing page, filters and collection metadata while keeping existing detail URLs.

Give the official title and concise premise the full detail column. Follow with the recording and framed slides. Give the recording the primary action when available and style the secondary slides and copy controls alike. Keep deck credit with the slides and [readable slide notes](../../app/speaker/SlideNotes.tsx) with their stable fragments in the static export. Keep the conclusion outside the takeaways panel and related reading at body scale. Exercise slide navigation and the in-page player for supported episodes. Keep publisher links in the same tab. Reuse `SpeakerInvitation` on both surfaces and link to `#speaker-invitation`. Keep `#organisers` for existing links. Preserve Eduardo’s first-person story about learning from the community and giving back at JS Monthly London. Keep the enquiry first and About me secondary. Place the [supplied microphone illustration](../../public/images/speaker/eduardo-speaking-welcome.webp) on the right so it faces the copy. Use [protected section comparisons](../skills/visual-regression/references/protected-sections.md) for regions outside the scope of an approved change.

## Outside-in gate

Run `npm run speaker:check` to build the real static site and check it against the current Git HEAD. Set `SPEAKER_BASE_REF` to the previous reviewed commit if the change is already committed. The existing pull request workflow runs the same suite against the base parent after its build. Browser tests use the existing Playwright Chromium installation. Run `npx playwright install chromium` when it is missing. Use `npm run test:speaker` to recheck the current export without rebuilding.

Changes to historically pinned facts in `tests/fixtures/speaker-inventory.json` should be paired with the source for the correction. Keep the inventory checks for the other records. The Git comparison also checks stable slide numbers, source identity and permanent redirects for published asset URL changes.

The minimum visitor journey is archive → talk → intended slide → usable link or download. CLI integration protects the intake boundary, and export tests check rendered availability, canonical metadata, routes, source files and asset bytes across the catalogue. A small Chromium suite keeps the real pages, viewer and local HTTP responses while simulating only a failed image, denied clipboard, or the analytics boundary. This applies Eduardo’s *Building Confidence at the Boundaries* principle of choosing the user journey first and preserving the real execution path up to the external boundary.
