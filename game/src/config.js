// APEXLINE — Grand Tour Championship: shared tuning constants.
// Every number the game balances on lives here so the physics, the AI and the
// garage upgrades all read the same truth.

// Canvas design resolution; the view scales to the window but the world is
// always drawn as if the screen were this wide and tall.
export const VIEW = { width: 1280, height: 800 };

// Fixed simulation step (seconds). The render loop accumulates real time and
// steps the world in these slices so the physics never depends on frame rate.
export const STEP = 1 / 120;

// A race is this many laps on every track.
export const RACE_LAPS = 3;

// Championship points by finishing position (1st first). Eight cars run.
export const POINTS_TABLE = [10, 8, 6, 5, 4, 3, 2, 1];

// Coins paid out by finishing position, before coin pickups are added.
export const COIN_TABLE = [120, 90, 70, 55, 42, 32, 22, 12];

// Each gold ring collected on the road is worth this many coins.
export const COIN_PICKUP_VALUE = 10;

// The player's car before any garage work: honest midfield pace.
export const BASE_CAR = {
  topSpeed: 342,       // world units per second, on the road
  accel: 218,          // units per second squared at full throttle
  brake: 420,          // deceleration when braking
  reverseTop: 90,
  grip: 9.5,           // how fast sideways slide is killed (higher = grippier)
  steer: 2.55,         // steering rate, radians per second at full lock
  nitroCapacity: 100,  // meter units
  nitroPower: 265,     // extra acceleration while boosting
  nitroTopBonus: 88,   // extra top speed while boosting
};

// Garage upgrades. Each line has four levels (0 = stock). Effects are
// additive on top of BASE_CAR per level bought, costs grow per level.
export const UPGRADES = [
  {
    id: 'engine', name: 'Engine', icon: 'ENG',
    blurb: 'Top speed and acceleration',
    cost: [0, 60, 120, 200],
    perLevel: { topSpeed: 13, accel: 11 },
  },
  {
    id: 'tires', name: 'Tyres', icon: 'TYR',
    blurb: 'Grip and steering response',
    cost: [0, 55, 110, 180],
    perLevel: { grip: 0.85, steer: 0.14 },
  },
  {
    id: 'nitro', name: 'Nitro', icon: 'N2O',
    blurb: 'Bigger tank, harder boost',
    cost: [0, 50, 105, 175],
    perLevel: { nitroCapacity: 26, nitroPower: 30, nitroTopBonus: 10 },
  },
];

// The seven rivals. skill is their pace against the player's stock car,
// nerve is how late they brake, drift is how much they slide on purpose,
// hue paints the car. Names are invented for this game.
export const RIVALS = [
  { name: 'Vex Marlowe',   skill: 0.995, nerve: 0.92, drift: 0.35, color: '#e2483d', dark: '#8f231c' },
  { name: 'Iona Castell',  skill: 0.982, nerve: 0.85, drift: 0.20, color: '#f2a03d', dark: '#9c6216' },
  { name: 'Rurik Tanaka',  skill: 0.972, nerve: 0.95, drift: 0.55, color: '#3dc6f2', dark: '#176a8f' },
  { name: 'Sable Okafor',  skill: 0.963, nerve: 0.80, drift: 0.15, color: '#9b5de5', dark: '#5b2f96' },
  { name: 'Petr Vlasov',   skill: 0.955, nerve: 0.88, drift: 0.30, color: '#43d17c', dark: '#1f7a44' },
  { name: 'Mina Lindqvist', skill: 0.947, nerve: 0.78, drift: 0.10, color: '#f15bb5', dark: '#96266d' },
  { name: 'Odo Ferreira',  skill: 0.938, nerve: 0.84, drift: 0.42, color: '#fee440', dark: '#9c8a14' },
];

// The player's colours.
export const PLAYER_PAINT = { color: '#2e6ff2', dark: '#173f8f' };

// Car body footprint, world units.
export const CAR = { length: 40, width: 21, radius: 15 };

// Physics constants shared by every car.
export const PHYS = {
  drag: 0.32,          // quadratic-ish rolling drag coefficient
  lateralBase: 0.86,   // fraction of sideways velocity kept per grip step
  offroadDrag: 1.55,   // extra drag multiplier off the asphalt
  offroadTop: 0.52,    // top speed fraction off the asphalt
  collisionRest: 0.42, // bounciness of car-to-car contact
};
