// Staged scenes behind ?shot=cover|aim|takeout|score. Each one is a genuine mid-match
// position — stones resting where deliveries would leave them, a live stone under the broom
// with its swept trail behind it, and the end, hammer and score on the board — frozen so a
// screenshot shows the game itself, never a mock-up.
import { SHEET, WEIGHT } from './config.js';
import { createStone, previewPath } from './physics.js';

function resting(team, x, y, angle) {
  const stone = createStone(team, x, y);
  stone.delivered = true;
  stone.angle = angle;
  stone.spin = angle > 0 ? 1 : -1;
  return stone;
}

function sliding(team, x, y, vx, vy, spin) {
  const stone = createStone(team, x, y);
  stone.delivered = true;
  stone.moving = true;
  stone.vx = vx;
  stone.vy = vy;
  stone.spin = spin;
  stone.angle = spin * 0.7;
  return stone;
}

/** The swept band behind a live stone: the early part of its true previewed path. */
function trailBehind(angle, speed, spin, untilY) {
  return previewPath(angle, speed, spin, 0.8)
    .filter((point) => point.y > untilY)
    .map((point) => ({ x: point.x, y: point.y - 33 }));
}

function base(state, patch) {
  Object.assign(state, {
    screen: 'play',
    endsTotal: 6,
    extraEnd: false,
    particles: [],
    trail: [],
    activeStone: null,
    sweeping: 0,
    brushShown: false,
    aimPath: [],
  }, patch);
}

export function stageShot(state, name, random) {
  void random;
  if (name === 'aim') {
    base(state, {
      phase: 'charge',
      end: 2,
      hammer: 1,
      scores: [2, 0],
      endScores: [[2, 0]],
      stonesLeft: [6, 6],
      thrownThisEnd: 4,
      currentTeam: 0,
      spin: -1,
      power: 0.24,
      displaySpeed: WEIGHT.drawSpeed,
      aimAngle: 0.035,
      aimPoint: { x: SHEET.centreX + 16, y: SHEET.houseY },
      message: 'Your stone — draw around the guard.',
      subMessage: 'Out-turn curls left, late. Hold to charge draw weight, release to deliver.',
      stones: [
        resting(1, 612, 392, -0.4), // centre guard
        resting(0, 668, 232, 0.8),
        resting(1, 596, 168, 0.3),
        resting(0, 706, 150, -0.9),
      ],
    });
    state.aimPath = previewPath(state.aimAngle, WEIGHT.drawSpeed, state.spin, 0.35);
    return;
  }
  if (name === 'takeout') {
    const active = sliding(1, 652, 318, 6, -330, -1);
    base(state, {
      phase: 'slide',
      end: 5,
      hammer: 1,
      scores: [5, 5],
      endScores: [[2, 0], [0, 3], [3, 0], [0, 2]],
      stonesLeft: [3, 3],
      thrownThisEnd: 10,
      currentTeam: 1,
      spin: -1,
      displaySpeed: WEIGHT.takeoutSpeed,
      sweeping: 0.62,
      brushShown: true,
      activeStone: active,
      message: 'Pine throws: Takeout — clear it out.',
      subMessage: 'They count nothing yet. Your shot stone is the target.',
      trail: trailBehind(0.012, WEIGHT.takeoutSpeed, -1, 318),
      stones: [
        resting(0, 634, 202, 0.5),
        resting(0, 684, 168, -0.7),
        resting(1, 588, 226, 0.9),
        resting(1, 716, 238, 0.2),
        resting(0, 618, 384, -0.3),
        resting(1, 560, 132, 0.6),
        active,
      ],
    });
    return;
  }
  if (name === 'score') {
    const active = sliding(0, 618, 356, -8, -152, 1);
    base(state, {
      phase: 'slide',
      end: 6,
      hammer: 0,
      scores: [5, 5],
      endScores: [[2, 0], [0, 2], [1, 0], [0, 3], [2, 0]],
      stonesLeft: [0, 0],
      thrownThisEnd: 16,
      currentTeam: 0,
      spin: 1,
      displaySpeed: WEIGHT.drawSpeed,
      sweeping: 0.8,
      brushShown: true,
      activeStone: active,
      message: 'Hammer stone for the match!',
      subMessage: 'Pine counts one. Draw inside it and the trophy stays home.',
      trail: trailBehind(-0.04, WEIGHT.drawSpeed, 1, 356),
      stones: [
        resting(1, 646, 206, -0.5),
        resting(0, 598, 176, 0.8),
        resting(1, 706, 224, 0.2),
        resting(0, 676, 262, -0.7),
        resting(1, 566, 238, 0.6),
        resting(0, 626, 392, -0.3),
        active,
      ],
    });
    return;
  }
  // Cover: mid-end, your draw under the broom, house already arguing.
  const active = sliding(0, 606, 336, -14, -168, 1);
  base(state, {
    phase: 'slide',
    end: 3,
    hammer: 0,
    scores: [4, 2],
    endScores: [[2, 1], [2, 1]],
    stonesLeft: [4, 4],
    thrownThisEnd: 8,
    currentTeam: 0,
    spin: 1,
    displaySpeed: WEIGHT.drawSpeed,
    sweeping: 0.88,
    brushShown: true,
    activeStone: active,
    message: 'Draw weight — sweep it home!',
    subMessage: 'Sweeping warms the ice: farther, straighter. Ease off and it curls.',
    trail: trailBehind(-0.045, WEIGHT.drawSpeed, 1, 336),
    stones: [
      resting(1, 652, 188, -0.6),
      resting(0, 604, 224, 0.7),
      resting(1, 700, 236, 0.3),
      resting(0, 566, 160, -0.9),
      resting(1, 628, 388, 0.5), // guard
      resting(0, 736, 158, 0.8),
      resting(1, 548, 252, -0.2),
      active,
    ],
  });
}
