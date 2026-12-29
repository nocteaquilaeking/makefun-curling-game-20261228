// render.js — drawing the rink from above: pebbled ice, painted house,
// granite stones with coloured handles, brush trails, sweepers, scoreboard.
// One art voice throughout: glacier navy, ice white, aurora teal, amber.

import { SHEET } from './physics.js';
import { SHOT_CALLS, stonesLeft } from './match.js';

export const COLOURS = {
  navy: '#0a2036', panel: '#0e2c47', ink: '#eaf6ff', dim: '#9fc6de',
  you: '#ffb02e', rival: '#ff4d6d', teal: '#2ee6c8', line: '#7fb8d8',
};

const pebbles = [];
for (let i = 0; i < 900; i++) {
  const seed = Math.sin(i * 127.1) * 43758.5453;
  const seed2 = Math.sin(i * 311.7) * 12543.123;
  pebbles.push({
    x: SHEET.left + (seed - Math.floor(seed)) * (SHEET.right - SHEET.left),
    y: SHEET.top + (seed2 - Math.floor(seed2)) * (SHEET.bottom - SHEET.top),
    r: 0.8 + ((i * 7) % 10) / 9,
  });
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function drawSheet(g, state) {
  const grad = g.createLinearGradient(SHEET.left, SHEET.top, SHEET.right, SHEET.bottom);
  grad.addColorStop(0, '#dff2fb');
  grad.addColorStop(0.55, '#c4e6f5');
  grad.addColorStop(1, '#a9d6ee');
  g.fillStyle = '#06182a';
  g.fillRect(0, 0, 1280, 720);
  roundRect(g, SHEET.left - 8, SHEET.top - 8, SHEET.right - SHEET.left + 16, SHEET.bottom - SHEET.top + 16, 18);
  g.fillStyle = grad; g.fill();
  g.strokeStyle = 'rgba(46,230,200,.5)'; g.lineWidth = 2; g.stroke();

  g.fillStyle = 'rgba(255,255,255,.5)';
  for (const p of pebbles) { g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }

  // Painted lines: centre, tee, hog and back lines, hack at the delivery end.
  g.strokeStyle = 'rgba(38,92,140,.55)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(SHEET.left + 10, SHEET.centreY); g.lineTo(SHEET.right - 10, SHEET.centreY); g.stroke();
  g.strokeStyle = 'rgba(214,48,49,.75)'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(SHEET.hogX, SHEET.top + 8); g.lineTo(SHEET.hogX, SHEET.bottom - 8); g.stroke();
  g.strokeStyle = 'rgba(38,92,140,.7)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(SHEET.teeX, SHEET.top + 8); g.lineTo(SHEET.teeX, SHEET.bottom - 8); g.stroke();
  g.beginPath(); g.moveTo(SHEET.backX, SHEET.top + 8); g.lineTo(SHEET.backX, SHEET.bottom - 8); g.stroke();
  g.fillStyle = '#265c8c';
  g.font = '700 13px system-ui';
  g.fillText('HOG LINE', SHEET.hogX - 34, SHEET.top + 24);
  g.fillText('BACK LINE', SHEET.backX - 78, SHEET.bottom - 14);
  g.fillStyle = '#123a5c';
  roundRect(g, SHEET.hackX - 26, SHEET.centreY - 7, 34, 14, 4); g.fill();
  g.fillText('HACK', SHEET.hackX - 24, SHEET.centreY + 34);

  drawHouse(g);
  drawBrushTrails(g, state);
  for (const s of state.stones) if (!s.removed) drawStone(g, s, state);
  if (state.phase === 'sliding') drawSweepers(g, state);
  if (state.phase === 'aim') drawAim(g, state);
}

function drawHouse(g) {
  const rings = [
    [SHEET.ring12, '#2b6cb0'], [SHEET.ring8, '#f4fbff'],
    [SHEET.ring4, '#d63031'], [SHEET.button, '#f4fbff'],
  ];
  for (const [r, colour] of rings) {
    g.beginPath(); g.arc(SHEET.houseX, SHEET.houseY, r, 0, 7);
    g.fillStyle = colour; g.fill();
    g.strokeStyle = 'rgba(18,58,92,.35)'; g.lineWidth = 1.5; g.stroke();
  }
  g.beginPath(); g.arc(SHEET.houseX, SHEET.houseY, 4, 0, 7);
  g.fillStyle = '#123a5c'; g.fill();
  g.fillStyle = '#123a5c'; g.font = '800 14px system-ui';
  g.fillText('THE HOUSE', SHEET.houseX - 42, SHEET.houseY - SHEET.ring12 - 12);
}

// The polished path a swept stone leaves behind it: a bright brush trail
// that widens where the sweepers worked hardest.
function drawBrushTrails(g, state) {
  for (const s of state.stones) {
    if (s.trail.length < 3) continue;
    for (let i = 2; i < s.trail.length; i++) {
      const p = s.trail[i], q = s.trail[i - 2];
      const swept = Math.max(p.sweep, q.sweep);
      g.strokeStyle = swept > 0.25
        ? `rgba(46,230,200,${0.25 + swept * 0.55})`
        : 'rgba(120,180,220,.35)';
      g.lineWidth = 4 + swept * 11;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke();
    }
  }
}

function drawStone(g, s, state) {
  const colour = s.team === 'you' ? COLOURS.you : COLOURS.rival;
  g.beginPath(); g.ellipse(s.x + 3, s.y + 5, SHEET.stoneR, SHEET.stoneR * 0.92, 0, 0, 7);
  g.fillStyle = 'rgba(10,40,70,.28)'; g.fill();
  const body = g.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, SHEET.stoneR);
  body.addColorStop(0, '#f2f6f8'); body.addColorStop(0.55, '#b9c6ce'); body.addColorStop(1, '#6d7f8a');
  g.beginPath(); g.arc(s.x, s.y, SHEET.stoneR, 0, 7);
  g.fillStyle = body; g.fill();
  g.strokeStyle = '#42545f'; g.lineWidth = 2; g.stroke();
  g.beginPath(); g.arc(s.x, s.y, SHEET.stoneR * 0.68, 0, 7);
  g.strokeStyle = 'rgba(66,84,95,.55)'; g.lineWidth = 3; g.stroke();
  // Handle: a coloured grip rotating with the stone's turn.
  g.save();
  g.translate(s.x, s.y); g.rotate(s.angle);
  g.fillStyle = colour;
  roundRect(g, -11, -4.5, 22, 9, 4.5); g.fill();
  g.beginPath(); g.arc(0, 0, 4.6, 0, 7); g.fillStyle = '#123a5c'; g.fill();
  g.restore();
  if (state.counting && state.counting.includes(s)) {
    g.beginPath(); g.arc(s.x, s.y, SHEET.stoneR + 5, 0, 7);
    g.strokeStyle = COLOURS.teal; g.lineWidth = 3;
    g.setLineDash([6, 5]); g.stroke(); g.setLineDash([]);
  }
}

// Two sweepers skating in front of the running stone, brushes down. Their
// stroke rate follows how hard the player is sweeping.
function drawSweepers(g, state) {
  const s = state.activeStone;
  if (!s || !s.moving) return;
  const speed = Math.hypot(s.vx, s.vy) || 1;
  const ux = s.vx / speed, uy = s.vy / speed;
  const t = state.time * (6 + state.sweepPower * 16);
  for (const side of [-1, 1]) {
    const bx = s.x + ux * 40 - uy * side * 26;
    const by = s.y + uy * 40 + ux * side * 26;
    const stroke = Math.sin(t + side) * (4 + state.sweepPower * 9);
    g.strokeStyle = side < 0 ? COLOURS.you : COLOURS.teal;
    g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath();
    g.moveTo(bx - ux * 16, by - uy * 16);
    g.lineTo(bx + ux * (10 + stroke), by + uy * (10 + stroke));
    g.stroke();
    g.beginPath(); g.arc(bx - ux * 22, by - uy * 22, 8, 0, 7);
    g.fillStyle = '#123a5c'; g.fill();
    g.beginPath(); g.arc(bx - ux * 22, by - uy * 22, 8, 0, 7);
    g.strokeStyle = side < 0 ? COLOURS.you : COLOURS.teal; g.lineWidth = 3; g.stroke();
    // Brush head scrubbing the ice just ahead of the stone.
    g.fillStyle = 'rgba(46,230,200,.85)';
    roundRect(g, bx + ux * (14 + stroke) - 11, by + uy * (14 + stroke) - 4, 22, 8, 3);
    g.fill();
  }
  if (state.sweepPower > 0.15) {
    g.fillStyle = '#0b4f43'; g.font = '900 17px system-ui';
    g.fillText('SWEEP! HOLDING THE LINE', s.x - 86, s.y - 44);
  }
}

function drawAim(g, state) {
  const path = state.previewPath || [];
  g.fillStyle = 'rgba(11,79,67,.85)';
  path.forEach((p, i) => {
    if (i % 2) return;
    g.beginPath(); g.arc(p.x, p.y, 3.4, 0, 7); g.fill();
  });
  if (state.previewRest) {
    g.beginPath(); g.arc(state.previewRest.x, state.previewRest.y, SHEET.stoneR, 0, 7);
    g.strokeStyle = '#0b4f43'; g.lineWidth = 3; g.setLineDash([7, 6]); g.stroke(); g.setLineDash([]);
  }
  // The stone in the hack, handle turned to the chosen curl.
  drawStone(g, { team: 'you', x: SHEET.hackX, y: SHEET.centreY, angle: state.spin * 0.7, trail: [] }, state);
}

// Top banner: title, end, hammer and score — the four things the sheet must
// always announce — plus whose stone it is and how many are left.
export function drawBanner(g, state) {
  const m = state.match;
  g.fillStyle = COLOURS.navy; g.fillRect(0, 0, 1280, 88);
  g.fillStyle = COLOURS.teal; g.fillRect(0, 86, 1280, 3);
  g.fillStyle = COLOURS.ink; g.font = '900 31px system-ui';
  g.fillText('GLACIER HOUSE', 34, 40);
  g.font = '700 14px system-ui'; g.fillStyle = COLOURS.dim;
  g.fillText('CHAMPIONSHIP CURLING · 10 ENDS · 8 STONES A SIDE · 4 SHOT CALLS', 36, 64);

  const chip = (x, label, value, colour) => {
    roundRect(g, x, 14, 128, 60, 10);
    g.fillStyle = COLOURS.panel; g.fill();
    g.strokeStyle = 'rgba(127,184,216,.5)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = COLOURS.dim; g.font = '800 12px system-ui';
    g.fillText(label, x + 14, 36);
    g.fillStyle = colour; g.font = '900 25px system-ui';
    g.fillText(value, x + 14, 64);
  };
  chip(560, m.extraEnd ? 'EXTRA END' : 'END', `${Math.min(m.end, 10)} / 10`, COLOURS.ink);
  chip(700, 'HAMMER', m.hammer === 'you' ? 'YOU' : 'RIVAL', m.hammer === 'you' ? COLOURS.you : COLOURS.rival);
  chip(840, 'SCORE YOU', String(m.score.you), COLOURS.you);
  chip(980, 'SCORE RIVAL', String(m.score.rival), COLOURS.rival);
  g.fillStyle = COLOURS.dim; g.font = '700 13px system-ui';
  const turnText = state.phase === 'over' ? 'MATCH COMPLETE'
    : m.turn === 'you' ? `YOUR STONE · ${stonesLeft(m, 'you')} LEFT`
    : `${m.rink.rival.toUpperCase()} TO PLAY · ${stonesLeft(m, 'rival')} LEFT`;
  g.fillText(turnText, 1120, 40);
  g.fillText(m.rink.rink.toUpperCase(), 1120, 62);
}

// Right rail: the four shot calls, weight meter with named zones, curl
// selector, end-by-end scorecard and the skip's running commentary.
export function drawRail(g, state) {
  const m = state.match;
  roundRect(g, 962, 104, 284, 572, 16);
  g.fillStyle = COLOURS.panel; g.fill();
  g.strokeStyle = 'rgba(127,184,216,.45)'; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = COLOURS.ink; g.font = '900 17px system-ui';
  g.fillText('SHOT CALL', 982, 134);
  SHOT_CALLS.forEach((call, i) => {
    const y = 148 + i * 52;
    const active = state.shotCall === call.id;
    roundRect(g, 982, y, 244, 44, 10);
    g.fillStyle = active ? COLOURS.teal : '#123a5c'; g.fill();
    g.fillStyle = active ? '#06332a' : COLOURS.ink;
    g.font = '900 17px system-ui';
    g.fillText(`${i + 1}  ${call.name}`, 996, y + 21);
    g.font = '600 12px system-ui';
    g.fillText(call.hint, 996, y + 37);
  });

  g.fillStyle = COLOURS.ink; g.font = '900 15px system-ui';
  g.fillText('WEIGHT', 982, 392);
  const zones = [['GUARD', 0.30, '#7fb8d8'], ['DRAW', 0.52, COLOURS.teal], ['FREEZE', 0.68, COLOURS.you], ['TAKEOUT', 0.92, COLOURS.rival]];
  roundRect(g, 982, 404, 244, 22, 8); g.fillStyle = '#081c30'; g.fill();
  for (const [, at, colour] of zones) {
    g.fillStyle = colour; g.fillRect(982 + at * 244 - 2, 404, 4, 22);
  }
  const w = Math.max(0, Math.min(1, (state.weight - 180) / 260));
  g.fillStyle = '#ffffff';
  roundRect(g, 982 + w * 244 - 5, 398, 10, 34, 4); g.fill();
  g.font = '700 11px system-ui'; g.fillStyle = COLOURS.dim;
  zones.forEach(([name, at]) => g.fillText(name, 982 + at * 244 - 20, 444));

  g.fillStyle = COLOURS.ink; g.font = '900 15px system-ui';
  g.fillText(`CURL  ${state.spin < 0 ? '◀ IN-TURN' : 'OUT-TURN ▶'}`, 982, 478);
  g.font = '600 12.5px system-ui'; g.fillStyle = COLOURS.dim;
  wrapText(g, state.message, 982, 504, 244, 17, 4);

  // Scorecard strip: one cell per end, hammer ends underlined.
  g.fillStyle = COLOURS.ink; g.font = '900 14px system-ui';
  g.fillText('SCORECARD', 982, 590);
  for (let e = 0; e < 10; e++) {
    const x = 982 + e * 25;
    roundRect(g, x, 600, 22, 34, 5);
    g.fillStyle = e === m.end - 1 ? '#1d5c46' : '#123a5c'; g.fill();
    g.fillStyle = COLOURS.dim; g.font = '700 10px system-ui';
    g.fillText(String(e + 1), x + 7, 613);
    const s = m.endScores[e];
    if (s && s.team) {
      g.fillStyle = s.team === 'you' ? COLOURS.you : COLOURS.rival;
      g.font = '900 14px system-ui';
      g.fillText(String(s.points), x + 7, 630);
    }
  }
  g.fillStyle = COLOURS.dim; g.font = '600 11.5px system-ui';
  g.fillText('Aim mouse · hold/release throw', 982, 656);
  g.fillText('Q/E curl · SPACE or wiggle sweep', 982, 672);
}

export function wrapText(g, text, x, y, width, lineHeight, maxLines) {
  const words = String(text).split(' ');
  let line = '', lines = 0;
  for (const word of words) {
    if (g.measureText(line + word).width > width && line) {
      g.fillText(line.trim(), x, y + lines * lineHeight);
      line = ''; lines++;
      if (lines >= maxLines) return;
    }
    line += word + ' ';
  }
  if (line && lines < maxLines) g.fillText(line.trim(), x, y + lines * lineHeight);
}
