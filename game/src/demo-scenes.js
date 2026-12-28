// Staged positions for screenshots (?shot=cover|aim|takeout|end): real game
// states built from the same stones and physics, so a screenshot shows the
// game itself mid-end — house, both teams, brush trail, end, hammer, score.

import { makeStone } from './physics.js';

function placed(state, team, x, y, spin = 0.4) {
  const stone = makeStone(team, x, y);
  stone.spin = spin;
  state.stones.push(stone);
  return stone;
}

function spray(state, x, y, count, colour) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 150;
    state.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 30,
      size: 1.6 + Math.random() * 3, colour, life: 0.9, maxLife: 0.9,
    });
  }
}

// The cover: end 3, Ember counting one, your stone sliding in under a hard
// sweep with the brush trail polished behind it and guards standing.
function coverScene(state) {
  state.end = 3;
  state.score = [4, 3];
  state.endScores = [[4, 0], [0, 3]];
  state.hammer = 0;
  state.thrown = [5, 4];
  state.turnTeam = 0;
  placed(state, 1, 878, 296, 1.1);          // Frost guard
  placed(state, 0, 902, 420, 2.2);          // Ember guard
  placed(state, 0, 1000, 336, 0.7);         // Ember shot stone, counting
  placed(state, 1, 1052, 384, 1.9);         // Frost second
  placed(state, 0, 1068, 314, 2.8);
  placed(state, 1, 956, 406, 0.2);
  placed(state, 1, 1104, 402, 1.4);
  const sliding = placed(state, 0, 512, 334, 0.5);
  sliding.vx = 398; sliding.vy = -6;
  sliding.curl = 1; sliding.moving = true; sliding.thrown = true;
  for (let i = 0; i < 26; i++) {
    sliding.trail.push({ x: 300 + i * 10, y: 356 - i * 0.95 });
    state.brushTrail.push({
      x: 330 + i * 9.5, y: 344 - i * 0.9 + (i % 2 ? 15 : -15),
      angle: -0.1, alpha: 0.16 + i * 0.016,
    });
  }
  state.phase = 'sliding';
  state.sweeping = true;
  state.autoSweep = true;
  state.weight = 52; state.curl = 1; state.aimDeg = -1.4;
  state.message = 'SWEEP! HARD! — carry it past the guard';
  state.subMessage = 'Hold SPACE / mouse to sweep: farther, and straighter. Ember counting 1.';
  state.banner = { text: 'SWEEP — CARRY IT HOME!', sub: 'End 3 · hammer Ember · counting 1', until: 3.2 };
}

// The call: aiming a draw around the guard, curl chosen, rest marker in the house.
function aimScene(state) {
  state.end = 2;
  state.score = [2, 2];
  state.endScores = [[2, 0], [0, 2]];
  state.hammer = 1;
  state.thrown = [2, 2];
  state.turnTeam = 0;
  placed(state, 1, 852, 398, 1.2);
  placed(state, 0, 892, 452, 2.4);
  placed(state, 1, 1036, 330, 0.6);
  placed(state, 0, 1078, 392, 1.7);
  state.phase = 'aim';
  state.aimDeg = -3.1;
  state.weight = 45;
  state.curl = 1;
  state.message = 'Your call, Skip Maren — draw around the guard';
  state.subMessage = 'Mouse aims · ↑↓ weight · A/D curl · ENTER delivers.';
}

// The hit: a take-out at the button in the last end, ice spray flying.
function takeoutScene(state) {
  state.end = 4;
  state.score = [5, 5];
  state.endScores = [[2, 0], [0, 5], [3, 0]];
  state.hammer = 0;
  state.thrown = [6, 5];
  state.turnTeam = 0;
  placed(state, 0, 884, 408, 2.1);
  placed(state, 1, 922, 300, 0.9);
  placed(state, 0, 1064, 414, 1.5);
  const struck = placed(state, 1, 1002, 350, 0.3);
  struck.vx = 210; struck.vy = 44; struck.moving = true;
  const shooter = placed(state, 0, 964, 338, 1.0);
  shooter.vx = 318; shooter.vy = 26;
  shooter.curl = -1; shooter.moving = true; shooter.thrown = true;
  for (let i = 0; i < 30; i++) {
    shooter.trail.push({ x: 420 + i * 18, y: 316 + i * 0.75 });
  }
  spray(state, 984, 344, 42, '#ffffff');
  spray(state, 984, 344, 18, '#bfe0f2');
  state.phase = 'sliding';
  state.weight = 74; state.curl = -1; state.aimDeg = 1.8;
  state.message = 'TAKE-OUT at the button!';
  state.subMessage = 'Hit weight, nose hit — Frost shot stone is on its way out.';
  state.banner = { text: 'TAKE-OUT!', sub: 'Last end · tied 5–5 · hammer Ember', until: 3.2 };
}

// The settled end: scoreboard, hammer changing hands, counting stones ringed.
function endScene(state) {
  state.end = 3;
  state.score = [6, 3];
  state.endScores = [[4, 0], [0, 3], [2, 0]];
  state.hammer = 1;
  state.thrown = [6, 6];
  state.turnTeam = 1;
  placed(state, 1, 888, 312, 1.0);
  placed(state, 0, 996, 340, 0.5);
  placed(state, 0, 1046, 388, 2.0);
  placed(state, 1, 1086, 318, 1.6);
  placed(state, 0, 952, 416, 2.7);
  state.phase = 'end-over';
  state.endVerdict = 'Ember counts 2 — a big end, and the hammer changes hands.';
  state.message = 'End 3 settled: EMBER 6 — 3 FROST';
  state.subMessage = 'ENTER for end 4. Frost takes the hammer.';
  state.weight = 44; state.curl = 1;
}

export function setupShotScene(state, name) {
  state.stones = [];
  state.particles = [];
  state.brushTrail = [];
  state.banner = null;
  state.autoSweep = false;
  if (name === 'cover') coverScene(state);
  else if (name === 'aim') aimScene(state);
  else if (name === 'takeout') takeoutScene(state);
  else if (name === 'end') endScene(state);
  else return false;
  state.time = 0.4;
  return true;
}

