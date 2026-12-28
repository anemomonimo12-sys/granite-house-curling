// Granite House: match flow. Four ends (plus an extra end if tied), six stones
// per team per end, alternating throws with the hammer team last, free-guard
// protection for the first four stones, and Skip Voss answering every shot.

import { ENDS_IN_MATCH, SHEET, STONES_PER_END, TEAMS, clamp } from './config.js';
import {
  anyStoneMoving, deliverStone, inFreeGuardZone, makeStone,
  predictPath, stepStones, stoneOutOfPlay,
} from './physics.js';
import { countingStones, settleEnd } from './scoring.js';
import { chooseAiShot } from './ai-skip.js';
import { drawGame } from './render-sheet.js';
import { attachInput } from './input-controls.js';
import { setupShotScene } from './demo-scenes.js';
import {
  ensureAudio, isMuted, playClack, playClick, playRelease,
  playScoreChime, playSweepSwish, playWinFanfare, setRumble, toggleMute,
} from './sound-synth.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

const state = {
  phase: 'title',
  stones: [], particles: [], brushTrail: [],
  end: 1, score: [0, 0], endScores: [], hammer: 0,
  thrown: [0, 0], turnTeam: 1,
  aimDeg: -1.5, weight: 44, curl: 1,
  predicted: predictPath(-1.5, 44, 1),
  sweeping: false, sweepHeld: false, autoSweep: false,
  message: 'Welcome to Granite House', subMessage: '',
  banner: null, time: 0, mouse: { x: 900, y: 354 },
  muted: false, endVerdict: '', matchTitle: '', matchVerdict: '',
  aiTimer: 0, aiShot: null, touched: false, protectedGuards: [],
  sweepSoundTimer: 0,
};

function say(message, subMessage = '') {
  state.message = message;
  state.subMessage = subMessage;
  statusLine.textContent = `${message}. ${subMessage}`;
}

function banner(text, sub = '', seconds = 2.4) {
  state.banner = { text, sub, until: state.time + seconds };
}

function spawnSpray(x, y, count, colour, power = 1) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (25 + Math.random() * 130) * power;
    state.particles.push({
      x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 24,
      size: 1.4 + Math.random() * 2.8, colour,
      life: 0.55 + Math.random() * 0.45, maxLife: 1,
    });
  }
}

// Decorative stones behind the title panel, cleared when the match starts.
function stageTitleStones() {
  state.stones = [];
  const spots = [[0, 992, 330], [1, 1044, 386], [0, 1072, 312], [1, 902, 414], [0, 884, 292]];
  for (const [team, x, y] of spots) {
    const stone = makeStone(team, x, y);
    stone.spin = x % 3;
    state.stones.push(stone);
  }
}

function startMatch() {
  state.end = 1;
  state.score = [0, 0];
  state.endScores = [];
  state.hammer = 0; // Ember opens with the hammer; Frost throws first.
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.particles = [];
  state.brushTrail = [];
  state.thrown = [0, 0];
  state.banner = null;
  beginTurn();
}

function stonesLeft(team) {
  return STONES_PER_END - state.thrown[team];
}

function countingLine() {
  const counting = countingStones(state.stones);
  if (!counting) return 'House is empty — first counter takes the end.';
  return `${TEAMS[counting.team].name} counting ${counting.count}.`;
}

function beginTurn() {
  const total = state.thrown[0] + state.thrown[1];
  if (total >= STONES_PER_END * 2) { finishEnd(); return; }
  const firstTeam = 1 - state.hammer;
  state.turnTeam = total % 2 === 0 ? firstTeam : state.hammer;
  const lastStone = total === STONES_PER_END * 2 - 1;
  if (state.turnTeam === 0) {
    state.phase = 'aim';
    say(lastStone ? 'Last stone of the end — make it count, Skip Maren'
                  : 'Your call, Skip Maren',
        `${countingLine()} Mouse aims · ↑↓ weight · A/D curl · ENTER delivers.`);
  } else {
    state.phase = 'ai-aim';
    state.aiTimer = 1.25;
    state.aiShot = chooseAiShot(state.stones, 1, stonesLeft(1), state.hammer === 1);
    state.aimDeg = state.aiShot.aimDeg;
    state.weight = state.aiShot.weight;
    state.curl = state.aiShot.curl;
    say(state.aiShot.call,
        `${countingLine()} Frost has ${stonesLeft(1)} stone${stonesLeft(1) === 1 ? '' : 's'} left.`);
  }
}

function deliver(team, aimDeg, weight, curl) {
  for (const stone of state.stones) { stone.thrown = false; stone.trail = []; }
  // Free guard zone: opponent guards are protected for the first four stones.
  const total = state.thrown[0] + state.thrown[1];
  state.protectedGuards = total < 4
    ? state.stones.filter((s) => !s.removed && s.team !== team && inFreeGuardZone(s))
        .map((s) => ({ stone: s, x: s.x, y: s.y }))
    : [];
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  deliverStone(stone, aimDeg, weight, curl);
  state.stones.push(stone);
  state.thrown[team]++;
  state.touched = false;
  state.phase = 'sliding';
  playRelease();
  if (team === 0) {
    say('Stone away — sweep to carry it, let it curl to bend it',
        'Hold SPACE or the mouse to sweep. Sweeping straightens the line.');
  } else {
    say('Frost stone running…', countingLine());
  }
}

function finishShot() {
  state.sweeping = false;
  setRumble(0, false);
  const shooter = state.stones.find((s) => s.thrown);
  // Free-guard violation: guards come back, the shooter is removed.
  const violated = state.protectedGuards.filter(({ stone }) =>
    stone.removed || stoneOutOfPlay(stone, true));
  if (violated.length && shooter) {
    for (const { stone, x, y } of violated) {
      stone.removed = false; stone.x = x; stone.y = y; stone.vx = stone.vy = 0; stone.moving = false;
    }
    shooter.removed = true;
    banner('FREE GUARD ZONE', 'Protected guard restored — shooter removed');
    say('Free guard zone: that guard was protected', countingLine());
  } else if (shooter) {
    const out = stoneOutOfPlay(shooter, state.touched);
    if (out === 'hogged') {
      shooter.removed = true;
      banner('HOGGED!', 'The stone never crossed the hog line');
      say('Hogged — too light, stone removed', countingLine());
    } else if (out) {
      shooter.removed = true;
      say(out === 'back' ? 'Through the house and out the back' : 'Out the side — stone removed',
          countingLine());
    } else {
      say(countingLine(), stonesLeft(state.turnTeam) === 0 && state.turnTeam === 1
        ? '' : 'Plan the next stone around what is counting.');
    }
  }
  for (const stone of state.stones) {
    if (!stone.removed && stoneOutOfPlay(stone, true)) stone.removed = true;
    stone.thrown = false;
  }
  state.protectedGuards = [];
  state.autoSweep = false;
  window.setTimeout(() => { if (state.phase === 'settling') beginTurn(); }, 650);
  state.phase = 'settling';
}

function finishEnd() {
  const settled = settleEnd(state.stones, state.hammer);
  state.score[0] += settled.points[0];
  state.score[1] += settled.points[1];
  state.endScores.push(settled.points);
  const scoringTeam = settled.points[0] > 0 ? 0 : settled.points[1] > 0 ? 1 : null;
  state.endVerdict = scoringTeam === null
    ? settled.verdict
    : `${TEAMS[scoringTeam].name} counts ${settled.points[scoringTeam]}. ${settled.verdict}`;
  state.hammer = settled.nextHammer;
  playScoreChime(scoringTeam === 0);
  const matchDone = state.end >= ENDS_IN_MATCH && state.score[0] !== state.score[1];
  if (matchDone) {
    state.phase = 'match-over';
    const won = state.score[0] > state.score[1];
    state.matchTitle = won ? 'EMBER WINS THE HOUSE' : 'FROST TAKES THE HOUSE';
    state.matchVerdict = `Final score ${state.score[0]}–${state.score[1]} after ${state.end} ends.`;
    say(state.matchTitle, 'Press R for a rematch.');
    if (won) {
      playWinFanfare();
      for (let i = 0; i < 130; i++) {
        spawnSpray(760 + Math.random() * 460, 140 + Math.random() * 380, 1,
          ['#ffb199', '#ffe9b8', '#ffffff', '#a8dcff'][i % 4], 0.7);
      }
    }
  } else {
    state.phase = 'end-over';
    say(`End ${state.end} settled: EMBER ${state.score[0]} — ${state.score[1]} FROST`,
        state.end >= ENDS_IN_MATCH
          ? 'Tied — an extra end decides it. ENTER to play it.'
          : `ENTER for end ${state.end + 1}. Hammer: ${TEAMS[state.hammer].name}.`);
  }
}

const game = {
  state,
  pollHeldKeys: () => {},
  unlockAudio: () => ensureAudio(),
  setAim(deg) { state.aimDeg = clamp(deg, -9, 9); },
  nudgeAim(d) { if (state.phase === 'aim') state.aimDeg = clamp(state.aimDeg + d, -9, 9); },
  adjustWeight(d) { if (state.phase === 'aim') state.weight = clamp(state.weight + d, 5, 100); },
  setCurl(c) {
    if (state.phase !== 'aim') return;
    state.curl = c;
    playClick();
  },
  setSweepHeld(held) { state.sweepHeld = held; },
  buttonAction(id, down) {
    ensureAudio();
    if (id === 'throw') game.advanceOrThrow();
    else if (id === 'sweep') state.sweepHeld = down;
    else if (id === 'curl' && state.phase === 'aim') {
      state.curl = state.curl > 0 ? -1 : state.curl < 0 ? 0 : 1;
      playClick();
    }
  },
  advanceOrThrow() {
    ensureAudio();
    if (state.phase === 'aim') deliver(0, state.aimDeg, state.weight, state.curl);
    else game.advance();
  },
  advance() {
    ensureAudio();
    if (state.phase === 'title') { playClick(); startMatch(); }
    else if (state.phase === 'end-over') { state.end++; playClick(); startEnd(); }
    else if (state.phase === 'match-over') { playClick(); startMatch(); }
  },
  restart() {
    ensureAudio();
    playClick();
    startMatch();
    banner('NEW MATCH', 'Ember holds the hammer in end 1', 1.8);
  },
  toggleMute() {
    state.muted = toggleMute();
    say(state.muted ? 'Sound off' : 'Sound on', state.subMessage);
  },
};

function update(dt) {
  state.time += dt;
  game.pollHeldKeys(dt);

  if (state.phase === 'ai-aim') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0 && state.aiShot) {
      const shot = state.aiShot;
      state.aiShot = null;
      deliver(1, shot.aimDeg, shot.weight, shot.curl);
    }
  }

  if (state.phase === 'aim' || state.phase === 'ai-aim') {
    state.predicted = predictPath(state.aimDeg, state.weight, state.curl);
  }

  const thrown = state.stones.find((s) => s.thrown);
  // Sweeping: the player holds, the AI sweeps her draws home, demo scenes auto-sweep.
  let sweeping = false;
  if (state.phase === 'sliding' && thrown && thrown.moving) {
    if (thrown.team === 0) sweeping = state.sweepHeld || state.autoSweep;
    else sweeping = thrown.x > 430 && Math.hypot(thrown.vx, thrown.vy) < 300
      && Math.sin(state.time * 2.2) > -0.35;
  }
  state.sweeping = sweeping;

  if (anyStoneMoving(state.stones)) {
    const events = stepStones(state.stones, dt, sweeping);
    for (const event of events) {
      state.touched = true;
      playClack(event.power);
      spawnSpray(event.x, event.y, Math.min(34, 8 + event.power / 9), '#ffffff',
        0.6 + event.power / 420);
      if (event.power > 260 && state.phase === 'sliding') {
        banner('TAKE-OUT!', 'Granite on granite', 1.5);
      }
    }
    if (thrown && thrown.moving) {
      thrown.trail.push({ x: thrown.x, y: thrown.y });
      if (thrown.trail.length > 110) thrown.trail.shift();
      if (sweeping) {
        const speed = Math.hypot(thrown.vx, thrown.vy) || 1;
        const angle = Math.atan2(thrown.vy, thrown.vx);
        const scrub = Math.sin(state.time * 17) * 13;
        state.brushTrail.push({
          x: thrown.x + (thrown.vx / speed) * 42 - (thrown.vy / speed) * scrub,
          y: thrown.y + (thrown.vy / speed) * 42 + (thrown.vx / speed) * scrub,
          angle, alpha: 0.34,
        });
        if (state.brushTrail.length > 240) state.brushTrail.shift();
        state.sweepSoundTimer -= dt;
        if (state.sweepSoundTimer <= 0) { playSweepSwish(); state.sweepSoundTimer = 0.24; }
        if (Math.random() < 0.55) {
          spawnSpray(thrown.x + (thrown.vx / speed) * 46, thrown.y + (thrown.vy / speed) * 46,
            2, '#eaf6fc', 0.35);
        }
      }
    }
    setRumble(thrown && thrown.moving ? Math.hypot(thrown.vx, thrown.vy) : 120, sweeping);
  } else {
    setRumble(0, false);
    if (state.phase === 'sliding') finishShot();
  }

  for (const mark of state.brushTrail) mark.alpha -= dt * 0.055;
  state.brushTrail = state.brushTrail.filter((m) => m.alpha > 0.02);
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92; p.vy = p.vy * 0.92 + 26 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  state.muted = isMuted();
}

// Letterbox the 1280x720 stage into any desktop window without distortion.
function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
  canvas.style.left = `${Math.floor((window.innerWidth - 1280 * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((window.innerHeight - 720 * scale) / 2)}px`;
}
window.addEventListener('resize', fitStage);
fitStage();
attachInput(canvas, game);

// Screenshot staging: ?shot=cover|aim|takeout|end loads that real position.
const shot = new URLSearchParams(window.location.search).get('shot');
if (!shot || !setupShotScene(state, shot)) {
  stageTitleStones();
  say('Welcome to Granite House — four ends against Skip Voss',
      'Click or press ENTER to play. You skip EMBER; Frost throws first.');
} else {
  statusLine.textContent = state.message;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
