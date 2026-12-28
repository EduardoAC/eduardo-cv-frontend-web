import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(process.env.EXPERIENCE_HTML ?? new URL('../dist/my-experience.html', import.meta.url), 'utf8');
const meta = (property) => html.match(new RegExp(`<meta property="${property}" content="([^"]*)"`))?.[1];
const graphs = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(([, json]) => JSON.parse(json));

test('gives My Experience an Open Graph profile with a sized, described image', () => {
  assert.equal(meta('og:type'), 'profile');
  assert.match(meta('og:url'), /\/my-experience$/);
  assert.match(meta('og:image'), /\/images\/eduardo-aparicio-cardenes-software-engineer\.jpg$/);
  assert.equal(meta('og:image:width'), '1200');
  assert.equal(meta('og:image:height'), '630');
  assert.ok(meta('og:image:alt'));
});

test('publishes a ProfilePage whose Person lists employers with dated roles and schools', () => {
  assert.equal(graphs.length, 1);
  const [profile] = graphs[0]['@graph'];
  assert.equal(profile['@type'], 'ProfilePage');
  assert.match(profile['@id'], /\/my-experience#profile$/);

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
