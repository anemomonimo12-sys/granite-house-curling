// Keyboard and mouse: aim with the mouse or arrows, weight with up/down or the
// wheel, curl with A/D, deliver with Enter, hold Space (or the mouse, or the
// SWEEP button) to sweep while the stone runs.

import { BUTTONS, SHEET, STAGE, clamp } from './config.js';

export function attachInput(canvas, game) {
  const toStage = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * STAGE.width,
      y: ((event.clientY - rect.top) / rect.height) * STAGE.height,
    };
  };
  const buttonAt = (p) => BUTTONS.find((b) =>
    p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);

  canvas.addEventListener('pointermove', (event) => {
    const p = toStage(event);
    game.state.mouse = p;
    if (game.state.phase === 'aim' && p.x > SHEET.hackX + 60) {
      const angle = Math.atan2(p.y - SHEET.centreY, p.x - SHEET.hackX);
      game.setAim(clamp((angle * 180) / Math.PI, -9, 9));
    }
  });

  canvas.addEventListener('pointerdown', (event) => {
    game.unlockAudio();
    const p = toStage(event);
    const button = buttonAt(p);
    if (button) { game.buttonAction(button.id, true); return; }
    if (game.state.phase === 'title' || game.state.phase === 'end-over'
        || game.state.phase === 'match-over') {
      game.advance();
      return;
    }
    if (game.state.phase === 'sliding') game.setSweepHeld(true);
  });
  const release = () => { game.setSweepHeld(false); };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointerleave', release);

  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    game.adjustWeight(event.deltaY < 0 ? 1.5 : -1.5);
  }, { passive: false });

  const held = new Set();
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
    game.unlockAudio();
    if (event.repeat) { held.add(key); return; }
    held.add(key);
    if (key === 'enter') game.advanceOrThrow();
    else if (key === ' ') game.setSweepHeld(true);
    else if (key === 'a' || key === 'q') game.setCurl(-1);
    else if (key === 'd' || key === 'e') game.setCurl(1);
    else if (key === 'x') game.setCurl(0);
    else if (key === 'r') game.restart();
    else if (key === 'm') game.toggleMute();
    else if (key === 'arrowleft') game.nudgeAim(-0.22);
    else if (key === 'arrowright') game.nudgeAim(0.22);
    else if (key === 'arrowup' || key === 'w') game.adjustWeight(1.5);
    else if (key === 'arrowdown' || key === 's') game.adjustWeight(-1.5);
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    held.delete(key);
    if (key === ' ') game.setSweepHeld(false);
  });

  // Smooth held-key adjustment for aim and weight, read once per frame.
  game.pollHeldKeys = (dt) => {
    if (game.state.phase !== 'aim') return;
    if (held.has('arrowleft')) game.nudgeAim(-2.4 * dt);
    if (held.has('arrowright')) game.nudgeAim(2.4 * dt);
    if (held.has('arrowup') || held.has('w')) game.adjustWeight(26 * dt);
    if (held.has('arrowdown') || held.has('s')) game.adjustWeight(-26 * dt);
  };
}
