import {
  BoxGeometry,
  CanvasTexture,
  Color,
  EdgesGeometry,
  Fog,
  GridHelper,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  NearestFilter,
  PerspectiveCamera,
  Raycaster,
  RepeatWrapping,
  Scene,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { Building } from './cityModel';
import { type Facade, facadeTexture } from './facade';

// The Resume city in three.js: towers on a neon grid whose front and side carry their record as
// glowing text, a camera that dives in, flies slowly to one tower's face and reads down it, and
// clicks that pick a building. Imperative and framework-free; MatrixExperience owns its lifetime.

export interface CityScene {
  // Highlights the buildings and flies to the first; an empty list returns to the overview.
  focus: (ids: string[]) => void;
  dispose: () => void;
}

interface Options {
  reducedMotion: boolean;
  onPick: (id: string) => void;
  // The panel over the bottom of the canvas (the terminal): the view centres on the space above it.
  inset?: HTMLElement | null;
}

const PALETTE = {
  work: new Color('#00e5ff'),
  education: new Color('#ff2bd6'),
  annex: new Color('#00ff9c'),
  highlight: new Color('#ffffff'),
  grid: 0x126a7a,
  gridCentre: 0x00e5ff,
};
const FOOTPRINT = 3.2;
const ANNEX_FOOTPRINT = 2;
const DIM = 0.3;
const FLIGHT_S = 1.4;
const DIVE_S = 2.4;
const RISE_S = 1.2;
const ORBIT_SPEED = 0.05;
// Reading: a slower approach, then a drift down the record at a pace a visitor can follow.
const APPROACH_S = 2.6;
const READ_LINES_PER_S = 0.7;
const READ_PAUSE_S = 1.2;
// The face fills this much of the screen's width, and at least this many lines stay in view.
const FACE_FILL = 0.86;
const LINES_IN_VIEW = 14;
// The top of the view is kept clear for the header bar.
const HEADER_CLEAR = 0.1;
// While one tower is read, the rest step back further, so their labels do not compete with it.
const READ_DIM = 0.12;
// Reduced motion backs off to hold a whole record, but no further than this, so it stays legible.
const STILL_LIMIT = 1.6;
// A slight turn off the face shows the tower's depth without skewing the text.
const READ_ANGLE = 0.14;

interface Tower {
  building: Building;
  size: number;
  facade: Facade;
  group: Group;
  body: Mesh<BoxGeometry, MeshBasicMaterial[]>;
  edges: LineSegments<EdgesGeometry, LineBasicMaterial>;
  label: Sprite;
  tint: Color;
}

interface Flight {
  fromPosition: Vector3;
  toPosition: Vector3;
  fromTarget: Vector3;
  toTarget: Vector3;
  start: number;
  duration: number;
}

// After the approach, the camera and its target sink together from the first line of the record to
// the last, then hold.
interface Drift {
  from: number;
  to: number;
  start: number;
  duration: number;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// A dark facade with scattered lit windows; current roles burn brighter.
function windowTexture(lit: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 64;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#02070a';
  context.fillRect(0, 0, 32, 64);
  for (let row = 0; row < 8; row++) {
    for (let column = 0; column < 4; column++) {
      if (Math.random() > lit) continue;
      context.fillStyle = `rgba(174, 252, 255, ${0.35 + Math.random() * 0.65})`;
      context.fillRect(column * 8 + 2, row * 8 + 2, 4, 4);
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = NearestFilter;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  return texture;
}

function labelSprite(text: string, colour: Color) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d')!;
  const font = 'bold 48px ui-monospace, SFMono-Regular, Menlo, monospace';
  context.font = font;
  canvas.width = Math.ceil(context.measureText(text).width) + 24;
  canvas.height = 64;
  context.font = font;
  context.fillStyle = `#${colour.getHexString()}`;
  context.textBaseline = 'middle';
  context.fillText(text, 12, 34);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const sprite = new Sprite(new SpriteMaterial({ map: texture, transparent: true, depthWrite: false, fog: true }));
  sprite.scale.set((canvas.width / canvas.height) * 0.9, 0.9, 1);
  return sprite;
}

function tintFor(building: Building) {
  if (building.annex) return PALETTE.annex;
  return building.district === 'education' ? PALETTE.education : PALETTE.work;
}

function createTower(building: Building, anisotropy: number): Tower {
  const size = building.annex ? ANNEX_FOOTPRINT : FOOTPRINT;
  const tint = tintFor(building);
  const geometry = new BoxGeometry(size, building.height, size);
  geometry.translate(0, building.height / 2, 0);
  const windows = windowTexture(building.current ? 0.7 : 0.35);
  windows.repeat.set(1, Math.max(1, Math.round(building.height / 3)));
  const facade = facadeTexture(building, size, anisotropy);
  const text = new MeshBasicMaterial({ map: facade.texture });
  const back = new MeshBasicMaterial({ map: windows });
  const roof = new MeshBasicMaterial({ color: 0x010607 });
  // Each face keeps its own colour; dimming scales it rather than replacing it.
  for (const material of [text, back, roof]) material.userData.base = material.color.clone();
  // BoxGeometry faces: +x, -x, +y, -y, +z, -z. The front (+z) and the right side (+x) face the
  // default view and carry the record; the back keeps lit windows.
  const body = new Mesh(geometry, [text, back, roof, roof, text, back]);
  body.userData.id = building.id;
  const edges = new LineSegments(new EdgesGeometry(geometry), new LineBasicMaterial({ color: tint.clone(), transparent: true }));
  const label = labelSprite(building.handle.toUpperCase(), tint);
  label.position.set(0, building.height + 1.1, 0);
  const group = new Group();
  group.position.set(building.x, 0, building.z);
  group.add(body, edges, label);
  return { building, size, facade, group, body, edges, label, tint };
}

export function createCityScene(canvas: HTMLCanvasElement, city: Building[], { reducedMotion, onPick, inset }: Options): CityScene | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000);

  const scene = new Scene();
  scene.fog = new Fog(0x000000, 35, 120);
  const xs = city.map(({ x }) => x);
  const zs = city.map(({ z }) => z);
  const centre = new Vector3((Math.min(...xs) + Math.max(...xs)) / 2, 0, (Math.min(...zs) + Math.max(...zs)) / 2);
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs));

  const grid = new GridHelper(240, 120, PALETTE.gridCentre, PALETTE.grid);
  grid.position.set(centre.x, 0, centre.z);
  scene.add(grid);
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const towers = city.map((building) => createTower(building, anisotropy));
  towers.forEach(({ group }) => scene.add(group));

  // The aspect is known now, so the opening dive already aims at a view that fits.
  const camera = new PerspectiveCamera(55, canvas.clientWidth / Math.max(canvas.clientHeight, 1), 0.1, 400);
  const overviewTarget = centre.clone().setY(4);
  // Narrow screens pull the camera back until the whole city fits across.
  const widthFactor = () => Math.max(1, 1 / camera.aspect);
  const overviewRadius = () => (span * 0.75 + 16) * Math.sqrt(widthFactor());
  const overviewHeight = () => (span * 0.45 + 10) * Math.sqrt(widthFactor());
  let orbitAngle = Math.PI / 5;
  const overviewPosition = () =>
    new Vector3(centre.x + Math.sin(orbitAngle) * overviewRadius(), overviewHeight(), centre.z + Math.cos(orbitAngle) * overviewRadius());
  // Focused views look down steeply from the front right, so front-row towers never block them.
  const viewDirection = new Vector3(0.45, 0.85, 0.6).normalize();

  const lookAt = overviewTarget.clone();
  let flight: Flight | null = null;
  let drift: Drift | null = null;
  let afterFlight: (() => void) | null = null;
  let focused: string[] = [];
  let clock = 0;
  // The share of the canvas height the terminal covers, kept by resize().
  let covered = 0;
  const halfFov = () => Math.tan((camera.fov * Math.PI) / 360);

  const flyTo = (position: Vector3, target: Vector3, duration: number) => {
    drift = null;
    afterFlight = null;
    if (reducedMotion || duration === 0) {
      flight = null;
      camera.position.copy(position);
      lookAt.copy(target);
      camera.lookAt(lookAt);
      return;
    }
    flight = { fromPosition: camera.position.clone(), toPosition: position, fromTarget: lookAt.clone(), toTarget: target, start: clock, duration };
  };

  // The dive: from high above, down to the city, while the towers rise from the grid.
  if (reducedMotion) {
    flyTo(overviewPosition(), overviewTarget, 0);
  } else {
    camera.position.set(centre.x, 110, centre.z + 8);
    camera.lookAt(centre);
    lookAt.copy(centre);
    flyTo(overviewPosition(), overviewTarget, DIVE_S);
    towers.forEach(({ group }) => group.scale.set(1, 0.001, 1));
  }

  // The tower being read, so a resize can frame it again.
  let reading: Tower | null = null;

  // Towers standing between a read face and the camera step aside while it is read, and so do towers
  // the camera passes inside during the approach (path: points on the ground it flies from and to).
  // The read tower's own label hides too: it would sit over the header.
  const clearView = (target: Tower | null, path: Vector3[] = []) => {
    for (const tower of towers) {
      const { x, z } = tower.building;
      const inFront = !!target && z > target.building.z + 0.5 && Math.abs(x - target.building.x) < (tower.size + target.size) / 2 + 1.5;
      const onPath = path.some((point) => Math.abs(point.x - x) < tower.size / 2 + 0.6 && Math.abs(point.z - z) < tower.size / 2 + 0.6);
      tower.group.visible = tower === target || !(inFront || onPath);
      tower.label.visible = tower !== target;
    }
  };

  const applyHighlight = () => {
    const dim = focused.length === 1 ? READ_DIM : DIM;
    for (const tower of towers) {
      const active = !focused.length || focused.includes(tower.building.id);
      for (const material of tower.body.material) material.color.copy(material.userData.base as Color).multiplyScalar(active ? 1 : dim);
      tower.edges.material.opacity = active ? 1 : dim;
      tower.label.material.opacity = active ? 1 : dim;
      if (!focused.includes(tower.building.id)) tower.edges.material.color.copy(tower.tint);
    }
  };

  // One building: fly slowly to its front face, close enough to read, then drift down its record.
  const read = (tower: Tower, instant = false) => {
    reading = tower;
    const { building, size, facade } = tower;
    const aspect = camera.aspect;
    const visible = Math.max(0.35, 1 - covered);
    const line = facade.line * building.height;
    const byWidth = size / FACE_FILL / (2 * halfFov() * aspect);
    const byLines = (LINES_IN_VIEW * line) / (2 * halfFov() * visible);
    const top = building.height * (1 - facade.recordTop);
    const bottom = building.height * (1 - facade.recordBottom);
    // Reduced motion gets one still view that holds the whole record instead of a drift.
    const whole = (top - bottom + 2 * line) / (2 * halfFov() * visible * (1 - HEADER_CLEAR));
    const byRecord = reducedMotion ? Math.min(whole, Math.max(byWidth, byLines) * STILL_LIMIT) : 0;
    const distance = Math.max(byWidth, byLines, byRecord);
    const span = 2 * distance * halfFov() * visible;
    const first = Math.min(top - span / 2 + line + span * HEADER_CLEAR, building.height * 0.98);
    const last = Math.max(bottom + span / 2 - line, span / 2);
    // A record too long for the still view starts at its top; the terminal prints all of it.
    const start = reducedMotion ? (whole <= distance ? (top + bottom) / 2 + (span * HEADER_CLEAR) / 2 : first) : first;
    const face = new Vector3(building.x, start, building.z + size / 2);
    const position = face.clone().add(new Vector3(Math.sin(READ_ANGLE) * distance, 0, Math.cos(READ_ANGLE) * distance));
    clearView(tower, [camera.position.clone(), position]);
    flyTo(position, face, instant ? 0 : APPROACH_S);
    const sink = reducedMotion || last >= first ? null : () => {
      drift = { from: first, to: last, start: clock + READ_PAUSE_S, duration: (first - last) / line / READ_LINES_PER_S };
    };
    const arrive = () => {
      clearView(tower, [position]);
      sink?.();
    };
    if (flight) afterFlight = arrive;
    else arrive();
  };

  const focus = (ids: string[]) => {
    focused = ids.filter((id) => towers.some(({ building }) => building.id === id));
    applyHighlight();
    const chosen = towers.filter(({ building }) => focused.includes(building.id)).map(({ building }) => building);
    reading = null;
    if (chosen.length === 1) {
      read(towers.find(({ building }) => building.id === chosen[0].id)!);
      return;
    }
    clearView(null);
    if (!chosen.length || chosen.length > 4) {
      flyTo(overviewPosition(), overviewTarget, FLIGHT_S);
      return;
    }
    // Frame every chosen building: aim at their middle, back off by their spread and height.
    const middle = new Vector3(
      chosen.reduce((sum, { x }) => sum + x, 0) / chosen.length,
      0,
      chosen.reduce((sum, { z }) => sum + z, 0) / chosen.length,
    );
    const spread = Math.max(...chosen.map(({ x, z }) => Math.hypot(x - middle.x, z - middle.z)));
    const top = Math.max(...chosen.map(({ height }) => height));
    const target = middle.clone().setY(top * 0.45);
    const distance = Math.max(18, spread * 1.8 + top * 0.9 + 10) * Math.sqrt(widthFactor());
    flyTo(target.clone().addScaledVector(viewDirection, distance), target, FLIGHT_S);
  };

  let size: { width: number; height: number } | null = null;
  const resize = () => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const rotated = !!size && (size.width !== width || size.height !== height);
    size = { width, height };
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Shift the picture up by half the panel, so the city centres in the visible space.
    // Centre on the space above the terminal at its tallest, so the picture does not slide as replies
    // grow the terminal; its maximum height is resolved to pixels by the browser.
    const tallest = inset ? Number.parseFloat(getComputedStyle(inset).maxHeight) : 0;
    const panel = inset ? Math.min(Number.isFinite(tallest) ? Math.max(tallest, inset.offsetHeight) : inset.offsetHeight, height * 0.6) : 0;
    covered = panel / height;
    camera.setViewOffset(width, height, 0, panel / 2, width, height);
    camera.updateProjectionMatrix();
    // A rotation or a resized window reframes the face being read, at once.
    if (rotated && reading && !flight) read(reading, true);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  if (inset) observer.observe(inset);
  resize();

  let last = performance.now();
  const tick = (now: number) => {
    const step = Math.min((now - last) / 1000, 1 / 20);
    last = now;
    clock += step;

    if (!reducedMotion) {
      towers.forEach(({ group }, index) => {
        const t = Math.min(1, Math.max(0, (clock - 0.3 - index * 0.05) / RISE_S));
        group.scale.y = Math.max(0.001, ease(t));
      });
    }

    if (flight) {
      const t = Math.min(1, (clock - flight.start) / flight.duration);
      const k = ease(t);
      camera.position.lerpVectors(flight.fromPosition, flight.toPosition, k);
      lookAt.lerpVectors(flight.fromTarget, flight.toTarget, k);
      if (t === 1) {
        flight = null;
        afterFlight?.();
        afterFlight = null;
      }
    } else if (drift) {
      // Linear, so the lines pass at an even, readable pace.
      const t = Math.min(1, Math.max(0, (clock - drift.start) / drift.duration));
      const y = drift.from + (drift.to - drift.from) * t;
      camera.position.y = y;
      lookAt.y = y;
      if (t === 1) drift = null;
    } else if (!focused.length && !reducedMotion) {
      // Idle: a slow orbit around the city.
      orbitAngle += step * ORBIT_SPEED;
      camera.position.copy(overviewPosition());
      lookAt.copy(overviewTarget);
    }
    camera.lookAt(lookAt);

    // Selected towers pulse between their colour and white.
    const pulse = reducedMotion ? 0.5 : (Math.sin(clock * 4) + 1) / 2;
    for (const tower of towers) {
      if (focused.includes(tower.building.id)) tower.edges.material.color.lerpColors(tower.tint, PALETTE.highlight, pulse);
    }
    renderer.render(scene, camera);
  };

  // Stop drawing while the tab is hidden.
  const onVisibility = () => {
    last = performance.now();
    renderer.setAnimationLoop(document.hidden ? null : tick);
  };
  document.addEventListener('visibilitychange', onVisibility);
  renderer.setAnimationLoop(tick);

  // A click, not a drag, on a tower picks it.
  const raycaster = new Raycaster();
  const pointer = new Vector2();
  let down: { x: number; y: number } | null = null;
  const onPointerDown = (event: PointerEvent) => {
    down = { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event: PointerEvent) => {
    if (!down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 6) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    // The raycaster ignores visibility, so towers stepped aside for reading are left out by hand.
    const hit = raycaster.intersectObjects(towers.filter(({ group }) => group.visible).map(({ body }) => body))[0];
    if (hit) onPick(hit.object.userData.id as string);
  };
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);

  const dispose = () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointerup', onPointerUp);
    for (const { body, edges, label } of towers) {
      body.geometry.dispose();
      for (const material of new Set(body.material)) {
        material.map?.dispose();
        material.dispose();
      }
      edges.geometry.dispose();
      edges.material.dispose();
      label.material.map?.dispose();
      label.material.dispose();
    }
    grid.dispose();
    renderer.dispose();
    // dispose() keeps the context alive until garbage collection; browsers cap live contexts.
    renderer.forceContextLoss();
  };

  return { focus, dispose };
}
