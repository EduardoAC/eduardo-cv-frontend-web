#!/usr/bin/env node
// Snapshots the GitHub Gists that articles reference into content/gists/<id>.json, so the
// build inlines highlighted code instead of loading Gist's embed script in the browser.
//
//   npm run blog:gists              fetch gists that have no snapshot yet
//   npm run blog:gists -- --refresh fetch every referenced gist again
//
// Set GITHUB_TOKEN to raise GitHub's anonymous rate limit.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { findGistIds, gistDirectory, gistFile } = require('./lib/gists.js');

const refresh = process.argv.includes('--refresh');
const contentDirectories = ['content/posts', 'content/factory/articles'];

const references = new Map();
for (const directory of contentDirectories) {
  for (const fileName of fs.readdirSync(directory).filter((file) => file.endsWith('.md') && !file.startsWith('.'))) {
    for (const id of findGistIds(fs.readFileSync(path.join(directory, fileName), 'utf8'))) {
      references.set(id, [...new Set([...(references.get(id) ?? []), fileName])]);
    }
  }
}

const headers = { accept: 'application/vnd.github+json', 'user-agent': 'blog-gist-snapshot' };
if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

fs.mkdirSync(gistDirectory, { recursive: true });
let fetched = 0;
const failures = [];

for (const id of references.keys()) {
  if (!refresh && fs.existsSync(gistFile(id))) continue;

  let response = await fetch(`https://api.github.com/gists/${id}`, { headers });
  if (response.status === 401 && headers.authorization) {
    console.warn('GITHUB_TOKEN was rejected; continuing without it.');
    delete headers.authorization;
    response = await fetch(`https://api.github.com/gists/${id}`, { headers });
  }
  if (!response.ok) {
    failures.push(`${id} (${references.get(id).join(', ')}): HTTP ${response.status}`);
    continue;
  }

  const gist = await response.json();
  const files = Object.values(gist.files).map((file) => {
    if (file.truncated) throw new Error(`Gist ${id} file ${file.filename} is truncated by the API.`);
    return { filename: file.filename, language: file.language ?? null, content: file.content };
  });
  const snapshot = { id, owner: gist.owner?.login ?? null, url: gist.html_url, description: gist.description ?? '', files };

  fs.writeFileSync(gistFile(id), `${JSON.stringify(snapshot, null, 2)}\n`);
  fetched += 1;
}

const unused = fs
  .readdirSync(gistDirectory)
  .filter((file) => file.endsWith('.json') && !references.has(file.slice(0, -5)));
unused.forEach((file) => fs.rmSync(path.join(gistDirectory, file)));

console.log(`${references.size} gists referenced: ${fetched} fetched, ${unused.length} unused removed.`);
if (failures.length) {
  console.error(`Could not fetch:\n${failures.join('\n')}`);
  process.exit(1);
}
