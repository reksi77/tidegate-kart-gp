// Tidegate Kart GP — game state, input, race loop, demo scenes.
//
// Demo scenes (?demo=grid|race|gate|finish) stage deterministic mid-action
// moments of the real simulation for screenshots and attract mode.
import { TRACKS, buildTrack, applyGates, mulberry } from './track.js';
import { makeKart, stepKart, aiInput, collide } from './karts.js';
import { makeSlicks, useItem, stepItems } from './items.js';
import { render, menuButtons, resultsButtons } from './render.js';
import { initAudio, toggleMute, sfx, engine, music } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 1280, H = 720;
function resize() {
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize); resize();

const params = new URLSearchParams(location.search);
const demo = params.get('demo');
const rnd = mulberry(demo ? 1234 : (Date.now() % 100000));

const st = {
  mode: 'menu', selectedTrack: 0, track: null, racers: [], slicks: makeSlicks(),
  particles: [], cam: { x: 1350, y: 1000, zoom: 0.5 },
  countdown: 0, raceTime: 0, raceLaps: 3, banner: null,
  positions: new Map(), standings: [], gateLap: 1, demo,
};

function setupRace(trackIdx) {
  st.selectedTrack = trackIdx;
  st.track = buildTrack(TRACKS[trackIdx], 7 + trackIdx);
  applyGates(st.track, 1);
  st.gateLap = 1;
  st.racers = Array.from({ length: 8 }, (_, i) => makeKart(i, st.track));
  st.slicks = makeSlicks(); st.particles = [];
  st.raceTime = 0; st.banner = null;
  updatePositions();
  snapCameraToPlayer(1.02);
}
function snapCameraToPlayer(zoom) {
  const p = st.racers[0];
  st.cam.x = p.x + Math.cos(p.ang) * 60;
  st.cam.y = p.y + Math.sin(p.ang) * 60;
  if (zoom) st.cam.zoom = zoom;
}
function banner(text, sub = '', t = 3.2) { st.banner = { text, sub, t }; }

function updatePositions() {
  const order = [...st.racers].sort((a, b) => b.progress - a.progress);
  st.positions = new Map(order.map((k, i) => [k.i, i + 1]));
  st.standings = order;
  return order;
}

// ---- input ----
const keys = {};
let pointerSteer = 0, pointerThrottle = false;
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  keys[e.key.toLowerCase()] = true;
  initAudio();
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === 'm') toggleMute();
  if (k === ' ' && st.mode === 'race') tryUseItem(st.racers[0]);
  if (k === 'p' && (st.mode === 'race' || st.mode === 'pause')) st.mode = st.mode === 'race' ? 'pause' : 'race';
  if (k === 'r' && (st.mode === 'race' || st.mode === 'pause' || st.mode === 'results')) startRace(st.selectedTrack);
  if (k === 'escape') {
    if (st.mode === 'help') st.mode = 'menu';
    else if (st.mode === 'pause' || st.mode === 'results') { st.mode = 'menu'; setupRace(st.selectedTrack); }
  }
  if (k === 'enter' && st.mode === 'menu') startRace(st.selectedTrack);
});
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

canvas.addEventListener('pointerdown', (e) => {
  initAudio(); sfx.click();
  const x = e.clientX, y = e.clientY;
  const hit = (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  if (st.mode === 'menu') {
    for (const b of menuButtons(W, H)) {
      if (!hit(b)) continue;
      if (b.id.startsWith('track')) { setupRace(+b.id.slice(5)); st.mode = 'menu'; }
      if (b.id === 'start') startRace(st.selectedTrack);
      if (b.id === 'help') st.mode = 'help';
      return;
    }
  } else if (st.mode === 'help') st.mode = 'menu';
  else if (st.mode === 'results') {
    for (const b of resultsButtons(W, H)) {
      if (!hit(b)) continue;
      if (b.id === 'again') startRace(st.selectedTrack);
      if (b.id === 'menu') { setupRace(st.selectedTrack); st.mode = 'menu'; }
      return;
    }
  } else if (st.mode === 'race') {
    // mouse steering assist: hold left/right third to steer, centre = item
    if (x < W / 3) pointerSteer = -1;
    else if (x > (2 * W) / 3) pointerSteer = 1;
    else tryUseItem(st.racers[0]);
    pointerThrottle = true;
  }
});
window.addEventListener('pointerup', () => { pointerSteer = 0; pointerThrottle = false; });

function playerInput() {
  const up = keys['arrowup'] || keys['w'] || pointerThrottle;
  const down = keys['arrowdown'] || keys['s'];
  const left = keys['arrowleft'] || keys['a'];
  const right = keys['arrowright'] || keys['d'];
  return {
    throttle: up ? 1 : down ? -1 : 0,
    steer: (right ? 1 : 0) - (left ? 1 : 0) + pointerSteer,
    drift: !!(keys['shift'] || keys['x']),
  };
}

function tryUseItem(k) {
  const events = [];
  if (useItem(k, st.slicks, events)) handleEvents(events);
}

function spawnParticles(x, y, n, color, speed, size, life, up = 0) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2, v = speed * (0.3 + rnd() * 0.7);
    st.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up,
      life: life * (0.6 + rnd() * 0.7), maxLife: life,
      color, size: size * (0.6 + rnd() * 0.8),
    });
  }
}

function handleEvents(events) {
  for (const ev of events) {
    const k = ev.kart, mine = k.isPlayer;
    if (ev.type === 'pickup') { spawnParticles(k.x, k.y - 20, 14, '#7ce7ff', 130, 6, 0.6); if (mine) sfx.pickup(); }
    if (ev.type === 'boost' || ev.type === 'pad') { spawnParticles(k.x, k.y, 16, '#ffb03a', 160, 7, 0.5); if (mine) ev.type === 'pad' ? sfx.pad() : sfx.boost(); }
    if (ev.type === 'shield') { spawnParticles(k.x, k.y, 18, '#5adcff', 120, 6, 0.7); if (mine) sfx.shield(); }
    if (ev.type === 'shieldpop') { spawnParticles(k.x, k.y, 24, '#5adcff', 220, 7, 0.7); if (mine) sfx.shieldpop(); }
    if (ev.type === 'spin') { spawnParticles(k.x, k.y, 20, '#c9a7ff', 180, 7, 0.8); if (mine) sfx.spin(); }
    if (ev.type === 'magnet') spawnParticles(k.x, k.y, 16, '#ff8a80', 150, 6, 0.7);
  }
}

function startRace(trackIdx) {
  setupRace(trackIdx);
  st.mode = 'countdown';
  st.countdown = 3.4;
  st.lastCount = 4;
  banner('LAP 1 — WEST GATE OPEN', 'East channel flooded. Watch the gate lights!', 3.4);
}

function finishRace() {
  updatePositions();
  st.mode = 'results';
  sfx.finish();
  const p = st.racers[0];
  for (const col of ['#ffcf3f', '#ff5d73', '#39c2d7', '#7ee081']) {
    spawnParticles(p.x + (rnd() - 0.5) * 500, p.y - 160, 40, col, 260, 7, 1.6, 140);
  }
}

// Gates flip when the player starts a new lap: the whole field sees the
// same announcement, and the shortcut you loved last lap is now a lake.
function checkGateFlip() {
  const lap = Math.min(st.racers[0].lap, st.raceLaps);
  if (lap !== st.gateLap) {
    st.gateLap = lap;
    const open = applyGates(st.track, lap);
    const shut = st.track.channels.find((c) => !c.open);
    banner(
      lap === st.raceLaps ? 'FINAL LAP — TIDEGATES FLIPPED!' : '🌊 TIDEGATES FLIPPED!',
      `${open.name} OPEN · ${shut.name} FLOODED`, 3.6);
    sfx.gate();
    for (const ch of st.track.channels) {
      const mid = ch.path[12];
      spawnParticles(mid.x, mid.y, 42, ch.open ? '#aef2c0' : '#7ce7ff', 300, 9, 1.1, 120);
    }
  }
}

let last = performance.now(), time = 0;
function frame(nowMs) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs; time += dt;
  if (st.banner) st.banner.t -= dt;

  // particles always drift
  for (let i = st.particles.length - 1; i >= 0; i--) {
    const p = st.particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.exp(-1.6 * dt); p.vy = p.vy * Math.exp(-1.6 * dt) + 60 * dt;
    if (p.life <= 0) st.particles.splice(i, 1);
  }

  if (st.mode === 'menu' || st.mode === 'help') {
    // slow orbit over the lagoon behind the menu
    st.cam.x = 1350 + Math.cos(time * 0.07) * 260;
    st.cam.y = 1000 + Math.sin(time * 0.07) * 170;
    st.cam.zoom += (Math.max(W / 2850, H / 2150) - st.cam.zoom) * dt * 2;
    if (st.mode === 'help') snapCameraToPlayer(1.0);
  } else if (st.mode === 'countdown') {
    if (!demo) {
      st.countdown -= dt;
      const n = Math.ceil(st.countdown);
      if (n !== st.lastCount && n >= 0) { st.lastCount = n; sfx.count(n === 0); }
      if (st.countdown <= 0) { st.mode = 'race'; banner('GO!', '', 0.9); }
    }
    snapCameraToPlayer(0.94);
  } else if (st.mode === 'race' || st.mode === 'results') {
    if (st.mode === 'race') st.raceTime += dt;
    const events = [];
    const sub = 2, sdt = dt / sub;
    for (let s = 0; s < sub; s++) {
      for (const k of st.racers) {
        let input;
        if (k.isPlayer && !demo && st.mode === 'race') input = playerInput();
        else input = aiInput(k, st.track, st.racers, sdt, rnd);
        if (!k.isPlayer || demo) {
          k.itemTimer -= sdt;
          if (k.item && k.itemTimer <= 0) { useItem(k, st.slicks, events); k.itemTimer = 3 + rnd() * 5; }
        }
        k.skill = k.isPlayer ? 1 : k.skill; // AI pace set at grid
        stepKart(k, input, st.track, sdt, st.raceLaps, st.raceTime);
        if (k.justLapped) {
          k.justLapped = false;
          if (k.isPlayer && !k.finished) { sfx.lap(); }
          if (k.isPlayer && k.finished && st.mode === 'race') finishRace();
        }
      }
      collide(st.racers);
      stepItems(st.track, st.racers, st.slicks, sdt, rnd, events, st.positions);
    }
    handleEvents(events);
    updatePositions();
    checkGateFlip();

    // tyre smoke, boost flame wash, flood spray
    for (const k of st.racers) {
      if (k.drifting && rnd() < 0.75) {
        spawnParticles(k.x - Math.cos(k.ang) * 26, k.y - Math.sin(k.ang) * 26, 2,
          k.driftCharge > 1.15 ? '#ffb03a' : '#dfeef5', 60, 8, 0.55);
      }
      if (k.splash > 0.3 && k.speed > 90 && rnd() < 0.9) {
        spawnParticles(k.x, k.y + 14, 3, '#bdf0ff', 170, 7, 0.6, 90);
      }
      if (k.offroad && k.surface === 'sand' && k.speed > 140 && rnd() < 0.6) {
        spawnParticles(k.x, k.y + 12, 2, '#e8cf96', 110, 8, 0.6);
      }
    }

    // camera follows the player with look-ahead; demo scenes keep theirs
    if (!st.camLock) {
      const p = st.racers[0];
      const tx = p.x + p.vx * 0.32, ty = p.y + p.vy * 0.32;
      st.cam.x += (tx - st.cam.x) * Math.min(1, dt * 4.5);
      st.cam.y += (ty - st.cam.y) * Math.min(1, dt * 4.5);
      const targetZoom = p.boost > 0 ? 0.92 : 1.02;
      st.cam.zoom += (targetZoom - st.cam.zoom) * dt * 2;
    }
  }

  const p = st.racers[0];
  engine(p ? Math.min(1, p.speed / 520) : 0, st.mode === 'race' && !demo);
  music(dt, st.mode === 'race' || st.mode === 'menu');
  render(ctx, W, H, st, TRACKS, time);
}

// ---- deterministic demo staging (real sim, staged starting states) ----
function placeKart(k, frac, lat, speed) {
  const p = st.track.at(frac, lat);
  k.x = p.x; k.y = p.y; k.ang = Math.atan2(p.ty, p.tx);
  k.vx = p.tx * speed; k.vy = p.ty * speed;
  k.hint = p.idx; k.s = frac * st.track.L; k.prevFrac = frac;
  k.progress = (k.lap - 1) * st.track.L + k.s;
}
function stageDemo(kind) {
  setupRace(0);
  const R = st.racers;
  if (kind === 'grid') {
    st.mode = 'countdown'; st.countdown = 3; st.lastCount = 3;
    R[0].item = 'turbo';
    banner('LAP 1 — WEST GATE OPEN', 'East channel flooded. Watch the gate lights!', 99);
    // frame the whole grid + arch + first item row direction
    const c = st.track.at(0.99, 0);
    st.cam.x = c.x + 90; st.cam.y = c.y; st.cam.zoom = 0.98; st.camLock = true;
  } else if (kind === 'race') {
    st.mode = 'race'; st.raceTime = 74.6;
    R.forEach((k, i) => {
      k.lap = 2; k.itemTimer = 99;
      placeKart(k, 0.496 - Math.floor(i / 2) * 0.011 - (i % 2) * 0.004, [-46, 30, 52, -16, 12, -58, 44, -34][i], 405 - i * 7);
    });
    applyGates(st.track, 2); st.gateLap = 2;
    R[0].lap = 2; R[0].boost = 0.95; R[0].item = 'magnet';
    R[1].shield = 8; R[2].boost = 0.8; R[4].item = 'slick';
    st.slicks.push({ x: R[3].x - 70, y: R[3].y + 30, owner: 4, age: 2, life: 26 });
    banner('LAP 2 — EAST GATE OPEN', 'West channel flooded — the shortcut moved!', 99);
    snapCameraToPlayer(1.0);
  } else if (kind === 'gate') {
    st.mode = 'race'; st.raceTime = 131.2;
    applyGates(st.track, 2); st.gateLap = 2; // west flooded, east open
    R.forEach((k, i) => {
      k.lap = 2; k.itemTimer = 99;
      placeKart(k, 0.158 - Math.floor(i / 2) * 0.011 - (i % 2) * 0.004, [-44, 28, 54, -14, 10, -56, 40, -32][i], 400 - i * 7);
    });
    R[0].item = 'turbo'; R[1].boost = 0.7; R[3].shield = 8;
    banner('🌊 TIDEGATES FLIPPED!', 'EAST GATE OPEN · WEST GATE FLOODED', 99);
    const mid = st.track.channels[0].path[10];
    st.cam.x = (mid.x + R[0].x) / 2; st.cam.y = (mid.y + R[0].y) / 2;
    st.cam.zoom = 0.78; st.camLock = true;
    const m = st.track.channels[0].path[7];
    spawnParticles(m.x, m.y, 36, '#7ce7ff', 260, 8, 1.4, 110);
  } else if (kind === 'finish') {
    st.mode = 'results'; st.raceTime = 214.8;
    R.forEach((k, i) => {
      k.lap = 3; placeKart(k, 0.998 - i * 0.004, [-40, 34, -8, 52, -56, 14, -24, 44][i], 420 - i * 14);
      k.finished = i < 3; k.finishTime = 214.8 - (2 - i) * 1.7;
      k.progress = 3 * st.track.L + (100 - i * 12);
    });
    R[0].boost = 0.9; R[0].item = null;
    applyGates(st.track, 3); st.gateLap = 3;
    updatePositions();
    const c = st.track.at(0.0, 0);
    st.cam.x = c.x; st.cam.y = c.y; st.cam.zoom = 0.95; st.camLock = true;
    for (const col of ['#ffcf3f', '#ff5d73', '#39c2d7', '#7ee081']) {
      spawnParticles(c.x + (rnd() - 0.5) * 560, c.y - 190, 46, col, 280, 7, 2.2, 150);
    }
  }
  updatePositions();
}

setupRace(0);
st.mode = 'menu';
if (demo) stageDemo(demo);
requestAnimationFrame(frame);
