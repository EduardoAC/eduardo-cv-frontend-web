const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// Mermaid diagrams are rendered once, at authoring time, by scripts/render-blog-diagrams.mjs
// and committed as SVG. The build inlines them, so readers download no diagram runtime.
// Bump RENDER_VERSION when renderDiagram's configuration changes, so every diagram is
// rendered again.
const RENDER_VERSION = 1;
const diagramDirectory = path.join(process.cwd(), 'content/diagrams');
const diagramListPath = path.join(process.cwd(), 'generated/blog-diagrams.json');

const diagramKey = (source) =>
  crypto.createHash('sha256').update(`${RENDER_VERSION}\n${source.trim()}`).digest('hex').slice(0, 16);

const diagramFile = (key) => path.join(diagramDirectory, `${key}.svg`);

const readDiagram = (key) => {
  try {
    return fs.readFileSync(diagramFile(key), 'utf8').trim();
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
};

module.exports = { diagramDirectory, diagramFile, diagramKey, diagramListPath, readDiagram };
