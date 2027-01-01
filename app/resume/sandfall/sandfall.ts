// The hourglass transition: the visible Resume turns upside down like an hourglass, breaks into
// grains and drains through a neck at the bottom of the screen, leaving the black the city rises from.
// It copies what is on screen into a fixed stage and hides the real <main>, so the page keeps its
// layout and scroll and comes back exactly as it was. Styles are set through the CSSOM: this chunk
// carries no stylesheet.

export interface Sandfall {
  // Resolves once the screen is black and the city can appear.
  done: Promise<void>;
  // Puts the page back. Safe to call at any moment, mid-fall included.
  restore: () => void;
}

// The stage sits above the site's navbar (999) and mobile menu (1001); the city sits above it.
export const STAGE_LAYER = 2000;

const MAX_PIECES = 600;
const FLIP_MS = 650;
const RELEASE_S = 1.6;
const GRAVITY = 2600;
const MAX_FALL_S = 4.5;
const FADE_MS = 250;
const RETURN_MS = 700;
const NECK_COLOUR = '#00ff9c';

interface Piece {
  node: HTMLElement;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  rotation: number;
  spin: number;
  scale: number;
  releaseAt: number;
  gone: boolean;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function inView(rect: Box, width: number, height: number) {
  return rect.width > 0 && rect.height > 0 && rect.top < height && rect.top + rect.height > 0 && rect.left < width && rect.left + rect.width > 0;
}

function visible(element: Element) {
  return element.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true;
}

function place(node: HTMLElement, rect: Box) {
  Object.assign(node.style, {
    position: 'absolute',
    left: '0',
    top: '0',
    margin: '0',
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    pointerEvents: 'none',
    willChange: 'transform',
    transform: `translate3d(${rect.left}px, ${rect.top}px, 0)`,
  });
  return node;
}

interface Word {
  text: string;
  rect: Box;
  parent: Element;
  line: number;
}

// Every word on screen, with its box. Reads the layout only: the page is never modified.
function collectWords(main: HTMLElement, width: number, height: number) {
  const words: Word[] = [];
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    const text = node.textContent ?? '';
    if (!parent || !text.trim() || !visible(parent)) continue;
    const box = parent.getBoundingClientRect();
    // Screen-reader-only text sits in a clipped 1px box, though its words still report full size.
    if (box.width <= 1 || box.height <= 1 || !inView(box, width, height)) continue;
    for (const match of text.matchAll(/\S+/g)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const rect = range.getClientRects()[0];
      if (rect && inView(rect, width, height)) {
        words.push({ text: match[0], rect, parent, line: Math.round(rect.top) });
      }
    }
  }
  return words;
}

// When a screen holds more words than the cap, neighbours on the same line fall together.
function group(words: Word[], budget: number) {
  const size = Math.max(1, Math.ceil(words.length / Math.max(budget, 1)));
  if (size === 1) return words;
  const grouped: Word[] = [];
  for (let index = 0; index < words.length; ) {
    const first = words[index];
    let end = index + 1;
    while (end < words.length && end - index < size && words[end].parent === first.parent && words[end].line === first.line) end++;
    const run = words.slice(index, end);
    const right = Math.max(...run.map(({ rect }) => rect.left + rect.width));
    grouped.push({
      ...first,
      text: run.map(({ text }) => text).join(' '),
      rect: { left: first.rect.left, top: first.rect.top, width: right - first.rect.left, height: first.rect.height },
    });
    index = end;
  }
  return grouped;
}

function wordNode({ text, rect, parent }: Word, styles: Map<Element, CSSStyleDeclaration>) {
  let style = styles.get(parent);
  if (!style) {
    style = getComputedStyle(parent);
    styles.set(parent, style);
  }
  const node = place(document.createElement('span'), rect);
  node.textContent = text;
  Object.assign(node.style, {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    letterSpacing: style.letterSpacing,
    textTransform: style.textTransform,
    color: style.color,
    lineHeight: `${rect.height}px`,
    whiteSpace: 'nowrap',
  });
  return node;
}

// Logos, images and drawn marks, copied as they are.
function mediaNodes(main: HTMLElement, width: number, height: number) {
  const nodes: { node: HTMLElement; rect: Box }[] = [];
  for (const element of main.querySelectorAll<HTMLElement>('img, svg')) {
    const rect = element.getBoundingClientRect();
    if (!inView(rect, width, height) || !visible(element)) continue;
    const copy = element.cloneNode(true) as HTMLElement;
    copy.removeAttribute('id');
    copy.removeAttribute('loading');
    nodes.push({ node: place(copy, rect), rect });
  }
  return nodes;
}

// Boxes with a fill or an outline, such as the Complementary work cards and the date badges.
// Anything larger than a third of the screen is background, not a grain, and is left behind.
function surfaceNodes(main: HTMLElement, width: number, height: number) {
  const nodes: { node: HTMLElement; rect: Box }[] = [];
  const limit = (width * height) / 3;
  for (const element of main.querySelectorAll<HTMLElement>('*')) {
    const rect = element.getBoundingClientRect();
    if (!inView(rect, width, height) || rect.width * rect.height > limit) continue;
    const style = getComputedStyle(element);
    const filled = style.backgroundColor !== 'rgba(0, 0, 0, 0)' && style.backgroundColor !== 'transparent';
    const outlined = parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== 'none';
    if ((!filled && !outlined) || !visible(element)) continue;
    const node = place(document.createElement('div'), rect);
    Object.assign(node.style, {
      boxSizing: 'border-box',
      backgroundColor: style.backgroundColor,
      border: outlined ? `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}` : '0',
      borderRadius: style.borderRadius,
    });
    nodes.push({ node, rect });
  }
  return nodes;
}

function neck(width: number, height: number) {
  const x = width / 2;
  const y = height * 0.88;
  const half = Math.max(10, width * 0.015);
  const top = height * 0.3;
  return { x, y, half, top };
}

function neckDrawing(width: number, height: number) {
  const { x, y, half, top } = neck(width, height);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('aria-hidden', 'true');
  Object.assign(svg.style, { position: 'absolute', inset: '0', opacity: '0', transition: 'opacity 400ms ease', pointerEvents: 'none' });
  const lines: [number, number, number, number][] = [
    [0, top, x - half, y],
    [width, top, x + half, y],
    [x - half, y, x - half, height],
    [x + half, y, x + half, height],
  ];
  for (const [x1, y1, x2, y2] of lines) {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    Object.entries({ x1, y1, x2, y2, stroke: NECK_COLOUR, 'stroke-width': 1, 'stroke-opacity': 0.4 }).forEach(([key, value]) =>
      line.setAttribute(key, String(value)),
    );
    svg.append(line);
  }
  return svg;
}

const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));

// The page's return from the last visit; a new fall finishes it first, so it measures a settled page.
let settling: Animation | null = null;

export default function sandfall(main: HTMLElement | null): Sandfall {
  settling?.finish();
  settling = null;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const root = document.documentElement;
  const previousOverflow = root.style.overflow;
  const stage = document.createElement('div');
  stage.dataset.sandfall = '';
  stage.setAttribute('aria-hidden', 'true');
  Object.assign(stage.style, { position: 'fixed', inset: '0', zIndex: String(STAGE_LAYER), overflow: 'hidden', pointerEvents: 'none' });

  let stopped = false;
  let finished = false;

  const restore = () => {
    if (stopped) return;
    // The fall loop checks this flag on its next frame and stops.
    stopped = true;
    root.style.overflow = previousOverflow;
    if (main) main.style.visibility = '';
    // After a completed fall the hourglass turns back and the page settles into place;
    // mid-fall, or with reduced motion, the page simply returns.
    if (finished && main && !reducedMotion()) {
      const originY = window.innerHeight / 2 - main.getBoundingClientRect().top;
      main.style.transformOrigin = `50% ${originY}px`;
      const settle = main.animate(
        [
          { transform: 'rotate(180deg) scale(0.6)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: RETURN_MS, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      );
      stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: RETURN_MS, fill: 'forwards' });
      settling = settle;
      settle.finished.catch(() => {}).finally(() => {
        main.style.transformOrigin = '';
        stage.remove();
        if (settling === settle) settling = null;
      });
    } else {
      stage.remove();
    }
  };

  const done = (async () => {
    document.body.append(stage);
    root.style.overflow = 'hidden';

    if (!main || reducedMotion()) {
      stage.style.backgroundColor = '#000';
      await stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS }).finished.catch(() => {});
      if (main && !stopped) main.style.visibility = 'hidden';
      finished = true;
      return;
    }

    // Copy the screen: surfaces at the back, media above them, words on top.
    const surfaces = surfaceNodes(main, width, height);
    const media = mediaNodes(main, width, height);
    const styles = new Map<Element, CSSStyleDeclaration>();
    const words = group(collectWords(main, width, height), MAX_PIECES - surfaces.length - media.length).map((word) => ({
      node: wordNode(word, styles),
      rect: word.rect,
    }));
    const world = document.createElement('div');
    Object.assign(world.style, { position: 'absolute', inset: '0', transformOrigin: `${width / 2}px ${height / 2}px` });
    const pieces: Piece[] = [...surfaces, ...media, ...words].slice(-MAX_PIECES).map(({ node, rect }) => {
      world.append(node);
      return { node, x: rect.left, y: rect.top, w: rect.width, h: rect.height, vx: 0, vy: 0, rotation: 0, spin: 0, scale: 1, releaseAt: 0, gone: false };
    });
    const drawing = neckDrawing(width, height);
    // The stage takes the page's own background, so the navbar and anything else outside <main>
    // drop out with it; a black layer deepens as the sand drains.
    // The body paints a gradient, so its image is copied along with its colour.
    const page = getComputedStyle(document.body);
    Object.assign(stage.style, { backgroundColor: page.backgroundColor, backgroundImage: page.backgroundImage });
    const shade = document.createElement('div');
    Object.assign(shade.style, { position: 'absolute', inset: '0', backgroundColor: '#000', opacity: '0' });
    stage.append(shade, world, drawing);
    main.style.visibility = 'hidden';

    // 1. The hourglass turns over.
    await world.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(180deg)' }], { duration: FLIP_MS, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' }).finished.catch(() => {});
    if (stopped) return;
    for (const piece of pieces) {
      piece.x = width - piece.x - piece.w;
      piece.y = height - piece.y - piece.h;
      piece.rotation = 180;
    }
    drawing.style.opacity = '1';

    // 2. Grains nearest the neck run first, as in a real hourglass.
    const order = [...pieces].sort((a, b) => b.y + b.h - (a.y + a.h));
    order.forEach((piece, rank) => {
      piece.releaseAt = (rank / order.length) * RELEASE_S + Math.random() * 0.15;
      piece.vx = (Math.random() - 0.5) * 60;
      piece.spin = (Math.random() - 0.5) * 360;
    });

    // 3. Gravity, with the funnel walls steering grains into the neck.
    const { x: neckX, y: neckY, half: neckHalf, top: funnelTop } = neck(width, height);
    const render = (piece: Piece) => {
      piece.node.style.transform = `translate3d(${piece.x}px, ${piece.y}px, 0) rotate(${piece.rotation}deg) scale(${piece.scale})`;
    };
    pieces.forEach(render);
    let elapsed = 0;
    let last = await frame();
    let remaining = pieces.length;
    while (!stopped && remaining > 0 && elapsed < MAX_FALL_S) {
      const now = await frame();
      const step = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      elapsed += step;
      for (const piece of pieces) {
        if (piece.gone || elapsed < piece.releaseAt) continue;
        piece.vy += GRAVITY * step;
        piece.vx *= 0.99;
        piece.x += piece.vx * step;
        piece.y += piece.vy * step;
        piece.rotation += piece.spin * step;
        const bottom = piece.y + piece.h;
        if (bottom > funnelTop && piece.y < neckY) {
          const t = Math.min(1, Math.max(0, (bottom - funnelTop) / (neckY - funnelTop)));
          piece.scale = 1 - 0.65 * t;
          const halfWidth = width / 2 + (neckHalf - width / 2) * t;
          const limit = Math.max(halfWidth - (piece.w * piece.scale) / 2, 0);
          const offset = piece.x + piece.w / 2 - neckX;
          if (Math.abs(offset) > limit) {
            // A grain meeting the wall slides along it toward the neck.
            piece.x = neckX + Math.sign(offset) * limit - piece.w / 2;
            piece.vx = -Math.sign(offset) * Math.abs(piece.vy) * 0.35;
            piece.vy *= 0.92;
          }
        }
        if (piece.y > height + 40) {
          piece.gone = true;
          piece.node.remove();
          remaining--;
        } else {
          render(piece);
        }
      }
      shade.style.opacity = String(Math.pow(1 - remaining / pieces.length, 1.5));
    }
    if (stopped) return;

    // 4. The last grains are through: black, ready for the city.
    world.remove();
    drawing.style.opacity = '0';
    shade.style.opacity = '1';
    finished = true;
  })();

  return { done, restore };
}
