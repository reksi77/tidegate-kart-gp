// Tidegate Kart GP — track definitions, spline geometry, surfaces, tidegates.
//
// The one mechanic nobody else has: every lap the two floodgates flip.
// One shortcut channel drains open (fast, sandy), the other floods shut
// (slow water, splashes). Gate lights, a banner and the minimap announce
// which channel is open, so the racing line changes every single lap.

export const ROAD_W = 168;          // road ribbon width, world units
export const CHANNEL_W = 118;       // shortcut channel width
export const CHECKPOINTS = [0.08, 0.42, 0.56, 0.88]; // fractions of lap, clear of both channels

// Deterministic RNG so demo scenes and decor are identical every load.
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Three original lagoon layouts. Points are a closed Catmull-Rom loop.
export const TRACKS = [
  {
    id: 'lagoon', name: 'Lagoon Loop', sub: 'Wide sweepers, twin tidegates',
    sky: ['#7fe3d4', '#1b8fa8'], sand: '#f4dc9e', road: '#4a5568',
    points: [[420,900],[700,560],[1150,430],[1650,470],[2050,640],[2280,980],
             [2140,1330],[1760,1520],[1280,1460],[900,1580],[560,1400],[380,1150]],
  },
  {
    id: 'coral', name: 'Coral S-Curves', sub: 'Tight esses, drift heaven',
    sky: ['#ffd9a0', '#e2703a'], sand: '#f7e3b0', road: '#51455a',
    points: [[450,1250],[650,760],[1050,900],[1250,520],[1700,430],[2050,700],
             [1900,1080],[2200,1400],[1750,1600],[1250,1380],[850,1620],[520,1520]],
  },
  {
    id: 'mangrove', name: 'Mangrove Ring', sub: 'Long straights, late braking',
    sky: ['#b8f0c8', '#2e7d5b'], sand: '#eedd9e', road: '#45524e',
    points: [[500,1000],[620,560],[1150,400],[1800,420],[2250,700],[2320,1150],
             [2000,1500],[1450,1620],[950,1500],[600,1580],[420,1320]],
  },
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Build sampled centerline + shortcuts + item rows + boost pads + decor.
export function buildTrack(def, seed = 7) {
  const pts = def.points, n = pts.length, samples = [];
  const per = 46;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / per);
      samples.push({ x, y, s: 0, tx: 0, ty: 0, curv: 0 });
    }
  }
  let L = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i], b = samples[(i + 1) % samples.length];
    a.s = L;
    L += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < samples.length; i++) {
    const a = samples[(i - 3 + samples.length) % samples.length];
    const b = samples[(i + 3) % samples.length];
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    samples[i].tx = (b.x - a.x) / d; samples[i].ty = (b.y - a.y) / d;
    const c = samples[(i + 14) % samples.length];
    const ang1 = Math.atan2(samples[i].ty, samples[i].tx);
    const ang2 = Math.atan2(c.y - samples[i].y, c.x - samples[i].x);
    let da = ang2 - ang1;
    while (da > Math.PI) da -= 2 * Math.PI;
    while (da < -Math.PI) da += 2 * Math.PI;
    samples[i].curv = Math.abs(da);
  }

  const at = (frac, lat = 0) => {
    const idx = Math.floor(frac * samples.length) % samples.length;
    const p = samples[idx];
    return { x: p.x - p.ty * lat, y: p.y + p.tx * lat, idx, tx: p.tx, ty: p.ty };
  };

  // Two tidegate shortcut channels: chords that cut a bend each.
  const mkChannel = (f0, f1, name) => {
    const A = at(f0), B = at(f1);
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
    // bow the channel slightly toward track centre for a readable arc
    const cx = 1350, cy = 1000;
    const bow = 0.16;
    const qx = mx + (cx - mx) * bow, qy = my + (cy - my) * bow;
    const path = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, u = 1 - t;
      path.push({ x: u * u * A.x + 2 * u * t * qx + t * t * B.x,
                  y: u * u * A.y + 2 * u * t * qy + t * t * B.y });
    }
    return { name, f0, f1, a: A, b: B, path, open: true };
  };
  const channels = [mkChannel(0.17, 0.35, 'WEST GATE'), mkChannel(0.61, 0.79, 'EAST GATE')];

  // Item-box rows (4 across) and boost pads, placed off the racing line too.
  const boxes = [];
  for (const f of [0.12, 0.38, 0.52, 0.84]) {
    for (const lat of [-54, -18, 18, 54]) {
      const p = at(f, lat);
      boxes.push({ x: p.x, y: p.y, active: true, timer: 0, phase: boxes.length * 0.7 });
    }
  }
  const pads = [];
  for (const [f, lat] of [[0.05, 0], [0.30, -30], [0.47, 34], [0.70, 30], [0.93, -26]]) {
    const p = at(f, lat);
    pads.push({ x: p.x, y: p.y, ang: Math.atan2(p.ty, p.tx) });
  }

  // Seeded decor kept clear of the road ribbon.
  const rnd = mulberry(seed * 977 + def.id.length * 131);
  const decor = [];
  for (let i = 0; i < 260 && decor.length < 120; i++) {
    const x = 120 + rnd() * 2460, y = 140 + rnd() * 1720;
    let dMin = 1e9;
    for (let j = 0; j < samples.length; j += 6) {
      const d = Math.hypot(samples[j].x - x, samples[j].y - y);
      if (d < dMin) dMin = d;
    }
    if (dMin < ROAD_W / 2 + 46) continue;
    const inWater = dMin > ROAD_W / 2 + 150;
    decor.push({ x, y, kind: inWater ? (rnd() < 0.5 ? 'buoy' : 'wave') : (rnd() < 0.62 ? 'palm' : rnd() < 0.5 ? 'rock' : 'umbrella'),
                 r: 0.7 + rnd() * 0.7, rot: rnd() * Math.PI * 2 });
  }
  return { def, samples, L, at, channels, boxes, pads, decor };
}

// Which gate is open on a given lap: they strictly alternate.
export function applyGates(track, lap) {
  track.channels[0].open = lap % 2 === 1;
  track.channels[1].open = lap % 2 === 0;
  return track.channels[0].open ? track.channels[0] : track.channels[1];
}

function distToPath(path, x, y) {
  let best = 1e18;
  for (let i = 0; i < path.length - 1; i++) {
    const ax = path[i].x, ay = path[i].y, bx = path[i + 1].x, by = path[i + 1].y;
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
    if (d < best) best = d;
  }
  return best;
}

// Nearest centerline sample, searched in a window around a hint index.
export function nearest(track, x, y, hint = -1) {
  const S = track.samples, n = S.length;
  let best = 0, bd = 1e18;
  const scan = (i) => {
    const d = (S[i].x - x) ** 2 + (S[i].y - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  };
  if (hint >= 0) {
    for (let k = -70; k <= 110; k++) scan(((hint + k) % n + n) % n);
    if (bd > 420 * 420) { bd = 1e18; for (let i = 0; i < n; i += 2) scan(i); }
  } else {
    for (let i = 0; i < n; i++) scan(i);
  }
  return { idx: best, dist: Math.sqrt(bd), s: S[best].s, sample: S[best] };
}

// Surface under a point: 'road' | 'channel' (open shortcut) | 'flood' | 'sand' | 'water'
export function surfaceAt(track, x, y, nearDist) {
  if (nearDist <= ROAD_W / 2) return 'road';
  for (const ch of track.channels) {
    if (distToPath(ch.path, x, y) <= CHANNEL_W / 2) return ch.open ? 'channel' : 'flood';
  }
  return nearDist <= ROAD_W / 2 + 130 ? 'sand' : 'water';
}
