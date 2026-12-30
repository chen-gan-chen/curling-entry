// Stone physics: sliding, curling, sweeping and granite-on-granite collisions.
// Pure simulation with no drawing and no browser in it, so the AI can roll the same stones
// forward in its head and the staged scenes can play real shots to a real resting place.
import { CURL, SHEET, STEP, STONE } from './config.js';

let nextStoneId = 1;

export function createStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0, // -1 out-turn, +1 in-turn, 0 none; sign is the way the stone will curl
    angle: 0, // handle rotation, purely for the drawing
    moving: false,
    out: false,
    touched: false, // has it hit another stone? (hog-line rule)
    delivered: false,
  };
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - SHEET.centreX, stone.y - SHEET.houseY);
}

/** A stone counts if any part of it touches the outer ring. */
export function inHouse(stone) {
  return !stone.out && distanceToButton(stone) <= SHEET.ring12 + STONE.radius;
}

/**
 * Advance every stone one fixed step. `sweeping` is 0..1 for the stone currently being
 * delivered: hard sweeping warms the ice ahead of it, cutting friction so it runs farther
 * and cutting curl so it holds its line. Returns collision events for sound and sparks.
 */
export function stepStones(stones, activeStone, sweeping, dt = STEP) {
  const hits = [];
  for (const stone of stones) {
    if (stone.out || !stone.moving) continue;
    const speed = speedOf(stone);
    if (speed <= STONE.stopSpeed) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
      continue;
    }
    const swept = stone === activeStone ? sweeping : 0;
    const friction = STONE.friction * (1 - swept * (1 - STONE.sweptFriction));
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    // Curl acts across the direction of travel and strengthens as the stone slows.
    const curl = stone.spin * (CURL.base + CURL.late / (speed + CURL.knee)) *
      (1 - swept * (1 - STONE.sweptCurl));
    stone.vx += (-ux * friction + -uy * curl) * dt;
    stone.vy += (-uy * friction + ux * curl) * dt;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * 0.55;
    if (speedOf(stone) <= STONE.stopSpeed) {
      stone.vx = 0;
      stone.vy = 0;
      stone.moving = false;
    }
  }
  collide(stones, hits);
  applyBoundaries(stones);
  return hits;
}

function collide(stones, hits) {
  const diameter = STONE.radius * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.out) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.out) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= diameter) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      // Separate the overlap so stones never rest inside each other.
      const push = (diameter - dist) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      // Equal masses: swap the velocity along the line of centres, losing a little to the clack.
      const closing = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (closing <= 0) continue;
      const impulse = closing * STONE.restitution;
      a.vx -= impulse * nx;
      a.vy -= impulse * ny;
      b.vx += impulse * nx;
      b.vy += impulse * ny;
      a.moving = speedOf(a) > STONE.stopSpeed;
      b.moving = speedOf(b) > STONE.stopSpeed;
      a.touched = true;
      b.touched = true;
      // A struck stone picks up a whisper of the striker's turn.
      b.spin = clampSpin(b.spin + a.spin * 0.25);
      a.spin = clampSpin(a.spin * 0.6);
      hits.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, closing / 320) });
    }
  }
}

function clampSpin(spin) {
  return Math.max(-1, Math.min(1, spin));
}

/** Sidelines and the back line remove stones, exactly as the rule book says. */
function applyBoundaries(stones) {
  for (const stone of stones) {
    if (stone.out) continue;
    if (stone.x < SHEET.left - STONE.radius * 0.4 || stone.x > SHEET.right + STONE.radius * 0.4) {
      stone.out = true;
      stone.moving = false;
    } else if (stone.y - STONE.radius < SHEET.backY && stone.delivered) {
      stone.out = true;
      stone.moving = false;
    } else if (stone.y > SHEET.bottom + STONE.radius) {
      stone.out = true;
      stone.moving = false;
    }
  }
}

export function anyMoving(stones) {
  return stones.some((stone) => stone.moving && !stone.out);
}

/**
 * Hog-line rule, judged once everything stops: the delivered stone must fully cross the
 * hog line unless it struck another stone on the way. Returns true if it is removed.
 */
export function enforceHogLine(stone) {
  if (!stone || stone.out || stone.touched) return false;
  if (stone.y - STONE.radius > SHEET.hogY) {
    stone.out = true;
    return true;
  }
  return false;
}

/**
 * Score an end the proper way: only the team with the stone closest to the button scores,
 * one point for every one of its stones closer than the opponent's best. Blank ends score 0.
 */
export function scoreEnd(stones) {
  const counting = stones.filter(inHouse).sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (counting.length === 0) return { team: -1, points: 0, counting: [] };
  const winner = counting[0].team;
  const bestOther = counting.find((stone) => stone.team !== winner);
  const limit = bestOther ? distanceToButton(bestOther) : Infinity;
  const scorers = counting.filter((stone) => stone.team === winner && distanceToButton(stone) < limit);
  return { team: winner, points: scorers.length, counting: scorers };
}

/** Which team is counting right now, and by how much — the live "shot stone" readout. */
export function currentCount(stones) {
  const result = scoreEnd(stones);
  return { team: result.team, points: result.points };
}

/**
 * Roll a hypothetical delivery to rest on a copy of the sheet. The AI plans with this,
 * and the aim guide uses a light version of it, so advice and physics never disagree.
 */
export function simulateShot(stones, team, angle, speed, spin, sweepPlan = 0) {
  const copies = stones.filter((s) => !s.out).map((s) => ({ ...s, moving: false, vx: 0, vy: 0 }));
  const thrown = createStone(team, SHEET.centreX, SHEET.hackY);
  thrown.delivered = true;
  thrown.spin = spin;
  thrown.vx = Math.sin(angle) * speed;
  thrown.vy = -Math.cos(angle) * speed;
  thrown.moving = true;
  copies.push(thrown);
  let guard = 0;
  while (anyMoving(copies) && guard < 120 * 30) {
    stepStones(copies, thrown, sweepPlan);
    guard++;
  }
  enforceHogLine(thrown);
  return { stones: copies, thrown };
}

/** The resting path of a delivery, sampled for the dotted aim guide. */
export function previewPath(angle, speed, spin, sweeping = 0) {
  const ghost = createStone(0, SHEET.centreX, SHEET.hackY);
  ghost.delivered = true;
  ghost.spin = spin;
  ghost.vx = Math.sin(angle) * speed;
  ghost.vy = -Math.cos(angle) * speed;
  ghost.moving = true;
  const points = [{ x: ghost.x, y: ghost.y }];
  let tick = 0;
  while (ghost.moving && tick < 120 * 30) {
    stepStones([ghost], ghost, sweeping);
    if (++tick % 14 === 0) points.push({ x: ghost.x, y: ghost.y });
  }
  points.push({ x: ghost.x, y: ghost.y });
  return points;
}
