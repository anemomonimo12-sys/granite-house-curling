// Drawing the rink: pebbled ice and the house (pre-rendered once), granite
// stones with coloured handles, sweepers and their polished brush trail, the
// scoreboard HUD with end, hammer and score, and the title / end / match panels.
// Everything is canvas shapes and system fonts: no images, no network.

import { BUTTONS, ENDS_IN_MATCH, SHEET, STAGE, STONE_RADIUS, STONES_PER_END, TEAMS, clamp } from './config.js';
import { countingStones } from './scoring.js';

const FONT = 'Arial, Helvetica, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
let iceLayer = null;

// Deterministic speckle so the pebble looks the same every load.
function seededRandom(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function buildIceLayer() {
  const c = document.createElement('canvas');
  c.width = STAGE.width; c.height = STAGE.height;
  const ctx = c.getContext('2d');
  const rand = seededRandom(20261228);

  // Arena darkness around the sheet.
  const arena = ctx.createLinearGradient(0, 0, 0, STAGE.height);
  arena.addColorStop(0, '#0d1d2e'); arena.addColorStop(1, '#081220');
  ctx.fillStyle = arena;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);

  // Wooden boards framing the ice.
  ctx.fillStyle = '#5a3d22';
  roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 14);
  ctx.fill();
  ctx.fillStyle = '#77522e';
  roundRect(ctx, SHEET.left - 9, SHEET.top - 9, SHEET.right - SHEET.left + 18, SHEET.bottom - SHEET.top + 18, 11);
  ctx.fill();

  // The ice itself.
  const ice = ctx.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  ice.addColorStop(0, '#e8f4f9'); ice.addColorStop(0.55, '#d3e9f2'); ice.addColorStop(1, '#bcdcee');
  ctx.fillStyle = ice;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);

  // Pebble: thousands of tiny frozen droplets catching the light.
  for (let i = 0; i < 2400; i++) {
    const x = SHEET.left + rand() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.42)' : 'rgba(120,165,190,0.28)';
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  // Faint skate scratches along the sheet.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 46; i++) {
    const y = SHEET.top + rand() * (SHEET.bottom - SHEET.top);
    const x = SHEET.left + rand() * 700;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 120 + rand() * 260, y + (rand() - 0.5) * 14); ctx.stroke();
  }

  // Sheet markings: centre line, hog lines, tee and back lines.
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(70,110,140,0.55)';
  ctx.beginPath(); ctx.moveTo(SHEET.left, SHEET.centreY); ctx.lineTo(SHEET.right, SHEET.centreY); ctx.stroke();
  ctx.strokeStyle = '#c33d2a';
  ctx.lineWidth = 7;
  for (const x of [SHEET.hogX, SHEET.left + 196]) {
    ctx.beginPath(); ctx.moveTo(x, SHEET.top); ctx.lineTo(x, SHEET.bottom); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(70,110,140,0.8)';
  ctx.lineWidth = 3;
  for (const x of [SHEET.teeX, SHEET.backX]) {
    ctx.beginPath(); ctx.moveTo(x, SHEET.top); ctx.lineTo(x, SHEET.bottom); ctx.stroke();
  }
  ctx.strokeStyle = '#33566e';
  ctx.lineWidth = 4;
  ctx.strokeRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);

  // The house: blue twelve-foot, white, red four-foot, white button.
  const rings = [
    [SHEET.houseRadius, '#2e6da8'],
    [SHEET.houseRadius * 0.68, '#f2f7fa'],
    [SHEET.houseRadius * 0.4, '#cf4630'],
    [SHEET.houseRadius * 0.17, '#f7fbfd'],
  ];
  for (const [r, colour] of rings) {
    ctx.beginPath();
    ctx.arc(SHEET.teeX, SHEET.centreY, r, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,60,85,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(SHEET.teeX, SHEET.centreY, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#17384f';
  ctx.fill();

  // The hack: two footholds the delivery pushes from.
  ctx.fillStyle = '#274b63';
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY - 30, 34, 16, 5); ctx.fill();
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY + 14, 34, 16, 5); ctx.fill();
  ctx.fillStyle = 'rgba(23,56,79,0.75)';
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('HACK', SHEET.hackX - 8, SHEET.centreY + 66);
  ctx.fillText('HOG LINE', SHEET.hogX, SHEET.top + 24);
  ctx.fillText('THE HOUSE', SHEET.teeX, SHEET.top + 24);

  // Rink name painted along the near board.
  ctx.fillStyle = 'rgba(35,80,110,0.5)';
  ctx.font = `bold 19px ${SERIF}`;
  ctx.fillText('·  G R A N I T E   H O U S E   ·   N O R T H L I G H T   R I N K  ·',
    590, SHEET.bottom - 18);
  // Spare stones racked along the near corners, handles up, waiting their end.
  for (let i = 0; i < 6; i++) {
    for (const [team, y] of [[TEAMS[0], SHEET.top + 30], [TEAMS[1], SHEET.bottom - 30]]) {
      const x = 86 + i * 44;
      ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2);
      ctx.fillStyle = '#7d8b95'; ctx.fill();
      ctx.strokeStyle = 'rgba(18,30,40,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.save(); ctx.translate(x, y); ctx.rotate(i * 0.7 + (y > 300 ? 1.2 : 0));
      ctx.fillStyle = team.handle;
      roundRect(ctx, -9, -3.6, 18, 7.2, 3.6); ctx.fill();
      ctx.restore();
    }
  }
  return c;
}

function drawStone(ctx, stone, counting, time) {
  const team = TEAMS[stone.team];
  // Soft shadow on the ice.
  ctx.beginPath();
  ctx.ellipse(stone.x + 4, stone.y + 6, STONE_RADIUS + 2, STONE_RADIUS - 3, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,45,65,0.28)';
  ctx.fill();
  // Counting stones wear a pulsing gold ring so the score reads at a glance.
  if (counting) {
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_RADIUS + 6 + Math.sin(time * 4) * 1.6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(232,170,32,0.95)';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
  // Granite body.
  const body = ctx.createRadialGradient(
    stone.x - 6, stone.y - 7, 3, stone.x, stone.y, STONE_RADIUS + 2);
  body.addColorStop(0, '#aebac2'); body.addColorStop(0.55, '#77858f'); body.addColorStop(1, '#46535d');
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(18,30,40,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Running band and the coloured handle, turning with the stone's spin.
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE_RADIUS * 0.72, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(230,238,243,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.spin);
  ctx.fillStyle = team.handleDark;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5);
  ctx.fill();
  ctx.fillStyle = team.handle;
  roundRect(ctx, -10, -4, 20, 8, 4);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = '#2c3942';
  ctx.fill();
  ctx.restore();
  // Specular highlight.
  ctx.beginPath();
  ctx.ellipse(stone.x - 6, stone.y - 8, 6, 3.6, -0.6, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fill();
}

// Two sweepers, seen from above, brushes scrubbing the ice ahead of the stone.
function drawSweepers(ctx, state) {
  const stone = state.stones.find((s) => s.thrown && s.moving);
  if (!stone || !state.sweeping) return;
  const team = TEAMS[stone.team];
  const speed = Math.hypot(stone.vx, stone.vy) || 1;
  const ux = stone.vx / speed, uy = stone.vy / speed;
  const px = -uy, py = ux;
  for (const side of [-1, 1]) {
    const scrub = Math.sin(state.time * 17 + side * 1.7) * 13;
    const brushX = stone.x + ux * 40 + px * (side * 20 + scrub);
    const brushY = stone.y + uy * 40 + py * (side * 20 + scrub);
    const bodyX = stone.x + ux * 2 + px * side * 41;
    const bodyY = stone.y + uy * 2 + py * side * 41;
    // Broom shaft and brush head.
    ctx.strokeStyle = '#8a6a3d';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(bodyX, bodyY); ctx.lineTo(brushX, brushY); ctx.stroke();
    ctx.save();
    ctx.translate(brushX, brushY);
    ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
    ctx.fillStyle = '#33424e';
    roundRect(ctx, -17, -5, 34, 10, 4);
    ctx.fill();
    ctx.fillStyle = team.handle;
    ctx.fillRect(-17, -5, 34, 3.4);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = -14; i <= 14; i += 4) ctx.fillRect(i, 4, 2, 6);
    ctx.restore();
    // Sweeper: jacketed shoulders and head, top-down.
    ctx.beginPath();
    ctx.ellipse(bodyX + 3, bodyY + 5, 15, 12, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,45,65,0.25)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(bodyX, bodyY, 15, 12.5, Math.atan2(uy, ux), 0, Math.PI * 2);
    ctx.fillStyle = team.handleDark;
    ctx.fill();
    ctx.strokeStyle = team.handle;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bodyX + ux * 3, bodyY + uy * 3, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = '#e8c39a';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bodyX + ux * 3, bodyY + uy * 3, 7.5, Math.PI * 0.9, Math.PI * 2.05);
    ctx.fillStyle = team.handle;
    ctx.fill();
  }
}

function drawHammerIcon(ctx, x, y, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#c99a5b';
  ctx.fillRect(-2.4, -2, 4.8, 17);
  ctx.fillStyle = colour;
  roundRect(ctx, -10, -11, 20, 10, 3);
  ctx.fill();
  ctx.restore();
}

// Top scoreboard: title, end, hammer, score and stones left, big enough to
// read when the screenshot is shrunk to a contact sheet.
function drawScoreboard(ctx, state) {
  ctx.fillStyle = 'rgba(7,19,31,0.94)';
  ctx.fillRect(0, 0, STAGE.width, 86);
  ctx.fillStyle = '#e8aa20';
  ctx.fillRect(0, 86, STAGE.width, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4e3bb';
  ctx.font = `bold 27px ${SERIF}`;
  ctx.fillText('GRANITE HOUSE', 26, 38);
  ctx.fillStyle = '#9fc3d9';
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(state.phase === 'title' ? 'A CURLING MATCH IN FOUR ENDS' : 'NORTHLIGHT RINK · SHEET 3', 27, 62);

  // End and hammer, centre.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 30px ${FONT}`;
  const endLabel = state.end > ENDS_IN_MATCH ? `EXTRA END` : `END ${state.end} OF ${ENDS_IN_MATCH}`;
  ctx.fillText(endLabel, 500, 40);
  const hammerTeam = TEAMS[state.hammer];
  drawHammerIcon(ctx, 408, 62, hammerTeam.handle);
  ctx.fillStyle = hammerTeam.ink;
  ctx.font = `bold 19px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`HAMMER: ${hammerTeam.name}${state.hammer === 0 ? ' (YOU)' : ''}`, 428, 70);

  // Score boxes with stones-remaining pips.
  const boxes = [
    { team: TEAMS[0], x: 700 },
    { team: TEAMS[1], x: 952 },
  ];
  for (const { team, x } of boxes) {
    ctx.fillStyle = team.handleDark;
    roundRect(ctx, x, 10, 228, 66, 10);
    ctx.fill();
    ctx.strokeStyle = team.glow;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.font = `bold 21px ${FONT}`;
    ctx.fillText(team.name + (team.you ? ' · YOU' : ''), x + 14, 38);
    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = team.ink;
    ctx.fillText(team.skip, x + 14, 58);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText(String(state.score[team.id]), x + 214, 58);
    // Stones still to throw this end.
    const left = STONES_PER_END - state.thrown[team.id];
    for (let i = 0; i < STONES_PER_END; i++) {
      ctx.beginPath();
      ctx.arc(x + 20 + i * 17, 68, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = i < left ? '#ffffff' : 'rgba(255,255,255,0.22)';
      ctx.fill();
    }
  }
}

// Bottom bar: the call, aim / weight / curl readouts, weight meter and buttons.
function drawControls(ctx, state) {
  ctx.fillStyle = 'rgba(7,19,31,0.94)';
  ctx.fillRect(0, 618, STAGE.width, STAGE.height - 618);
  ctx.fillStyle = '#e8aa20';
  ctx.fillRect(0, 618, STAGE.width, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillText(state.message, 26, 648);
  ctx.fillStyle = '#a9c9dc';
  ctx.font = `16px ${FONT}`;
  ctx.fillText(state.subMessage, 26, 674);

  // Weight meter with the sport's own landmarks.
  const meterX = 26, meterY = 684, meterW = 430;
  const zones = [
    [0, 36, '#3d7ea6', 'GUARD'],
    [36, 52, '#3f9e63', 'DRAW'],
    [52, 74, '#d99a26', 'HIT'],
    [74, 100, '#c33d2a', 'PEEL'],
  ];
  for (const [lo, hi, colour, label] of zones) {
    ctx.fillStyle = colour;
    ctx.fillRect(meterX + (lo / 100) * meterW, meterY, ((hi - lo) / 100) * meterW - 2, 13);
    ctx.fillStyle = '#cfe3ee';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(label, meterX + ((lo + hi) / 200) * meterW, meterY + 26);
  }
  const wx = meterX + (clamp(state.weight, 0, 100) / 100) * meterW;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(wx, meterY - 4); ctx.lineTo(wx - 6, meterY - 13); ctx.lineTo(wx + 6, meterY - 13);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(wx - 1.5, meterY - 4, 3, 21);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 19px ${FONT}`;
  const curlLabel = state.curl > 0 ? 'CURL ↷' : state.curl < 0 ? 'CURL ↶' : 'NO CURL';
  ctx.fillText(`WEIGHT ${Math.round(state.weight)}`, 572, 652);
  ctx.fillText(curlLabel, 572, 678);
  ctx.fillStyle = '#a9c9dc';
  ctx.font = `15px ${FONT}`;
  ctx.fillText('Mouse / ←→ aim · ↑↓ weight', 572, 702);
  ctx.textAlign = 'right';
  ctx.fillText(state.muted ? 'R restart · M sound off' : 'R restart · M sound on', 1196, 710);

  for (const button of BUTTONS) {
    const active = (button.id === 'sweep' && state.sweeping)
      || (button.id === 'throw' && state.phase === 'aim');
    ctx.fillStyle = active ? '#e8aa20' : '#16344a';
    roundRect(ctx, button.x, button.y, button.w, button.h, 10);
    ctx.fill();
    ctx.strokeStyle = active ? '#ffe1a0' : '#3d6a8a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = active ? '#23180a' : '#eaf4fa';
    ctx.font = `bold 18px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(button.id === 'curl' ? `CURL ${state.curl > 0 ? '↷' : state.curl < 0 ? '↶' : '—'} A/D` : button.label,
      button.x + button.w / 2, button.y + 33);
  }
}

function drawAimGuide(ctx, state) {
  if (state.phase !== 'aim' && state.phase !== 'ai-aim') return;
  const { points, rest } = state.predicted;
  ctx.fillStyle = state.phase === 'aim' ? 'rgba(255,255,255,0.9)' : 'rgba(168,220,255,0.75)';
  points.forEach((p, i) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, i % 2 === 0 ? 4 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  });
  // Rest marker: where this weight and curl would stop, untouched.
  ctx.strokeStyle = '#e8aa20';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(rest.x - 11, rest.y - 11); ctx.lineTo(rest.x + 11, rest.y + 11);
  ctx.moveTo(rest.x + 11, rest.y - 11); ctx.lineTo(rest.x - 11, rest.y + 11);
  ctx.stroke();
  ctx.fillStyle = '#7a5410';
  ctx.font = `bold 14px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('REST', rest.x, rest.y + 30);
  // The skip's broom held on the aim line in the house.
  const angle = (state.aimDeg * Math.PI) / 180;
  const bx = SHEET.hackX + Math.cos(angle) * 880;
  const by = SHEET.centreY + Math.sin(angle) * 880;
  ctx.strokeStyle = '#8a6a3d';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(bx, by - 34); ctx.lineTo(bx, by + 6); ctx.stroke();
  ctx.fillStyle = TEAMS[state.turnTeam].handle;
  roundRect(ctx, bx - 22, by + 4, 44, 12, 4);
  ctx.fill();
}

function drawPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,17,28,0.9)';
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = '#e8aa20';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawOverlays(ctx, state) {
  if (state.phase === 'title') {
    drawPanel(ctx, 56, 128, 560, 438);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f4e3bb';
    ctx.font = `bold 52px ${SERIF}`;
    ctx.fillText('Granite House', 92, 202);
    ctx.fillStyle = '#ffd9cd';
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText('You skip EMBER against Skip Voss and FROST.', 92, 238);
    ctx.fillStyle = '#dcebf3';
    ctx.font = `18px ${FONT}`;
    const lines = [
      'Four ends, six stones each, alternating throws.',
      'Closest to the button scores; the team that',
      'concedes takes the hammer — last stone — next end.',
      '',
      'MOUSE / ← →   aim the line',
      '↑ ↓              set the weight (guard · draw · hit)',
      'A / D           choose the curl',
      'ENTER           deliver the stone',
      'HOLD SPACE    sweep: carry it farther, straighten it',
      '',
      'Guards in front of the house are protected for',
      'the first four stones of every end. Plan the end,',
      'not just the shot.',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 92, 278 + i * 25));
    ctx.fillStyle = '#e8aa20';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('▶  CLICK OR PRESS ENTER TO PLAY', 92, 540);
  }

  if (state.phase === 'end-over' || state.phase === 'match-over') {
    const matchOver = state.phase === 'match-over';
    drawPanel(ctx, 356, 150, 568, matchOver ? 420 : 372);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f4e3bb';
    ctx.font = `bold 40px ${SERIF}`;
    ctx.fillText(matchOver ? state.matchTitle : `End ${state.end} settled`, 640, 212);
    ctx.fillStyle = '#dcebf3';
    ctx.font = `18px ${FONT}`;
    ctx.fillText(matchOver ? state.matchVerdict : state.endVerdict, 640, 244);

    // Per-end scoreboard in the sport's own spirit.
    const tableX = 516, tableY = 272, colW = 52;
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillStyle = '#9fc3d9';
    ctx.fillText('END', tableX - 44, tableY);
    state.endScores.forEach((_, i) => ctx.fillText(String(i + 1), tableX + i * colW, tableY));
    ctx.fillText('TOTAL', tableX + state.endScores.length * colW + 22, tableY);
    TEAMS.forEach((team, row) => {
      const y = tableY + 38 + row * 40;
      ctx.fillStyle = team.ink;
      ctx.textAlign = 'right';
      ctx.fillText(team.name, tableX - 66, y);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      state.endScores.forEach((scores, i) => ctx.fillText(String(scores[row]), tableX + i * colW, y));
      ctx.font = `bold 24px ${FONT}`;
      ctx.fillText(String(state.score[row]), tableX + state.endScores.length * colW + 22, y);
      ctx.font = `bold 17px ${FONT}`;
    });
    ctx.fillStyle = '#e8aa20';
    ctx.font = `bold 21px ${FONT}`;
    ctx.fillText(matchOver ? '▶  PRESS R FOR A REMATCH'
      : `▶  ENTER: END ${state.end + 1} — HAMMER ${TEAMS[state.hammer].name}`, 640,
      matchOver ? 528 : 482);
  }

  // A short banner for big moments: take-outs, steals, the sweep call.
  if (state.banner && state.time < state.banner.until) {
    const left = state.banner.until - state.time;
    ctx.globalAlpha = clamp(left / 0.5, 0, 1);
    ctx.textAlign = 'center';
    ctx.font = `bold 46px ${SERIF}`;
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(6,17,28,0.85)';
    ctx.strokeText(state.banner.text, 640, 168);
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText(state.banner.text, 640, 168);
    if (state.banner.sub) {
      ctx.font = `bold 20px ${FONT}`;
      ctx.strokeText(state.banner.sub, 640, 198);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(state.banner.sub, 640, 198);
    }
    ctx.globalAlpha = 1;
  }
}

export function drawGame(ctx, state) {
  if (!iceLayer) iceLayer = buildIceLayer();
  ctx.drawImage(iceLayer, 0, 0);

  // Polished brush trail: lighter streaks where the brush has scrubbed.
  for (const mark of state.brushTrail) {
    ctx.save();
    ctx.translate(mark.x, mark.y);
    ctx.rotate(mark.angle);
    ctx.globalAlpha = mark.alpha;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 0, 21, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // The delivered stone's own faint path, so the curl bend stays visible.
  for (const stone of state.stones) {
    if (stone.removed || stone.trail.length < 2) continue;
    ctx.beginPath();
    ctx.moveTo(stone.trail[0].x, stone.trail[0].y);
    for (const p of stone.trail) ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = TEAMS[stone.team].handle + '55';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  drawAimGuide(ctx, state);

  const counting = countingStones(state.stones);
  const countingSet = new Set();
  if (counting) {
    // Gold-ring every stone that is currently counting.
    const ranked = state.stones.filter((s) => !s.removed)
      .map((s) => ({ s, d: Math.hypot(s.x - SHEET.teeX, s.y - SHEET.centreY) }))
      .filter((e) => e.d <= SHEET.houseRadius)
      .sort((a, b) => a.d - b.d);
    for (const e of ranked) {
      if (e.s.team !== counting.team) break;
      countingSet.add(e.s);
    }
  }
  // Resting stones first, the moving stone on top.
  const ordered = [...state.stones].filter((s) => !s.removed)
    .sort((a, b) => Number(a.moving) - Number(b.moving));
  for (const stone of ordered) drawStone(ctx, stone, countingSet.has(stone), state.time);
  if (counting && state.phase !== 'title') {
    ctx.fillStyle = '#7a5410';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${TEAMS[counting.team].name} COUNTING ${counting.count}`,
      SHEET.teeX, SHEET.centreY + SHEET.houseRadius + 26);
  }

  drawSweepers(ctx, state);

  // Ice spray and celebration frost.
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawScoreboard(ctx, state);
  drawControls(ctx, state);
  drawOverlays(ctx, state);
}
