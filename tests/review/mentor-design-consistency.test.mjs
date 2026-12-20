import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from '@playwright/test';

const baseUrl = process.env.MENTOR_DESIGN_BASE_URL;

function sameStyle(role, actual, expected, properties) {
  for (const property of properties) {
    assert.equal(actual[property], expected[property], `${role} ${property} should match Speaking`);
  }
}

function sameColor(role, actual, expected) {
  assert.equal(actual, expected, `${role} colour should match the shared reference`);
}

function contrastRatio(foreground, background) {
  const parse = (value) => {
    const srgb = value.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
    const rgb = value.match(/rgba?\(([\d.]+)[, ]+\s*([\d.]+)[, ]+\s*([\d.]+)/);
    if (srgb) return srgb.slice(1, 4).map(Number);
    if (rgb) return rgb.slice(1, 4).map(channel => Number(channel) / 255);
    assert.fail(`Unsupported computed colour: ${value}`);
  };
  const luminance = (colour) => colour.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
  const [first, second] = [luminance(parse(foreground)), luminance(parse(background))].sort((a, b) => b - a);
  return (first + 0.05) / (second + 0.05);
}

async function style(page, selector, label) {
  const locator = (typeof selector === 'function' ? selector(page) : page.locator(selector)).first();
  assert.equal(await locator.count(), 1, `Missing ${label}: ${selector}`);
  return locator.evaluate(element => {
    const computed = getComputedStyle(element);
    const box = element.getBoundingClientRect();
    return {
      color: computed.color,
      backgroundColor: computed.backgroundColor,
      borderColor: computed.borderTopColor,
      borderRadius: computed.borderTopLeftRadius,
      inlineSize: computed.inlineSize,
      blockSize: computed.blockSize,
      insetRight: computed.right,
      insetBottom: computed.bottom,
      glyphBorderColor: getComputedStyle(element, '::after').borderInlineStartColor,
      boxShadow: computed.boxShadow,
      fontFamily: computed.fontFamily,
      fontWeight: computed.fontWeight,
      padding: computed.padding,
      outlineColor: computed.outlineColor,
      outlineWidth: computed.outlineWidth,
      outlineStyle: computed.outlineStyle,
      outlineOffset: computed.outlineOffset,
      right: `${Math.round(box.right)}px`,
      bottom: `${Math.round(innerHeight - box.bottom)}px`,
    };
  });
}

async function pageBackground(page) {
  return page.locator('body').evaluate(element => getComputedStyle(element).backgroundImage);
}

async function interactionStyle(locator) {
  return locator.evaluate(element => {
    const computed = getComputedStyle(element);
    return {
      backgroundColor: computed.backgroundColor,
      color: computed.color,
      borderColor: computed.borderTopColor,
      transform: computed.transform,
      outlineColor: computed.outlineColor,
      outlineWidth: computed.outlineWidth,
      outlineStyle: computed.outlineStyle,
      outlineOffset: computed.outlineOffset,
    };
  });
}

test('Mentor resolved styles match equivalent Speaking roles in light and dark themes', { skip: !baseUrl && 'Set MENTOR_DESIGN_BASE_URL to a local running site.' }, async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({ colorScheme: theme, viewport: { width: 1440, height: 960 } });
      const speaker = await context.newPage();
      const mentor = await context.newPage();
      await Promise.all([
        speaker.goto(new URL('/speaker', baseUrl).href, { waitUntil: 'networkidle' }),
        mentor.goto(new URL('/mentoring#top', baseUrl).href, { waitUntil: 'networkidle' }),
      ]);
      await Promise.all([
        speaker.addStyleTag({ content: '*, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; }' }),
        mentor.addStyleTag({ content: '*, *::before, *::after { transition-duration: 0s !important; animation-duration: 0s !important; }' }),
      ]);

      sameColor(`${theme} page background`, await pageBackground(mentor), await pageBackground(speaker));

      const pairs = [
        ['heading foreground', '#speaker-title', 'main[aria-labelledby="mentor-title"] h1', ['color']],
        ['body foreground', page => page.locator('p').filter({ hasText: 'Through my conference talks and meetups' }), page => page.locator('p').filter({ hasText: 'Growing as an engineer is about more' }), ['color']],
        ['muted foreground', page => page.getByText('Featured talk', { exact: true }), page => page.getByText('Software engineering mentorship', { exact: true }), ['color']],
        ['primary action', 'a[href="/contact?subject=speaking#contact-form"]', 'a[href="#booking"]', ['backgroundColor', 'color', 'borderColor', 'borderRadius', 'fontFamily', 'fontWeight', 'padding']],
        ['secondary action', 'a[href="/speaker/optimising-payment-frontend-critical-path-from-16s-to-under-3s#slides"]', 'a[href="#testimonials"]', ['backgroundColor', 'color', 'borderColor', 'borderRadius', 'fontFamily', 'fontWeight', 'padding']],
        ['featured surface', 'section[aria-labelledby="featured-talk"] article', '#featured-story > div', ['backgroundColor', 'borderColor', 'borderRadius', 'boxShadow']],
        ['booking invitation surface', '#speaker-invitation', '#booking', ['backgroundColor', 'borderColor', 'borderRadius', 'boxShadow']],
        ['recording surface', '#selected-talks article', '#mentoring-resources > article', ['backgroundColor', 'borderColor', 'borderRadius', 'boxShadow']],
        ['help card surface', '#selected-talks article', '#how-i-can-help ul li', ['backgroundColor', 'borderColor', 'borderRadius', 'boxShadow']],
        ['article card surface', '#selected-talks article', '#mentoring-resources > div article', ['backgroundColor', 'borderColor', 'borderRadius', 'boxShadow']],
        ['testimonial card surface', '#selected-talks article', '#testimonials article', ['backgroundColor', 'borderColor', 'borderRadius', 'boxShadow']],
        ['featured preview frame', 'section[aria-labelledby="featured-talk"] article figure a', '#featured-story figure a', ['borderRadius']],
        ['recording play control', 'section[aria-labelledby="featured-talk"] article figure a span', '#featured-story figure a span', ['backgroundColor', 'color', 'borderColor', 'borderRadius', 'inlineSize', 'blockSize', 'insetRight', 'insetBottom', 'glyphBorderColor']],
      ];

      for (const [role, speakerSelector, mentorSelector, properties] of pairs) {
        sameStyle(`${theme} ${role}`, await style(mentor, mentorSelector, role), await style(speaker, speakerSelector, role), properties);
      }

      const metric = await style(mentor, '#mentoring-impact dd', 'KPI number');
      const heading = await style(speaker, '#speaker-title', 'Speaking heading');
      const primaryForeground = await speaker.locator('body').evaluate(element => getComputedStyle(element).color);
      sameColor(`${theme} KPI foreground`, metric.color, primaryForeground);
      const step = await style(mentor, '#approach ol > li > span', 'numbered approach step');
      sameColor(`${theme} approach number`, step.color, heading.color);

      const filter = mentor.locator('#testimonials button[aria-pressed="true"]').first();
      const filterColours = await filter.evaluate(element => {
        const computed = getComputedStyle(element);
        return { backgroundColor: computed.backgroundColor, color: computed.color, borderColor: computed.borderTopColor };
      });
      const expectedFilter = await filter.evaluate(element => {
        const probe = document.createElement('span');
        Object.assign(probe.style, {
          position: 'absolute',
          backgroundColor: 'var(--snap-tag-bg)',
          color: 'var(--snap-tag-color)',
          border: '1px solid var(--snap-tag-border)',
        });
        element.append(probe);
        const computed = getComputedStyle(probe);
        const result = {
          backgroundColor: computed.backgroundColor,
          color: computed.color,
          borderColor: computed.borderTopColor,
        };
        probe.remove();
        return result;
      });
      sameStyle(`${theme} selected filter token`, filterColours, expectedFilter, ['backgroundColor', 'color', 'borderColor']);
      assert.ok(contrastRatio(filterColours.color, filterColours.backgroundColor) >= 4.5,
        `${theme} selected filter contrast must meet 4.5:1`);

      const iconStroke = await mentor.locator('#mentoring-impact svg').first().evaluate(element => getComputedStyle(element).stroke);
      const standardForeground = await speaker.locator('main[aria-labelledby="speaker-title"] header p').last().evaluate(element => getComputedStyle(element).color);
      sameColor(`${theme} KPI icon`, iconStroke, standardForeground);

      const action = await mentor.locator('a[href="#booking"]').first().evaluate(element => {
        const computed = getComputedStyle(element);
        return { foreground: computed.color, background: computed.backgroundColor };
      });
      assert.ok(contrastRatio(action.foreground, action.background) >= 4.5, `${theme} primary action contrast must meet 4.5:1`);

      const interactivePairs = [
        ['primary action', speaker.locator('a[href="/contact?subject=speaking#contact-form"]').first(), mentor.locator('a[href="#booking"]').first()],
        ['secondary action', speaker.locator('a[href="/speaker/optimising-payment-frontend-critical-path-from-16s-to-under-3s#slides"]').first(), mentor.locator('a[href="#testimonials"]').first()],
      ];
      for (const [role, speakerAction, mentorAction] of interactivePairs) {
        await Promise.all([speakerAction.scrollIntoViewIfNeeded(), mentorAction.scrollIntoViewIfNeeded()]);
        await speakerAction.hover();
        await mentorAction.hover();
        sameStyle(`${theme} ${role} hover`, await interactionStyle(mentorAction), await interactionStyle(speakerAction),
          ['backgroundColor', 'color', 'borderColor', 'transform']);
        await speaker.keyboard.press('Tab');
        await speakerAction.focus();
        await mentor.keyboard.press('Tab');
        await mentorAction.focus();
        const [speakerFocus, mentorFocus] = await Promise.all([interactionStyle(speakerAction), interactionStyle(mentorAction)]);
        sameStyle(`${theme} ${role} focus`, mentorFocus, speakerFocus,
          ['outlineColor', 'outlineWidth', 'outlineStyle', 'outlineOffset']);
        assert.equal(mentorFocus.outlineWidth, '2px', `${theme} ${role} keeps the visible focus ring`);
        await speakerAction.hover();
        await speakerAction.evaluate(element => element.addEventListener('click', event => event.preventDefault(), { once: true, capture: true }));
        await speaker.mouse.down();
        const speakerActive = await interactionStyle(speakerAction);
        await speaker.mouse.up();
        await mentorAction.hover();
        await mentorAction.evaluate(element => element.addEventListener('click', event => event.preventDefault(), { once: true, capture: true }));
        await mentor.mouse.down();
        const mentorActive = await interactionStyle(mentorAction);
        await mentor.mouse.up();
        sameStyle(`${theme} ${role} active`, mentorActive, speakerActive,
          ['backgroundColor', 'color', 'borderColor', 'transform']);
        await Promise.all([speaker.mouse.up(), mentor.mouse.up()]);
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
});

test('consistency assertions reject the requested negative controls', () => {
  const compare = (role, actual, expected, property) => sameColor(`${role} ${property}`, actual[property], expected[property]);
  const reference = { backgroundColor: 'rgb(15, 23, 42)', borderColor: 'rgba(15, 23, 42, 0.08)' };

  assert.throws(() => compare('primary action', { ...reference, backgroundColor: 'rgb(0, 90, 255)' }, reference, 'backgroundColor'), /primary action backgroundColor/);
  assert.throws(() => compare('featured surface', { ...reference, backgroundColor: 'rgb(30, 30, 30)' }, reference, 'backgroundColor'), /featured surface backgroundColor/);
  assert.throws(() => compare('selected filter', { ...reference, backgroundColor: 'rgb(90, 90, 90)' }, reference, 'backgroundColor'), /selected filter backgroundColor/);
  assert.throws(() => compare('card border', { ...reference, borderColor: 'rgb(30, 90, 200)' }, reference, 'borderColor'), /card border borderColor/);
  assert.throws(() => assert.ok(contrastRatio('rgb(255, 255, 255)', 'rgb(220, 220, 220)') >= 4.5, 'foreground/background contrast must meet 4.5:1'), /contrast must meet 4.5:1/);
});
