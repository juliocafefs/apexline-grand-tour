// The menu screens of APEXLINE: title, garage (upgrades between rounds),
// race results and the championship podium. Each draws over the world and
// registers its buttons into game.buttons for main.js to route clicks and
// touch taps to.

import { VIEW, UPGRADES, POINTS_TABLE } from './config.js';
import { statsWithUpgrades } from './cars.js';
import { drawMinimap, fmtTime } from './render.js';
import { TRACK_DEFS } from './track.js';

export function button(game, id, x, y, w, h, label, opts = {}) {
  const ctx = game.ctx;
  const hot = game.hover && game.hover.x >= x && game.hover.x <= x + w && game.hover.y >= y && game.hover.y <= y + h;
  ctx.fillStyle = opts.primary
    ? (hot ? '#3f8cff' : '#2e6ff2')
    : (hot ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.10)');
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = opts.primary ? '#9cc2ff' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${opts.size || 20}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  game.buttons.push({ id, x, y, w, h });
}

function dim(ctx, alpha = 0.55) {
  ctx.fillStyle = `rgba(5,7,12,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function standingsTable(ctx, game, x, y, w, highlight = true) {
  const rows = [...game.meta.points].sort((a, b) => b.points - a.points);
  ctx.font = '700 15px system-ui, sans-serif';
  rows.forEach((row, i) => {
    const ry = y + i * 27;
    if (row.isPlayer && highlight) {
      ctx.fillStyle = 'rgba(46,111,242,0.35)';
      ctx.beginPath(); ctx.roundRect(x - 8, ry - 17, w + 16, 24, 6); ctx.fill();
    }
    ctx.fillStyle = i === 0 ? '#ffd23e' : 'rgba(255,255,255,0.88)';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${row.name}`, x, ry);
    ctx.textAlign = 'right';
    ctx.fillText(`${row.points} pts`, x + w, ry);
  });
  ctx.textAlign = 'left';
}

// ---- title -----------------------------------------------------------------

export function drawTitle(ctx, game) {
  dim(ctx, 0.35);
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(VIEW.width / 2, 208);
  ctx.transform(1, 0, -0.16, 1, 0, 0);
  ctx.font = '900 118px system-ui, sans-serif';
  ctx.lineWidth = 16;
  ctx.strokeStyle = 'rgba(5,6,10,0.7)';
  ctx.strokeText('APEXLINE', 0, 0);
  const grad = ctx.createLinearGradient(0, -90, 0, 10);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#ffd23e');
  grad.addColorStop(1, '#f2762e');
  ctx.fillStyle = grad;
  ctx.fillText('APEXLINE', 0, 0);
  ctx.restore();
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.fillStyle = '#7df9ff';
  ctx.fillText('G R A N D   T O U R   C H A M P I O N S H I P', VIEW.width / 2, 262);
  ctx.font = '500 19px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Three circuits. Seven rivals. One trophy.', VIEW.width / 2, 300);
  ctx.fillText('Win coins, tune your car in the garage, and take the title.', VIEW.width / 2, 330);

  button(game, 'start', VIEW.width / 2 - 170, 392, 340, 62, 'START CHAMPIONSHIP', { primary: true, size: 23 });
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.66)';
  ctx.fillText('or press ENTER', VIEW.width / 2, 486);

  ctx.fillStyle = 'rgba(8,10,16,0.55)';
  ctx.beginPath(); ctx.roundRect(VIEW.width / 2 - 330, 540, 660, 118, 12); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('DRIVE  Arrow keys / WASD        NITRO  Space        DRIFT  Shift', VIEW.width / 2, 580);
  ctx.fillText('PAUSE  P        SOUND  M        Collect gold rings for bonus coins', VIEW.width / 2, 612);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillText('An original game built for make.fun — every car, circuit and sound made for APEXLINE.', VIEW.width / 2, 640);
}

// ---- garage ----------------------------------------------------------------

function statBar(ctx, label, value, max, x, y, w) {
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.beginPath(); ctx.roundRect(x + 86, y - 8, w - 86, 12, 6); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.roundRect(x + 86, y - 8, Math.max(8, (w - 86) * Math.min(1, value / max)), 12, 6); ctx.fill();
}

export function drawGarage(ctx, game) {
  dim(ctx, 0.72);
  const { meta } = game;
  ctx.textAlign = 'left';
  ctx.font = '900 italic 44px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('GARAGE', 48, 66);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  const def = TRACK_DEFS[game.trackIndex];
  ctx.fillText(`Next: ${def.name} — ${def.sub}`, 50, 96);
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.textAlign = 'right';
  ctx.fillText(`◉ ${meta.coins} coins`, VIEW.width - 48, 66);
  ctx.textAlign = 'left';

  const stats = statsWithUpgrades(meta.levels, UPGRADES);
  // Your car panel.
  ctx.fillStyle = 'rgba(10,13,20,0.88)';
  ctx.beginPath(); ctx.roundRect(48, 122, 520, 210, 14); ctx.fill();
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('YOUR CAR', 72, 156);
  statBar(ctx, 'TOP SPEED', stats.topSpeed, 420, 72, 190, 460);
  statBar(ctx, 'ACCEL', stats.accel, 300, 72, 226, 460);
  statBar(ctx, 'GRIP', stats.grip, 14, 72, 262, 460);
  statBar(ctx, 'NITRO', stats.nitroCapacity, 190, 72, 298, 460);

  // Upgrade cards.
  UPGRADES.forEach((up, i) => {
    const y = 356 + i * 108;
    const lvl = meta.levels[i];
    ctx.fillStyle = 'rgba(10,13,20,0.88)';
    ctx.beginPath(); ctx.roundRect(48, y, 520, 94, 14); ctx.fill();
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(`${up.name}`, 72, y + 34);
    ctx.font = '500 15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(up.blurb, 72, y + 58);
    // Level pips.
    for (let p = 0; p < 3; p += 1) {
      ctx.fillStyle = p < lvl ? '#ffd23e' : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.roundRect(72 + p * 26, y + 68, 20, 9, 4); ctx.fill();
    }
    if (lvl >= 3) {
      ctx.font = '800 17px system-ui, sans-serif';
      ctx.fillStyle = '#7ee787';
      ctx.textAlign = 'right';
      ctx.fillText('MAXED', 544, y + 52);
      ctx.textAlign = 'left';
    } else {
      const cost = up.cost[lvl + 1];
      const afford = meta.coins >= cost;
      button(game, `buy-${i}`, 420, y + 24, 124, 46, `BUY ◉${cost}`, { primary: afford, size: 16 });
    }
  });

  // Right column: next track preview + championship standings.
  ctx.fillStyle = 'rgba(10,13,20,0.88)';
  ctx.beginPath(); ctx.roundRect(600, 122, 632, 252, 14); ctx.fill();
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(def.name.toUpperCase(), 624, 156);
  ctx.font = '500 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(`${def.sub} · ${def.laps} laps · 8 cars`, 624, 182);
  if (game.track) drawMinimap(ctx, game.track, [], 624, 196, 584, 158);

  ctx.fillStyle = 'rgba(10,13,20,0.88)';
  ctx.beginPath(); ctx.roundRect(600, 390, 632, 252, 14); ctx.fill();
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('CHAMPIONSHIP STANDINGS', 624, 424);
  standingsTable(ctx, game, 624, 462, 560);

  button(game, 'race', VIEW.width - 268, VIEW.height - 92, 220, 58, game.trackIndex === 0 ? 'TO THE GRID ▸' : 'NEXT RACE ▸', { primary: true, size: 20 });
  ctx.font = '500 15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.textAlign = 'left';
  ctx.fillText('Keys 1 / 2 / 3 buy upgrades · ENTER starts the race', 48, VIEW.height - 58);
}

// ---- results ---------------------------------------------------------------

export function drawResults(ctx, game) {
  dim(ctx, 0.68);
  const { race } = game;
  ctx.textAlign = 'center';
  ctx.font = '900 italic 46px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`${TRACK_DEFS[game.trackIndex].name} — RESULTS`, VIEW.width / 2, 84);
  const playerPos = race.results.findIndex((r) => r.isPlayer) + 1;
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`You finished ${ordinal(playerPos)} — +${race.results.find((r) => r.isPlayer).points} pts · +◉${race.playerCoins} coins`, VIEW.width / 2, 122);

  const x = VIEW.width / 2 - 350;
  ctx.font = '600 18px system-ui, sans-serif';
  race.results.forEach((r, i) => {
    const y = 168 + i * 40;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(46,111,242,0.35)';
      ctx.beginPath(); ctx.roundRect(x - 14, y - 26, 700, 34, 8); ctx.fill();
    }
    ctx.fillStyle = i === 0 ? '#ffd23e' : 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.`, x, y);
    ctx.fillText(r.name, x + 48, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(r.timeText, x + 560, y);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(`+${r.points}`, x + 640, y);
  });
  ctx.textAlign = 'center';
  button(game, 'continue', VIEW.width / 2 - 130, VIEW.height - 108, 260, 56, game.trackIndex >= 2 ? 'FINAL STANDINGS ▸' : 'TO THE GARAGE ▸', { primary: true, size: 19 });
}

export function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][n - 1] || `${n}th`;
}

// ---- podium ----------------------------------------------------------------

export function drawPodium(ctx, game) {
  dim(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.font = '900 italic 54px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('CHAMPIONSHIP FINAL', VIEW.width / 2, 92);
  const rows = [...game.meta.points].sort((a, b) => b.points - a.points);
  const champ = rows[0];
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(champ.isPlayer ? '🏆  YOU ARE THE GRAND TOUR CHAMPION!  🏆' : `🏆  ${champ.name} takes the Grand Tour title`, VIEW.width / 2, 140);

  const x = VIEW.width / 2 - 320;
  ctx.font = '600 20px system-ui, sans-serif';
  rows.forEach((r, i) => {
    const y = 200 + i * 44;
    if (r.isPlayer) {
      ctx.fillStyle = 'rgba(46,111,242,0.35)';
      ctx.beginPath(); ctx.roundRect(x - 14, y - 29, 640, 38, 8); ctx.fill();
    }
    ctx.fillStyle = i === 0 ? '#ffd23e' : 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${r.name}`, x, y);
    ctx.textAlign = 'right';
    ctx.fillText(`${r.points} pts`, x + 600, y);
  });
  ctx.textAlign = 'center';
  ctx.font = '500 17px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(`Best lap of the tour: ${fmtTime(game.meta.bestLapEver)} · Coins in the bank: ◉ ${game.meta.coins}`, VIEW.width / 2, 580);
  button(game, 'again', VIEW.width / 2 - 140, 616, 280, 58, 'RACE AGAIN', { primary: true, size: 21 });
}

// ---- pause -----------------------------------------------------------------

export function drawPause(ctx, game) {
  dim(ctx, 0.6);
  ctx.textAlign = 'center';
  ctx.font = '900 italic 56px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('PAUSED', VIEW.width / 2, 268);
  button(game, 'resume', VIEW.width / 2 - 130, 320, 260, 54, 'RESUME', { primary: true });
  button(game, 'restart', VIEW.width / 2 - 130, 390, 260, 54, 'RESTART RACE');
  button(game, 'quit', VIEW.width / 2 - 130, 460, 260, 54, 'QUIT TO TITLE');
}

export { POINTS_TABLE };
