import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { chromium, expect } from '@playwright/test';
import { assertSameSection, screenshotSection } from './lib/visual-section.mjs';

const dist = fileURLToPath(new URL('../dist', import.meta.url));
const catalogue = JSON.parse(await readFile(new URL('../content/speaker/appearances.json', import.meta.url)));
const speakingCatalogue = catalogue.filter(({ format }) => format !== 'demonstration');
const editorial = JSON.parse(await readFile(new URL('../content/speaker/editorial.json', import.meta.url)));
const imageManifest = JSON.parse(await readFile(new URL('../generated/site-image-manifest.json', import.meta.url)));
const talk = catalogue.find(({ id }) => id === 'jsmonthly-london-july-2026');
const awsTalk = catalogue.find(({ id }) => id === 'aws-ug-uk-2026');
const route = '/speaker/' + talk.slug;
const [opening, next] = talk.deck.slides;
const invitationName = 'Invite me to speak';
const enquiryName = "Let's talk about your event";
const invitationImage = '/images/speaker/eduardo-speaking-welcome.webp';
const screenshotDir = process.env.SPEAKER_SCREENSHOT_DIR;
const baselineDir = process.env.SPEAKER_BASELINE_DIR;
const regionSelection = process.env.SPEAKER_PROTECTED_REGIONS;
const knownRegions = ['archive', 'invitation'];
const protectedRegions = regionSelection === undefined ? knownRegions : regionSelection.split(',').map((region) => region.trim());
assert(protectedRegions.every((region) => knownRegions.includes(region)), 'SPEAKER_PROTECTED_REGIONS accepts archive and invitation');
assert(regionSelection === undefined || baselineDir, 'SPEAKER_PROTECTED_REGIONS requires SPEAKER_BASELINE_DIR');
if (screenshotDir && baselineDir) {
  await mkdir(screenshotDir, { recursive: true });
  assert.notEqual(await realpath(screenshotDir), await realpath(baselineDir), 'Candidate screenshots must use a separate directory from the approved baseline');
}
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'application/javascript',
  '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml',
  '.pdf': 'application/pdf',
};

async function preview(t) {
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
      const file = path.join(dist, pathname === '/' ? '/index.html' : pathname + (path.extname(pathname) ? '' : '.html'));
      if (!file.startsWith(dist + path.sep)) return res.writeHead(404).end();
      const content = await readFile(file);
      res.setHeader('Content-Type', mime[path.extname(file)] ?? 'application/octet-stream');
      res.end(content);
    } catch (error) {
      res.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
    }
  });
  await new Promise((resolve, reject) => server.listen(0, '127.0.0.1', resolve).once('error', reject));
  t.after(() => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  return 'http://127.0.0.1:' + server.address().port;
}

const appearanceStyles = (element) => element.evaluate((node) => {
  const { backgroundColor, borderColor, borderRadius, color } = getComputedStyle(node);
  return { backgroundColor, borderColor, borderRadius, color };
});

async function expectResponsivePreview(image, source) {
  const { variants } = imageManifest[source];
  await expect(image).toHaveAttribute('src', variants.at(-1).src);
  if (variants.length > 1) {
    const srcset = (await image.getAttribute('srcset'))?.split(', ').map((candidate) => candidate.split(' ')[0]) ?? [];
    assert(variants.slice(0, -1).some(({ src }) => srcset.includes(src)), 'The browser can request a smaller artwork variant');
  }
}

async function expectInvitationLayout(invite, stacked) {
  const heading = invite.getByRole('heading');
  const copy = invite.getByText(/attending every talk I can/);
  const enquiry = invite.getByRole('link', { name: enquiryName });
  const illustration = invite.locator('img');
  await expect(invite).toHaveAttribute('id', 'speaker-invitation');
  await expect(heading).toHaveAttribute('id', 'speaker-invitation-title');
  await expect(heading).toHaveCSS('font-weight', '700');
  const [headingSize, copySize] = await Promise.all([heading, copy].map((element) =>
    element.evaluate((node) => parseFloat(getComputedStyle(node).fontSize))));
  assert(headingSize > copySize, 'The invitation title stays larger than the body copy');
  await expect(enquiry).toHaveCSS('min-height', '44px');
  await expectResponsivePreview(illustration, invitationImage);
  await expect(illustration).toHaveAttribute('alt', '');
  await expect(illustration).toHaveAttribute('loading', 'lazy');
  const [headingBox, copyBox, action, avatar] = await Promise.all(
    [heading, copy, enquiry, illustration].map((element) => element.boundingBox()),
  );
  assert(action.y - copyBox.y - copyBox.height >= 16, 'The enquiry has breathing room below the copy');
  const { right, gap } = await invite.evaluate((card) => {
    const { paddingRight, borderRightWidth, columnGap } = getComputedStyle(card);
    return {
      right: card.getBoundingClientRect().right - parseFloat(paddingRight) - parseFloat(borderRightWidth),
      gap: parseFloat(columnGap),
    };
  });
  assert(Math.abs(avatar.x + avatar.width - right) < 1, 'The portrait sits at the right edge of the card content');
  const adjacent = stacked ? headingBox : copyBox;
  assert(Math.abs(avatar.x - adjacent.x - adjacent.width - gap) < 1, 'The left column uses all available space');
}

async function capture(page, name) {
  if (!screenshotDir) return;
  await mkdir(screenshotDir, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(screenshotDir, name + '.png'), animations: 'disabled' });
}

async function captureProtected(section, region, state) {
  const compare = baselineDir && protectedRegions.includes(region);
  if (!screenshotDir && !compare) return;
  const filename = `protected-${region}-${state}.png`;
  const screenshot = await screenshotSection(section);
  if (screenshotDir) {
    await mkdir(screenshotDir, { recursive: true });
    await writeFile(path.join(screenshotDir, filename), screenshot);
  }
  if (compare) await assertSameSection(screenshot, await readFile(path.join(baselineDir, filename)), filename);
}

test('the archive keeps its hierarchy, chronology and shareable discovery in both themes', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const expectedOrder = speakingCatalogue.toSorted((a, b) => (b.date ?? '').localeCompare(a.date ?? '')).map(({ id }) => id);
  for (const site of [
    { theme: 'light', viewport: { width: 1440, height: 1000 } },
    { theme: 'dark', viewport: { width: 1440, height: 1000 } },
    { theme: 'light', viewport: { width: 768, height: 1024 }, hasTouch: true },
    { theme: 'dark', viewport: { width: 768, height: 1024 }, hasTouch: true },
    { theme: 'light', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    { theme: 'dark', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    { theme: 'light', viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true },
    { theme: 'dark', viewport: { width: 320, height: 740 }, isMobile: true, hasTouch: true },
  ]) {
    const context = await browser.newContext({
      viewport: site.viewport, isMobile: site.isMobile, hasTouch: site.hasTouch,
      colorScheme: site.theme, reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    await context.addInitScript((theme) => localStorage.setItem('eduardoac-theme-preference', theme), site.theme);
    await context.route('**/*', (request) => new URL(request.request().url()).origin === origin ? request.continue() : request.abort());
    const page = await context.newPage();
    await page.goto(origin + '/speaker');
    await expect(page.locator('html')).toHaveAttribute('data-theme', site.theme);
    await expect(page.getByRole('heading', { level: 1, name: 'Speaking' })).toBeVisible();
    await expect(page.locator('main a[href="/speaker/sharon-hack-the-visual-2015"]')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'For organisers' })).toBeVisible();
    const archive = page.getByRole('region', { name: 'Talk archive' });
    await expect(archive.locator('img')).toHaveCount(0);
    assert.deepEqual(await archive.locator('[data-appearance-id]').evaluateAll((rows) => rows.map((row) => row.dataset.appearanceId)), expectedOrder);
    const aws = archive.locator(`[data-appearance-id="${expectedOrder[0]}"]`);
    const date = aws.locator('time');
    const [eventBox, dateBox] = await Promise.all([date.locator('xpath=preceding-sibling::span').boundingBox(), date.boundingBox()]);
    assert(dateBox.y >= eventBox.y + eventBox.height && Math.abs(dateBox.x - eventBox.x) < 1, 'Archive dates have their own aligned line');
    assert.equal(await date.evaluate((node) => getComputedStyle(node, '::before').content), 'none');
    await expect(archive.getByRole('link', { name: /View recording|View slides|Find episode/ }).first()).not.toContainText('→');
    await expect(archive.locator('time').filter({ hasText: /Published|Deck dated/ })).toHaveCount(0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), site.viewport.width);
    const suffix = `${site.viewport.width}-${site.theme}`;
    await capture(page, `landing-${suffix}`);
    await captureProtected(archive, 'archive', suffix);
    const invite = page.getByRole('region', { name: invitationName });
    await expectInvitationLayout(invite, site.isMobile);
    const about = invite.getByRole('link', { name: 'About me', exact: true });
    await expect(about).toHaveAttribute('href', '/about');
    await expect(about).toHaveCSS('text-decoration-line', 'underline');
    await expect(invite.getByText(/Since moving to the UK in 2014/)).toBeVisible();
    await expect(invite.getByText(/In 2024.*JS Monthly London/)).toBeVisible();
    const landingInvitation = await invite.innerText();
    await captureProtected(invite, 'invitation', suffix);
    await page.locator('main header a[href="#archive"]').click();
    await expect(page).toHaveURL(/#archive$/);
    await expect(archive.getByRole('heading', { name: 'Talk archive' })).toBeInViewport();

    const topic = archive.getByLabel('Topic', { exact: true });
    await expect(topic).toBeEnabled();
    if (site.isMobile) {
      const { x, width } = await archive.boundingBox();
      for (const control of [topic, archive.getByLabel('Format', { exact: true })]) {
        const field = await control.boundingBox();
        assert(Math.abs(field.x - x) < 1 && Math.abs(field.width - width) < 1, 'Mobile dropdowns fill the archive width');
      }
      assert(Math.abs((await archive.getByRole('button', { name: 'Clear filters' }).boundingBox()).x - x) < 1);
    }
    await topic.selectOption('api-contracts');
    await expect(archive.getByRole('status')).toHaveText('3 appearances');
    await expect(page).toHaveURL(/topic=api-contracts/);
    await captureProtected(archive, 'archive', `filtered-${suffix}`);
    await page.reload();
    await expect(topic).toHaveValue('api-contracts');
    await expect(archive.locator('[data-appearance-id]')).toHaveCount(3);
    await archive.getByLabel('Format', { exact: true }).selectOption('podcast');
    await expect(archive.getByRole('status')).toHaveText('No appearances match both filters.');
    await page.goBack();
    await expect(archive.locator('[data-appearance-id]')).toHaveCount(3);
    await archive.getByRole('button', { name: 'Clear filters' }).click();
    await archive.getByLabel('Format', { exact: true }).selectOption('podcast');
    await expect(archive.locator('[data-appearance-id]')).toHaveCount(2);

    const blog = await context.newPage();
    await blog.goto(origin + '/blog/testing-payment-flows-with-outside-in-testing-part-2');
    if (screenshotDir) {
      await page.goto(origin + '/speaker/testing-payment-flows-with-outside-in-integration-testing');
      await capture(page, `detail-${suffix}`);
      await page.goto(origin + '/speaker/' + awsTalk.slug);
      await capture(page, `detail-aws-${suffix}`);
      await page.locator('#talk-background').evaluate((heading) => heading.scrollIntoView());
      await capture(page, `takeaways-${suffix}`);
      const invitation = page.getByRole('region', { name: invitationName });
      await invitation.evaluate((card) => card.scrollIntoView({ block: 'center' }));
      await expect.poll(() => invitation.locator('img').evaluate(
        (image) => image.complete && image.naturalWidth > 0,
      )).toBe(true);
      await capture(page, `detail-invitation-${suffix}`);
    }
    await page.goto(origin + route + '#slides');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), site.viewport.width);
    await expect(page.getByRole('button', { name: 'Read slide notes' })).toBeVisible();
    const detailInvitation = page.getByRole('region', { name: invitationName });
    await expectInvitationLayout(detailInvitation, site.isMobile);
    await expect(detailInvitation).toHaveText(landingInvitation, { useInnerText: true });
    await capture(page, `viewer-${site.viewport.width}-${site.theme}`);
    assert.deepEqual(
      await appearanceStyles(page.getByRole('button', { name: 'Copy slide link' })),
      await appearanceStyles(blog.getByRole('button', { name: 'Copy link', exact: true })),
    );
    await context.close();
  }
});

test('the editorial lead and latest recorded talks retain accessible previews', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const featured = catalogue.find(({ id }) => id === editorial.featured);
  const latestRecordings = speakingCatalogue.filter(({ id, date, recording }) =>
    id !== featured.id && date && recording?.status === 'available',
  ).toSorted((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const expectedCover = (item) => item.deck?.slides[0].preview ?? item.cover ?? item.recording?.thumbnail;
  const expectedLabels = (item) => [
    ...(item.recording?.status === 'available' ? ['Video available'] : []),
    ...(item.deck ? ['Slides available'] : []),
    ...(item.recording?.status === 'pending' ? ['Recording coming soon'] : []),
  ];
  for (const width of [320, 390, 1440]) {
    const mobile = width < 768;
    const context = await browser.newContext({
      viewport: { width, height: mobile ? 844 : 1000 }, isMobile: mobile, hasTouch: mobile,
      javaScriptEnabled: false, reducedMotion: 'reduce', serviceWorkers: 'block',
    });
    await context.route('**/*', (request) => new URL(request.request().url()).origin === origin ? request.continue() : request.abort());
    const page = await context.newPage();
    await page.goto(origin + '/speaker');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/speaker$/);
    const intro = page.locator('main header');
    await expect(intro.getByText('Eduardo Aparicio Cardenes', { exact: true })).toBeVisible();
    await expect(intro.locator('a[href="#archive"]')).toBeVisible();
    await expect(intro.locator('a[href="#speaker-invitation"]')).toBeVisible();

    const feature = page.getByRole('region', { name: featured.title, exact: true });
    const detailPath = `/speaker/${featured.slug}`;
    await expect(feature.getByRole('link', { name: featured.title, exact: true })).toHaveAttribute('href', detailPath);
    const title = feature.getByRole('heading', { name: featured.title });
    const cover = expectedCover(featured);
    if (cover) {
      const art = feature.getByRole('img', { name: cover.alt });
      await expectResponsivePreview(art, cover.src);
      await art.scrollIntoViewIfNeeded();
      // Scrolling moves in whole pixels, so a fractional layout can leave the image a sub-pixel short
      // of the viewport edge; 0.99 still requires the whole preview to be seen.
      await expect(art).toBeInViewport({ ratio: 0.99 });
      await expect.poll(() => art.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
      const [imageBox, titleBox, featureBox] = await Promise.all([art.boundingBox(), title.boundingBox(), feature.boundingBox()]);
      if (mobile) {
        assert(imageBox.y < titleBox.y && imageBox.width >= featureBox.width - 2, 'Mobile feature leads with full-width artwork');
      } else {
        assert(imageBox.x + imageBox.width <= titleBox.x, 'Desktop feature places artwork to the left of the title');
      }
    }
    const destinations = [];
    if (featured.recording?.status === 'available') destinations.push([featured.format === 'podcast' ? 'Find episode' : 'View recording', '#recording']);
    if (featured.deck) destinations.push(['View slides', '#slides']);
    if (!destinations.length) destinations.push(['View talk details', '']);
    for (const [label, fragment] of destinations) {
      const link = feature.getByRole('link', { name: label, exact: true });
      await expect(link).toHaveAttribute('href', detailPath + fragment);
      await expect(link).toHaveCSS('min-height', '44px');
      await expect(link).toHaveCSS('white-space', 'nowrap');
    }
    await expect(feature.getByRole('list', { name: 'Available resources' }).getByRole('listitem'))
      .toHaveText(expectedLabels(featured));
    await expect(page.locator('iframe, main a[target="_blank"]')).toHaveCount(0);

    const collection = page.getByRole('region', { name: 'Latest recorded talks' });
    await expect(collection.getByRole('heading', { level: 3 })).toHaveText(latestRecordings.map(({ title }) => title));
    for (const item of latestRecordings) {
      const card = collection.getByRole('article').filter({ has: page.getByRole('heading', { name: item.title, exact: true }) });
      if (item.premise) await expect(card.getByText(item.premise, { exact: true })).toBeVisible();
      const artwork = expectedCover(item);
      const actionName = item.format === 'podcast' ? 'Watch episode' : 'Watch recording';
      const watchHref = `/speaker/${item.slug}#recording`;
      if (artwork) {
        const media = card.getByRole('img', { name: artwork.alt });
        await expectResponsivePreview(media, artwork.src);
        await expect(media).toHaveAttribute('loading', 'lazy');
        await expect(card.getByRole('link', { name: `${actionName}: ${item.title}` })).toHaveAttribute('href', watchHref);
        await media.scrollIntoViewIfNeeded();
        await expect.poll(() => media.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
        const [mediaBox, headingBox] = await Promise.all([media.boundingBox(), card.getByRole('heading').boundingBox()]);
        assert(mediaBox.y + mediaBox.height <= headingBox.y, 'Recording artwork appears above its title');
      } else {
        await expect(card.locator('img')).toHaveCount(0);
      }
      const availability = card.getByRole('list', { name: 'Available resources' });
      await expect(availability.getByRole('listitem')).toHaveText(expectedLabels(item));
      const action = card.getByRole('link', { name: actionName, exact: true });
      await expect(action).toHaveAttribute('href', watchHref);
      await expect(action).toHaveCSS('min-height', '44px');
      await expect(action).toHaveCSS('white-space', 'nowrap');
      if (!artwork) {
        const [availabilityBox, actionBox] = await Promise.all([availability.boundingBox(), action.boundingBox()]);
        assert(actionBox.y - (availabilityBox.y + availabilityBox.height) < 16, 'A recording without artwork keeps its watch action beside the availability label');
      }
    }
    const [label, fragment] = destinations.at(-1);
    await feature.getByRole('link', { name: label, exact: true }).click();
    await expect(page).toHaveURL(origin + detailPath + fragment);
    if (featured.deck) await expect(page.locator('#slides [data-slide-id]')).toHaveAttribute('data-slide-id', featured.deck.slides[0].id);
    await context.close();
  }
});

test('talk pages put media first and embed podcast videos on request', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  await context.route('**/*', (r) => {
    const url = new URL(r.request().url());
    if (url.hostname === 'www.youtube-nocookie.com') return r.fulfill({ contentType: 'text/html', body: '<title>Video fixture</title>' });
    return url.origin === origin ? r.continue() : r.abort();
  });
  const page = await context.newPage();
  const playerRequests = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (/(^|\.)(youtube(?:-nocookie)?\.com|youtu\.be|ytimg\.com|googlevideo\.com)$/i.test(url.hostname)) {
      playerRequests.push(url.href);
    }
  });
  for (const id of ['aws-ug-uk-2026', 'building-payment-confidence-2026-02-26', 'cityjs-london-2026', 'halfstack-vienna-2026',
    'react-native-london-may-2025', 'halfstack-london-2025', 'cityjs-jsmonthly-april-2025', 'mentorship-at-scale', 'can-ai-take-this']) {
    const item = catalogue.find((candidate) => candidate.id === id);
    const { slug } = item;
    const priorPlayerRequests = playerRequests.length;
    await page.goto(origin + '/speaker/' + slug);
    const order = ['talk-title', ...(item.recording ? ['recording'] : []), ...(item.deck ? ['slides'] : []),
      'talk-background', ...(item.detail.playbook ? ['talk-playbook'] : []), ...(item.detail.takeaways?.length ? ['talk-takeaways'] : []),
      ...(item.detail.conclusion ? ['talk-conclusion'] : []),
      ...(item.detail.relatedArticles ? ['talk-reading'] : [])];
    const actualOrder = await page.locator('main [id]').evaluateAll((nodes, ids) => nodes.map((node) => node.id).filter((id) => ids.includes(id)), order);
    assert.deepEqual(actualOrder, order);
    await expect(page.getByRole('heading', { level: 1, name: item.title })).toBeVisible();
    const layout = await page.locator('#talk-title').evaluate((title) => ({
      header: title.parentElement.clientWidth,
      title: title.getBoundingClientRect().width,
      height: title.getBoundingClientRect().height,
      premise: title.nextElementSibling.getBoundingClientRect().width,
    }));
    assert(Math.abs(layout.header - layout.title) < 1 && Math.abs(layout.header - layout.premise) < 1);
    assert(layout.height < 145, 'The official title leaves room for the media');
    const rhythm = await page.locator('main > div').evaluate((frame) => {
      const expected = parseFloat(getComputedStyle(frame).rowGap);
      const sections = [...frame.children].map((child) => child.getBoundingClientRect());
      return sections.slice(1).every((child, i) => Math.abs(child.top - sections[i].bottom - expected) < 1);
    });
    assert(rhythm, 'Major detail sections use a consistent gap');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    await expect(page.locator('main a[target="_blank"]')).toHaveCount(0);
    if (item.deck) {
      await expect(page.locator('#slides [data-slide-id]')).toHaveAttribute('data-slide-id', item.deck.slides[0].id);
      await expect(page.locator('#slides #slide-notes')).toContainText('Read the slide deck as text');
      const stage = page.locator('#slides figure img').locator('..');
      await expect(stage).toHaveCSS('border-top-width', '1px');
      await expect(stage).toHaveCSS('overflow', 'hidden');
      await expect(page.locator('#slides').getByText(item.deck.credit, { exact: true })).toBeVisible();
    }
    if (item.deck && item.recording) {
      await expectResponsivePreview(page.locator('#recording img'), item.deck.slides[0].preview.src);
      await expect(page.locator('#recording')).not.toContainText(item.deck.credit);
      const header = page.locator('main header');
      const recording = header.getByRole('link', { name: 'View recording' });
      const slides = header.getByRole('link', { name: 'View slides' });
      const copy = header.getByRole('button', { name: 'Copy talk link' });
      await expect(header.locator('a[href="#recording"], a[href="#slides"], button').filter({ hasText: /View recording|View slides|Copy talk link/ }))
        .toHaveText(['View recording', 'View slides', 'Copy talk link']);
      await expect(copy).toHaveCSS('min-height', '44px');
      assert.deepEqual(await appearanceStyles(copy), await appearanceStyles(slides));
      assert.notEqual((await appearanceStyles(recording)).backgroundColor, (await appearanceStyles(copy)).backgroundColor);
    }
    if (item.detail.conclusion) {
      const takeaways = page.getByRole('region', { name: 'Key takeaways' });
      await expect(takeaways.getByRole('heading', { name: 'Conclusion' })).toHaveCount(0);
      await expect(page.getByRole('region', { name: 'Conclusion' })).toBeVisible();
    }
    if (item.detail.takeaways?.length) {
      const takeaways = page.getByRole('region', { name: item.detail.takeawaysTitle ?? 'Key takeaways' });
      const size = await takeaways.evaluate((el) => getComputedStyle(el).fontSize);
      await expect(takeaways.getByRole('listitem').first()).toHaveCSS('font-size', size);
    }
    if (item.detail.relatedArticles?.length) {
      const reading = page.getByRole('region', { name: 'Related reading' });
      const size = await reading.evaluate((el) => getComputedStyle(el).fontSize);
      await expect(reading.getByRole('link').first()).toHaveCSS('font-size', size);
    }
    assert.equal(playerRequests.length, priorPlayerRequests, `${id} should keep the initial player idle`);
    if (item.format === 'podcast') {
      const episode = page.getByRole('region', { name: 'Episode' });
      await expect(episode.getByRole('link', { name: /watch on the publisher/i })).toHaveAttribute('href', item.recording.watchUrl);
      const cover = item.deck?.slides[0].preview ?? item.cover ?? item.recording.thumbnail;
      if (cover) await expectResponsivePreview(episode.getByRole('img', { name: cover.alt }), cover.src);
      await expect(episode.locator('iframe')).toHaveCount(0);
      await capture(page, `podcast-${slug}`);
      const stage = episode.locator('figure > div');
      const before = await stage.boundingBox();
      const playerUrl = `https://www.youtube-nocookie.com/embed/${item.recording.youtubeId}`;
      await Promise.all([
        page.waitForRequest(playerUrl),
        episode.getByRole('button', { name: 'Load YouTube player' }).click(),
      ]);
      await expect(episode.locator('iframe')).toHaveAttribute('src', playerUrl);
      const after = await stage.boundingBox();
      assert.equal(after.width, before.width);
      assert.equal(after.height, before.height);
      assert.equal(context.pages().length, 1);
      await expect(page).toHaveURL(origin + '/speaker/' + slug);
    }
  }
  await context.close();
});

test('the CityJS archive entry leads to the April slides and the September appearance', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await context.route('**/*', (request) => new URL(request.request().url()).origin === origin ? request.continue() : request.abort());
  const page = await context.newPage();
  const cityjs = catalogue.find(({ id }) => id === 'cityjs-london-2026');
  const cityjsPath = `/speaker/${cityjs.slug}`;
  await page.goto(origin + '/speaker?topic=payment-performance#archive');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/speaker$/);
  await expect(page.getByLabel('Topic', { exact: true })).toHaveValue('payment-performance');

  const row = page.locator(`#archive [data-appearance-id="${cityjs.id}"]`);
  await expect(row.getByText('CityJS London', { exact: true })).toBeVisible();
  const title = row.getByRole('heading', { level: 4, name: cityjs.title });
  await expect(title.getByRole('link')).toHaveAttribute('href', cityjsPath);
  await expect(row.locator('time')).toHaveAttribute('datetime', cityjs.date);
  await expect(row.getByRole('link', { name: 'View recording' })).toHaveAttribute('href', cityjsPath + '#recording');
  await row.getByRole('link', { name: 'View slides' }).click();
  await expect(page).toHaveURL(origin + cityjsPath + '#slides');
  await expect(page.locator('main header').getByText('CityJS London', { exact: true })).toBeVisible();
  await expect(page.locator('#recording iframe')).toHaveCount(0);
  await expect(page.locator('#slides [data-slide-id]')).toHaveAttribute('data-slide-id', cityjs.deck.slides[0].id);
  const versions = page.getByRole('region', { name: 'Other versions of this talk' });
  await versions.getByRole('link', { name: 'React Alicante' }).click();
  await expect(page).toHaveURL(origin + '/speaker/' + catalogue.find(({ id }) => id === 'react-alicante-2026').slug);
  await expect(versions.getByRole('link', { name: 'CityJS London' })).toHaveAttribute('href', cityjsPath);
});

test('archive → slides → keyboard → share or download through the production export', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  await context.route('**/*', (request) => new URL(request.request().url()).origin === origin ? request.continue() : request.abort());
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new DOMException('Clipboard denied', 'NotAllowedError')) },
    });
  });
  const page = await context.newPage();
  await page.goto(origin + '/speaker');
  const item = page.locator(`#archive [data-appearance-id="${talk.id}"]`);
  const requests = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith('/slides/')) requests.push(url.pathname);
  });
  await item.getByRole('link', { name: 'View slides' }).click();
  await expect(page).toHaveURL(origin + route + '#slides');
  const gallery = page.locator('#slides');
  const stage = gallery.locator('figure');
  await expect(stage.getByRole('heading', { name: opening.title, exact: true })).toBeVisible();
  await expect.poll(() => requests.length).toBeGreaterThan(0);
  assert.deepEqual([...new Set(requests)], [opening.preview.src]);
  await expect(page.getByRole('link', { name: 'Watch recording' })).toHaveCount(0);
  const advance = gallery.getByRole('button', { name: 'Next' });
  await advance.focus();
  await page.keyboard.press('ArrowRight');
  await expect(stage.getByRole('heading', { name: next.title, exact: true })).toBeVisible();
  await expect(advance).toBeFocused();
  await expect(page).toHaveURL(new RegExp('#slide-' + next.id + '$'));

  const expand = stage.getByRole('button', { name: 'Expand' });
  await expand.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Actual size' }).click();
  await expect(dialog.getByRole('button', { name: 'Actual size' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(expand).toBeFocused();

  const copy = stage.getByRole('button', { name: 'Copy slide link' });
  await copy.focus();
  await page.keyboard.press('Enter');
  const expectedFragment = '#slide-' + next.id;
  await expect(stage.getByRole('textbox', { name: 'slide link' })).toHaveValue(new RegExp(route + expectedFragment + '$'));
  const downloadLink = stage.getByRole('link', { name: /Download slide/ });
  await downloadLink.scrollIntoViewIfNeeded();
  await downloadLink.focus();
  await expect(downloadLink).toBeFocused();
  const [download] = await Promise.all([page.waitForEvent('download'), downloadLink.press('Enter')]);
  assert.equal(download.suggestedFilename(), path.basename(next.download.src));
  const bytes = await readFile(await download.path());
  assert.equal(bytes.byteLength, next.download.bytes);
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');

  await page.goto(origin + route + expectedFragment);
  await page.reload();
  await expect(stage.getByRole('heading', { name: next.title, exact: true })).toBeVisible();
  const readNotes = stage.getByRole('button', { name: 'Read slide notes' });
  await readNotes.click();
  await expect(page.locator(expectedFragment)).toBeVisible();
  await expect(page.locator(expectedFragment)).toBeFocused();
  await context.close();
});

test('touch navigation recovers from a missing image and keeps download and analytics semantics', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({
    viewport: { width: 375, height: 850 }, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  });
  await context.route('**/*', (request) => {
    const url = new URL(request.request().url());
    if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js') {
      return request.fulfill({ contentType: 'application/javascript', body: 'window.dataLayer = window.dataLayer || [];' });
    }
    if (url.origin !== origin) return request.abort();
    if (url.pathname.replace(/-768w\.webp$/, '.webp') === next.preview.src) return request.fulfill({ status: 404 });
    return request.continue();
  });
  await context.addInitScript(() => localStorage.setItem('eduardoac-analytics-preference', 'allow'));
  const page = await context.newPage();
  await page.goto(origin + route + '#slide-unknown');
  const gallery = page.locator('#slides');
  const figure = gallery.locator('figure');
  await expect(figure.getByRole('heading', { name: opening.title, exact: true })).toBeVisible();
  await page.waitForFunction(() => window.analyticsTagReady === true);
  await gallery.getByRole('button', { name: 'Next' }).tap();
  await expect(figure.getByText('Slide preview unavailable.', { exact: true })).toBeVisible();
  await expect(figure.getByText(next.preview.alt, { exact: true })).toBeVisible();
  const control = figure.getByRole('link', { name: /Download slide/ });
  const [download] = await Promise.all([page.waitForEvent('download'), control.tap()]);
  assert.equal(download.suggestedFilename(), path.basename(next.download.src));
  const clicks = await page.evaluate(() => (window.dataLayer ?? [])
    .filter((entry) => entry[0] === 'event' && entry[1] === 'asset_download_click')
    .map((entry) => ({ slide: entry[2].slide_id, format: entry[2].file_format })));
  assert.deepEqual(clicks, [{ slide: next.id, format: 'png' }]);
  await context.close();
});

test('organisers can open the mobile navigation and retry an actual speaking enquiry', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: 'dark', serviceWorkers: 'block',
  });
  const sent = [];
  const enquiry = {
    kind: 'contact', name: 'Audit Visitor', email: 'audit@example.test',
    message: 'A local test of the speaking form.', topic: 'speaking', website: '',
  };
  await context.route('**/*', async (r) => {
    const request = r.request();
    const url = new URL(request.url());
    if (url.origin === origin) return r.continue();
    if (request.method() !== 'POST' || request.resourceType() !== 'fetch' ||
        request.headers()['content-type'] !== 'application/json') return r.abort();
    const body = request.postDataJSON();
    if (body?.kind !== enquiry.kind) return r.abort();
    sent.push({ url: url.href, body });
    return r.fulfill({
      status: 200,
      json: sent.length === 1 ? { success: true } : { success: true, contactAccepted: true },
      headers: { 'Access-Control-Allow-Origin': origin },
    });
  });
  const page = await context.newPage();
  await page.goto(origin + '/');
  const toggle = page.getByRole('button', { name: 'Open navigation' });
  await toggle.click();
  const dialog = page.getByRole('dialog', { name: 'Site navigation' });
  await expect(dialog.getByRole('button', { name: 'Close navigation' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await toggle.click();
  await dialog.getByRole('link', { name: 'Speaking' }).click();
  await expect(page).toHaveURL(origin + '/speaker');
  await expect(dialog).toBeHidden();
  await page.getByRole('link', { name: 'For organisers' }).click();
  await expect(page).toHaveURL(origin + '/speaker#speaker-invitation');
  const invitation = page.getByRole('region', { name: invitationName });
  await expect(invitation.getByRole('link', { name: 'About me' })).toBeVisible();
  await invitation.getByRole('link', { name: enquiryName }).click();
  const form = page.getByRole('form', { name: 'Speaking enquiry' });
  await expect(form).toBeVisible();
  await form.getByLabel('Name').fill(enquiry.name);
  await form.getByLabel('Email').fill(enquiry.email);
  await form.getByLabel('Message').fill(enquiry.message);
  const send = form.getByRole('button', { name: 'Send message' });
  await send.click();
  await expect(page.locator('#contact-form').getByRole('alert')).toHaveText(/could not be sent/);
  assert.equal(sent.length, 1, 'The first submission must reach the email worker before retrying');
  await expect(form.getByLabel('Message')).toHaveValue(enquiry.message);
  await send.click();
  await expect(page.getByRole('status').filter({ hasText: 'Thanks for reaching out. I will be in touch shortly.' })).toBeVisible();
  assert.deepEqual(sent.map(({ body }) => body), [enquiry, enquiry]);
  const expectedWorkerUrl = process.env.SPEAKER_EXPECTED_EMAIL_WORKER_URL ?? sent[0].url;
  assert(sent.every(({ url }) => url === expectedWorkerUrl), 'Both submissions must reach the expected email worker URL');
  await context.close();
});

test('analytics stays off by default and honours explicit consent, withdrawal and GPC', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const gpc of [false, true]) {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    if (gpc) await context.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }));
    const requests = [];
    await context.route('**/*', (r) => {
      const url = new URL(r.request().url());
      if (url.hostname === 'www.googletagmanager.com' && url.pathname === '/gtag/js') {
        requests.push(url.pathname);
        return r.fulfill({ contentType: 'application/javascript', body: 'window.dataLayer = window.dataLayer || [];' });
      }
      return url.origin === origin ? r.continue() : r.abort();
    });
    const page = await context.newPage();
    await page.goto(origin + route);
    const settings = page.locator('#analytics-preferences');
    await settings.getByText('Analytics preferences').click();
    const allow = settings.getByRole('button', { name: 'Allow analytics' });
    await expect(allow).toBeVisible();
    assert.deepEqual(requests, []);
    await allow.click();
    if (gpc) {
      await expect(settings.getByRole('status')).toContainText('privacy preference');
      assert.deepEqual(requests, []);
    } else {
      await page.waitForFunction(() => window.analyticsTagReady === true);
      const sample = page.getByRole('link', { name: /outside-in testing strategy/i }).first();
      await page.evaluate(() => { document.cookie = '_ga=seed; Path=/'; });
      await sample.evaluate((link) => link.addEventListener('click', (event) => event.preventDefault(), { once: true }));
      await sample.click();
      const events = await page.evaluate(() => window.dataLayer.filter((entry) => entry[0] === 'event' && entry[1] === 'talk_related_article_click'));
      assert.equal(events.length, 1);
      assert.equal(events[0][2].appearance_id, talk.id);
      await settings.getByRole('button', { name: 'Turn analytics off' }).click();
      await expect(settings.getByRole('status')).toHaveText('Analytics is off.');
      assert(!(await page.evaluate(() => document.cookie)).includes('_ga='));
      await page.reload();
      await expect(settings.getByText('Analytics preferences')).toBeVisible();
      assert.deepEqual(requests, ['/gtag/js']);
      assert.equal(await page.evaluate(() => window.analyticsTagReady ?? false), false);
    }
    await context.close();
  }
});

test('archive, invitation and slide links retain a complete no-JavaScript text path', async (t) => {
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ javaScriptEnabled: false, serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.goto(origin + '/speaker?topic=api-contracts#archive');
  await expect(page.locator('#archive [data-appearance-id]')).toHaveCount(speakingCatalogue.length);
  await page.goto(origin + '/speaker#organisers');
  await expect(page.locator('#organisers')).toBeInViewport();
  await page.goto(origin + route + '#speaker-invitation');
  await expect(page.getByRole('heading', { name: invitationName })).toBeInViewport();
  await page.goto(origin + route + '#slide-' + next.id);
  const note = page.locator('#slide-' + next.id);
  await expect(note).toBeVisible();
  await expect(note).toContainText(next.caption);
  await expect(note.getByRole('link', { name: `Open slide ${next.number} image` })).toHaveAttribute('href', next.preview.src);
  await context.close();
});

test('key Speaker and contact pages have no detected WCAG A/AA issues at the mobile boundary', async (t) => {
  const axe = import.meta.resolve('axe-core/axe.min.js');
  const origin = await preview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, colorScheme: theme, serviceWorkers: 'block',
    });
    await context.route('**/*', (r) => new URL(r.request().url()).origin === origin ? r.continue() : r.abort());
    const page = await context.newPage();
    for (const path of ['/speaker', '/speaker/' + awsTalk.slug + '#talk-playbook', route + '#slides', '/speaker/balancing-developer-freedom-and-engineering-standards-in-react-native#slides',
      '/speaker/automating-shared-openapi-client-generation-and-releases-with-genx-api#slides', '/speaker/contract-first-development-with-openapi-and-orval#slides', '/contact?subject=speaking']) {
      await page.goto(origin + path);
      await page.addScriptTag({ path: fileURLToPath(axe) });
      const failures = await page.evaluate(async () => {
        const result = await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'] } });
        return result.violations.map(({ id, nodes }) => [id, nodes.map(({ target, failureSummary }) => [target, failureSummary])]);
      });
      assert.deepEqual(failures, [], path + ' in ' + theme);
    }
    await context.close();
  }
});
