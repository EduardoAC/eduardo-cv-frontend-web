import { CanvasTexture, LinearMipmapLinearFilter, SRGBColorSpace } from 'three';
import { describe } from './commands';
import type { Building } from './cityModel';

// A building's front and side are screens of glowing monospace text: its record at the top, bright
// enough to read up close, then the same data repeating down the tower, dim, like a running log.

export interface Facade {
  texture: CanvasTexture;
  // Where the readable record sits on the face, as fractions of its height from the top.
  recordTop: number;
  recordBottom: number;
  // One printed line, as a fraction of the face height.
  line: number;
}

// 384 px across keeps a 14 px line readable on a phone once the face fills the screen.
const WIDTH = 384;
const MAX_HEIGHT = 2048;
const MARGIN = 18;
const FONT_PX = 15;
const LINE_PX = 21;
const FONT = `${FONT_PX}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

const INK = {
  work: { head: '#e8fffb', body: '#8ff7e4', fill: 'rgba(0, 229, 255, 0.22)', ground: '#010c0e' },
  education: { head: '#ffeefb', body: '#ffb3ef', fill: 'rgba(255, 43, 214, 0.2)', ground: '#0d020b' },
  annex: { head: '#efffe8', body: '#9dffc4', fill: 'rgba(0, 255, 156, 0.2)', ground: '#010d06' },
};

function wrap(context: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (context.measureText(next).width <= width || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function facadeTexture(building: Building, size: number, anisotropy: number): Facade {
  const canvas = document.createElement('canvas');
  const height = Math.min(MAX_HEIGHT, Math.max(WIDTH, Math.round((WIDTH * building.height) / size)));
  canvas.width = WIDTH;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  const ink = building.annex ? INK.annex : building.district === 'education' ? INK.education : INK.work;
  context.fillStyle = ink.ground;
  context.fillRect(0, 0, WIDTH, height);
  context.font = FONT;
  context.textBaseline = 'top';

  const text = WIDTH - MARGIN * 2;
  const record = [`> cat ${building.handle}`, ...describe(building)].flatMap((line) => wrap(context, line, text));
  let y = MARGIN;
  record.forEach((line, index) => {
    // A soft glow keeps the letters legible against the dark glass.
    context.shadowColor = ink.body;
    context.shadowBlur = 6;
    context.fillStyle = index <= 1 ? ink.head : ink.body;
    context.fillText(line, MARGIN, y);
    y += LINE_PX;
  });
  const recordBottom = y + LINE_PX / 2;

  // Below the record, its data keeps scrolling down the tower, too dim to compete with it.
  context.shadowBlur = 0;
  context.fillStyle = ink.fill;
  const filler = [...describe(building), building.technologies.join(' '), `${building.company} ${building.startDate} ${building.endDate}`]
    .filter(Boolean)
    .flatMap((line) => wrap(context, line, text));
  for (let index = 0; y < height - MARGIN; index++) {
    y += LINE_PX;
    context.fillText(filler[index % filler.length], MARGIN, y);
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = anisotropy;
  return { texture, recordTop: 0, recordBottom: Math.min(1, recordBottom / height), line: LINE_PX / height };
}
