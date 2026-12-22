// Tidegate Kart GP — all drawing: pre-rendered lagoon, karts, HUD, menus.
// The tidegate state is drawn face-up everywhere: gate lights and labels on
// the channels themselves, status pills in the HUD, colours on the minimap.
import { ROAD_W, CHANNEL_W, mulberry } from './track.js';
import { ITEMS } from './items.js';

const WORLD_W = 2700, WORLD_H = 2000;
const cache = new Map();

function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function panel(c, x, y, w, h, fill = 'rgba(8,38,52,0.78)') {
  rr(c, x, y, w, h, 14); c.fillStyle = fill; c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2; c.stroke();
}
function text(c, s, x, y, size, color = '#fff', align = 'left', weight = 800) {
  c.font = `${weight} ${size}px system-ui, 'Segoe UI', sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle';
  c.lineWidth = Math.max(3, size / 7); c.strokeStyle = 'rgba(6,30,42,0.85)';
  c.strokeText(s, x, y); c.fillStyle = color; c.fillText(s, x, y);
}

function centerlinePath(c, track) {
  c.beginPath();
  track.samples.forEach((p, i) => i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y));
  c.closePath();
}

function prerender(track) {
  if (cache.has(track.def.id)) return cache.get(track.def.id);
  const cv = document.createElement('canvas');
  cv.width = WORLD_W; cv.height = WORLD_H;
  const c = cv.getContext('2d');
  const rnd = mulberry(4242);

  // Lagoon water with caustic sparkle.
  const g = c.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  g.addColorStop(0, track.def.sky[0]); g.addColorStop(1, track.def.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, WORLD_W, WORLD_H);
  c.strokeStyle = 'rgba(255,255,255,0.20)'; c.lineWidth = 3;
  for (let i = 0; i < 340; i++) {
    const x = rnd() * WORLD_W, y = rnd() * WORLD_H, r = 14 + rnd() * 42;
    c.beginPath(); c.arc(x, y, r, rnd() * 3, rnd() * 2 + 0.6); c.stroke();
  }

  // Sand island under the ribbon, then coral/white curbs, then asphalt.
  c.lineJoin = 'round'; c.lineCap = 'round';
  centerlinePath(c, track);
  c.strokeStyle = track.def.sand; c.lineWidth = ROAD_W + 190; c.stroke();
  centerlinePath(c, track);
  c.strokeStyle = 'rgba(190,150,80,0.55)'; c.lineWidth = ROAD_W + 196;
  c.setLineDash([4, 26]); c.stroke(); c.setLineDash([]);
  centerlinePath(c, track);
  c.strokeStyle = '#ffffff'; c.lineWidth = ROAD_W + 24; c.stroke();
  centerlinePath(c, track);
  c.strokeStyle = '#ff5d5d'; c.lineWidth = ROAD_W + 24; c.setLineDash([52, 52]); c.stroke(); c.setLineDash([]);
  centerlinePath(c, track);
  c.strokeStyle = track.def.road; c.lineWidth = ROAD_W; c.stroke();
  // subtle asphalt speckle
  c.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 900; i++) {
    const p = track.samples[(rnd() * track.samples.length) | 0];
    const lat = (rnd() - 0.5) * (ROAD_W - 24);
    c.fillRect(p.x - p.ty * lat, p.y + p.tx * lat, 5, 5);
  }
  centerlinePath(c, track);
  c.strokeStyle = 'rgba(255,235,160,0.75)'; c.lineWidth = 6; c.setLineDash([34, 40]); c.stroke(); c.setLineDash([]);

  // Start/finish checker band + arch shadow line.
  const s0 = track.samples[0];
  c.save(); c.translate(s0.x, s0.y); c.rotate(Math.atan2(s0.ty, s0.tx));
  const cell = ROAD_W / 8;
  for (let rI = 0; rI < 2; rI++) for (let cI = 0; cI < 8; cI++) {
    c.fillStyle = (rI + cI) % 2 ? '#14202b' : '#ffffff';
    c.fillRect(-cell + rI * cell, -ROAD_W / 2 + cI * cell, cell, cell);
  }
  c.restore();

  // Decor: palms, rocks, umbrellas on sand; buoys and wave rings in water.
  for (const d of track.decor) {
    c.save(); c.translate(d.x, d.y); c.rotate(d.rot); c.scale(d.r, d.r);
    if (d.kind === 'palm') {
      c.strokeStyle = '#8a5a33'; c.lineWidth = 7;
      c.beginPath(); c.moveTo(0, 16); c.quadraticCurveTo(6, -6, 12, -22); c.stroke();
      c.strokeStyle = '#1f9d63'; c.lineWidth = 6; c.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        c.beginPath(); c.moveTo(12, -22);
        c.quadraticCurveTo(12 + Math.cos(a) * 26, -22 + Math.sin(a) * 18 - 8,
                           12 + Math.cos(a) * 44, -22 + Math.sin(a) * 30 + 8);
        c.stroke();
      }
      c.fillStyle = '#6d4c2f'; c.beginPath(); c.arc(8, -18, 6, 0, 7); c.arc(17, -16, 6, 0, 7); c.fill();
    } else if (d.kind === 'rock') {
      c.fillStyle = '#8d9aa5';
      c.beginPath(); c.moveTo(-22, 12); c.lineTo(-10, -14); c.lineTo(12, -18); c.lineTo(24, 10); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.beginPath(); c.moveTo(-10, -14); c.lineTo(12, -18); c.lineTo(6, 2); c.lineTo(-14, 0); c.closePath(); c.fill();
    } else if (d.kind === 'umbrella') {
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i % 2 ? '#ffffff' : '#ff5d73';
        c.beginPath(); c.moveTo(0, 0);
        c.arc(0, 0, 34, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2); c.closePath(); c.fill();
      }
      c.fillStyle = '#37474f'; c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fill();
    } else if (d.kind === 'buoy') {
      c.fillStyle = '#ff7043'; c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.fillRect(-13, -4, 26, 8);
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 3;
      c.beginPath(); c.arc(0, 0, 24, 0, 7); c.stroke();
    } else {
      c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 4;
      c.beginPath(); c.arc(0, 0, 26, 0.3, 2.4); c.stroke();
      c.beginPath(); c.arc(6, 8, 16, 0.3, 2.4); c.stroke();
    }
    c.restore();
  }

  // Grandstand + flags beside the start straight.
  const gp = track.at(0.985, -(ROAD_W / 2 + 150));
  c.save(); c.translate(gp.x, gp.y); c.rotate(Math.atan2(gp.ty, gp.tx));
  c.fillStyle = '#263b4a'; rr(c, -190, -58, 380, 116, 12); c.fill();
  const crowd = ['#ff5d73', '#ffcf3f', '#39c2d7', '#7ee081', '#ffffff', '#b388ff'];
  for (let i = 0; i < 260; i++) {
    c.fillStyle = crowd[(rnd() * crowd.length) | 0];
    c.beginPath(); c.arc(-176 + rnd() * 352, -44 + rnd() * 88, 5.5, 0, 7); c.fill();
  }
  c.fillStyle = '#ffcf3f'; rr(c, -190, -72, 380, 20, 8); c.fill();
  c.restore();

  cache.set(track.def.id, cv);
  return cv;
}

function drawChannel(c, ch, time) {
  c.lineJoin = 'round'; c.lineCap = 'round';
  const path = () => {
    c.beginPath();
    ch.path.forEach((p, i) => i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y));
  };
  if (ch.open) {
    path(); c.strokeStyle = '#b98d4f'; c.lineWidth = CHANNEL_W + 18; c.stroke();
    path(); c.strokeStyle = '#ecd29a'; c.lineWidth = CHANNEL_W; c.stroke();
    path(); c.strokeStyle = 'rgba(160,110,50,0.5)'; c.lineWidth = 5; c.setLineDash([26, 34]); c.stroke(); c.setLineDash([]);
  } else {
    path(); c.strokeStyle = '#0d6e9e'; c.lineWidth = CHANNEL_W + 18; c.stroke();
    path(); c.strokeStyle = '#1e9bd8'; c.lineWidth = CHANNEL_W; c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.65)'; c.lineWidth = 4;
    ch.path.forEach((p, i) => {
      if (i % 3) return;
      const w = Math.sin(time * 2.4 + i * 1.3) * 16;
      c.beginPath(); c.arc(p.x + w, p.y, 17, 0.2, 2.6); c.stroke();
    });
  }
  // Gate pillars + big traffic light at both ends.
  for (const end of [ch.path[0], ch.path[ch.path.length - 1]]) {
    for (const side of [-1, 1]) {
      c.fillStyle = '#263b4a';
      rr(c, end.x + side * (CHANNEL_W / 2 + 8) - 13, end.y - 30, 26, 60, 7); c.fill();
      c.fillStyle = ch.open ? '#2ee66b' : '#ff4040';
      c.beginPath(); c.arc(end.x + side * (CHANNEL_W / 2 + 8), end.y - 38, 15, 0, 7); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
    }
  }
  // Face-up label at the channel midpoint.
  const mid = ch.path[12];
  const label = `${ch.name} ${ch.open ? '● OPEN' : '● FLOODED'}`;
  c.font = "800 30px system-ui, sans-serif";
  const w = c.measureText(label).width + 36;
  rr(c, mid.x - w / 2, mid.y - 26, w, 52, 26);
  c.fillStyle = ch.open ? 'rgba(14,110,52,0.92)' : 'rgba(160,22,22,0.92)'; c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
  text(c, label, mid.x, mid.y + 1, 30, '#fff', 'center');
}

function drawKart(c, k, time) {
  c.save(); c.translate(k.x, k.y);
  // shadow
  c.fillStyle = 'rgba(0,30,40,0.30)';
  c.beginPath(); c.ellipse(4, 8, 34, 22, k.ang, 0, 7); c.fill();
  c.rotate(k.ang);

  // drift / boost flames behind the kart
  const tier = k.boost > 0 ? 2 : k.drifting ? (k.driftCharge > 1.15 ? 2 : k.driftCharge > 0.45 ? 1 : 0) : -1;
  if (tier >= 0) {
    const fl = 42 + Math.sin(time * 42 + k.i * 3) * 11 + tier * 22;
    const cols = tier === 2 ? ['#ff7b2e', '#ffd23f'] : tier === 1 ? ['#2e9bff', '#aee6ff'] : ['#bfe9ff', '#ffffff'];
    for (const dy of [-11, 11]) {
      c.fillStyle = cols[0];
      c.beginPath(); c.moveTo(-28, dy - 7); c.lineTo(-28 - fl, dy); c.lineTo(-28, dy + 7); c.closePath(); c.fill();
      c.fillStyle = cols[1];
      c.beginPath(); c.moveTo(-28, dy - 4); c.lineTo(-28 - fl * 0.6, dy); c.lineTo(-28, dy + 4); c.closePath(); c.fill();
    }
  }

  // wheels
  c.fillStyle = '#17242e';
  for (const [wx, wy] of [[19, -21], [19, 21], [-19, -22], [-19, 22]]) {
    c.save(); c.translate(wx, wy);
    if (wx > 0) c.rotate(k.steerVis * 0.45);
    rr(c, -11, -7, 22, 14, 6); c.fill();
    c.fillStyle = '#546e7a'; c.beginPath(); c.arc(0, 0, 4.5, 0, 7); c.fill();
    c.fillStyle = '#17242e'; c.restore();
  }
  // body: nose, tub, side pods, spoiler
  c.fillStyle = k.color;
  rr(c, -30, -19, 62, 38, 15); c.fill();
  c.strokeStyle = 'rgba(10,30,40,0.45)'; c.lineWidth = 2.5; c.stroke();
  c.beginPath(); c.moveTo(30, -13); c.lineTo(46, 0); c.lineTo(30, 13); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.85)';
  rr(c, -6, -19, 20, 38, 8); c.fill();
  c.fillStyle = k.suit;
  rr(c, -34, -26, 12, 52, 5); c.fill();           // spoiler
  c.fillRect(-28, -4, 10, 8);
  // driver: suit shoulders + helmet + visor
  c.fillStyle = k.suit; c.beginPath(); c.arc(-4, 0, 14, 0, 7); c.fill();
  c.fillStyle = k.color; c.beginPath(); c.arc(-2, 0, 11.5, 0, 7); c.fill();
  c.strokeStyle = 'rgba(10,30,40,0.4)'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#17303e'; rr(c, 2, -8, 9, 16, 4); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(-2, 0, 4, 0, 7); c.fill();
  c.restore();

  // shield bubble + magnet arcs + spin stars (screen-aligned)
  if (k.shield > 0) {
    c.strokeStyle = 'rgba(90,220,255,0.9)'; c.lineWidth = 4;
    c.fillStyle = 'rgba(90,220,255,0.16)';
    c.beginPath(); c.arc(k.x, k.y, 46 + Math.sin(time * 5 + k.i) * 3, 0, 7); c.fill(); c.stroke();
  }
  if (k.magnet > 0) {
    c.strokeStyle = 'rgba(255,90,90,0.85)'; c.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      c.beginPath(); c.arc(k.x, k.y, 40 + i * 13, time * 6 + i * 2.1, time * 6 + i * 2.1 + 1.5); c.stroke();
    }
  }
  if (k.spin > 0) {
    text(c, '✦ ✦ ✦', k.x, k.y - 52, 22, '#ffd23f', 'center');
  }
  // name tag; player gets a bouncing arrow too
  if (!k.noTag) text(c, k.name, k.x, k.y - 40, k.isPlayer ? 21 : 16, k.isPlayer ? '#ffcf3f' : '#ffffff', 'center');
  if (k.isPlayer) {
    const bob = Math.sin(time * 5) * 5;
    c.fillStyle = '#ffcf3f';
    c.beginPath(); c.moveTo(k.x - 13, k.y - 78 + bob); c.lineTo(k.x + 13, k.y - 78 + bob); c.lineTo(k.x, k.y - 58 + bob);
    c.closePath(); c.fill(); c.strokeStyle = 'rgba(6,30,42,0.8)'; c.lineWidth = 2.5; c.stroke();
  }
}

function drawWorld(c, W, H, st, time) {
  const { track, cam } = st;
  c.save();
  c.translate(W / 2, H / 2); c.scale(cam.zoom, cam.zoom); c.translate(-cam.x, -cam.y);
  c.drawImage(prerender(track), 0, 0);
  for (const ch of track.channels) drawChannel(c, ch, time);

  // boost pads: animated chevrons
  for (const pad of track.pads) {
    c.save(); c.translate(pad.x, pad.y); c.rotate(pad.ang);
    c.fillStyle = 'rgba(20,40,55,0.55)'; rr(c, -34, -40, 68, 80, 10); c.fill();
    for (let i = 0; i < 3; i++) {
      const a = 0.45 + 0.55 * Math.abs(Math.sin(time * 4 - i * 0.7));
      c.fillStyle = `rgba(255,${150 + i * 30},40,${a})`;
      const x = -22 + i * 20;
      c.beginPath(); c.moveTo(x, -30); c.lineTo(x + 18, 0); c.lineTo(x, 30); c.lineTo(x + 9, 0); c.closePath(); c.fill();
    }
    c.restore();
  }

  // finish arch over the line
  const s0 = track.samples[0];
  c.save(); c.translate(s0.x, s0.y); c.rotate(Math.atan2(s0.ty, s0.tx));
  for (const side of [-1, 1]) {
    c.fillStyle = '#263b4a'; rr(c, -14, side * (ROAD_W / 2 + 16) - 14, 28, 28, 6); c.fill();
    c.fillStyle = '#ffcf3f'; c.beginPath(); c.arc(0, side * (ROAD_W / 2 + 16), 10, 0, 7); c.fill();
  }
  c.rotate(Math.PI / 2);
  const aw = ROAD_W + 60;
  const grad = c.createLinearGradient(-aw / 2, 0, aw / 2, 0);
  grad.addColorStop(0, '#0e7c86'); grad.addColorStop(0.5, '#12b5a5'); grad.addColorStop(1, '#0e7c86');
  c.fillStyle = grad; rr(c, -aw / 2, -30, aw, 60, 16); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 2 ? '#14202b' : '#fff';
    c.fillRect(-aw / 2 + i * (aw / 10), -30, aw / 10, 12);
    c.fillStyle = i % 2 ? '#fff' : '#14202b';
    c.fillRect(-aw / 2 + i * (aw / 10), 18, aw / 10, 12);
  }
  text(c, 'TIDEGATE GP', 0, 1, 34, '#ffffff', 'center');
  c.restore();

  // item boxes
  for (const box of track.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(time * 3.4 + box.phase) * 5;
    c.save(); c.translate(box.x, box.y + bob); c.rotate(Math.sin(time * 2 + box.phase) * 0.16);
    c.fillStyle = 'rgba(0,30,40,0.25)';
    c.beginPath(); c.ellipse(0, 24 - bob, 22, 8, 0, 0, 7); c.fill();
    const bg = c.createLinearGradient(-24, -24, 24, 24);
    bg.addColorStop(0, '#37e0ff'); bg.addColorStop(0.55, '#7c6cff'); bg.addColorStop(1, '#ff5da2');
    rr(c, -24, -24, 48, 48, 11); c.fillStyle = bg; c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 3.5; c.stroke();
    text(c, '?', 0, 2, 38, '#fff', 'center');
    c.restore();
  }

  // dropped slicks
  for (const s of st.slicks) {
    c.fillStyle = 'rgba(38,20,70,0.88)';
    c.beginPath(); c.ellipse(s.x, s.y, 30, 22, s.x * 0.01, 0, 7); c.fill();
    c.fillStyle = 'rgba(160,120,255,0.55)';
    c.beginPath(); c.ellipse(s.x - 8, s.y - 6, 12, 6, -0.5, 0, 7); c.fill();
  }

  // particles under karts (spray, smoke), then karts sorted by y
  for (const p of st.particles) {
    c.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.85;
    c.fillStyle = p.color;
    c.beginPath(); c.arc(p.x, p.y, p.size, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  [...st.racers].sort((a, b) => a.y - b.y).forEach((k) => drawKart(c, k, time));
  c.restore();
}

function fmtTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
const ordinal = (n) => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || (n % 100 >= 11 && n % 100 <= 13) ? 0 : n % 10] || 'th');

function drawHUD(c, W, H, st, time) {
  const player = st.racers[0];
  const pos = st.positions.get(0) || 1;

  // top-left: lap + position, the two numbers that matter
  panel(c, 18, 16, 252, 104);
  text(c, `LAP ${Math.min(player.lap, st.raceLaps)}/${st.raceLaps}`, 38, 48, 40, '#ffffff');
  text(c, ordinal(pos), 38, 94, 38, '#ffcf3f');
  text(c, `of 8`, 118, 96, 24, '#bfe9ff');

  // top-right: clock + tidegate status pills
  panel(c, W - 330, 16, 312, 104);
  text(c, fmtTime(st.raceTime), W - 306, 46, 36, '#ffffff');
  st.track.channels.forEach((ch, i) => {
    const x = W - 306 + i * 152, y = 88;
    rr(c, x, y - 17, 144, 34, 17);
    c.fillStyle = ch.open ? '#159947' : '#c62828'; c.fill();
    text(c, `${i === 0 ? 'WEST' : 'EAST'} ${ch.open ? 'OPEN' : 'FLOOD'}`, x + 72, y + 1, 19, '#fff', 'center');
  });

  // bottom-left: held item slot
  panel(c, 18, H - 122, 190, 104);
  if (player.item) {
    const it = ITEMS[player.item];
    rr(c, 34, H - 108, 72, 72, 14); c.fillStyle = it.color; c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
    text(c, it.icon, 70, H - 70, 42, '#fff', 'center');
    text(c, it.label, 122, H - 84, 24, '#ffffff');
    text(c, 'SPACE', 122, H - 54, 19, '#bfe9ff');
  } else {
    rr(c, 34, H - 108, 72, 72, 14);
    c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 3; c.stroke();
    text(c, '—', 70, H - 70, 36, 'rgba(255,255,255,0.5)', 'center');
    text(c, 'NO ITEM', 122, H - 84, 22, 'rgba(255,255,255,0.75)');
    text(c, 'grab a ?', 122, H - 54, 18, '#bfe9ff');
  }

  // bottom-centre: speed
  const kmh = Math.round(player.speed * 0.42);
  panel(c, W / 2 - 130, H - 76, 260, 58);
  text(c, `${kmh}`, W / 2 - 34, H - 46, 40, player.boost > 0 ? '#ffb03a' : '#ffffff', 'center');
  text(c, 'km/h', W / 2 + 52, H - 40, 22, '#bfe9ff', 'center');
  if (player.drifting) {
    const tier = player.driftCharge > 1.15 ? 'ORANGE BOOST!' : player.driftCharge > 0.45 ? 'BLUE BOOST' : 'DRIFT…';
    text(c, tier, W / 2, H - 104, 26, player.driftCharge > 1.15 ? '#ff9f43' : '#7fd4ff', 'center');
  }

  drawMinimap(c, W, H, st, time);

  // centre banner (gate flip, final lap, finish…)
  if (st.banner && st.banner.t > 0) {
    const a = Math.min(1, st.banner.t / 0.4);
    c.globalAlpha = a;
    panel(c, W / 2 - 340, 92, 680, st.banner.sub ? 104 : 72, 'rgba(8,38,52,0.88)');
    text(c, st.banner.text, W / 2, st.banner.sub ? 128 : 128, 42, '#ffcf3f', 'center');
    if (st.banner.sub) text(c, st.banner.sub, W / 2, 168, 25, '#dff6ff', 'center');
    c.globalAlpha = 1;
  }
  if (st.mode === 'countdown') {
    const n = Math.ceil(st.countdown);
    text(c, st.countdown > 0.15 ? String(Math.max(1, n)) : 'GO!', W / 2, 252, 118, '#ffcf3f', 'center');
    text(c, 'Hold ↑ to launch — SHIFT to drift, SPACE for items', W / 2, H - 150, 27, '#ffffff', 'center');
  }
}

function drawMinimap(c, W, H, st, time) {
  const mw = 268, mh = 200, x0 = W - mw - 18, y0 = H - mh - 18;
  panel(c, x0, y0, mw, mh, 'rgba(8,38,52,0.72)');
  const sx = (x) => x0 + 14 + (x / WORLD_W) * (mw - 28);
  const sy = (y) => y0 + 12 + (y / WORLD_H) * (mh - 24);
  c.lineJoin = 'round';
  c.beginPath();
  st.track.samples.forEach((p, i) => i === 0 ? c.moveTo(sx(p.x), sy(p.y)) : c.lineTo(sx(p.x), sy(p.y)));
  c.closePath();
  c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 7; c.stroke();
  c.strokeStyle = '#33566b'; c.lineWidth = 4; c.stroke();
  for (const ch of st.track.channels) {
    c.beginPath();
    ch.path.forEach((p, i) => i === 0 ? c.moveTo(sx(p.x), sy(p.y)) : c.lineTo(sx(p.x), sy(p.y)));
    c.strokeStyle = ch.open ? '#2ee66b' : '#ff4040'; c.lineWidth = 5; c.stroke();
  }
  for (const k of st.racers) {
    c.fillStyle = k.color;
    c.beginPath(); c.arc(sx(k.x), sy(k.y), k.isPlayer ? 7 : 5, 0, 7); c.fill();
    c.strokeStyle = k.isPlayer ? '#fff' : 'rgba(0,0,0,0.5)'; c.lineWidth = 2; c.stroke();
  }
  text(c, 'TIDEGATES', x0 + mw / 2, y0 + mh - 14, 15, '#bfe9ff', 'center');
}

// ---- menus / overlays (button rects shared with main.js click handling) ----
export function menuButtons(W, H) {
  const cards = [0, 1, 2].map((i) => ({ id: 'track' + i, x: W / 2 - 470 + i * 322, y: H * 0.44, w: 300, h: 168 }));
  return [...cards,
    { id: 'start', x: W / 2 - 190, y: H * 0.44 + 196, w: 380, h: 72 },
    { id: 'help', x: W / 2 - 190, y: H * 0.44 + 282, w: 380, h: 52 }];
}
export function resultsButtons(W, H) {
  return [
    { id: 'again', x: W / 2 - 330, y: H - 108, w: 310, h: 64 },
    { id: 'menu', x: W / 2 + 20, y: H - 108, w: 310, h: 64 }];
}

function drawMenu(c, W, H, st, tracks, time) {
  c.fillStyle = 'rgba(5,32,44,0.45)'; c.fillRect(0, 0, W, H);
  text(c, 'TIDEGATE KART GP', W / 2, H * 0.13, 84, '#ffcf3f', 'center');
  text(c, 'Every lap the floodgates flip — one shortcut drains open, the other floods shut.', W / 2, H * 0.13 + 62, 29, '#ffffff', 'center');
  text(c, '8 racers · 3 laps · drift boosts · comeback items · beat the tide', W / 2, H * 0.13 + 100, 24, '#bfe9ff', 'center');

  const btns = menuButtons(W, H);
  tracks.forEach((t, i) => {
    const b = btns[i], sel = st.selectedTrack === i;
    rr(c, b.x, b.y, b.w, b.h, 18);
    c.fillStyle = sel ? 'rgba(10,90,80,0.95)' : 'rgba(8,38,52,0.85)'; c.fill();
    c.strokeStyle = sel ? '#ffcf3f' : 'rgba(255,255,255,0.4)'; c.lineWidth = sel ? 5 : 2; c.stroke();
    // mini layout
    c.beginPath();
    t.points.forEach((p, j) => {
      const x = b.x + 26 + (p[0] / WORLD_W) * (b.w - 52);
      const y = b.y + 16 + (p[1] / WORLD_H) * 92;
      j === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
    });
    c.closePath(); c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke();
    text(c, t.name, b.x + b.w / 2, b.y + 128, 27, '#ffffff', 'center');
    text(c, t.sub, b.x + b.w / 2, b.y + 152, 18, '#bfe9ff', 'center');
  });

  const start = btns[3], help = btns[4];
  rr(c, start.x, start.y, start.w, start.h, 20);
  c.fillStyle = '#ff7b2e'; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
  text(c, '▶  START RACE', W / 2, start.y + start.h / 2 + 2, 38, '#ffffff', 'center');
  rr(c, help.x, help.y, help.w, help.h, 16);
  c.fillStyle = 'rgba(8,38,52,0.85)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 2; c.stroke();
  text(c, 'HOW TO PLAY', W / 2, help.y + help.h / 2 + 1, 25, '#dff6ff', 'center');
  text(c, 'Arrows / WASD drive · SHIFT drift · SPACE item · P pause · M mute', W / 2, H - 30, 21, '#ffffff', 'center');
}

function drawHelp(c, W, H) {
  c.fillStyle = 'rgba(5,32,44,0.72)'; c.fillRect(0, 0, W, H);
  panel(c, W / 2 - 430, H / 2 - 300, 860, 600, 'rgba(8,38,52,0.96)');
  text(c, 'HOW TO PLAY', W / 2, H / 2 - 248, 48, '#ffcf3f', 'center');
  const lines = [
    ['↑ ↓ ← → / WASD', 'drive and steer'],
    ['SHIFT (hold, steering)', 'drift — release for a boost (blue, then orange)'],
    ['SPACE', 'use the item in your slot'],
    ['? boxes', 'items: TURBO · SHIELD · SLICK · MAGNET'],
    ['TIDEGATES', 'each lap one shortcut opens, the other floods'],
    ['Green gate light', 'channel open — take the shortcut!'],
    ['Red gate light', 'channel flooded — water will slow you'],
    ['Comeback rule', 'the further back you are, the better your items'],
    ['P / M', 'pause / mute'],
  ];
  lines.forEach(([a, b], i) => {
    const y = H / 2 - 178 + i * 52;
    text(c, a, W / 2 - 390, y, 25, '#7fd4ff');
    text(c, b, W / 2 - 40, y, 25, '#ffffff');
  });
  text(c, 'Click anywhere or press ESC to go back', W / 2, H / 2 + 252, 22, '#bfe9ff', 'center');
}

function drawResults(c, W, H, st, time) {
  c.fillStyle = 'rgba(5,32,44,0.55)'; c.fillRect(0, 0, W, H);
  const order = st.standings;
  const playerPos = order.findIndex((k) => k.isPlayer) + 1;
  text(c, playerPos === 1 ? '🏆 YOU WIN THE TIDEGATE GP!' : `FINISHED ${ordinal(playerPos)}`, W / 2, 66, 50, '#ffcf3f', 'center');
  text(c, `LAP ${st.raceLaps}/${st.raceLaps} · ${fmtTime(st.raceTime)} · west gate ${st.track.channels[0].open ? 'open' : 'flooded'} at the flag`, W / 2, 112, 24, '#dff6ff', 'center');

  // podium: 2nd, 1st, 3rd
  const baseY = H * 0.62;
  const spots = [{ k: order[1], x: W / 2 - 300, h: 130, label: '2' },
                 { k: order[0], x: W / 2, h: 190, label: '1' },
                 { k: order[2], x: W / 2 + 300, h: 92, label: '3' }];
  for (const s of spots) {
    if (!s.k) continue;
    rr(c, s.x - 110, baseY - s.h, 220, s.h, 10);
    c.fillStyle = s.label === '1' ? '#c9a227' : s.label === '2' ? '#90a4ae' : '#b07a45'; c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
    text(c, s.label, s.x, baseY - s.h / 2, 64, '#ffffff', 'center');
    // kart on top of the block
    const fake = { ...s.k, x: s.x, y: baseY - s.h - 42, ang: -Math.PI / 2, boost: s.label === '1' ? 1 : 0,
                   drifting: 0, driftCharge: 0, shield: 0, magnet: 0, spin: 0, steerVis: 0, isPlayer: false, noTag: true };
    drawKart(c, fake, time);
    text(c, s.k.name, s.x, baseY - s.h - 96, 30, s.k.isPlayer ? '#ffcf3f' : '#ffffff', 'center');
  }
  // full standings strip
  panel(c, W / 2 - 470, baseY + 26, 940, 64);
  order.forEach((k, i) => {
    text(c, `${i + 1}. ${k.name}`, W / 2 - 420 + i * 118, baseY + 58, 21, k.isPlayer ? '#ffcf3f' : '#dff6ff');
  });
  for (const b of resultsButtons(W, H)) {
    rr(c, b.x, b.y, b.w, b.h, 18);
    c.fillStyle = b.id === 'again' ? '#ff7b2e' : 'rgba(8,38,52,0.9)'; c.fill();
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
    text(c, b.id === 'again' ? '↻ RACE AGAIN' : 'MENU', b.x + b.w / 2, b.y + b.h / 2 + 1, 30, '#fff', 'center');
  }
}

export function render(c, W, H, st, tracks, time) {
  c.clearRect(0, 0, W, H);
  drawWorld(c, W, H, st, time);
  if (st.mode === 'menu') drawMenu(c, W, H, st, tracks, time);
  else if (st.mode === 'help') { drawHUD(c, W, H, st, time); drawHelp(c, W, H); }
  else if (st.mode === 'results') drawResults(c, W, H, st, time);
  else {
    drawHUD(c, W, H, st, time);
    if (st.mode === 'pause') {
      c.fillStyle = 'rgba(5,32,44,0.6)'; c.fillRect(0, 0, W, H);
      text(c, 'PAUSED', W / 2, H / 2 - 40, 72, '#ffcf3f', 'center');
      text(c, 'P to resume · R to restart · ESC for menu', W / 2, H / 2 + 30, 28, '#ffffff', 'center');
    }
  }
}
