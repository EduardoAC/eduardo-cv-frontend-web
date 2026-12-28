import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(process.env.RESUME_HTML ?? new URL('../dist/resume.html', import.meta.url), 'utf8');
const meta = (property) => html.match(new RegExp(`<meta property="${property}" content="([^"]*)"`))?.[1];
const twitter = (name) => html.match(new RegExp(`<meta name="twitter:${name}" content="([^"]*)"`))?.[1];
const graphs = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(([, json]) => JSON.parse(json));

const decode = (text) => text.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'");
const pageTitle = decode(html.match(/<title>([^<]*)<\/title>/)[1]);
const description = decode(html.match(/<meta name="description" content="([^"]*)"/)[1]);

test('names the page Resume in its title, H1 and description, within search snippet lengths', () => {
  assert.equal(pageTitle, 'Resume | Eduardo Aparicio Cardenes, Senior Software Engineer');
  assert.ok(pageTitle.length <= 60, `title is ${pageTitle.length} characters`);
  assert.match(html, /<h1 id="experience-title">Resume<\/h1>/);
  assert.match(description, /^Resume of Eduardo Aparicio Cardenes: /);
  assert.ok(description.length >= 140 && description.length <= 160, `description is ${description.length} characters`);
  assert.equal(decode(meta('og:title')), pageTitle);
  assert.equal(decode(meta('og:description')), description);
  assert.equal(decode(twitter('title')), pageTitle);
  assert.equal(decode(twitter('description')), description);
});

test('gives the resume page an Open Graph profile with a sized, described image', () => {
  assert.equal(meta('og:type'), 'profile');
  assert.match(meta('og:url'), /\/resume$/);
  assert.match(meta('og:image'), /\/images\/eduardo-aparicio-cardenes-software-engineer\.jpg$/);
  assert.equal(meta('og:image:width'), '1200');
  assert.equal(meta('og:image:height'), '630');
  assert.match(decode(meta('og:image:alt')), /^Eduardo Aparicio Cardenes .+ speaker and mentor/);
});

test('publishes a ProfilePage whose Person lists employers with dated roles and schools', () => {
  assert.equal(graphs.length, 1);
  const [profile] = graphs[0]['@graph'];
  assert.equal(profile['@type'], 'ProfilePage');
  assert.match(profile['@id'], /\/resume#profile$/);
  assert.equal(profile.name, pageTitle);
  assert.equal(profile.description, description);

  const person = profile.mainEntity;
  assert.match(person['@id'], /\/blog\/author\/eduardo-aparicio-cardenes#person$/);

  const roles = person.worksFor;
  assert.equal(roles[0].worksFor.name, 'Super (formerly Happening/Superbet)');
  assert.equal(roles[0].startDate, '2025-03');
  assert.equal(roles[0].endDate, undefined);
  assert.ok(roles.every((role) => role['@type'] === 'EmployeeRole' && /^\d{4}-\d{2}$/.test(role.startDate) && !/[<>]/.test(role.roleName)));
  assert.ok(roles.slice(1).every((role) => /^\d{4}-\d{2}$/.test(role.endDate)));
  assert.ok(!roles.some((role) => /Mentoring Club|University/.test(role.worksFor.name)));

  assert.deepEqual(person.alumniOf.map(({ name }) => name), ['Rey Juan Carlos University', 'University of Las Palmas de Gran Canaria']);
  assert.ok(person.alumniOf.every(({ '@type': type }) => type === 'EducationalOrganization'));
});

test('shows the welcome illustration in the closing invitation card, sized, decorative and lazy', () => {
  const card = html.match(/<section class="[^"]*invitation[^"]*" aria-labelledby="experience-invitation">[\s\S]*?<\/section>/)?.[0];
  assert.ok(card, 'The closing invitation card is on the page');
  const img = card.match(/<img [^>]*>/)?.[0];
  assert.ok(img, 'The card shows an illustration, like Speaking and Mentoring');
  assert.match(img, /alt=""/);
  assert.match(img, /width="432"/);
  assert.match(img, /height="432"/);
  assert.match(img, /loading="lazy"/);
  assert.match(img, /\/images\/experience\/eduardo-experience-welcome-432\.webp/);
  assert.match(img, /\/images\/experience\/eduardo-experience-welcome-864\.webp/);
  assert.doesNotMatch(html, /<link rel="preload" as="image"[^>]*eduardo-experience-welcome/);
});
