const fs = require('node:fs');
const path = require('node:path');

// Articles reference GitHub Gists as ```gist:owner/id``` or ```gist:id```. The code is
// snapshotted by scripts/snapshot-blog-gists.mjs into content/gists/<id>.json and inlined
// at build time, so readers get highlighted code without a third-party script.
const gistDirectory = path.join(process.cwd(), 'content/gists');
const gistReferencePattern = /```gist:(?:([a-zA-Z0-9_-]+)\/)?([0-9a-f]+)```/g;

const gistFile = (id) => path.join(gistDirectory, `${id}.json`);

const readGist = (id) => {
  try {
    return JSON.parse(fs.readFileSync(gistFile(id), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
};

const findGistIds = (markdown) => [...markdown.matchAll(gistReferencePattern)].map((match) => match[2]);

module.exports = { findGistIds, gistDirectory, gistFile, gistReferencePattern, readGist };
