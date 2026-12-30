// The Pine skip: a small planning brain that reads the house the way a curler does.
// It names its intention first — draw, guard or takeout — then rolls candidate deliveries
// through the real physics and keeps the one whose resting house it likes best. Difficulty
// blurs the execution, never the rules, so a champion miss still looks like a curling miss.
import { SHEET, STONE, WEIGHT } from './config.js';
import { bell } from './random.js';
import { distanceToButton, inHouse, scoreEnd, simulateShot } from './physics.js';

function angleTo(x, y) {
  return Math.atan2(x - SHEET.centreX, SHEET.hackY - y);
}

/** How much the AI likes a resting house: points count most, then shot-stone quality. */
function judgeHouse(stones, team) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += result.points * 100;
  else if (result.team !== -1) value -= result.points * 100;
  for (const stone of stones) {
    if (stone.out) continue;
    const dist = distanceToButton(stone);
    if (dist <= SHEET.ring12 + STONE.radius) {
      value += (stone.team === team ? 1 : -1) * Math.max(0, 26 - dist / 7);
    } else if (stone.y < SHEET.houseY + SHEET.ring12 && stone.y > SHEET.hogY - 190) {
      // A guard in front of the house is worth a little even before it protects anything.
      value += stone.team === team ? 3.5 : -3.5;
    }
  }
  return value;
}

function candidateShots(stones, team, stonesLeft, hammer) {
  const mine = stones.filter((s) => !s.out && s.team === team);
  const theirs = stones.filter((s) => !s.out && s.team !== team);
  const count = scoreEnd(stones);
  const candidates = [];
  // Aim wide of the target: the turn will curl the stone back onto it, late.
  const add = (kind, x, y, speed, spin, label) =>
    candidates.push({ kind, angle: angleTo(x, y) - spin * (kind === 'takeout' ? 0.02 : 0.052), speed, spin, label });

  // Draws: to the button, and to either side of it when the middle is busy.
  add('draw', SHEET.centreX, SHEET.houseY, WEIGHT.drawSpeed, 1, 'Draw to the button');
  add('draw', SHEET.centreX, SHEET.houseY, WEIGHT.drawSpeed, -1, 'Draw to the button');
  add('draw', SHEET.centreX - 62, SHEET.houseY + 26, WEIGHT.drawSpeed - 8, 1, 'Draw to the four-foot');
  add('draw', SHEET.centreX + 62, SHEET.houseY + 26, WEIGHT.drawSpeed - 8, -1, 'Draw to the four-foot');
  add('draw', SHEET.centreX - 34, SHEET.houseY - 58, WEIGHT.drawSpeed + 12, -1, 'Draw behind cover');
  add('draw', SHEET.centreX + 34, SHEET.houseY - 58, WEIGHT.drawSpeed + 12, 1, 'Draw behind cover');

  // Guards: only worth calling while there are stones left to protect or hide behind.
  if (stonesLeft > 1) {
    add('guard', SHEET.centreX, SHEET.houseY + SHEET.ring12 + 58, WEIGHT.guardSpeed, 1, 'Centre guard');
    add('guard', SHEET.centreX - 70, SHEET.houseY + SHEET.ring12 + 44, WEIGHT.guardSpeed, -1, 'Corner guard');
    add('guard', SHEET.centreX + 70, SHEET.houseY + SHEET.ring12 + 44, WEIGHT.guardSpeed, 1, 'Corner guard');
  }

  // Takeouts: hit their counting stones, firm enough to clear the house, with both turns.
  const targets = theirs
    .filter((s) => inHouse(s) || (s.y > SHEET.hogY - 190 && s.y < SHEET.houseY + SHEET.ring12))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))
    .slice(0, 4);
  for (const target of targets) {
    const exposed = !stones.some(
      (s) => !s.out && s !== target && Math.abs(s.x - target.x) < 40 && s.y > target.y + 24 && s.y < target.y + 150,
    );
    const weight = inHouse(target) ? WEIGHT.takeoutSpeed : WEIGHT.takeoutSpeed - 70;
    add('takeout', target.x, target.y, weight, 1, exposed ? 'Takeout — clear it out' : 'Takeout through the port');
    add('takeout', target.x, target.y, weight, -1, exposed ? 'Takeout — clear it out' : 'Takeout through the port');
    add('takeout', target.x, target.y, weight - 55, 1, 'Hit and roll');
  }

  // Freeze: snuggle up to their shot stone when removing it looks hard.
  if (count.team !== -1 && count.team !== team && count.counting[0]) {
    const shot = count.counting[0];
    add('draw', shot.x, shot.y + STONE.radius * 2 + 4, WEIGHT.drawSpeed - 14, 1, 'Freeze to their stone');
  }
  // With hammer and the last stone, a blank is acceptable; without it, chase the steal.
  if (hammer && stonesLeft === 1 && count.team === team) {
    add('draw', SHEET.centreX, SHEET.houseY - 30, WEIGHT.drawSpeed + 16, 1, 'Draw for the deuce');
  }
  void mine;
  return candidates;
}

/**
 * Choose a delivery for `team`. Returns { kind, label, angle, speed, spin, sweep } where
 * sweep is how eagerly the AI will brush (it sweeps draws that look light, holds off on hits).
 */
export function chooseShot(stones, team, stonesLeft, hammer, difficulty, random) {
  const candidates = candidateShots(stones, team, stonesLeft, hammer);
  let best = null;
  for (const candidate of candidates) {
    // A skip does not evaluate every line perfectly at club level: sample the shortlist.
    if (random() > difficulty.plan && candidates.length > 6 && best) continue;
    const trial = simulateShot(stones, team, candidate.angle, candidate.speed, candidate.spin, 0.35);
    let value = judgeHouse(trial.stones, team);
    // Prefer the called shot to survive: a takeout that rolls out is fine, a draw that
    // sails through the house is not, and judgeHouse already knows the difference.
    if (candidate.kind === 'guard' && !trial.thrown.out) value += 4;
    if (!best || value > best.value) best = { ...candidate, value };
  }
  if (!best) best = { kind: 'draw', label: 'Draw to the button', angle: 0, speed: WEIGHT.drawSpeed, spin: 1 };
  // Execution error: the plan is honest, the arm is human.
  const angle = best.angle + bell(random) * difficulty.aimError;
  const speed = best.speed * (1 + bell(random) * difficulty.weightError);
  const sweep = best.kind === 'takeout' ? 0.25 : 0.55 + difficulty.sweepSkill * 0.45;
  return { kind: best.kind, label: best.label, angle, speed, spin: best.spin, sweep };
}

/** A plain-language read of the house, used by the commentary ribbon for both skips. */
export function describeHouse(stones, team) {
  const count = scoreEnd(stones);
  if (count.team === -1) return 'House is empty — first stone sets the table.';
  if (count.team === team) return `Counting ${count.points}. Protect it or build on it.`;
  return `They count ${count.points}. Answer it or the end slips away.`;
}
