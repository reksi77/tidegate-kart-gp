// Tidegate Kart GP — items: comeback-weighted pickups, slicks, boost pads.
//
// The further back you are, the better the box: leaders mostly draw a
// shield or a slick to defend with, the tail draws turbos and magnets.
// That weighting is what makes a last-lap comeback actually possible.

export const ITEMS = {
  turbo:  { label: 'TURBO',  icon: '»', color: '#ff7b2e' },
  shield: { label: 'SHIELD', icon: '◎', color: '#39c2d7' },
  slick:  { label: 'SLICK',  icon: '●', color: '#5e35b1' },
  magnet: { label: 'MAGNET', icon: '🧲', color: '#e53935' },
};

// position: 1..8. Returns an item key.
export function rollItem(position, rnd) {
  const back = (position - 1) / 7; // 0 leader … 1 last
  const table = [
    ['shield', 0.42 - back * 0.30],
    ['slick',  0.38 - back * 0.22],
    ['turbo',  0.14 + back * 0.34],
    ['magnet', 0.06 + back * 0.18],
  ];
  let r = rnd();
  for (const [key, w] of table) { if (r < w) return key; r -= w; }
  return 'turbo';
}

// World state for dropped slicks.
export function makeSlicks() { return []; }

export function useItem(k, slicks, events) {
  if (!k.item || k.spin > 0) return false;
  const item = k.item; k.item = null;
  if (item === 'turbo') { k.boost = Math.max(k.boost, 1.15); events.push({ type: 'boost', kart: k }); }
  if (item === 'shield') { k.shield = 9; events.push({ type: 'shield', kart: k }); }
  if (item === 'magnet') { k.magnet = 3.2; events.push({ type: 'magnet', kart: k }); }
  if (item === 'slick') {
    slicks.push({
      x: k.x - Math.cos(k.ang) * 44, y: k.y - Math.sin(k.ang) * 44,
      owner: k.i, age: 0, life: 26,
    });
    events.push({ type: 'slick', kart: k });
  }
  return true;
}

// Pickups, pads and slick hits for one frame. Events feed sound/particles.
export function stepItems(track, racers, slicks, dt, rnd, events, positions) {
  for (const box of track.boxes) {
    if (!box.active) {
      box.timer -= dt;
      if (box.timer <= 0) box.active = true;
      continue;
    }
    for (const k of racers) {
      if (k.item || k.finished) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) < 42) {
        box.active = false; box.timer = 6;
        k.item = rollItem(positions.get(k.i) || 4, rnd);
        events.push({ type: 'pickup', kart: k, item: k.item });
        break;
      }
    }
  }

  for (const pad of track.pads) {
    for (const k of racers) {
      if (Math.hypot(k.x - pad.x, k.y - pad.y) < 52 && k.boost < 0.55) {
        k.boost = 0.75;
        events.push({ type: 'pad', kart: k });
      }
    }
  }

  for (let i = slicks.length - 1; i >= 0; i--) {
    const s = slicks[i];
    s.age += dt;
    if (s.age > s.life) { slicks.splice(i, 1); continue; }
    for (const k of racers) {
      if (k.i === s.owner && s.age < 1.2) continue;
      if (k.spin > 0 || k.immune > 0) continue;
      if (Math.hypot(k.x - s.x, k.y - s.y) < 34) {
        slicks.splice(i, 1);
        if (k.shield > 0) {
          k.shield = 0; k.immune = 1.6;
          events.push({ type: 'shieldpop', kart: k });
        } else {
          k.spin = 0.95; k.immune = 2.4; k.drifting = 0; k.driftCharge = 0;
          events.push({ type: 'spin', kart: k });
        }
        break;
      }
    }
  }
}
