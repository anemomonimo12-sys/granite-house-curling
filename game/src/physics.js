// Stone physics: friction, curl that bites as the stone slows, sweeping that
// carries and straightens, and elastic stone-on-stone collisions. Pure functions
// over plain stone objects, so the AI skip can simulate candidate shots with them.

import { ICE, SHEET, STONE_RADIUS, weightToSpeed } from './config.js';

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0,
    spin: 0,            // visual rotation of the handle
    curl: 0,            // -1, 0 or +1: which way this stone bends
    moving: false,
    thrown: false,      // the stone currently being delivered
    removed: false,
    trail: [],          // recent positions, for the polished path on the ice
  };
}

export function deliverStone(stone, aimDeg, weight, curl) {
  const angle = (aimDeg * Math.PI) / 180;
  const speed = weightToSpeed(weight);
  stone.x = SHEET.hackX;
  stone.y = SHEET.centreY;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.curl = curl;
  stone.spin = curl * 0.9;
  stone.moving = true;
  stone.thrown = true;
  stone.trail = [];
}

// Advance every moving stone by dt seconds. `sweeping` is true while the
// delivering team's brush is down in front of the thrown stone.
// Returns collision events [{x, y, power}] for sound and ice spray.
export function stepStones(stones, dt, sweeping) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const stone of stones) {
      if (!stone.moving || stone.removed) continue;
      const speed = Math.hypot(stone.vx, stone.vy);
      if (speed <= ICE.stopSpeed) { stone.moving = false; stone.vx = stone.vy = 0; continue; }
      const swept = sweeping && stone.thrown;
      // Curl: lateral acceleration, weak at delivery speed, biting as friction wins.
      if (stone.curl !== 0) {
        const bite = Math.max(0, 1 - speed / 520);
        const accel = ICE.curlAccel * Math.pow(bite, 1.35) * (swept ? ICE.sweepCurl : 1);
        const px = -stone.vy / speed, py = stone.vx / speed; // left-hand perpendicular
        stone.vx += px * accel * stone.curl * h;
        stone.vy += py * accel * stone.curl * h;
      }
      // Friction opposes travel; a swept path is polished, so the stone carries.
      const decel = ICE.friction * (swept ? ICE.sweepFriction : 1);
      const newSpeed = Math.max(0, speed - decel * h);
      stone.vx *= newSpeed / speed;
      stone.vy *= newSpeed / speed;
      stone.x += stone.vx * h;
      stone.y += stone.vy * h;
      stone.spin += stone.curl * h * 0.55;
      if (newSpeed <= ICE.stopSpeed) { stone.moving = false; stone.vx = stone.vy = 0; }
    }
    collideStones(stones, events);
  }
  return events;
}

function collideStones(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = STONE_RADIUS * 2;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      // Separate the overlap, half each.
      const push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      // Equal masses: swap the velocity components along the line of centres,
      // scaled by restitution. Tangential components stay, so cut shots roll off.
      const avn = a.vx * nx + a.vy * ny;
      const bvn = b.vx * nx + b.vy * ny;
      if (avn - bvn <= 0) continue;
      const impulse = ((avn - bvn) * (1 + ICE.restitution)) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A struck stone picks up a whisper of the shooter's curl.
      if (Math.abs(bvn) < 1 && a.thrown) b.curl = a.curl * 0.4;
      a.moving = Math.hypot(a.vx, a.vy) > ICE.stopSpeed;
      b.moving = Math.hypot(b.vx, b.vy) > ICE.stopSpeed;
      events.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: avn - bvn });
    }
  }
}

export const anyStoneMoving = (stones) => stones.some((s) => s.moving && !s.removed);

// A stone is out of play when it crosses a side line, the back line, or (for the
// delivered stone) stops short of the far hog line without touching another stone.
export function stoneOutOfPlay(stone, touchedAnother) {
  if (stone.y < SHEET.top - STONE_RADIUS + 6 || stone.y > SHEET.bottom + STONE_RADIUS - 6) return 'side';
  if (stone.x - STONE_RADIUS > SHEET.backX) return 'back';
  if (stone.thrown && !touchedAnother && stone.x + STONE_RADIUS < SHEET.hogX) return 'hogged';
  return null;
}

// In the free guard zone: between hog line and tee line, outside the house.
// For the first four stones of an end an opponent's guard there may not be removed.
export function inFreeGuardZone(stone) {
  const toTee = Math.hypot(stone.x - SHEET.teeX, stone.y - SHEET.centreY);
  return stone.x > SHEET.hogX && stone.x < SHEET.teeX && toTee > SHEET.houseRadius;
}

// Simulate a delivery on copies of the stones and return where everything rests.
// The AI skip and the aim guide both read the game through this.
export function simulateShot(stones, team, aimDeg, weight, curl, sweepPlan = null) {
  const copies = stones.filter((s) => !s.removed).map((s) => ({ ...s, trail: [], thrown: false }));
  const shooter = makeStone(team, SHEET.hackX, SHEET.centreY);
  deliverStone(shooter, aimDeg, weight, curl);
  copies.push(shooter);
  let touched = false;
  let t = 0;
  while (anyStoneMoving(copies) && t < 14) {
    const sweeping = sweepPlan ? sweepPlan(t, shooter) : false;
    const events = stepStones(copies, 1 / 120, sweeping);
    if (events.length) touched = true;
    t += 1 / 120;
  }
  for (const s of copies) if (stoneOutOfPlay(s, s === shooter ? touched : true)) s.removed = true;
  return { stones: copies, shooter, touched };
}

// The dotted aim guide: where the stone would travel, ignoring other stones,
// so the player sees the curl bend before committing to the weight.
export function predictPath(aimDeg, weight, curl) {
  const ghost = makeStone(0, SHEET.hackX, SHEET.centreY);
  deliverStone(ghost, aimDeg, weight, curl);
  const points = [];
  let t = 0;
  while (ghost.moving && t < 14) {
    stepStones([ghost], 1 / 60, false);
    t += 1 / 60;
    if (points.length === 0 || Math.hypot(ghost.x - points[points.length - 1].x, ghost.y - points[points.length - 1].y) > 26) {
      points.push({ x: ghost.x, y: ghost.y });
    }
  }
  return { points, rest: { x: ghost.x, y: ghost.y } };
}
