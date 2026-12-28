// Granite House: rink geometry, teams and tuning constants, shared by every module.
// The sheet is seen from above, hack on the left, house on the right, on a 1280x720 stage.

export const STAGE = { width: 1280, height: 720 };

export const SHEET = {
  left: 34, right: 1246, top: 100, bottom: 608,   // ice surface
  centreY: 354,
  hackX: 128,                                     // where stones are delivered from
  hogX: 792,                                      // far hog line: a stone must cross it
  backX: 1182,                                    // back line behind the house
  teeX: 1015,                                     // centre of the house
  houseRadius: 148,                               // the 12-foot ring
};

export const STONE_RADIUS = 17;
export const STONES_PER_END = 6;                  // per team, alternating throws
export const ENDS_IN_MATCH = 4;

export const TEAMS = [
  { id: 0, name: 'EMBER', skip: 'Skip Maren', you: true,
    handle: '#e2492f', handleDark: '#9c2a18', glow: '#ffb199', ink: '#ffd9cd' },
  { id: 1, name: 'FROST', skip: 'Skip Voss', you: false,
    handle: '#1f7fc4', handleDark: '#12517f', glow: '#a8dcff', ink: '#d3ecff' },
];

// Weight is the player's 0..100 dial; speed is pixels per second off the hack.
export const weightToSpeed = (weight) => 300 + 3.6 * weight;
export const speedToWeight = (speed) => (speed - 300) / 3.6;

export const ICE = {
  friction: 118,          // px/s^2 of deceleration on unswept ice
  sweepFriction: 0.86,    // sweeping cuts friction to this fraction: the stone carries
  sweepCurl: 0.3,        // ...and straightens the curl to this fraction
  curlAccel: 46,          // peak lateral curl acceleration as the stone slows
  restitution: 0.92,      // stone-on-stone bounciness
  stopSpeed: 4,          // below this a stone is at rest
};

// Clickable canvas buttons (also bound to keys in input-controls.js).
export const BUTTONS = [
  { id: 'throw',  label: 'THROW  ⏎',   x: 1046, y: 640, w: 150, h: 52 },
  { id: 'sweep',  label: 'SWEEP  hold', x: 884,  y: 640, w: 150, h: 52 },
  { id: 'curl',   label: 'CURL  A/D',   x: 722,  y: 640, w: 150, h: 52 },
];

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
