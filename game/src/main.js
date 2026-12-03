// APEXLINE — Grand Tour Championship: the game itself.
// State machine over five screens (title, garage, race, results, podium),
// a fixed-step simulation, and the championship bookkeeping that ties the
// three rounds together. Rendering lives in render.js and screens.js.

import { STEP, VIEW, RACE_LAPS, POINTS_TABLE, COIN_TABLE, COIN_PICKUP_VALUE, UPGRADES, RIVALS } from './config.js';
import { TRACK_DEFS, buildTrack } from './track.js';
import { buildField, stepCar, aiInput, rubberBand, collideCars, standings, raceProgress, statsWithUpgrades, speedOf } from './cars.js';
import { createFx, drawWorld, drawCar, drawHud } from './render.js';
import { drawTitle, drawGarage, drawResults, drawPodium, drawPause, ordinal } from './screens.js';
import { createInput, bindTouchButtons } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = createInput();
const audio = createAudio();
const fx = createFx(audio);

const ROSTER = ['You', ...RIVALS.map((r) => r.name)];

function freshMeta() {
  return {
    coins: 100,
    levels: [0, 0, 0],
    points: ROSTER.map((name) => ({ name, points: 0, isPlayer: name === 'You' })),
    bestLapEver: null,
  };
}

const game = {
  ctx,
  screen: 'title',
  paused: false,
  time: 0,
  trackIndex: 0,
  track: null,
  cars: [],
  player: null,
  lapsTotal: RACE_LAPS,
  meta: freshMeta(),
  race: null,
  buttons: [],
  hover: null,
  demo: true,
  cam: { x: 0, y: 0, rot: 0 },
  positionOf(car) {
    return standings(this.cars).indexOf(car) + 1;
  },
};

// ---- flow ------------------------------------------------------------------

function loadTrack(index) {
  game.track = buildTrack(TRACK_DEFS[index]);
  game.lapsTotal = TRACK_DEFS[index].laps;
}

function startDemo() {
  game.demo = true;
  loadTrack(0);
  const stats = statsWithUpgrades([1, 1, 1], UPGRADES);
  game.cars = buildField(game.track, stats);
  game.player = game.cars[0];
  // In the demo every car, the player's included, is AI-driven.
  game.player.ai = { skill: 0.99, nerve: 0.9, drift: 0.3, offset: 6, seedPhase: 2.2 };
  for (const car of game.cars) {
    car.totalDist += 500 + Math.random() * 1600;
    // Scatter the demo field around the lap for a living title backdrop.
    const loc = scatter(car, game.track);
    car.x = loc.x; car.y = loc.y; car.heading = loc.heading; car.sampleHint = loc.index; car.prevDist = null;
  }
}

function scatter(car, track) {
  const i = Math.floor(Math.random() * track.count);
  const s = track.samples[i];
  const lat = (Math.random() - 0.5) * track.halfWidth;
  return { x: s.x + s.nx * lat, y: s.y + s.ny * lat, heading: Math.atan2(s.ty, s.tx), index: i };
}

function snapCamera() {
  if (!game.player) return;
  game.cam.x = game.player.x;
  game.cam.y = game.player.y;
  game.cam.rot = -game.player.heading - Math.PI / 2;
}

// Park a fresh field on the current track's grid as a menu backdrop.
function parkField() {
  const stats = statsWithUpgrades(game.meta.levels, UPGRADES);
  game.cars = buildField(game.track, stats);
  game.player = game.cars[0];
  snapCamera();
}

function startChampionship() {
  game.meta = freshMeta();
  game.trackIndex = 0;
  loadTrack(0);
  game.demo = false;
  parkField();
  game.screen = 'garage';
  audio.click();
}

function startRace() {
  loadTrack(game.trackIndex);
  const stats = statsWithUpgrades(game.meta.levels, UPGRADES);
  game.cars = buildField(game.track, stats);
  game.player = game.cars[0];
  game.player.ai = null;
  fx.clear();
  game.race = {
    phase: 'countdown',
    count: 3.999,
    lastCountInt: 4,
    time: 0,
    coinsRun: 0,
    style: 0,
    message: '3',
    messageColor: '#ffffff',
    messageT: 0,
    endTimer: 0,
    results: null,
    playerCoins: 0,
    finishedCount: 0,
  };
  game.screen = 'race';
  game.paused = false;
  snapCamera();
}

function finishRace() {
  const race = game.race;
  const order = standings(game.cars);
  const winner = order[0];
  race.results = order.map((car, i) => {
    let timeText;
    if (car.finished) timeText = fmtOr(car.finishTime);
    else {
      const gap = Math.max(0, (winner.totalDist - car.totalDist) / 165);
      timeText = `+${gap.toFixed(1)}s`;
    }
    return {
      name: car.isPlayer ? 'You' : car.name,
      isPlayer: car.isPlayer,
      timeText,
      points: POINTS_TABLE[i],
      position: i + 1,
    };
  });
  const playerRow = race.results.find((r) => r.isPlayer);
  const styleBonus = Math.min(40, Math.floor(race.style / 50) * 2);
  race.playerCoins = COIN_TABLE[playerRow.position - 1] + race.coinsRun + styleBonus;
  game.meta.coins += race.playerCoins;
  for (const row of race.results) {
    const entry = game.meta.points.find((p) => p.name === row.name);
    if (entry) entry.points += row.points;
  }
  if (game.player.bestLap != null && (game.meta.bestLapEver == null || game.player.bestLap < game.meta.bestLapEver)) {
    game.meta.bestLapEver = game.player.bestLap;
  }
  audio.fanfare();
  game.screen = 'results';
}

function fmtOr(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec * 1000) % 1000);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

// ---- race simulation ---------------------------------------------------------

function stepRace(dt) {
  const race = game.race;
  const track = game.track;
  if (race.phase === 'countdown') {
    race.count -= dt;
    const whole = Math.ceil(race.count);
    if (whole !== race.lastCountInt && whole >= 1) {
      race.lastCountInt = whole;
      race.message = `${whole}`;
      audio.beep(false);
    }
    if (race.count <= 0) {
      race.phase = 'run';
      race.message = 'GO!';
      race.messageColor = '#7ee787';
      race.messageT = 0.9;
      audio.beep(true);
    }
    return;
  }
  race.time += dt;
  if (race.messageT > 0) {
    race.messageT -= dt;
    if (race.messageT <= 0 && race.phase === 'run') race.message = '';
  }
  rubberBand(game.cars, game.player);
  for (const car of game.cars) {
    if (car.finished) continue;
    let inp;
    if (car.isPlayer) inp = input.drive();
    else inp = aiInput(car, game.cars, track, race.time);
    const before = car.totalDist;
    stepCar(car, inp, dt, track, fx);
    void before;
    const ev = raceProgress(car, track, game.lapsTotal, race.time);
    if (ev.justFinished) {
      race.finishedCount += 1;
      if (car.isPlayer) {
        race.message = 'FINISH!';
        race.messageColor = '#ffd23e';
        race.messageT = 2.4;
      }
    }
    if (car.isPlayer && ev.lapTime != null && car.lap === game.lapsTotal && !car.finished) {
      race.message = 'FINAL LAP';
      race.messageColor = '#ffd23e';
      race.messageT = 1.6;
    }
    // Particles and pickups for the player.
    if (car.isPlayer) {
      if (car.drifting && speedOf(car) > 120) {
        race.style += dt * speedOf(car) * 0.055;
        const bx = car.x - Math.cos(car.heading) * 16;
        const by = car.y - Math.sin(car.heading) * 16;
        fx.drift(bx, by, car.vx, car.vy, track.def.id);
      }
      if (car.boosting) {
        const bx = car.x - Math.cos(car.heading) * 24;
        const by = car.y - Math.sin(car.heading) * 24;
        fx.boost(bx, by, -car.vx * 0.4, -car.vy * 0.4);
      }
      for (const coin of track.coins) {
        if (coin.taken) continue;
        const dx = coin.x - car.x;
        const dy = coin.y - car.y;
        if (dx * dx + dy * dy < 30 * 30) {
          coin.taken = true;
          race.coinsRun += COIN_PICKUP_VALUE;
          audio.coin();
        }
      }
    }
  }
  collideCars(game.cars, fx);
  fx.update(dt);
  // End conditions: the player is home and the stragglers have had their
  // grace period, or everybody is home.
  if (game.player.finished) {
    race.endTimer += dt;
    if (race.endTimer > 3.2 || race.finishedCount >= game.cars.length) finishRace();
  } else if (race.finishedCount >= game.cars.length) {
    finishRace();
  }
}

function stepDemo(dt) {
  const track = game.track;
  for (const car of game.cars) {
    const inp = aiInput(car, game.cars, track, game.time);
    stepCar(car, inp, dt, track, fx);
    raceProgress(car, track, 99, game.time);
    if (car.boosting) {
      const bx = car.x - Math.cos(car.heading) * 24;
      const by = car.y - Math.sin(car.heading) * 24;
      fx.boost(bx, by, -car.vx * 0.4, -car.vy * 0.4);
    }
  }
  collideCars(game.cars, fx);
  fx.update(dt);
}

// ---- camera ------------------------------------------------------------------

function updateCamera(dt) {
  const target = game.player;
  if (!target) return;
  const speed = speedOf(target);
  const look = Math.min(120, speed * 0.34);
  const tx = target.x + Math.cos(target.heading) * look;
  const ty = target.y + Math.sin(target.heading) * look;
  const k = game.screen === 'race' ? 1 - Math.exp(-dt * 7) : 1 - Math.exp(-dt * 2.2);
  game.cam.x += (tx - game.cam.x) * k;
  game.cam.y += (ty - game.cam.y) * k;
  // World rotation so the car points up the screen; ease angle differences.
  const want = -target.heading - Math.PI / 2;
  let diff = want - game.cam.rot;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  game.cam.rot += diff * (game.screen === 'race' ? 1 - Math.exp(-dt * 6) : 1 - Math.exp(-dt * 1.6));
}

// ---- drawing -----------------------------------------------------------------

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}

function draw() {
  const cw = canvas.width;
  const ch = canvas.height;
  const scale = Math.min(cw / VIEW.width, ch / VIEW.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = game.track ? game.track.def.theme.sky : '#0b0e14';
  ctx.fillRect(0, 0, cw, ch);
  ctx.setTransform(scale, 0, 0, scale, (cw - VIEW.width * scale) / 2, (ch - VIEW.height * scale) / 2);
  game.buttons = [];

  if (game.track) {
    ctx.save();
    ctx.translate(VIEW.width / 2, VIEW.height * 0.56);
    ctx.rotate(game.cam.rot);
    const zoom = game.screen === 'race' ? 1.06 : 0.92;
    ctx.scale(zoom, zoom);
    ctx.translate(-game.cam.x, -game.cam.y);
    drawWorld(ctx, game.track, game.time);
    fx.draw(ctx);
    for (const car of game.cars) drawCar(ctx, car, game.track.def.theme, game.time);
    ctx.restore();
  }

  if (game.screen === 'race') {
    drawHud(ctx, game);
    if (game.paused) drawPause(ctx, game);
  } else if (game.screen === 'title') drawTitle(ctx, game);
  else if (game.screen === 'garage') drawGarage(ctx, game);
  else if (game.screen === 'results') drawResults(ctx, game);
  else if (game.screen === 'podium') drawPodium(ctx, game);

  if (input.isTouch && game.screen === 'race' && !game.paused) drawTouchButtons();
  statusEl.textContent = statusLine();
}

function statusLine() {
  if (game.screen === 'race' && game.player) {
    return `Position ${game.positionOf(game.player)} of ${game.cars.length}, lap ${Math.min(game.player.lap, game.lapsTotal)} of ${game.lapsTotal}.`;
  }
  return `APEXLINE, screen: ${game.screen}.`;
}

const TOUCH_BUTTONS = [
  { id: 'left', x: 26, y: VIEW.height - 128, w: 92, h: 92, label: '◀' },
  { id: 'right', x: 134, y: VIEW.height - 128, w: 92, h: 92, label: '▶' },
  { id: 'brake', x: VIEW.width - 322, y: VIEW.height - 128, w: 92, h: 92, label: 'BRK' },
  { id: 'nitro', x: VIEW.width - 214, y: VIEW.height - 128, w: 92, h: 92, label: 'N2O' },
  { id: 'gas', x: VIEW.width - 106, y: VIEW.height - 128, w: 92, h: 92, label: 'GAS' },
];

function drawTouchButtons() {
  for (const b of TOUCH_BUTTONS) {
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 16); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 7);
    game.buttons.push({ ...b, touchOnly: true });
  }
}

// ---- interaction -------------------------------------------------------------

function viewPoint(clientX, clientY) {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / VIEW.width, r.height / VIEW.height);
  return {
    x: (clientX - r.left - (r.width - VIEW.width * scale) / 2) / scale,
    y: (clientY - r.top - (r.height - VIEW.height * scale) / 2) / scale,
  };
}

canvas.addEventListener('pointermove', (e) => { game.hover = viewPoint(e.clientX, e.clientY); });
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  const p = viewPoint(e.clientX, e.clientY);
  for (const b of game.buttons) {
    if (b.touchOnly) continue;
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) activate(b.id);
  }
});
bindTouchButtons(canvas, input, () => game.buttons.filter((b) => b.touchOnly));

function activate(id) {
  if (id === 'start') startChampionship();
  else if (id === 'race') { audio.click(); startRace(); }
  else if (id === 'continue') {
    audio.click();
    if (game.trackIndex >= 2) game.screen = 'podium';
    else { game.trackIndex += 1; loadTrack(game.trackIndex); parkField(); game.screen = 'garage'; }
  } else if (id === 'again') { audio.click(); startChampionship(); }
  else if (id === 'resume') game.paused = false;
  else if (id === 'restart') { game.paused = false; startRace(); }
  else if (id === 'quit') { game.paused = false; startDemo(); game.screen = 'title'; }
  else if (id.startsWith('buy-')) {
    const i = Number(id.slice(4));
    const up = UPGRADES[i];
    const lvl = game.meta.levels[i];
    if (lvl < 3 && game.meta.coins >= up.cost[lvl + 1]) {
      game.meta.coins -= up.cost[lvl + 1];
      game.meta.levels[i] += 1;
      audio.buy();
    } else audio.denied();
  }
}

function handleKeys() {
  const pressed = input.consumePresses();
  if (pressed.has('KeyM')) audio.toggleMute();
  if (game.screen === 'title' && (pressed.has('Enter') || pressed.has('Space'))) startChampionship();
  else if (game.screen === 'garage') {
    if (pressed.has('Enter')) { audio.click(); startRace(); }
    if (pressed.has('Digit1')) activate('buy-0');
    if (pressed.has('Digit2')) activate('buy-1');
    if (pressed.has('Digit3')) activate('buy-2');
  } else if (game.screen === 'results' && pressed.has('Enter')) activate('continue');
  else if (game.screen === 'podium' && pressed.has('Enter')) activate('again');
  else if (game.screen === 'race' && (pressed.has('KeyP') || pressed.has('Escape'))) {
    game.paused = !game.paused;
    audio.engineIdle();
  }
}

// ---- main loop ---------------------------------------------------------------

let last = performance.now();
let acc = 0;
function frame(now) {
  const dtReal = Math.min(0.1, (now - last) / 1000);
  last = now;
  game.time += dtReal;
  handleKeys();
  acc += dtReal;
  while (acc >= STEP) {
    if (game.screen === 'race' && !game.paused) stepRace(STEP);
    else if (game.screen === 'title') stepDemo(STEP);
    acc -= STEP;
  }
  if (game.screen === 'race' && !game.paused && game.race && game.race.phase === 'run') {
    audio.engine(speedOf(game.player), input.drive().throttle, game.player.drifting);
  } else if (game.screen !== 'race') audio.engineIdle();
  updateCamera(dtReal);
  draw();
  requestAnimationFrame(frame);
}

// ---- boot ----------------------------------------------------------------------

const params = new URLSearchParams(location.search);
fitCanvas();
window.addEventListener('resize', fitCanvas);
startDemo();
if (params.has('shot')) {
  stageShot(game, params.get('shot') || 'title', Number(params.get('seed') || 1), {
    startChampionship, startRace, loadTrack, freshMeta,
  });
  updateCamera(1);
  draw();
  draw();
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}

export { game, ordinal };
void ordinal;
