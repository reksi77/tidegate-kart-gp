// Tidegate Kart GP — racers: player physics, drift tiers, AI drivers.
import { nearest, surfaceAt, CHECKPOINTS } from './track.js';

export const RACERS = [
  { name: 'YOU',   color: '#ffcf3f', suit: '#1d6fb8' },
  { name: 'MIRA',  color: '#ff5d73', suit: '#7b2d8b' },
  { name: 'KOBO',  color: '#39c2d7', suit: '#0f5e6b' },
  { name: 'PIPPA', color: '#7ee081', suit: '#2e7d32' },
  { name: 'JUNO',  color: '#b388ff', suit: '#4527a0' },
  { name: 'SALTY', color: '#ff9f43', suit: '#8d4e00' },
  { name: 'NOVA',  color: '#f5f6fa', suit: '#37474f' },
  { name: 'BRINE', color: '#4dd0a6', suit: '#00695c' },
];

export function makeKart(i, track) {
  // Two-wide starting grid behind the finish arch, pole on the inside.
  const row = Math.floor(i / 2), col = i % 2;
  const back = 140 + row * 94;
  const p = track.at(1 - back / track.L, col === 0 ? -42 : 42);
  return {
    i, name: RACERS[i].name, color: RACERS[i].color, suit: RACERS[i].suit,
    isPlayer: i === 0,
    x: p.x, y: p.y, ang: Math.atan2(p.ty, p.tx), vx: 0, vy: 0,
    speed: 0, steerVis: 0, hint: p.idx, s: track.L - back,
    lap: 1, cp: 0, progress: -back, finished: false, finishTime: 0,
    item: null, shield: 0, boost: 0, magnet: 0, spin: 0, immune: 0,
    drifting: 0, driftCharge: 0, driftDir: 0, offroad: false, surface: 'road',
    skill: i === 0 ? 1 : 0.93 + ((i * 37) % 10) * 0.012, // spread of AI pace
    latBias: ((i * 53) % 70) - 35, itemTimer: 2 + i, channelPlan: -1,
    wheel: 0, splash: 0,
  };
}

const SURFACE = {
  road:    { grip: 9.5, drag: 0.55, top: 1.00 },
  channel: { grip: 8.5, drag: 0.70, top: 0.97 },
  sand:    { grip: 5.0, drag: 2.60, top: 0.52 },
  flood:   { grip: 3.6, drag: 3.40, top: 0.40 },
  water:   { grip: 3.2, drag: 3.80, top: 0.36 },
};
export const BASE_TOP = 430; // world units / second on road

function wrapAngle(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

// Advance lap/checkpoint bookkeeping from the kart's arc-length position.
function trackProgress(k, track, raceLaps, now) {
  const frac = k.s / track.L;
  if (k.cp < CHECKPOINTS.length && frac >= CHECKPOINTS[k.cp] && frac < CHECKPOINTS[k.cp] + 0.18) k.cp++;
  if (k.prevFrac > 0.9 && frac < 0.1 && k.cp >= CHECKPOINTS.length && !k.finished) {
    k.lap++; k.cp = 0;
    if (k.lap > raceLaps) { k.finished = true; k.finishTime = now; }
    k.justLapped = true;
  }
  k.prevFrac = frac;
  k.progress = (Math.min(k.lap, raceLaps) - 1) * track.L + k.s;
  if (k.finished) k.progress = raceLaps * track.L + (1000 - k.finishTime);
}

// input: {throttle -1..1, steer -1..1, drift bool}
export function stepKart(k, input, track, dt, raceLaps, now) {
  const near = nearest(track, k.x, k.y, k.hint);
  k.hint = near.idx; k.s = near.s;
  k.surface = surfaceAt(track, k.x, k.y, near.dist);
  k.offroad = k.surface !== 'road' && k.surface !== 'channel';
  const surf = SURFACE[k.surface];

  if (k.spin > 0) {
    k.spin -= dt;
    k.ang += 11 * dt;                       // one full readable spin-out
    k.vx *= Math.exp(-2.4 * dt); k.vy *= Math.exp(-2.4 * dt);
  } else {
    const fwd = { x: Math.cos(k.ang), y: Math.sin(k.ang) };
    const fSpeed = k.vx * fwd.x + k.vy * fwd.y;

    // Drift: hold drift + steer at speed. Charge tiers: blue, then orange.
    const wantDrift = input.drift && Math.abs(input.steer) > 0.2 && fSpeed > 190;
    if (wantDrift && !k.drifting) { k.drifting = 1; k.driftDir = Math.sign(input.steer); k.driftCharge = 0; }
    if (k.drifting) {
      if (!input.drift || fSpeed < 130) {
        if (k.driftCharge > 1.15) k.boost = Math.max(k.boost, 0.85);       // orange tier
        else if (k.driftCharge > 0.45) k.boost = Math.max(k.boost, 0.45);  // blue tier
        k.drifting = 0; k.driftCharge = 0;
      } else {
        k.driftCharge += dt * (0.75 + Math.abs(input.steer) * 0.5);
      }
    }

    const turnRate = (k.drifting ? 2.55 : 2.05) * Math.min(1, Math.abs(fSpeed) / 160 + 0.25);
    k.ang += input.steer * turnRate * dt * (fSpeed < -10 ? -1 : 1);
    k.steerVis += ((k.drifting ? k.driftDir * 0.9 : input.steer) - k.steerVis) * Math.min(1, dt * 10);

    let top = BASE_TOP * surf.top * (k.isPlayer ? 1 : k.skill * (k.skillAdj || 1));
    if (k.boost > 0) { top = BASE_TOP * 1.42; k.boost -= dt; }
    if (k.magnet > 0) { top = Math.max(top, BASE_TOP * 1.16); k.magnet -= dt; }

    const accel = input.throttle > 0 ? 340 : input.throttle < 0 ? (fSpeed > 30 ? -520 : -190) : 0;
    k.vx += fwd.x * accel * dt; k.vy += fwd.y * accel * dt;

    // Grip: kill lateral velocity; drifting keeps a controlled slide.
    const nf = { x: Math.cos(k.ang), y: Math.sin(k.ang) };
    const vf = k.vx * nf.x + k.vy * nf.y;
    const vl = -k.vx * nf.y + k.vy * nf.x;
    const grip = surf.grip * (k.drifting ? 0.34 : 1);
    const vl2 = vl * Math.exp(-grip * dt);
    let vf2 = vf * Math.exp(-surf.drag * 0.32 * dt);
    if (vf2 > top) vf2 = Math.max(top, vf2 - 620 * dt);
    if (vf2 < -150) vf2 = -150;
    k.vx = nf.x * vf2 - nf.y * vl2;
    k.vy = nf.y * vf2 + nf.x * vl2;
  }

  k.x += k.vx * dt; k.y += k.vy * dt;
  k.x = Math.max(40, Math.min(2660, k.x));
  k.y = Math.max(40, Math.min(1960, k.y));
  k.speed = Math.hypot(k.vx, k.vy);
  k.wheel += k.speed * dt * 0.09;
  if (k.shield > 0) k.shield -= dt;
  if (k.immune > 0) k.immune -= dt;
  if (k.surface === 'flood' || k.surface === 'water') k.splash = Math.min(1, k.splash + dt * 4);
  else k.splash = Math.max(0, k.splash - dt * 3);

  const near2 = nearest(track, k.x, k.y, k.hint);
  k.hint = near2.idx; k.s = near2.s;
  trackProgress(k, track, raceLaps, now);
}

// AI: chase a look-ahead point on the racing line, or dive through an open
// tidegate channel when it is the smart play. Rubber-banding keeps the
// pack honest without teleporting anyone.
export function aiInput(k, track, racers, dt, rnd) {
  const S = track.samples, n = S.length;
  const frac = k.s / track.L;

  // Decide on a channel as its entrance approaches.
  for (let c = 0; c < 2; c++) {
    const ch = track.channels[c];
    let dIn = ch.f0 - frac; if (dIn < -0.5) dIn += 1;
    if (dIn > 0.005 && dIn < 0.045 && k.channelPlan !== c) {
      k.channelPlan = (ch.open && rnd() < 0.78) ? c : -2;
    }
    if (frac > ch.f1 + 0.03 && frac < ch.f1 + 0.2) k.channelPlan = -1;
  }

  let tx, ty;
  if (k.channelPlan >= 0) {
    const ch = track.channels[k.channelPlan];
    // nearest point on channel path, then aim ahead along it
    let bi = 0, bd = 1e18;
    ch.path.forEach((p, i) => { const d = (p.x - k.x) ** 2 + (p.y - k.y) ** 2; if (d < bd) { bd = d; bi = i; } });
    const aim = ch.path[Math.min(ch.path.length - 1, bi + 5)];
    tx = aim.x; ty = aim.y;
    if (bi >= ch.path.length - 2) k.channelPlan = -1;
  } else {
    const look = Math.floor(26 + k.speed * 0.11);
    const p = S[(k.hint + look) % n];
    // racing line: bias inside the upcoming bend, plus personal offset
    const lat = k.latBias - Math.sign(wrapAngle(Math.atan2(p.ty, p.tx) - k.ang)) * p.curv * 90;
    tx = p.x - p.ty * Math.max(-58, Math.min(58, lat));
    ty = p.y + p.tx * Math.max(-58, Math.min(58, lat));
  }

  const want = Math.atan2(ty - k.y, tx - k.x);
  const diff = wrapAngle(want - k.ang);
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Slow for curvature ahead; rubber-band toward the player.
  const ahead = S[(k.hint + 34) % n];
  let throttle = ahead.curv > 0.55 && k.speed > 300 ? 0.25 : 1;
  const player = racers[0];
  const gap = (k.progress - player.progress) / track.L; // in laps
  k.skillAdj = Math.max(0.90, Math.min(1.10, 1 - gap * 0.55));
  if (gap > 0.16) throttle = Math.min(throttle, 0.82);   // leader eases off
  if (gap < -0.16 && k.boost <= 0) k.boost = 0.25;       // tail gets a tow

  const drift = Math.abs(diff) > 0.42 && k.speed > 260 && !k.offroad;
  return { throttle, steer, drift };
}

// Kart-to-kart bumps: soft circle separation, a little speed traded.
export function collide(racers) {
  for (let a = 0; a < racers.length; a++) {
    for (let b = a + 1; b < racers.length; b++) {
      const A = racers[a], B = racers[b];
      const dx = B.x - A.x, dy = B.y - A.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 46) {
        const push = (46 - d) / 2, ux = dx / d, uy = dy / d;
        A.x -= ux * push; A.y -= uy * push;
        B.x += ux * push; B.y += uy * push;
        const rel = (B.vx - A.vx) * ux + (B.vy - A.vy) * uy;
        if (rel < 0) {
          A.vx += ux * rel * 0.42; A.vy += uy * rel * 0.42;
          B.vx -= ux * rel * 0.42; B.vy -= uy * rel * 0.42;
        }
      }
    }
  }
}
