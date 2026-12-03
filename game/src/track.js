// Track geometry for APEXLINE. A circuit is a closed loop of control points;
// this module turns it into a densely sampled centreline (Catmull-Rom), works
// out curvature so the AI knows where the road bites, scatters themed scenery
// and coin rings, and answers the two questions the physics asks every step:
// where am I on the lap, and how far is the asphalt's edge?

// Small deterministic RNG (mulberry32) so a seed always grows the same world.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One circuit definition: control points (x, y) in world units, road width,
// and a theme the renderer paints from. All three circuits are original
// layouts drawn for this game.
export const TRACK_DEFS = [
  {
    id: 'azure',
    name: 'Azure Coast',
    sub: 'Round 1 · Sunset over the bay',
    laps: 3,
    halfWidth: 92,
    seed: 1207,
    points: [
      [0, -760], [430, -820], [820, -640], [1010, -260], [900, 120],
      [1030, 430], [760, 700], [380, 620], [120, 830], [-320, 800],
      [-620, 520], [-540, 180], [-830, -60], [-760, -430], [-420, -560],
    ],
    theme: {
      sky: '#2b1a3a', ground: '#c98d4e', groundAlt: '#bd813f',
      road: '#4a4a52', roadEdge: '#e8e4da', curbA: '#d8452e', curbB: '#f2ede2',
      line: '#f5d76e', water: '#274b73', waterHi: '#3a6ea8',
      decor: 'palm', grandstand: '#7a4a8f',
    },
  },
  {
    id: 'neon',
    name: 'Neon District',
    sub: 'Round 2 · Midnight in the city',
    laps: 3,
    halfWidth: 84,
    seed: 4471,
    points: [
      [0, -700], [520, -740], [880, -480], [760, -120], [980, 240],
      [700, 560], [300, 470], [60, 760], [-380, 720], [-700, 470],
      [-560, 120], [-860, -140], [-700, -520], [-360, -640],
    ],
    theme: {
      sky: '#05070f', ground: '#232733', groundAlt: '#1d212c',
      road: '#33333d', roadEdge: '#67e8f9', curbA: '#e83e8c', curbB: '#22222b',
      line: '#a5f3fc', water: '#0d1b2e', waterHi: '#16324f',
      decor: 'tower', grandstand: '#31435f',
    },
  },
  {
    id: 'alpine',
    name: 'Alpine Pass',
    sub: 'Round 3 · The mountain finale',
    laps: 3,
    halfWidth: 78,
    seed: 9021,
    points: [
      [0, -820], [380, -700], [700, -780], [940, -480], [720, -190],
      [950, 90], [760, 420], [430, 360], [300, 700], [-60, 830],
      [-470, 700], [-690, 400], [-500, 90], [-820, -160], [-640, -520],
      [-300, -640],
    ],
    theme: {
      sky: '#87a6c4', ground: '#5d7052', groundAlt: '#54684b',
      road: '#55565c', roadEdge: '#e8e4da', curbA: '#d8452e', curbB: '#f2ede2',
      line: '#ffffff', water: '#39586e', waterHi: '#4d7591',
      decor: 'pine', grandstand: '#6b4a35',
    },
  },
];

const SAMPLE_EVERY = 14; // world units between centreline samples

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

// Build the sampled centreline for a definition: position, heading, curvature
// and cumulative distance at every sample, plus scenery and coin placements.
export function buildTrack(def) {
  const pts = def.points.map(([x, y]) => ({ x, y }));
  const n = pts.length;
  const raw = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i + n - 1) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    // Estimate this segment's length to pick a step count near SAMPLE_EVERY.
    const approx = Math.hypot(p2.x - p1.x, p2.y - p1.y) * 1.25;
    const steps = Math.max(6, Math.round(approx / SAMPLE_EVERY));
    for (let s = 0; s < steps; s += 1) raw.push(catmullRom(p0, p1, p2, p3, s / steps));
  }
  const count = raw.length;
  const samples = new Array(count);
  let length = 0;
  for (let i = 0; i < count; i += 1) {
    const cur = raw[i];
    const nxt = raw[(i + 1) % count];
    const dx = nxt.x - cur.x;
    const dy = nxt.y - cur.y;
    const seg = Math.hypot(dx, dy) || 1;
    if (i > 0) length += seg;
    samples[i] = {
      x: cur.x, y: cur.y,
      tx: dx / seg, ty: dy / seg,       // tangent (direction of travel)
      nx: -dy / seg, ny: dx / seg,      // left-hand normal
      dist: length, seg,
      curve: 0,
    };
  }
  const totalLength = length + samples[count - 1].seg;
  // Curvature: heading change per unit distance, smoothed over a window so a
  // single kink does not read as a hairpin.
  for (let i = 0; i < count; i += 1) {
    let turn = 0;
    const W = 5;
    for (let k = -W; k < W; k += 1) {
      const a = samples[(i + k + count) % count];
      const b = samples[(i + k + 1 + count) % count];
      const cross = a.tx * b.ty - a.ty * b.tx;
      const dot = a.tx * b.tx + a.ty * b.ty;
      turn += Math.atan2(cross, dot);
    }
    const span = samples[(i + W) % count].dist - samples[(i - W + count) % count].dist;
    samples[i].curve = turn / Math.max(60, Math.abs(span) < 1 ? totalLength + span : span);
  }

  const rng = makeRng(def.seed);
  const decor = [];
  // Scenery sits off the road: pick a sample, step sideways past the edge.
  for (let i = 0; i < 190; i += 1) {
    const s = samples[Math.floor(rng() * count)];
    const side = rng() < 0.5 ? -1 : 1;
    const off = def.halfWidth + 40 + rng() * 300;
    decor.push({
      x: s.x + s.nx * off * side,
      y: s.y + s.ny * off * side,
      r: 12 + rng() * 26,
      kind: Math.floor(rng() * 3),
      shade: rng(),
    });
  }
  // Coin rings: short arcs of gold on the racing line, two groups per lap.
  const coins = [];
  for (let g = 0; g < 6; g += 1) {
    const start = Math.floor((g / 6) * count + rng() * 20) % count;
    for (let k = 0; k < 5; k += 1) {
      const s = samples[(start + k * 2) % count];
      const lat = Math.sin(k * 0.9 + g) * def.halfWidth * 0.35;
      coins.push({ x: s.x + s.nx * lat, y: s.y + s.ny * lat, taken: false, phase: rng() * 6.28 });
    }
  }
  // World bounds for the camera and the backdrop water/ground patches.
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const s of samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  return {
    def, samples, count, totalLength,
    halfWidth: def.halfWidth, decor, coins,
    bounds: { minX: minX - 700, maxX: maxX + 700, minY: minY - 700, maxY: maxY + 700 },
  };
}

// Nearest centreline sample to a point, searching near a hint index first
// (cars move a few samples per step, so the hint is almost always right).
export function locate(track, x, y, hint) {
  const { samples, count } = track;
  let best = hint;
  let bestD = Infinity;
  for (let k = -14; k <= 14; k += 1) {
    const i = (hint + k + count) % count;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the hint was stale (teleport, reset), fall back to a coarse full scan.
  if (bestD > 400 * 400) {
    for (let i = 0; i < count; i += 7) {
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    for (let k = -7; k <= 7; k += 1) {
      const i = (best + k + count) % count;
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const s = samples[best];
  const relX = x - s.x;
  const relY = y - s.y;
  const along = relX * s.tx + relY * s.ty;      // distance past the sample
  const lateral = relX * s.nx + relY * s.ny;    // signed distance off centre
  return { index: best, along, lateral, dist: s.dist + along };
}

// The sample a given lap-distance belongs to (for AI lookahead and respawn).
export function sampleAt(track, dist) {
  const { samples, count, totalLength } = track;
  let d = dist % totalLength;
  if (d < 0) d += totalLength;
  // Binary search over cumulative distance.
  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].dist <= d) lo = mid; else hi = mid - 1;
  }
  return { sample: samples[lo], index: lo };
}
