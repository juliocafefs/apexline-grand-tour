// Rendering for APEXLINE: the world (themed ground, road, scenery, coins),
// the cars, the particle effects and the in-race HUD. Screens (title, garage,
// results, podium) live in screens.js; this file owns everything seen while
// the tyres are turning.

import { VIEW, CAR } from './config.js';

// ---- particles -------------------------------------------------------------
export function createFx(audio) {
  const parts = [];
  function spawn(p) { if (parts.length < 420) parts.push(p); }
  return {
    parts,
    drift(x, y, vx, vy, theme) {
      spawn({
        x, y, vx: vx * 0.2 + (Math.random() - 0.5) * 22, vy: vy * 0.2 + (Math.random() - 0.5) * 22,
        life: 0, max: 0.55 + Math.random() * 0.3, size: 5 + Math.random() * 6,
        color: theme === 'neon' ? '180,190,210' : '226,214,196', type: 'smoke',
      });
    },
    boost(x, y, vx, vy) {
      spawn({
        x, y, vx: vx * 0.4, vy: vy * 0.4,
        life: 0, max: 0.22, size: 8 + Math.random() * 6,
        color: Math.random() < 0.5 ? '103,232,249' : '251,146,60', type: 'flame',
      });
    },
    bump(x, y, strength) {
      for (let i = 0; i < 10; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = 60 + Math.random() * 190 * strength;
        spawn({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 0, max: 0.3 + Math.random() * 0.2, size: 2 + Math.random() * 2.4,
          color: '255,209,102', type: 'spark',
        });
      }
      if (audio) audio.bump(strength);
    },
    update(dt) {
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const p = parts[i];
        p.life += dt;
        if (p.life >= p.max) { parts.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.type === 'smoke') { p.vx *= 0.94; p.vy *= 0.94; }
      }
    },
    draw(ctx) {
      for (const p of parts) {
        const t = p.life / p.max;
        if (p.type === 'smoke') {
          ctx.fillStyle = `rgba(${p.color},${0.34 * (1 - t)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.6 + t * 1.5), 0, 6.2832);
          ctx.fill();
        } else if (p.type === 'flame') {
          ctx.fillStyle = `rgba(${p.color},${0.75 * (1 - t)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - t * 0.7), 0, 6.2832);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(${p.color},${1 - t})`;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
      }
    },
    clear() { parts.length = 0; },
  };
}

// ---- world -----------------------------------------------------------------

const WATER_SPOTS = {
  azure: { x: 30, y: 10, r: 265 },
  neon: null,
  alpine: { x: -40, y: -30, r: 175 },
};

function drawDecor(ctx, item, theme) {
  const { x, y, r } = item;
  ctx.save();
  ctx.translate(x, y);
  if (theme.decor === 'palm') {
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(3, -r * 0.7, 7, -r * 1.15); ctx.stroke();
    ctx.strokeStyle = item.kind === 0 ? '#3f9e4d' : '#357f42';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + item.shade * 2;
      ctx.beginPath();
      ctx.moveTo(7, -r * 1.15);
      ctx.quadraticCurveTo(7 + Math.cos(a) * r * 0.7, -r * 1.15 + Math.sin(a) * r * 0.4 - 4, 7 + Math.cos(a) * r * 1.05, -r * 1.15 + Math.sin(a) * r * 0.75 + 5);
      ctx.stroke();
    }
  } else if (theme.decor === 'tower') {
    const w = r * 1.15;
    const h = r * (1.6 + item.shade);
    ctx.fillStyle = '#12141d';
    ctx.fillRect(-w / 2, -h, w, h);
    ctx.fillStyle = item.kind === 0 ? '#ffd166' : '#67e8f9';
    const rows = 5;
    const cols = 3;
    for (let ry = 0; ry < rows; ry += 1) {
      for (let cx = 0; cx < cols; cx += 1) {
        if ((ry * 7 + cx * 3 + item.kind * 5 + Math.floor(item.shade * 9)) % 3 === 0) continue;
        ctx.globalAlpha = 0.75;
        ctx.fillRect(-w / 2 + 4 + cx * (w - 8) / cols, -h + 5 + ry * (h - 10) / rows, 3.4, 4.6);
      }
    }
    ctx.globalAlpha = 1;
  } else {
    // Alpine pines and rocks.
    if (item.kind === 2) {
      ctx.fillStyle = '#8b8f94';
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, 0); ctx.lineTo(0, -r * 0.8); ctx.lineTo(r * 0.7, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4f7fa';
      ctx.beginPath();
      ctx.moveTo(-r * 0.28, -r * 0.48); ctx.lineTo(0, -r * 0.8); ctx.lineTo(r * 0.28, -r * 0.48); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = item.shade > 0.5 ? '#2e5d3a' : '#38663f';
      for (let i = 0; i < 3; i += 1) {
        const w = r * (0.95 - i * 0.24);
        const top = -r * (0.5 + i * 0.42);
        ctx.beginPath();
        ctx.moveTo(-w / 2, -r * i * 0.36);
        ctx.lineTo(0, top);
        ctx.lineTo(w / 2, -r * i * 0.36);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#6b4a35';
      ctx.fillRect(-2, -3, 4, 6);
    }
  }
  ctx.restore();
}

function trackPath(ctx, track) {
  const s = track.samples;
  ctx.beginPath();
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < s.length; i += 1) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
}

export function drawWorld(ctx, track, time) {
  const { theme } = track.def;
  const b = track.bounds;
  // Ground: two-tone field chequers so motion reads even off the road.
  const cell = 260;
  for (let gx = Math.floor(b.minX / cell); gx * cell < b.maxX; gx += 1) {
    for (let gy = Math.floor(b.minY / cell); gy * cell < b.maxY; gy += 1) {
      ctx.fillStyle = (gx + gy) % 2 === 0 ? theme.ground : theme.groundAlt;
      ctx.fillRect(gx * cell, gy * cell, cell, cell);
    }
  }
  const spot = WATER_SPOTS[track.def.id];
  if (spot) {
    ctx.fillStyle = theme.water;
    ctx.beginPath(); ctx.arc(spot.x, spot.y, spot.r, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = theme.waterHi;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(spot.x, spot.y, spot.r - 8, 0, 6.2832); ctx.stroke();
  }
  for (const d of track.decor) drawDecor(ctx, d, theme);

  // Road: shoulder, two-tone curb ring, asphalt, centre dashes.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trackPath(ctx, track);
  ctx.strokeStyle = theme.roadEdge;
  ctx.lineWidth = track.halfWidth * 2 + 18;
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = theme.curbA;
  ctx.lineWidth = track.halfWidth * 2 + 10;
  ctx.setLineDash([30, 30]);
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = theme.curbB;
  ctx.lineDashOffset = 30;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  trackPath(ctx, track);
  ctx.strokeStyle = theme.road;
  ctx.lineWidth = track.halfWidth * 2;
  ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = theme.line;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 4;
  ctx.setLineDash([34, 46]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Start/finish: a chequered band across the road at sample 0.
  const s0 = track.samples[0];
  ctx.save();
  ctx.translate(s0.x, s0.y);
  ctx.rotate(Math.atan2(s0.ty, s0.tx));
  const sq = track.halfWidth / 4;
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f5f5f5' : '#15151a';
      ctx.fillRect(-sq + row * sq, -track.halfWidth + col * sq, sq, sq);
    }
  }
  ctx.restore();

  // Coin rings.
  for (const coin of track.coins) {
    if (coin.taken) continue;
    const pulse = 1 + Math.sin(time * 3.4 + coin.phase) * 0.12;
    ctx.save();
    ctx.translate(coin.x, coin.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, 6.2832); ctx.stroke();
    ctx.fillStyle = '#b8860b';
    ctx.font = '900 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', 0, 1);
    ctx.restore();
  }
}

// ---- cars ------------------------------------------------------------------

export function drawCar(ctx, car, theme, time) {
  ctx.save();
  ctx.translate(car.x, car.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(3, 5, CAR.length * 0.52, CAR.width * 0.62, car.heading, 0, 6.2832);
  ctx.fill();
  ctx.rotate(car.heading);
  // Nitro flame.
  if (car.boosting) {
    const flick = 12 + Math.random() * 10;
    const grad = ctx.createLinearGradient(-CAR.length / 2, 0, -CAR.length / 2 - flick - 12, 0);
    grad.addColorStop(0, 'rgba(160,240,255,0.95)');
    grad.addColorStop(0.4, 'rgba(64,180,255,0.75)');
    grad.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-CAR.length / 2 + 2, -5);
    ctx.lineTo(-CAR.length / 2 - flick - 12, 0);
    ctx.lineTo(-CAR.length / 2 + 2, 5);
    ctx.closePath(); ctx.fill();
  }
  // Wheels (front pair steers).
  ctx.fillStyle = '#101014';
  const wy = CAR.width / 2 - 1;
  for (const [wx, front] of [[13, true], [-13, false]]) {
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(wx, s * wy);
      if (front) ctx.rotate(car.steerVis * 0.42);
      ctx.fillRect(-5, -2.6, 10, 5.2);
      ctx.restore();
    }
  }
  // Body.
  const bodyGrad = ctx.createLinearGradient(0, -CAR.width / 2, 0, CAR.width / 2);
  bodyGrad.addColorStop(0, car.dark);
  bodyGrad.addColorStop(0.5, car.color);
  bodyGrad.addColorStop(1, car.dark);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  const L = CAR.length / 2;
  const W = CAR.width / 2;
  ctx.moveTo(L, 0);
  ctx.quadraticCurveTo(L, -W, L - 7, -W);
  ctx.lineTo(-L + 4, -W + 1);
  ctx.quadraticCurveTo(-L, -W + 2, -L, 0);
  ctx.quadraticCurveTo(-L, W - 2, -L + 4, W - 1);
  ctx.lineTo(L - 7, W);
  ctx.quadraticCurveTo(L, W, L, 0);
  ctx.fill();
  // Player stripe so the player's car reads at a glance.
  if (car.isPlayer) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(-L + 3, -2.6, CAR.length - 8, 2);
    ctx.fillRect(-L + 3, 0.8, CAR.length - 8, 2);
  }
  // Cockpit and glass.
  ctx.fillStyle = 'rgba(12,16,24,0.92)';
  ctx.beginPath();
  ctx.roundRect(-6, -W + 5, 15, CAR.width - 10, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(150,210,255,0.55)';
  ctx.beginPath();
  ctx.roundRect(4, -W + 6, 5, CAR.width - 12, 2);
  ctx.fill();
  // Rear wing.
  ctx.fillStyle = car.dark;
  ctx.fillRect(-L - 1, -W + 1, 4.5, CAR.width - 2);
  ctx.restore();

  // Headlight cones on the night stage.
  if (theme && theme.decor === 'tower') {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    const cone = ctx.createLinearGradient(CAR.length / 2, 0, CAR.length / 2 + 120, 0);
    cone.addColorStop(0, 'rgba(255,244,190,0.20)');
    cone.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(CAR.length / 2, -6);
    ctx.lineTo(CAR.length / 2 + 120, -34);
    ctx.lineTo(CAR.length / 2 + 120, 34);
    ctx.lineTo(CAR.length / 2, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  void time;
}

// ---- HUD -------------------------------------------------------------------

export function fmtTime(sec) {
  if (sec == null || !isFinite(sec)) return '--:--.---';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec * 1000) % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(8,10,16,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

export function drawMinimap(ctx, track, cars, x, y, w, h) {
  panel(ctx, x, y, w, h, 0.5);
  const b = track.bounds;
  const inner = { x: x + 12, y: y + 12, w: w - 24, h: h - 24 };
  // Fit the centreline (not the padded bounds) into the box.
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const s of track.samples) {
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  const sc = Math.min(inner.w / (maxX - minX), inner.h / (maxY - minY));
  const ox = inner.x + (inner.w - (maxX - minX) * sc) / 2;
  const oy = inner.y + (inner.h - (maxY - minY) * sc) / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const px = ox + (s.x - minX) * sc;
    const py = oy + (s.y - minY) * sc;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.isPlayer ? '#ffffff' : car.color;
    ctx.beginPath();
    ctx.arc(ox + (car.x - minX) * sc, oy + (car.y - minY) * sc, car.isPlayer ? 4 : 3, 0, 6.2832);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#2e6ff2';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ox + (car.x - minX) * sc, oy + (car.y - minY) * sc, 6, 0, 6.2832);
      ctx.stroke();
    }
  }
}

export function drawHud(ctx, game) {
  const { player, race, track } = game;
  const pos = game.positionOf(player);
  ctx.textBaseline = 'alphabetic';
  // Position + lap, top-left.
  panel(ctx, 18, 18, 168, 92);
  ctx.fillStyle = '#fff';
  ctx.font = '900 italic 44px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${pos}`, 34, 66);
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(`/ ${game.cars.length}`, 34 + ctx.measureText(`${pos}`).width + 30, 66);
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`LAP ${Math.min(player.lap, game.lapsTotal)}/${game.lapsTotal}`, 34, 96);

  // Times, top-right.
  panel(ctx, VIEW.width - 246, 18, 228, 92);
  ctx.fillStyle = '#fff';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`TIME  ${fmtTime(race.time)}`, VIEW.width - 34, 44);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(`LAST  ${fmtTime(player.lastLap)}`, VIEW.width - 34, 70);
  ctx.fillStyle = '#7ee787';
  ctx.fillText(`BEST  ${fmtTime(player.bestLap)}`, VIEW.width - 34, 96);

  // Minimap bottom-left.
  drawMinimap(ctx, track, game.cars, 18, VIEW.height - 168, 218, 150);

  // Speed + nitro, bottom-right.
  const kmh = Math.round(Math.hypot(player.vx, player.vy) * 0.82);
  panel(ctx, VIEW.width - 246, VIEW.height - 118, 228, 100);
  ctx.fillStyle = '#fff';
  ctx.font = '900 italic 46px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${kmh}`, VIEW.width - 84, VIEW.height - 66);
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('km/h', VIEW.width - 34, VIEW.height - 66);
  // Nitro bar.
  const barW = 196;
  const frac = player.nitro / player.stats.nitroCapacity;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(VIEW.width - 230, VIEW.height - 52, barW, 13, 6); ctx.fill();
  ctx.fillStyle = player.boosting ? '#7df9ff' : '#38bdf8';
  ctx.beginPath(); ctx.roundRect(VIEW.width - 230, VIEW.height - 52, Math.max(10, barW * frac), 13, 6); ctx.fill();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText('NITRO — SPACE', VIEW.width - 230, VIEW.height - 60);

  // Coins + style, bottom-centre.
  panel(ctx, VIEW.width / 2 - 110, VIEW.height - 62, 220, 44);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`◉ ${game.meta.coins + race.coinsRun}`, VIEW.width / 2 - 52, VIEW.height - 33);
  ctx.fillStyle = race.style > 40 ? '#f0abfc' : 'rgba(255,255,255,0.65)';
  ctx.fillText(`STYLE ${Math.floor(race.style)}`, VIEW.width / 2 + 48, VIEW.height - 33);

  // Race message (countdown, GO, final lap, finish).
  if (race.message) {
    ctx.font = '900 italic 74px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(5,6,10,0.65)';
    const label = race.message;
    ctx.strokeText(label, VIEW.width / 2, 190);
    ctx.fillStyle = race.messageColor || '#ffffff';
    ctx.fillText(label, VIEW.width / 2, 190);
  }
  if (player.drifting && Math.hypot(player.vx, player.vy) > 130) {
    ctx.font = '900 italic 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f0abfc';
    ctx.fillText('DRIFT!', VIEW.width / 2, 238);
  }
}
