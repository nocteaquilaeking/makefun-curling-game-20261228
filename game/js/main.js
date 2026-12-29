// main.js — Glacier House game flow: aim, deliver, sweep, rival reply, ends.
// Keyboard and mouse: move to aim, hold and release to throw with weight,
// Q/E choose the turn, SPACE (or wiggling the mouse) sweeps the stone home.

import { SHEET, makeStone, stepStone, collideStones, settleOutOfPlay, scoreEnd, simulateShot, stoneSpeed } from './physics.js';
import { TOUR, SHOT_CALLS, newMatch, nextTurn, closeEnd, callRivalShot, describeEnd, stonesLeft } from './match.js';
import { drawSheet, drawBanner, drawRail, COLOURS, wrapText } from './render.js';
import { unlockAudio, slideSound, quietIce, stoneCrack, scoreChime, deliveryWhoosh } from './audio.js';

const canvas = document.getElementById('ice-canvas');
const g = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed') || 7);
let rngState = seedParam * 2654435761 % 4294967296;
const random = () => {
  rngState = (rngState * 1664525 + 1013904223) % 4294967296;
  return rngState / 4294967296;
};

const state = {
  match: newMatch(0),
  stones: [], phase: 'title', time: 0,
  shotCall: 'draw', spin: 1, weight: 268, aimAngle: 0,
  charging: false, chargeStart: 0, sweepPower: 0, sweepHeld: false,
  mouse: { x: SHEET.houseX, y: SHEET.houseY, lastX: 0, lastY: 0, wiggle: 0 },
  activeStone: null, previewPath: [], previewRest: null,
  counting: [], message: '', tourWins: 0, rivalTimer: 0, endTimer: 0,
};
state.message = state.match.message;

function ice() { return { friction: state.match.rink.friction, curl: state.match.rink.curl }; }

function startMatch(rinkIndex) {
  state.match = newMatch(rinkIndex);
  state.stones = [];
  state.phase = 'aim';
  state.counting = [];
  state.message = `${state.match.rink.rink} vs ${state.match.rink.rival}. ${state.match.rink.note}. You hold the hammer.`;
  updatePreview();
}

function currentShot() {
  return { team: 'you', angle: state.aimAngle, speed: state.weight, spin: state.spin };
}

function updatePreview() {
  if (state.phase !== 'aim') return;
  const sim = simulateShot(state.stones, currentShot(), ice());
  // The preview shortens as the tour hardens: later rinks demand feel.
  const keep = Math.max(4, 16 - state.match.rinkIndex * 2);
  state.previewPath = sim.path.slice(0, keep);
  state.previewRest = state.match.rinkIndex < 2 ? sim.rest : null;
}

function deliver(shot) {
  const stone = makeStone(shot.team, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(shot.angle) * shot.speed;
  stone.vy = Math.sin(shot.angle) * shot.speed;
  stone.spin = shot.spin;
  stone.moving = true;
  state.stones.push(stone);
  state.activeStone = stone;
  state.match.stonesThrown[shot.team]++;
  state.phase = 'sliding';
  state.previewPath = []; state.previewRest = null;
  deliveryWhoosh();
}

function afterStoneStops() {
  settleOutOfPlay(state.stones, state.activeStone);
  const standing = scoreEnd(state.stones);
  state.counting = standing.counting;
  quietIce();
  const thrownTeam = state.activeStone.team;
  state.activeStone = null;
  if (stonesLeft(state.match, 'you') <= 0 && stonesLeft(state.match, 'rival') <= 0) {
    const result = closeEnd(state.match, state.stones);
    state.message = describeEnd(state.match, result);
    scoreChime(result.team === 'you');
    state.phase = state.match.finished ? 'over' : 'endcard';
    state.endTimer = 0;
    if (state.match.finished && state.match.winner === 'you') state.tourWins++;
    return;
  }
  nextTurn(state.match);
  if (state.match.turn === 'rival') {
    state.phase = 'rival';
    state.rivalTimer = 0;
    state.message = standing.team === 'you'
      ? `${state.match.rink.rival} is reading your shot stone…`
      : `${state.match.rink.rival} to play. Watch the call.`;
  } else {
    state.phase = 'aim';
    state.message = standing.team
      ? `${standing.team === 'you' ? 'You are' : 'Rival is'} counting ${standing.points}. ${thrownTeam === 'rival' ? 'Answer it.' : 'Build on it.'}`
      : 'House is open. Draw one in and take control.';
    updatePreview();
  }
}

function stepGame(dt) {
  state.time += dt;
  if (state.frozenShot) return;
  if (state.phase === 'sliding') {
    const active = state.activeStone;
    const sweeping = active && active.team === 'you'
      ? Math.max(state.sweepHeld ? 1 : 0, Math.min(1, state.mouse.wiggle))
      : 0.45; // rival sweepers work their own stone
    state.sweepPower += (sweeping - state.sweepPower) * Math.min(1, dt * 7);
    state.mouse.wiggle *= Math.pow(0.02, dt);
    for (const s of state.stones) {
      s.swept = s === active ? state.sweepPower : 0;
      if (s.moving) stepStone(s, dt, ice());
    }
    const hits = collideStones(state.stones);
    if (hits && active) stoneCrack(Math.min(1, stoneSpeed(active) / 380));
    if (active) slideSound(stoneSpeed(active), state.sweepPower);
    if (!state.stones.some((s) => s.moving)) afterStoneStops();
  } else if (state.phase === 'rival') {
    state.rivalTimer += dt;
    if (state.rivalTimer > 1.15) {
      const shot = callRivalShot(state.match, state.stones, random);
      state.message = `${state.match.rink.rival} calls ${shot.call.toUpperCase()}.`;
      deliver(shot);
    }
  } else if (state.phase === 'endcard') {
    state.endTimer += dt;
    if (state.endTimer > 3.2) {
      state.stones = [];
      state.counting = [];
      state.message = `End ${state.match.end}. Hammer: ${state.match.hammer === 'you' ? 'you' : state.match.rink.rival}.`;
      if (state.match.turn === 'rival') { state.phase = 'rival'; state.rivalTimer = 0; }
      else { state.phase = 'aim'; updatePreview(); }
    }
  }
  if (state.charging) {
    const held = (performance.now() - state.chargeStart) / 1000;
    state.weight = 190 + Math.min(1, held / 1.15) * 240;
    updatePreview();
  }
}

function drawTitle(g) {
  drawSheet(g, { ...state, stones: demoStones(), phase: 'aim', counting: [] });
  g.fillStyle = 'rgba(4,18,32,.72)';
  g.fillRect(0, 88, 948, 588);
  g.fillStyle = COLOURS.teal; g.font = '900 20px system-ui';
  g.fillText('SIX RINKS · TEN ENDS · ONE HOUSE', 70, 190);
  g.fillStyle = COLOURS.ink; g.font = '900 74px system-ui';
  g.fillText('GLACIER HOUSE', 66, 262);
  g.font = '700 24px system-ui'; g.fillStyle = COLOURS.dim;
  g.fillText('Championship curling against six rival skips.', 70, 302);
  g.font = '600 19px system-ui';
  const lines = [
    'Call the shot: DRAW, GUARD, TAKEOUT or FREEZE.',
    'Aim with the mouse, hold and release for weight.',
    'Q / E sets the turn. Sweep with SPACE or a mouse wiggle',
    'to hold the line and carry the stone farther.',
    'Hammer throws last. Closest stone scores the end.',
  ];
  lines.forEach((line, i) => g.fillText(line, 70, 356 + i * 32));
  g.fillStyle = COLOURS.you; g.font = '900 26px system-ui';
  g.fillText('CLICK OR PRESS ENTER TO PLAY', 70, 566);
  g.fillStyle = COLOURS.dim; g.font = '600 15px system-ui';
  g.fillText('Tour: ' + TOUR.map((r) => r.rink).join('  →  '), 70, 606);
}

function drawEndCard(g) {
  g.fillStyle = 'rgba(4,18,32,.62)';
  g.fillRect(180, 250, 620, 210);
  g.strokeStyle = COLOURS.teal; g.lineWidth = 3; g.strokeRect(180, 250, 620, 210);
  g.fillStyle = COLOURS.ink; g.font = '900 44px system-ui';
  g.fillText(state.phase === 'over'
    ? (state.match.winner === 'you' ? 'YOU WIN THE MATCH' : 'RIVAL TAKES IT')
    : `END ${state.match.endScores.length} COMPLETE`, 220, 322);
  g.font = '700 24px system-ui'; g.fillStyle = COLOURS.dim;
  wrapText(g, state.message, 220, 366, 540, 30, 2);
  g.fillStyle = COLOURS.you; g.font = '900 30px system-ui';
  g.fillText(`YOU ${state.match.score.you} — ${state.match.score.rival} ${state.match.rink.rival.toUpperCase()}`, 220, 436);
  if (state.phase === 'over') {
    g.fillStyle = COLOURS.teal; g.font = '800 19px system-ui';
    g.fillText(state.match.winner === 'you' && state.match.rinkIndex < 5
      ? 'ENTER: next rink on the tour' : 'ENTER: play the tour again', 220, 486);
  }
}

function frame(now) {
  const dt = Math.min(0.033, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  stepGame(dt);
  if (state.phase === 'title') drawTitle(g);
  else drawSheet(g, state);
  drawRail(g, state);
  drawBanner(g, state);
  if (state.phase === 'endcard' || state.phase === 'over') drawEndCard(g);
  requestAnimationFrame(frame);
}

// A crowded house for the title sheet: both colours counting, guards up.
function demoStones() {
  const placed = [
    ['you', 792, 376], ['rival', 826, 404], ['you', 766, 424],
    ['rival', 848, 362], ['you', 618, 356], ['rival', 640, 430],
    ['you', 884, 448], ['rival', 742, 330],
  ];
  return placed.map(([team, x, y], i) => {
    const s = makeStone(team, x, y);
    s.angle = i * 0.8;
    s.trail = [{ x: x - 90, y: y + 14, sweep: 0.8 }, { x: x - 45, y: y + 6, sweep: 0.9 }, { x, y, sweep: 0.4 }];
    return s;
  });
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * 1280,
    y: (event.clientY - rect.top) / rect.height * 720,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPoint(event);
  const moved = Math.hypot(p.x - state.mouse.lastX, p.y - state.mouse.lastY);
  state.mouse.wiggle = Math.min(1.4, state.mouse.wiggle + moved / 90);
  state.mouse.lastX = p.x; state.mouse.lastY = p.y;
  state.mouse.x = p.x; state.mouse.y = p.y;
  if (state.phase === 'aim') {
    state.aimAngle = Math.atan2(p.y - SHEET.centreY, Math.max(60, p.x - SHEET.hackX));
    state.aimAngle = Math.max(-0.22, Math.min(0.22, state.aimAngle));
    updatePreview();
  }
});

canvas.addEventListener('pointerdown', (event) => {
  unlockAudio();
  const p = canvasPoint(event);
  if (state.phase === 'title') { startMatch(0); return; }
  if (state.phase === 'over') {
    const next = state.match.winner === 'you' ? Math.min(5, state.match.rinkIndex + 1) : 0;
    startMatch(state.match.rinkIndex === 5 && state.match.winner === 'you' ? 0 : next);
    return;
  }
  // Shot-call buttons live on the right rail.
  if (p.x > 962 && state.phase === 'aim') {
    const index = Math.floor((p.y - 148) / 52);
    if (SHOT_CALLS[index]) selectCall(SHOT_CALLS[index].id);
    return;
  }
  if (state.phase === 'aim') {
    state.charging = true;
    state.chargeStart = performance.now();
  }
});

canvas.addEventListener('pointerup', () => {
  if (state.charging && state.phase === 'aim') {
    state.charging = false;
    state.message = `${state.shotCall.toUpperCase()} away — sweep it home!`;
    deliver(currentShot());
  }
});

function selectCall(id) {
  state.shotCall = id;
  const call = SHOT_CALLS.find((c) => c.id === id);
  state.weight = call.speed;
  state.message = `${call.name}: ${call.hint}. Hold to add weight.`;
  updatePreview();
}

window.addEventListener('keydown', (event) => {
  unlockAudio();
  const key = event.key.toLowerCase();
  if (key === 'enter' && state.phase === 'title') startMatch(0);
  else if (key === 'enter' && state.phase === 'over') canvas.dispatchEvent(new PointerEvent('pointerdown'));
  else if (key === 'q') { state.spin = -1; updatePreview(); }
  else if (key === 'e') { state.spin = 1; updatePreview(); }
  else if (key === ' ') { state.sweepHeld = true; event.preventDefault(); }
  else if (['1', '2', '3', '4'].includes(key)) selectCall(SHOT_CALLS[Number(key) - 1].id);
  else if (key === 'r' && state.phase !== 'title') startMatch(state.match.rinkIndex);
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') state.sweepHeld = false;
});

// Screenshot staging (?shot=cover|play|end): real game states, frozen at the
// moment that shows the sheet, house, both teams, brush trail and score.
function stageShot(name) {
  startMatch(2);
  const m = state.match;
  const place = (team, x, y, angle) => {
    const s = makeStone(team, x, y);
    s.angle = angle;
    state.stones.push(s);
    return s;
  };
  if (name === 'cover') {
    m.end = 7; m.score = { you: 5, rival: 4 }; m.hammer = 'you';
    m.endScores = [
      { team: 'you', points: 2 }, { team: 'rival', points: 1 },
      { team: 'you', points: 1 }, { team: null, points: 0 },
      { team: 'rival', points: 3 }, { team: 'you', points: 2 },
    ];
    m.stonesThrown = { you: 6, rival: 7 };
    place('rival', 838, 368, 0.6); place('you', 778, 420, 2.1);
    place('rival', 872, 430, 1.2); place('you', 742, 348, 2.8);
    place('rival', 646, 338, 0.2); place('you', 628, 452, 1.7);
    place('rival', 902, 330, 2.4);
    const runner = place('you', 700, 392, 0.9);
    runner.vx = 150; runner.vy = -6; runner.moving = true;
    for (let i = 0; i <= 26; i++) {
      runner.trail.push({ x: 700 - i * 17, y: 392 + Math.sin(i / 4) * 9 + i * 0.7, sweep: i < 16 ? 0.95 : 0.45 });
    }
    state.activeStone = runner;
    state.phase = 'sliding';
    state.sweepPower = 0.95;
    state.shotCall = 'draw'; state.weight = 276;
    state.counting = [state.stones[1]];
    state.message = 'Draw to the button, sweeping hard — hold the line and steal the end.';
  } else if (name === 'play') {
    m.end = 4; m.score = { you: 3, rival: 3 }; m.hammer = 'rival';
    m.endScores = [{ team: 'you', points: 2 }, { team: 'rival', points: 3 }, { team: 'you', points: 1 }];
    m.stonesThrown = { you: 4, rival: 4 };
    place('rival', 820, 402, 0.4); place('you', 856, 356, 1.9);
    place('rival', 652, 366, 2.6); place('you', 770, 452, 0.8);
    place('rival', 748, 318, 1.4);
    state.phase = 'aim';
    state.shotCall = 'takeout'; state.weight = 378; state.spin = -1;
    state.aimAngle = Math.atan2(402 - SHEET.centreY, 820 - SHEET.hackX);
    state.message = 'TAKEOUT called: hit their shot stone and roll to the wing.';
    updatePreview();
  } else if (name === 'end') {
    m.end = 10; m.score = { you: 8, rival: 6 }; m.hammer = 'you';
    m.endScores = [
      { team: 'you', points: 2 }, { team: 'rival', points: 1 },
      { team: 'you', points: 1 }, { team: 'rival', points: 2 },
      { team: null, points: 0 }, { team: 'you', points: 3 },
      { team: 'rival', points: 2 }, { team: 'you', points: 1 },
      { team: 'rival', points: 1 }, { team: 'you', points: 1 },
    ];
    m.stonesThrown = { you: 8, rival: 8 };
    m.finished = true; m.winner = 'you';
    place('you', 800, 384, 0.5); place('rival', 842, 414, 1.8);
    place('you', 764, 430, 2.5); place('rival', 876, 352, 0.9);
    place('you', 640, 350, 1.1); place('rival', 660, 448, 2.9);
    state.counting = [state.stones[0]];
    state.phase = 'over';
    state.message = 'Hammer draw buried on the button. Match to you, 8–6.';
  }
  state.frozenShot = true;
}

const shotName = params.get('shot');
if (shotName) stageShot(shotName);
requestAnimationFrame(frame);
