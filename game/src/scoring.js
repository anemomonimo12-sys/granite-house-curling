// End scoring and the hammer rule, as the sport plays them: only the team with
// the stone closest to the button scores, one point per stone closer than the
// opponent's best; the team that concedes takes the hammer (last stone) next end,
// and a blank end keeps the hammer where it is.

import { SHEET } from './config.js';

export const distanceToButton = (stone) =>
  Math.hypot(stone.x - SHEET.teeX, stone.y - SHEET.centreY);

export const inHouse = (stone) =>
  !stone.removed && distanceToButton(stone) <= SHEET.houseRadius;

// Stones in the house, closest first, each tagged with its distance.
export function houseRanking(stones) {
  return stones
    .filter(inHouse)
    .map((stone) => ({ stone, team: stone.team, d: distanceToButton(stone) }))
    .sort((a, b) => a.d - b.d);
}

// Who is counting right now, and for how many: { team, count } or null if blank.
export function countingStones(stones) {
  const ranked = houseRanking(stones);
  if (ranked.length === 0) return null;
  const team = ranked[0].team;
  let count = 0;
  for (const entry of ranked) {
    if (entry.team !== team) break;
    count++;
  }
  return { team, count, shotStone: ranked[0].stone };
}

// Settle a finished end: points per team, who holds the hammer next, and a
// plain-language verdict for the scoreboard banner.
export function settleEnd(stones, hammerTeam) {
  const counting = countingStones(stones);
  if (!counting) {
    return { points: [0, 0], nextHammer: hammerTeam, blank: true,
             verdict: 'Blank end — hammer stays put.' };
  }
  const points = [0, 0];
  points[counting.team] = counting.count;
  const nextHammer = 1 - counting.team; // the conceding team gets last stone
  return {
    points, nextHammer, blank: false,
    verdict: counting.team !== hammerTeam
      ? (counting.count === 1
          ? 'A steal! One point against the hammer.'
          : `A steal of ${counting.count}! Scored without the hammer.`)
      : (counting.count === 1
          ? 'One point, and the hammer changes hands.'
          : `${counting.count} points — a big end, and the hammer changes hands.`),
  };
}
