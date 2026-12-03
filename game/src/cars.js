// Cars for APEXLINE: the arcade physics every car shares, the player's
// controls, the rival AI, and the bookkeeping that turns motion into laps,
// positions and results.

import { BASE_CAR, CAR, PHYS, RIVALS, PLAYER_PAINT } from './config.js';
import { locate, sampleAt } from './track.js';

let nextId = 1;

export function makeCar(x, y, heading, paint, name, isPlayer) {
  return {
    id: nextId++, name, isPlayer,
    color: paint.color, dark: paint.dark,
    x, y, heading,
    vx: 0, vy: 0,
    steerVis: 0,        // smoothed steering for drawing the front wheels
    throttleVis: 0,
    // race bookkeeping
    sampleHint: 0,
    lapDist: 0,         // distance along the current lap (can dip negative on the grid)
    totalDist: -1,      // distance since the race began, grid offset included
    lap: 1,
    lapStart: 0, lastLap: null, bestLap: null,
    finished: false, finishTime: null,
    // resources and state
    nitro: 60, drifting: false, offroad: false,
    nextBoundary: 0, lastCross: 0,
    ai: null,           // filled for rivals: {skill, nerve, drift, offset, seedPhase}
    stats: BASE_CAR,    // effective stats (player: after upgrades)
    coinCount: 0,
    bumpCooldown: 0,
  };
}

// Apply garage levels to a base stat block.
export function statsWithUpgrades(levels, upgrades) {
  const out = { ...BASE_CAR };
  upgrades.forEach((up, i) => {
    const lvl = levels[i] || 0;
    for (const [key, per] of Object.entries(up.perLevel)) out[key] += per * lvl;
  });
  return out;
}

// Place the field on the grid behind the start line, two abreast.
export function gridPositions(track, cars) {
  const start = sampleAt(track, 0).sample;
  const back = [46, 46, 104, 104, 162, 162, 220, 220];
  const side = [-0.42, 0.42, -0.42, 0.42, -0.42, 0.42, -0.42, 0.42];
  cars.forEach((car, i) => {
    const behind = back[i];
    const idx = ((Math.floor((-behind) / 14) % track.count) + track.count) % track.count;
    // Walk back from the start sample to the grid slot.
    let s = track.samples[0];
    let walked = 0;
    let j = 0;
    while (walked < behind) {
      j = (j - 1 + track.count) % track.count;
      s = track.samples[j];
      walked += s.seg;
    }
    const lat = side[i] * track.halfWidth;
    car.x = s.x + s.nx * lat;
    car.y = s.y + s.ny * lat;
    car.heading = Math.atan2(s.ty, s.tx);
    car.vx = 0; car.vy = 0;
    car.sampleHint = j;
    car.prevDist = null;
    car.nextBoundary = 0;
    car.lastCross = 0;
    car.lapDist = -behind;
    car.totalDist = -behind;
    car.lap = 1;
    car.finished = false; car.finishTime = null;
    car.lastLap = null; car.bestLap = null;
    car.nitro = car.stats.nitroCapacity * 0.6;
    car.coinCount = 0;
    void idx; void start;
  });
}

function forwardSpeed(car) {
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  return car.vx * fx + car.vy * fy;
}

export function speedOf(car) {
  return Math.hypot(car.vx, car.vy);
}

// One physics step for a car. input = {throttle -1..1, steer -1..1, nitro bool}
export function stepCar(car, input, dt, track, fx) {
  const st = car.stats;
  const fxh = Math.cos(car.heading);
  const fyh = Math.sin(car.heading);
  let fwd = car.vx * fxh + car.vy * fyh;
  let lat = car.vx * -fyh + car.vy * fxh;

  const loc = locate(track, car.x, car.y, car.sampleHint);
  car.sampleHint = loc.index;
  car.offroad = Math.abs(loc.lateral) > track.halfWidth - 6;

  // Steering: authority grows with speed, fades at the very top end.
  const speedRatio = Math.min(1, Math.abs(fwd) / 120);
  const steerAuthority = st.steer * (0.35 + 0.65 * speedRatio) * (fwd < -1 ? -1 : 1);
  car.heading += input.steer * steerAuthority * dt * (car.drifting ? 1.28 : 1);
  car.steerVis += (input.steer - car.steerVis) * Math.min(1, dt * 10);

  const nf = Math.cos(car.heading);
  const nf2 = Math.sin(car.heading);
  // Re-express velocity in the (possibly new) heading frame.
  fwd = car.vx * nf + car.vy * nf2;
  lat = car.vx * -nf2 + car.vy * nf;

  // Grip kills sideways slide; drifting (handbrake or hard steer at speed)
  // keeps more of it and scrubs speed.
  const wantDrift = input.drift || (Math.abs(input.steer) > 0.92 && Math.abs(fwd) > st.topSpeed * 0.62);
  car.drifting = wantDrift && Math.abs(fwd) > 60;
  const gripRate = car.drifting ? st.grip * 0.38 : st.grip;
  lat *= Math.exp(-gripRate * dt);
  if (car.drifting) fwd *= Math.exp(-0.32 * dt);

  // Engine, brakes, drag.
  const boosting = input.nitro && car.nitro > 0.5 && input.throttle > 0;
  car.boosting = boosting;
  if (boosting) car.nitro = Math.max(0, car.nitro - 34 * dt);
  else car.nitro = Math.min(st.nitroCapacity, car.nitro + 2.1 * dt);

  const topHere = (car.offroad ? st.topSpeed * PHYS.offroadTop : st.topSpeed) + (boosting ? st.nitroTopBonus : 0);
  if (input.throttle > 0) {
    const power = st.accel * input.throttle + (boosting ? st.nitroPower : 0);
    if (fwd < topHere) fwd += power * dt * Math.max(0.12, 1 - fwd / (topHere * 1.22));
  } else if (input.throttle < 0) {
    if (fwd > 12) fwd -= st.brake * dt;
    else fwd = Math.max(-st.reverseTop, fwd + st.accel * 0.55 * input.throttle * dt);
  }
  const dragK = PHYS.drag * (car.offroad ? PHYS.offroadDrag : 1);
  fwd -= fwd * dragK * dt * (Math.abs(fwd) / Math.max(60, st.topSpeed));
  if (input.throttle === 0) fwd *= Math.exp(-0.55 * dt); // engine braking / coast

  car.vx = nf * fwd + -nf2 * lat;
  car.vy = nf2 * fwd + nf * lat;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.throttleVis = input.throttle;

  // Lap bookkeeping: unwrap the lap distance so crossing the line counts.
  const newDist = loc.dist;
  let delta = newDist - (car.prevDist ?? newDist);
  if (delta < -track.totalLength / 2) delta += track.totalLength;
  if (delta > track.totalLength / 2) delta -= track.totalLength;
  car.prevDist = newDist;
  car.lapDist += delta;
  car.totalDist += delta;
  return loc;
}

// Rival AI: aim at a point ahead on the centreline, shifted by the driver's
// personal line; pace set by the corner that is coming, not the one under the
// wheels, so they brake before bends instead of into them.
export function aiInput(car, cars, track, raceTime) {
  const ai = car.ai;
  const loc = locate(track, car.x, car.y, car.sampleHint);
  const speed = Math.max(20, speedOf(car));
  const look = 52 + speed * 0.62;
  const target = sampleAt(track, loc.dist + look);
  const weave = Math.sin(raceTime * 0.35 + ai.seedPhase) * track.halfWidth * 0.14;
  let latWanted = ai.offset + weave;

  // Courtesy and self-preservation: if a car is close ahead, step aside.
  for (const other of cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const ahead = dx * Math.cos(car.heading) + dy * Math.sin(car.heading);
    const side = dx * -Math.sin(car.heading) + dy * Math.cos(car.heading);
    if (ahead > 0 && ahead < 64 && Math.abs(side) < 30) latWanted += side > 0 ? -26 : 26;
  }
  const tx = target.sample.x + target.sample.nx * latWanted;
  const ty = target.sample.y + target.sample.ny * latWanted;
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Corner speed: the tighter the bend (curvature = 1/radius), the slower the
  // safe pace, following v = sqrt(lateral grip / curvature).
  let tightest = 0;
  for (let k = 0; k < 26; k += 3) {
    const s = track.samples[(loc.index + k) % track.count];
    tightest = Math.max(tightest, Math.abs(s.curve));
  }
  const cornerSpeed = Math.sqrt(520 / Math.max(tightest, 0.0009));
  const pace = car.aiPace || 1;
  const safeSpeed = Math.min(
    car.stats.topSpeed * ai.skill * pace,
    Math.max(128, cornerSpeed) * (0.86 + ai.nerve * 0.22),
  );
  const fwd = forwardSpeed(car);
  let throttle = 1;
  if (fwd > safeSpeed * 1.04) throttle = -0.85;      // properly on the brakes
  else if (fwd > safeSpeed * 0.97) throttle = 0;     // lift off
  const drift = Math.abs(diff) > 0.42 && fwd > 190 && ai.drift > 0.3;
  // Nitro on straights when the road ahead is gentle.
  const nitro = tightest < 0.0016 && car.nitro > 42 && fwd > 150;
  return { throttle, steer, nitro, drift };
}

// Rubber-banding, kept gentle: rivals far behind the player gain a whisper
// of pace, rivals far ahead lose a little, so the field stays a field.
export function rubberBand(cars, player) {
  for (const car of cars) {
    if (car.isPlayer || !car.ai) continue;
    const gap = player.totalDist - car.totalDist;
    const t = Math.max(-1, Math.min(1, gap / 900));
    car.aiPace = 1 + t * 0.045;
  }
}

// Circle collisions between every pair of cars: positional push plus a
// velocity exchange, with a spark callback for the renderer.
export function collideCars(cars, fx) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = CAR.radius * 2 - 3;
      if (d2 <= 0.01 || d2 >= min * min) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const imp = -(1 + PHYS.collisionRest) * rel / 2;
        a.vx -= imp * nx; a.vy -= imp * ny;
        b.vx += imp * nx; b.vy += imp * ny;
        if (fx && (a.bumpCooldown <= 0 || b.bumpCooldown <= 0)) {
          fx.bump((a.x + b.x) / 2, (a.y + b.y) / 2, Math.min(1, -rel / 160));
          a.bumpCooldown = 0.25; b.bumpCooldown = 0.25;
        }
      }
    }
  }
  for (const car of cars) car.bumpCooldown = Math.max(0, car.bumpCooldown - 1 / 60);
}

// Build the eight-car field for a race: player plus the seven rivals, each
// rival with stats scaled by skill so the pack has real pace differences.
export function buildField(track, playerStats) {
  const cars = [];
  const player = makeCar(0, 0, 0, PLAYER_PAINT, 'You', true);
  player.stats = playerStats;
  cars.push(player);
  RIVALS.forEach((r, i) => {
    const car = makeCar(0, 0, 0, r, r.name, false);
    car.stats = {
      ...BASE_CAR,
      topSpeed: BASE_CAR.topSpeed * (0.965 + r.skill * 0.045),
      accel: BASE_CAR.accel * (0.94 + r.skill * 0.09),
    };
    car.ai = { skill: r.skill, nerve: r.nerve, drift: r.drift, offset: (i % 3 - 1) * 20, seedPhase: i * 1.7 + 0.6 };
    car.aiPace = 1;
    cars.push(car);
  });
  // Grid order: player starts 6th — midfield, with work to do.
  const order = [cars[1], cars[2], cars[3], cars[4], cars[5], cars[0], cars[6], cars[7]];
  gridPositions(track, order);
  return cars;
}

// Lap and finish bookkeeping shared by the live race and the screenshot
// staging: a car's totalDist crossing k * lapLength completes lap k (the
// crossing at 0 is just reaching the start line from the grid).
export function raceProgress(car, track, lapsTotal, time) {
  let lapTime = null;
  let justFinished = false;
  while (car.totalDist >= car.nextBoundary * track.totalLength) {
    const k = car.nextBoundary;
    if (k >= 1) {
      lapTime = time - car.lastCross;
      car.lastLap = lapTime;
      if (car.bestLap == null || lapTime < car.bestLap) car.bestLap = lapTime;
      if (k >= lapsTotal && !car.finished) {
        car.finished = true;
        car.finishTime = time;
        justFinished = true;
      }
    }
    car.lastCross = time;
    car.nextBoundary += 1;
  }
  car.lap = Math.min(lapsTotal, Math.max(1, car.nextBoundary));
  return { lapTime, justFinished };
}

// Standings by total distance covered (finished cars first by time).
export function standings(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalDist - a.totalDist;
  });
}
