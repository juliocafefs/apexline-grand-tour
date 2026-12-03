// Screenshot staging for APEXLINE, behind ?shot=title|race|garage|podium.
// Each scene builds a believable mid-story frame from the game's own rules:
// the race scene really drives the field with the rival AI (the player's car
// borrowed by a stand-in driver) for a fixed stretch before freezing, so
// what the camera sees is a race that actually happened.

import { UPGRADES } from './config.js';
import { buildField, stepCar, aiInput, collideCars, raceProgress, statsWithUpgrades, standings } from './cars.js';

const DT = 1 / 60;

function driveField(game, seconds, collectCoins) {
  const track = game.track;
  const steps = Math.round(seconds / DT);
  for (let s = 0; s < steps; s += 1) {
    const t = game.race ? game.race.time + DT : s * DT;
    if (game.race) game.race.time = t;
    for (const car of game.cars) {
      if (car.finished) continue;
      const inp = aiInput(car, game.cars, track, t);
      stepCar(car, inp, DT, track, null);
      raceProgress(car, track, game.lapsTotal, t);
      if (collectCoins && car.isPlayer) {
        for (const coin of track.coins) {
          if (coin.taken) continue;
          const dx = coin.x - car.x;
          const dy = coin.y - car.y;
          if (dx * dx + dy * dy < 30 * 30) {
            coin.taken = true;
            game.race.coinsRun += 10;
          }
        }
      }
    }
    collideCars(game.cars, null);
  }
}

function parkOn(game, index, helpers) {
  helpers.loadTrack(index);
  const stats = statsWithUpgrades(game.meta.levels, UPGRADES);
  game.cars = buildField(game.track, stats);
  game.player = game.cars[0];
  game.cam.x = game.player.x;
  game.cam.y = game.player.y;
  game.cam.rot = -game.player.heading - Math.PI / 2;
}

function setPoints(game, table) {
  for (const entry of game.meta.points) {
    if (table[entry.name] != null) entry.points = table[entry.name];
  }
}

export function stageShot(game, name, seed, helpers) {
  void seed;
  if (name === 'race') {
    game.meta = helpers.freshMeta();
    game.meta.levels = [1, 0, 1];
    game.meta.coins = 65;
    game.trackIndex = 1; // the night stage makes the livelier cover race
    helpers.startRace();
    game.player.ai = { skill: 0.99, nerve: 0.92, drift: 0.4, offset: -8, seedPhase: 1.1 };
    game.race.phase = 'run';
    game.race.message = '';
    driveField(game, 26, true);
    game.player.ai = null;
    game.race.style = 148;
    game.race.message = '';
    game.race.messageT = 0;
    return;
  }
  if (name === 'garage') {
    helpers.startChampionship();
    game.meta.coins = 145;
    game.meta.levels = [1, 1, 0];
    setPoints(game, { You: 8, 'Vex Marlowe': 10, 'Iona Castell': 6, 'Rurik Tanaka': 5, 'Sable Okafor': 4, 'Petr Vlasov': 3, 'Mina Lindqvist': 2, 'Odo Ferreira': 1 });
    game.trackIndex = 1;
    parkOn(game, 1, helpers);
    game.screen = 'garage';
    return;
  }
  if (name === 'podium') {
    game.meta = helpers.freshMeta();
    game.meta.coins = 310;
    game.meta.levels = [2, 2, 1];
    game.meta.bestLapEver = 68.42;
    setPoints(game, { You: 26, 'Vex Marlowe': 24, 'Iona Castell': 17, 'Rurik Tanaka': 15, 'Sable Okafor': 12, 'Petr Vlasov': 10, 'Mina Lindqvist': 7, 'Odo Ferreira': 4 });
    game.trackIndex = 2;
    parkOn(game, 2, helpers);
    game.screen = 'podium';
    return;
  }
  // Default: the title scene — let the demo field run so the backdrop is a
  // race in motion, not a parked grid.
  game.screen = 'title';
  game.race = { time: 0, coinsRun: 0 };
  driveField(game, 7, false);
  game.race = null;
  void standings;
}
