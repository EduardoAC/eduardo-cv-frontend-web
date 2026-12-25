const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const { diagramFile } = require('./mermaid-diagrams');

// Feed importers such as DEV and Medium drop inline SVG, and Medium rejects SVG images,
// so app/blog/rss.xml/route.ts links a PNG copy of each diagram instead.
const feedDiagramDirectory = path.join(process.cwd(), 'public/generated/blog-diagrams');
const feedDiagramFile = (key) => path.join(feedDiagramDirectory, `${key}.png`);

// Theme colours are custom properties (see render-blog-diagrams.mjs). An importer has no
// theme, so the light values replace every var() before rasterising.
const toLightSvg = (svg, key) => {
  const declarations = svg.match(new RegExp(`#snap-mermaid-${key}\\{(--mermaid-[^}]*)\\}`))?.[1];
  const colours = new Map(
    (declarations ?? '').split(';').filter(Boolean).map((declaration) => declaration.split(':').map((part) => part.trim())),
  );
  return svg
    .replace(/var\((--mermaid-\d+)\)/g, (match, name) => colours.get(name) ?? match)
    // Mermaid puts each word after the first in its own tspan with a leading space, which
    // librsvg trims unless whitespace is preserved.
    .replace(/^<svg\b/, '<svg xml:space="preserve"');
};

const writeFeedDiagrams = async (keys) => {
  fs.mkdirSync(feedDiagramDirectory, { recursive: true });
  await Promise.all(
    keys.map(async (key) => {
      const source = diagramFile(key);
      const output = feedDiagramFile(key);
      if (!fs.existsSync(source)) return;
      if (fs.existsSync(output) && fs.statSync(output).mtimeMs >= fs.statSync(source).mtimeMs) return;
      const svg = toLightSvg(fs.readFileSync(source, 'utf8'), key);
      await sharp(Buffer.from(svg), { density: 144 }).flatten({ background: '#ffffff' }).png().toFile(output);
    }),
  );
};

module.exports = { feedDiagramDirectory, feedDiagramFile, toLightSvg, writeFeedDiagrams };
