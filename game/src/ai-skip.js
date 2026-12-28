// Skip Voss, the Frost AI: she reads the house, names a handful of honest
// intents (draw, guard, freeze, take-out), simulates each one with the real
// physics, and plays the shot whose resting position scores best. Her hand is
// not perfect: a little execution error is added to the chosen line and weight.

import { SHEET, clamp } from './config.js';
import { inFreeGuardZone, simulateShot } from './physics.js';
import { countingStones, distanceToButton, houseRanking } from './scoring.js';

const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

// How good a resting position is for `team`: counting stones dominate, then
// stones in the house, then guards standing over the shot stone.
export function evaluatePosition(stones, team) {
  let score = 0;
  const counting = countingStones(stones);
  if (counting) score += (counting.team === team ? 1 : -1) * (90 + counting.count * 85);
  for (const stone of stones) {
    if (stone.removed) continue;
    const d = distanceToButton(stone);
    const mine = stone.team === team;
    if (d <= SHEET.houseRadius) score += (mine ? 1 : -1) * (62 - d * 0.34);
    else if (inFreeGuardZone(stone)) score += mine ? 14 : -10;
  }
  if (counting) {
    // A guard on the line to the shot stone is worth real points later.
    const shot = counting.shotStone;
    for (const stone of stones) {
      if (stone.removed || !inFreeGuardZone(stone)) continue;
      const cover = Math.abs(stone.y - shot.y) < 34 && stone.x < shot.x;
      if (cover) score += stone.team === counting.team ? 26 : -8;
    }
  }
  return score;
}

// The intents worth considering from this position, most urgent first.
function candidateIntents(stones, team, stonesLeft, hasHammer) {
  const ranked = houseRanking(stones);
  const counting = countingStones(stones);
  const intents = [];
  const tee = { x: SHEET.teeX, y: SHEET.centreY };
  if (counting && counting.team !== team) {
    // Remove the shot stone, or freeze onto it if it sits deep.
    const shot = counting.shotStone;
    intents.push({ kind: 'takeout', tx: shot.x, ty: shot.y, arrival: 300,
                   call: 'Voss calls the take-out — clear the house!' });
    intents.push({ kind: 'draw', tx: shot.x - 40, ty: shot.y, arrival: 0,
                   call: 'Voss freezes to the shot stone.' });
    if (counting.count >= 2) {
      intents.push({ kind: 'takeout', tx: ranked[1].stone.x, ty: ranked[1].stone.y, arrival: 330,
                     call: 'Voss goes at the second counter.' });
    }
  }
  if (counting && counting.team === team) {
    const shot = counting.shotStone;
    intents.push({ kind: 'guard', tx: shot.x - 190, ty: shot.y, arrival: 0,
                   call: 'Voss puts a guard over her shot stone.' });
    intents.push({ kind: 'draw', tx: tee.x + 46, ty: tee.y + (shot.y > tee.y ? -52 : 52), arrival: 0,
                   call: 'Voss draws for a second counter.' });
  }
  if (!counting || stonesLeft > 2) {
    intents.push({ kind: 'guard', tx: SHEET.hogX + 92, ty: tee.y, arrival: 0,
                   call: 'Voss lays a centre guard.' });
    intents.push({ kind: 'draw', tx: tee.x - 34, ty: tee.y + 30, arrival: 0,
                   call: 'Voss draws to the four-foot.' });
    intents.push({ kind: 'draw', tx: tee.x + 58, ty: tee.y - 38, arrival: 0,
                   call: 'Voss draws behind the rings.' });
  }
  if (hasHammer && stonesLeft === 1 && counting && counting.team !== team) {
    intents.unshift({ kind: 'draw', tx: tee.x, ty: tee.y, arrival: 0,
                      call: 'Last stone with hammer: Voss draws for the point.' });
  }
  return intents.slice(0, 6);
}

// Solve aim and weight for an intent by simulating and correcting the error,
// for both curl directions; keep whichever resting position evaluates best.
function solveIntent(stones, team, intent) {
  let best = null;
  for (const curl of [1, -1]) {
    const dx = intent.tx - SHEET.hackX;
    let aimDeg = (Math.atan2(intent.ty - SHEET.centreY, dx) * 180) / Math.PI;
    // Weight whose stone arrives at the target with the wanted speed left.
    const distToTarget = Math.hypot(dx, intent.ty - SHEET.centreY);
    const speed = Math.sqrt(intent.arrival ** 2 + 2 * 118 * distToTarget);
    let weight = clamp((speed - 300) / 3.6, 8, 100);
    let result = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      result = simulateShot(stones, team, aimDeg, weight, curl);
      if (intent.kind === 'takeout') {
        // Correct the line only: weight is the hit, not the resting place.
        if (result.touched) break;
        aimDeg += clamp((intent.ty - result.shooter.y) * 0.012, -1.6, 1.6);
      } else {
        const errX = intent.tx - result.shooter.x;
        const errY = intent.ty - result.shooter.y;
        if (Math.hypot(errX, errY) < 9) break;
        weight = clamp(weight + clamp(errX / 24, -6, 6), 8, 100);
        aimDeg += (Math.atan2(errY, dx) * 180) / Math.PI;
      }
    }
    const miss = intent.kind === 'takeout' ? 0 : Math.hypot(intent.tx - result.shooter.x, intent.ty - result.shooter.y) * 0.22;
    const value = evaluatePosition(result.stones, team) - (result.shooter.removed ? 70 : 0) - miss;
    if (!best || value > best.value) best = { aimDeg, weight, curl, value, intent };
  }
  return best;
}

export function chooseAiShot(stones, team, stonesLeft, hasHammer) {
  const solved = candidateIntents(stones, team, stonesLeft, hasHammer)
    .map((intent) => solveIntent(stones, team, intent))
    .sort((a, b) => b.value - a.value);
  const pick = solved[0];
  // Execution error: Voss is good, not a machine. Tighter with the hammer.
  const wobble = hasHammer && stonesLeft === 1 ? 0.55 : 1;
  return {
    aimDeg: pick.aimDeg + gauss() * 0.38 * wobble,
    weight: clamp(pick.weight + gauss() * 1.9 * wobble, 8, 100),
    curl: pick.curl,
    call: pick.intent.call,
    kind: pick.intent.kind,
  };
}
