/**
 * patterns — one small dot-matrix sketch per experiment, keyed by its slug in
 * experienceConfig. Each is a pure function of a cell's position and the time
 * in seconds, returning how full that cell should be from 0 to 1.
 *
 * Positions are centred on the sketch and scaled so its safe area spans -1 to 1
 * on both axes, with y pointing down. Every sketch fades to nothing outside it.
 */
const TAU = Math.PI * 2;

export const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export const clamp01 = (value) => Math.min(1, Math.max(0, value));

const smoothstep = (from, to, value) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

const flower = (x, y, t) => {
  const r = Math.hypot(x, y);
  const angle = Math.atan2(y, x) + t * 0.15;
  const petalEdge = 0.62 + 0.3 * Math.cos(angle * 6);
  const heart = smoothstep(0.2, 0.12, r);
  const veins = 0.62 + 0.38 * Math.cos(r * 16 - t * 1.5);
  return Math.max(heart, smoothstep(petalEdge, petalEdge - 0.2, r) * smoothstep(0.2, 0.3, r) * veins);
};

const BAR_COUNT = 9;

const bars = (x, y, t) => {
  if (Math.abs(x) > 1 || Math.abs(y) > 0.95) return 0;
  const column = Math.floor(((x + 1) / 2) * BAR_COUNT);
  const density = 1 + Math.floor(hash(column, 1) * 5);
  const speed = 0.15 + hash(column, 2) * 0.5;
  const phase = y * density + t * speed + hash(column, 3);
  return phase - Math.floor(phase) < 0.35 + hash(column, 4) * 0.3 ? 1 : 0;
};

const CUBE_HALF_EXTENT = 0.52;
const CUBE_FACE_SHADES = [0.95, 0.35, 0.65];

const cube = (x, y, t) => {
  const [sinA, cosA] = [Math.sin(t * 0.5), Math.cos(t * 0.5)];
  const [sinB, cosB] = [Math.sin(0.6), Math.cos(0.6)];
  const toLocal = (px, py, pz) => {
    const tiltedY = py * cosB - pz * sinB;
    const tiltedZ = py * sinB + pz * cosB;
    return [px * cosA - tiltedZ * sinA, tiltedY, px * sinA + tiltedZ * cosA];
  };
  const origin = toLocal(x, y, -3);
  const direction = toLocal(0, 0, 1);

  let near = -Infinity;
  let far = Infinity;
  let nearAxis = 0;
  for (let axis = 0; axis < 3; axis++) {
    const inverse = 1 / (direction[axis] || 1e-6);
    const a = (-CUBE_HALF_EXTENT - origin[axis]) * inverse;
    const b = (CUBE_HALF_EXTENT - origin[axis]) * inverse;
    if (Math.min(a, b) > near) {
      near = Math.min(a, b);
      nearAxis = axis;
    }
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far ? CUBE_FACE_SHADES[nearAxis] : 0;
};

const scatter = (x, y, t) => {
  const r = Math.hypot(x, y);
  const seed = hash(Math.round(x * 40), Math.round(y * 40));
  const twinkle = 0.55 + 0.45 * Math.sin(t * 2 + seed * TAU);
  return seed > 0.45 + r * 0.5 ? twinkle * smoothstep(1.1, 0.7, r) : 0;
};

const plasma = (x, y, t) => {
  const warpX = x + 0.35 * Math.sin(y * 4 + t);
  const warpY = y + 0.35 * Math.cos(x * 4 - t * 0.8);
  const bands = 0.5 + 0.5 * Math.sin((warpX + warpY) * 8 + t);
  return bands * smoothstep(1, 0.8, Math.hypot(x, y));
};

const waves = (x, y, t) => {
  if (Math.abs(x) > 1.1) return 0;
  let value = 0;
  for (let i = 0; i < 3; i++) {
    const crest = 0.42 * Math.sin(x * (3 + i) + t * (1 + i * 0.3) + i * 2);
    value = Math.max(value, smoothstep(0.16, 0.02, Math.abs(y - crest)) * (1 - i * 0.28));
  }
  return value;
};

const PENTAGON_SECTOR = TAU / 5;

const portal = (x, y, t) => {
  const r = Math.hypot(x, y);
  const angle = Math.atan2(x, -y) + Math.PI / 5;
  const withinSector = angle - Math.floor(angle / PENTAGON_SECTOR) * PENTAGON_SECTOR;
  const distance = r * Math.cos(withinSector - PENTAGON_SECTOR / 2) * 1.18;
  if (distance > 0.95) return 0;
  if (distance > 0.7) return 1;
  if (distance > 0.62) return 0;
  return 0.5 + 0.5 * Math.sin(distance * 18 + t * 3);
};

const GLYPHS = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
};
const ASCII_WORD = "ASCII";
const SECONDS_PER_GLYPH = 0.9;

const ascii = (x, y, t) => {
  const glyph = GLYPHS[ASCII_WORD[Math.floor(t / SECONDS_PER_GLYPH) % ASCII_WORD.length]];
  const column = Math.floor((x / 1.3 + 0.5) * 5);
  const row = Math.floor((y / 1.8 + 0.5) * 7);
  return glyph[row]?.[column] === "1" ? 1 : 0;
};

const TILES_ACROSS = 8;

const tiles = (x, y, t) => {
  if (Math.abs(x) > 1 || Math.abs(y) > 1) return 0;
  const tileX = Math.floor(((x + 1) / 2) * TILES_ACROSS);
  const tileY = Math.floor(((y + 1) / 2) * TILES_ACROSS);
  const drift = Math.sin(tileX * 0.9 + t * 0.6) + Math.cos(tileY * 0.8 - t * 0.45);
  if (drift < -0.1) return 0;
  return (tileX + tileY) % 2 === 0 ? 1 : 0.4;
};

export const patterns = {
  flower,
  rects: bars,
  animalPage: cube,
  pointCloud: scatter,
  shaders: plasma,
  sineWave: waves,
  portalblend: portal,
  ascii,
  tiles,
};

export const patternFor = (slug) => patterns[slug] ?? plasma;
