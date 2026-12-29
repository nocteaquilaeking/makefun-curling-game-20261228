// physics.js — stone motion on pebbled ice: friction, curl, collisions, sweeping.
// The sheet is measured in canvas pixels. A stone is a circle with a handle
// colour, a spin direction (-1, 0 or 1) and a short position trail the
// renderer draws as the polished path behind it.

export const SHEET = {
  left: 34, right: 948, top: 104, bottom: 676,
  hackX: 118, centreY: 390,
  houseX: 806, houseY: 390,
  ring12: 124, ring8: 84, ring4: 44, button: 15,
  hogX: 618, backX: 938, teeX: 806,
  stoneR: 17,
};

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 1, angle: 0,
    moving: false, removed: false, swept: 0, trail: [],
  };
}

export function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }

// One fixed step. `sweep` is 0..1 how hard the brushers are working in front
// of this stone: it polishes the pebble, so friction drops and the curl
// straightens — the two things real sweeping does.
export function stepStone(s, dt, ice) {
  const speed = stoneSpeed(s);
  if (speed <= 0) { s.moving = false; return; }
  const ux = s.vx / speed, uy = s.vy / speed;
  const sweep = s.swept;
  const friction = ice.friction * (1 - 0.42 * sweep);
  // Curl: lateral acceleration grows as the stone slows, the way a real
  // stone hooks late. Sweeping holds the line straighter.
  const hook = ice.curl * s.spin * (46 / (46 + speed)) * (1 - 0.55 * sweep);
  s.vx += (-uy * hook - ux * friction) * dt;
  s.vy += (ux * hook - uy * friction) * dt;
  const after = stoneSpeed(s);
  if (after < 4.5 && speed < 26) { s.vx = 0; s.vy = 0; s.moving = false; }
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.angle += s.spin * dt * (0.35 + speed / 260);
  s.trail.push({ x: s.x, y: s.y, sweep });
  if (s.trail.length > 220) s.trail.shift();
}

// Elastic stone-on-stone contact with a whisper of energy loss, so a takeout
// transfers almost all of its weight and a tap-up stays gentle.
export function collideStones(stones) {
  let hits = 0;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.removed || b.removed) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy), min = SHEET.stoneR * 2;
      if (dist === 0 || dist >= min) continue;
      const nx = dx / dist, ny = dy / dist;
      const overlap = (min - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const restitution = 0.94;
      const impulse = rel * (1 + restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = stoneSpeed(a) > 4; b.moving = stoneSpeed(b) > 4;
      // A struck stone picks up a little of the shooter's turn.
      b.spin = a.spin; a.spin = a.spin || 1;
      hits++;
    }
  }
  return hits;
}

// Stones that cross a sideline or the back line leave play; a stone that
// stops short of the far hog line without touching anything is also out.
export function settleOutOfPlay(stones, thrown) {
  for (const s of stones) {
    if (s.removed || s.moving) continue;
    const pastBack = s.x - SHEET.stoneR > SHEET.backX;
    const offSide = s.y - SHEET.stoneR < SHEET.top + 6 || s.y + SHEET.stoneR > SHEET.bottom - 6;
    if (pastBack || offSide) s.removed = true;
  }
  if (thrown && !thrown.removed && !thrown.moving && thrown.x + SHEET.stoneR < SHEET.hogX) {
    const touched = stones.some((s) => s !== thrown && !s.removed &&
      Math.hypot(s.x - thrown.x, s.y - thrown.y) < SHEET.stoneR * 2 + 2);
    if (!touched) thrown.removed = true; // hogged: never crossed the hog line
  }
}

export function distanceToButton(s) {
  return Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
}

// End scoring: only the team with the closest stone scores, one point per
// stone closer than the opponent's best, counting stones touching the house.
export function scoreEnd(stones) {
  const inHouse = stones.filter((s) => !s.removed &&
    distanceToButton(s) <= SHEET.ring12 + SHEET.stoneR)
    .sort((p, q) => distanceToButton(p) - distanceToButton(q));
  if (!inHouse.length) return { team: null, points: 0, counting: [] };
  const winner = inHouse[0].team;
  const counting = [];
  for (const s of inHouse) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

// Simulate a delivery without touching the live stones, for the aim preview
// and for the AI skip weighing a shot. Returns the resting point and path.
export function simulateShot(stones, shot, ice) {
  const ghost = makeStone(shot.team, SHEET.hackX, SHEET.centreY);
  ghost.vx = Math.cos(shot.angle) * shot.speed;
  ghost.vy = Math.sin(shot.angle) * shot.speed;
  ghost.spin = shot.spin; ghost.moving = true;
  const copies = stones.filter((s) => !s.removed).map((s) => ({ ...s, trail: [] }));
  const all = [ghost, ...copies];
  const path = [];
  for (let t = 0; t < 60 * 14 && all.some((s) => s.moving); t++) {
    for (const s of all) if (s.moving) stepStone(s, 1 / 60, ice);
    collideStones(all);
    if (t % 6 === 0) path.push({ x: ghost.x, y: ghost.y });
  }
  return { rest: { x: ghost.x, y: ghost.y }, path, stones: all };
}

// Free-guard-zone helper for commentary and the rival skip: a guard is a
// live stone between the hog line and the house, inside the centre band.
export function isGuard(s) {
  return !s.removed && s.x > SHEET.hogX && distanceToButton(s) > SHEET.ring12 + SHEET.stoneR &&
    Math.abs(s.y - SHEET.centreY) < 120;
}
