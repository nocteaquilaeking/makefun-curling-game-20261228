// match.js — the championship: a six-rink tour, ten ends a match, eight
// stones a side, hammer passing to the team that did not score, and the
// rival skip who calls draws, guards and takeouts against you.

import { SHEET, distanceToButton, scoreEnd } from './physics.js';

export const TOUR = [
  { rink: 'Harbour Ice', rival: 'Maren Voss', skill: 0.72, friction: 50, curl: 6, note: 'Keen ice, honest curl' },
  { rink: 'Pinewood Sheet', rival: 'Tomas Rey', skill: 0.78, friction: 55, curl: 7, note: 'Heavier pebble, late hook' },
  { rink: 'Lantern Arena', rival: 'Ilya Brandt', skill: 0.83, friction: 49, curl: 9, note: 'Fast ice, big finish' },
  { rink: 'Fjord Dome', rival: 'Sana Lindqvist', skill: 0.88, friction: 60, curl: 6.5, note: 'Slow sheet, weight is king' },
  { rink: 'Aurora Hall', rival: 'Petr Novak', skill: 0.92, friction: 51, curl: 10, note: 'Swingy ice, guards curl in' },
  { rink: 'Glacier House', rival: 'The House Skip', skill: 0.96, friction: 54, curl: 8.5, note: 'Championship ice, no gifts' },
];

export const SHOT_CALLS = [
  { id: 'draw', name: 'DRAW', hint: 'Slide it into the house', speed: 272 },
  { id: 'guard', name: 'GUARD', hint: 'Park it in front, protect', speed: 238 },
  { id: 'takeout', name: 'TAKEOUT', hint: 'Hit and roll, clear them out', speed: 372 },
  { id: 'freeze', name: 'FREEZE', hint: 'Stop touching their stone', speed: 292 },
];

export function newMatch(rinkIndex) {
  const rink = TOUR[rinkIndex];
  return {
    rinkIndex, rink,
    end: 1, endsTotal: 10, extraEnd: false,
    score: { you: 0, rival: 0 },
    endScores: [],
    hammer: 'you',
    stonesThrown: { you: 0, rival: 0 },
    stonesPerSide: 8,
    turn: 'you',
    finished: false, winner: null,
    message: 'You hold the hammer. Last stone wins ends — plan for it.',
  };
}

export function stonesLeft(match, team) {
  return match.stonesPerSide - match.stonesThrown[team];
}

export function nextTurn(match) {
  const other = match.turn === 'you' ? 'rival' : 'you';
  if (stonesLeft(match, other) > 0) match.turn = other;
  else if (stonesLeft(match, match.turn) <= 0) match.turn = null;
  return match.turn;
}

// Close an end: bank the points, pass the hammer to the team that was scored
// on (a blank end keeps the hammer where it is), and check for a champion.
export function closeEnd(match, stones) {
  const result = scoreEnd(stones);
  match.endScores.push(result.team ? { team: result.team, points: result.points } : { team: null, points: 0 });
  if (result.team) {
    match.score[result.team] += result.points;
    match.hammer = result.team === 'you' ? 'rival' : 'you';
  }
  const lastRegulation = match.end >= match.endsTotal;
  if (lastRegulation && match.score.you !== match.score.rival) {
    match.finished = true;
    match.winner = match.score.you > match.score.rival ? 'you' : 'rival';
  } else if (lastRegulation) {
    match.extraEnd = true;
    match.end += 1;
    match.message = 'Tied after ten. One extra end, hammer decides it.';
  } else {
    match.end += 1;
  }
  match.stonesThrown = { you: 0, rival: 0 };
  match.turn = match.hammer === 'you' ? 'rival' : 'you'; // hammer throws last
  return result;
}

// The rival skip reads the house the way a skip should: protect a lead with
// guards, chase a deficit with draws to the button, and take out the shot
// stone when it is sitting pretty and the end is getting late.
export function callRivalShot(match, stones, random) {
  const live = stones.filter((s) => !s.removed);
  const yours = live.filter((s) => s.team === 'you')
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const theirs = live.filter((s) => s.team === 'rival')
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const thrown = match.stonesThrown.rival;
  const shotStone = scoreEnd(stones);
  const err = () => (random() - 0.5) * 2 * (1 - match.rink.skill);

  const aimAt = (x, y, speed, spin) => ({
    team: 'rival',
    angle: Math.atan2(y - SHEET.centreY, x - SHEET.hackX) + err() * 0.012,
    speed: speed * (1 + err() * 0.045),
    spin,
  });

  // Late in the end with your stone counting: hit it.
  if (yours.length && shotStone.team === 'you' && thrown >= 4) {
    const target = yours[0];
    return { call: 'takeout', ...aimAt(target.x - 6, target.y, 386, target.y > SHEET.houseY ? -1 : 1) };
  }
  // Counting with a guard already up: draw behind it and build the end.
  if (shotStone.team === 'rival' && theirs.length >= 2 && thrown < 7) {
    const side = random() > 0.5 ? 1 : -1;
    return { call: 'draw', ...aimAt(SHEET.houseX + 18, SHEET.houseY + side * 52, 276, side) };
  }
  // Early stones: a centre guard to shape the end, then draws around it.
  if (thrown === 0 && match.hammer === 'you') {
    return { call: 'guard', ...aimAt(SHEET.houseX - 196, SHEET.centreY + (random() - 0.5) * 30, 240, 1) };
  }
  if (yours.length && yours[0] && distanceToButton(yours[0]) < 60 && thrown >= 6) {
    const target = yours[0];
    return { call: 'freeze', ...aimAt(target.x - 34, target.y, 300, target.y > SHEET.houseY ? -1 : 1) };
  }
  // Default: draw to the four-foot, splitting the button with the hammer.
  const side = thrown % 2 === 0 ? 1 : -1;
  const depth = match.hammer === 'rival' && thrown === 7 ? 6 : 26;
  return { call: 'draw', ...aimAt(SHEET.houseX + depth, SHEET.houseY + side * 34, 272, side) };
}

export function describeEnd(match, result) {
  if (!result.team) return 'Blank end. Nobody scores, hammer stays put.';
  const who = result.team === 'you' ? 'You take' : `${match.rink.rival} takes`;
  return `${who} ${result.points} in end ${match.endScores.length}.`;
}
