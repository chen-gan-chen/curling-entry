// Boot, input and the match loop for Ember & Ice Curling Club.
// Screens: menu, tutorial, play, paused, end summary, match over. Within play, each delivery
// runs aim -> charge -> slide (with sweeping) -> settle, for you and for the Pine skip alike,
// so hammer, guards, takeouts and the count all follow the real order of an end.
import { DIFFICULTY, END_CHOICES, SHEET, STAGE, STEP, STONE, TEAMS, WEIGHT } from './config.js';
import { createRandom, bell } from './random.js';
import {
  anyMoving, createStone, enforceHogLine, previewPath, scoreEnd, speedOf, stepStones,
} from './physics.js';
import { chooseShot, describeHouse } from './ai.js';
import { createAudio } from './audio.js';
import { drawScene, weightName } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const audio = createAudio();

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const random = createRandom(Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296));

const state = {
  screen: 'menu',
  phase: 'aim',
  endsTotal: 6,
  difficultyKey: 'pro',
  difficultyLabel: DIFFICULTY.pro.label,
  end: 1,
  extraEnd: false,
  hammer: 0,
  scores: [0, 0],
  endScores: [],
  stones: [],
  stonesLeft: [STONE.stonesPerEnd, STONE.stonesPerEnd],
  thrownThisEnd: 0,
  currentTeam: 1,
  activeStone: null,
  spin: 1,
  aimAngle: 0,
  aimOffset: 0,
  aimPoint: { x: SHEET.centreX, y: SHEET.houseY },
  aimPath: [],
  power: 0,
  displaySpeed: WEIGHT.minSpeed,
  sweeping: 0,
  brushShown: false,
  trail: [],
  particles: [],
  message: 'Welcome to the club.',
  subMessage: 'Choose a match and take the ice.',
  tutorialStep: 0,
  lastEnd: { title: '', detail: '', hammerLine: '' },
  aiTimer: 0,
  aiShot: null,
  settleTimer: 0,
  swishTimer: 0,
};

const mouse = { x: STAGE.width / 2, y: STAGE.height / 2, down: false, lastX: 0, wiggle: 0 };
let viewScale = 1;
let viewX = 0;
let viewY = 0;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  viewScale = Math.min(canvas.width / STAGE.width, canvas.height / STAGE.height);
  viewX = (canvas.width - STAGE.width * viewScale) / 2;
  viewY = (canvas.height - STAGE.height * viewScale) / 2;
}
window.addEventListener('resize', resize);
resize();

function toStage(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - viewX) / viewScale, y: (py - viewY) / viewScale };
}

function announce(textValue) {
  status.textContent = textValue;
}

function currentThrower() {
  return state.thrownThisEnd % 2 === 0 ? 1 - state.hammer : state.hammer;
}

function startMatch() {
  state.scores = [0, 0];
  state.endScores = [];
  state.end = 1;
  state.extraEnd = false;
  state.hammer = random() < 0.5 ? 0 : 1;
  state.screen = 'play';
  startEnd();
  state.message = state.hammer === 0 ? 'You hold the hammer.' : 'Pine holds the hammer.';
  state.subMessage = 'Last stone of the end is the hammer. Guard it, earn it, steal against it.';
  announce(`Match started. ${state.endsTotal} ends. ${state.message}`);
}

function startEnd() {
  state.stones = [];
  state.trail = [];
  state.particles = [];
  state.thrownThisEnd = 0;
  state.stonesLeft = [STONE.stonesPerEnd, STONE.stonesPerEnd];
  state.activeStone = null;
  state.sweeping = 0;
  beginTurn();
}

function beginTurn() {
  state.trail = [];
  state.currentTeam = currentThrower();
  state.power = 0;
  state.displaySpeed = WEIGHT.minSpeed;
  state.sweeping = 0;
  state.brushShown = false;
  if (state.currentTeam === 0) {
    state.phase = 'aim';
    state.message = state.thrownThisEnd === 15 ? 'Hammer stone. Make it count.' : 'Your stone.';
    state.subMessage = describeHouse(state.stones, 0);
  } else {
    state.phase = 'aiThink';
    state.aiTimer = 0.9;
    const left = state.stonesLeft[1];
    state.aiShot = chooseShot(state.stones, 1, left, state.hammer === 1 && left === 1, DIFFICULTY[state.difficultyKey], random);
    state.message = `Pine calls: ${state.aiShot.label}.`;
    state.subMessage = describeHouse(state.stones, 1);
  }
  announce(`${state.message} End ${state.end}. Score Ember ${state.scores[0]}, Pine ${state.scores[1]}.`);
}

function deliver(team, angle, speed, spin) {
  const stone = createStone(team, SHEET.centreX, SHEET.hackY);
  stone.delivered = true;
  stone.spin = spin;
  stone.vx = Math.sin(angle) * speed;
  stone.vy = -Math.cos(angle) * speed;
  stone.moving = true;
  state.stones.push(stone);
  state.activeStone = stone;
  state.stonesLeft[team]--;
  state.thrownThisEnd++;
  state.phase = 'slide';
  state.trail = [];
  state.brushShown = true;
  audio.release();
  audio.startSlide();
}

function finishDelivery() {
  audio.stopSlide();
  const stone = state.activeStone;
  const removed = enforceHogLine(stone);
  state.activeStone = null;
  state.sweeping = 0;
  state.brushShown = false;
  if (state.thrownThisEnd >= STONE.stonesPerEnd * 2) {
    finishEnd();
    return;
  }
  beginTurn();
  if (removed) {
    state.subMessage = 'Hogged — it never crossed the hog line, so it comes off.';
  }
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  const line = [0, 0];
  if (result.team !== -1) {
    line[result.team] = result.points;
    state.scores[result.team] += result.points;
  }
  state.endScores.push(line);
  const blank = result.team === -1;
  const previousHammer = state.hammer;
  if (!blank) state.hammer = 1 - result.team;
  const endName = state.extraEnd ? 'Extra end' : `End ${state.end}`;
  state.lastEnd = {
    title: blank ? `${endName} blanked` : `${TEAMS[result.team].name} scores ${result.points}`,
    detail: blank
      ? 'Nobody counts. A blank is a tactic, not a failure — the hammer stays where it was.'
      : result.team === 0
        ? 'Your counting stones were inside their best. The clubhouse approves.'
        : 'Their counting stones were inside your best. Answer next end.',
    hammerLine: blank
      ? `${TEAMS[previousHammer].name} keeps the hammer.`
      : `${TEAMS[state.hammer].name} takes the hammer next end.`,
  };
  if (result.team === 0) audio.score(result.points);
  else if (result.team === 1) audio.concede();
  const matchDone = (state.extraEnd || state.end >= state.endsTotal) && state.scores[0] !== state.scores[1];
  if (matchDone) {
    state.screen = 'matchOver';
    state.phase = 'aim';
    if (state.scores[0] > state.scores[1]) audio.fanfare();
  } else {
    state.screen = 'endSummary';
    state.phase = 'aim';
  }
  announce(`${state.lastEnd.title}. Ember ${state.scores[0]}, Pine ${state.scores[1]}.`);
}

function nextEnd() {
  if (!state.extraEnd && state.end >= state.endsTotal && state.scores[0] === state.scores[1]) {
    state.extraEnd = true;
    state.message = 'Tied. One extra end decides it.';
  } else {
    state.end++;
    state.message = `End ${state.end}.`;
  }
  state.screen = 'play';
  startEnd();
  state.subMessage = `${TEAMS[state.hammer].name} holds the hammer.`;
}

function updateAim() {
  const dx = mouse.x - SHEET.centreX;
  const dy = Math.max(60, SHEET.hackY - mouse.y);
  state.aimAngle = Math.max(-0.17, Math.min(0.17, Math.atan2(dx, dy))) + state.aimOffset;
  state.aimPoint = {
    x: SHEET.centreX + Math.tan(state.aimAngle) * (SHEET.hackY - SHEET.houseY),
    y: SHEET.houseY,
  };
  const speed = state.phase === 'charge'
    ? WEIGHT.minSpeed + state.power * (WEIGHT.maxSpeed - WEIGHT.minSpeed)
    : WEIGHT.drawSpeed;
  state.aimPath = previewPath(state.aimAngle, speed, state.spin, 0.35);
}

function spawnSparks(x, y, strength) {
  for (let i = 0; i < 6 + strength * 14; i++) {
    const a = random() * Math.PI * 2;
    const v = 30 + random() * 130 * (0.4 + strength);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 24,
      r: 1.4 + random() * 2.6, life: 0.55 + random() * 0.4,
    });
  }
}

function update(dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 190 * dt;
    p.life -= dt * 1.5;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.screen !== 'play') return;

  if (state.phase === 'aim') updateAim();
  else if (state.phase === 'charge') {
    state.power = Math.min(1, state.power + dt / WEIGHT.chargeSeconds);
    state.displaySpeed = WEIGHT.minSpeed + state.power * (WEIGHT.maxSpeed - WEIGHT.minSpeed);
    updateAim();
  } else if (state.phase === 'aiThink') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0 && state.aiShot) {
      state.spin = state.aiShot.spin;
      state.displaySpeed = state.aiShot.speed;
      state.message = `Pine throws: ${state.aiShot.label}.`;
      deliver(1, state.aiShot.angle, state.aiShot.speed, state.aiShot.spin);
    }
  } else if (state.phase === 'slide') {
    const stone = state.activeStone;
    if (stone && stone.team === 0) {
      // Holding sweeps; wiggling the mouse sweeps harder. The broom is real work.
      const target = mouse.down ? Math.min(1, 0.55 + mouse.wiggle) : 0;
      state.sweeping += (target - state.sweeping) * Math.min(1, dt * 9);
    } else if (stone && state.aiShot) {
      const wantsSweep = stone.y > SHEET.houseY - 40 && speedOf(stone) > 60;
      const target = wantsSweep ? state.aiShot.sweep : 0;
      state.sweeping += (target - state.sweeping) * Math.min(1, dt * 5);
    }
    mouse.wiggle = Math.max(0, mouse.wiggle - dt * 2.4);
    let remaining = dt;
    while (remaining > 0) {
      const step = Math.min(STEP, remaining);
      const hits = stepStones(state.stones, stone, state.sweeping, step);
      for (const hit of hits) {
        audio.clack(hit.strength);
        spawnSparks(hit.x, hit.y, hit.strength);
      }
      remaining -= step;
    }
    if (stone && !stone.out) {
      audio.setSlide(speedOf(stone), state.sweeping);
      if (state.sweeping > 0.12) {
        const last = state.trail[state.trail.length - 1];
        const brushY = stone.y - STONE.radius - 16;
        if (!last || Math.hypot(stone.x - last.x, brushY - last.y) > 9) {
          state.trail.push({ x: stone.x, y: brushY });
          if (state.trail.length > 90) state.trail.shift();
        }
        state.swishTimer -= dt;
        if (state.swishTimer <= 0) {
          audio.swish(state.sweeping);
          state.swishTimer = 0.24;
        }
      }
    }
    if (!anyMoving(state.stones)) {
      state.settleTimer += dt;
      if (state.settleTimer > 0.55) {
        state.settleTimer = 0;
        finishDelivery();
      }
    } else state.settleTimer = 0;
  }
}

function buttons() {
  const list = [];
  const add = (id, label, x, y, w, h, active = false, size = 19) => list.push({ id, label, x, y, w, h, active, size });
  if (state.screen === 'menu') {
    const cx = STAGE.width / 2;
    END_CHOICES.forEach((ends, i) => add(`ends-${ends}`, `${ends} ENDS`, cx - 238 + i * 164, 292, 148, 52, state.endsTotal === ends));
    Object.entries(DIFFICULTY).forEach(([key, diff], i) =>
      add(`diff-${key}`, diff.label.toUpperCase(), cx - 268 + i * 184, 388, 168, 52, state.difficultyKey === key, 15));
    add('start', 'TAKE THE ICE', cx - 150, 478, 300, 62, true, 24);
    add('tutorial', 'HOW TO PLAY', cx - 120, 556, 240, 50);
  } else if (state.screen === 'tutorial') {
    const cx = STAGE.width / 2;
    add('tut-back', 'BACK', cx - 250, 548, 150, 52);
    add(state.tutorialStep >= 4 ? 'tut-done' : 'tut-next', state.tutorialStep >= 4 ? 'TO THE ICE' : 'NEXT', cx + 100, 548, 150, 52, true);
  } else if (state.screen === 'paused') {
    const cx = STAGE.width / 2;
    add('resume', 'RESUME', cx - 130, 330, 260, 56, true);
    add('restart', 'RESTART MATCH', cx - 130, 400, 260, 52);
    add('menu', 'CLUBHOUSE MENU', cx - 130, 466, 260, 52);
  } else if (state.screen === 'endSummary') {
    add('next-end', state.extraEnd || state.end >= state.endsTotal ? 'EXTRA END' : `END ${state.end + 1} — THROW`, STAGE.width / 2 - 160, 478, 320, 58, true, 21);
  } else if (state.screen === 'matchOver') {
    add('rematch', 'RUN IT BACK', STAGE.width / 2 - 260, 500, 240, 58, true, 21);
    add('menu', 'CLUBHOUSE MENU', STAGE.width / 2 + 20, 500, 240, 58, false, 19);
  }
  return list;
}

function pressButton(id) {
  audio.unlock();
  audio.click();
  if (id.startsWith('ends-')) state.endsTotal = Number(id.slice(5));
  else if (id.startsWith('diff-')) {
    state.difficultyKey = id.slice(5);
    state.difficultyLabel = DIFFICULTY[state.difficultyKey].label;
  } else if (id === 'start' || id === 'rematch' || id === 'restart') startMatch();
  else if (id === 'tutorial') {
    state.screen = 'tutorial';
    state.tutorialStep = 0;
  } else if (id === 'tut-next') state.tutorialStep = Math.min(4, state.tutorialStep + 1);
  else if (id === 'tut-back') {
    if (state.tutorialStep > 0) state.tutorialStep--;
    else state.screen = 'menu';
  } else if (id === 'tut-done') startMatch();
  else if (id === 'resume') state.screen = 'play';
  else if (id === 'menu') state.screen = 'menu';
  else if (id === 'next-end') nextEnd();
}

function hitButton(point) {
  return buttons().find((b) => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h);
}

canvas.addEventListener('pointermove', (event) => {
  const point = toStage(event);
  mouse.wiggle = Math.min(0.6, mouse.wiggle + Math.abs(point.x - mouse.x) / 260);
  mouse.x = point.x;
  mouse.y = point.y;
});
canvas.addEventListener('pointerdown', (event) => {
  audio.unlock();
  const point = toStage(event);
  mouse.x = point.x;
  mouse.y = point.y;
  const button = hitButton(point);
  if (button) {
    pressButton(button.id);
    return;
  }
  mouse.down = true;
  if (state.screen === 'play' && state.phase === 'aim' && state.currentTeam === 0) {
    state.phase = 'charge';
    state.power = 0;
  }
});
window.addEventListener('pointerup', () => {
  const wasDown = mouse.down;
  mouse.down = false;
  if (wasDown && state.screen === 'play' && state.phase === 'charge') {
    const speed = WEIGHT.minSpeed + state.power * (WEIGHT.maxSpeed - WEIGHT.minSpeed);
    state.displaySpeed = speed;
    state.message = `${weightName(speed)}.`;
    state.subMessage = 'Hold and wiggle to sweep — farther and straighter.';
    deliver(0, state.aimAngle + bell(random) * 0.0016, speed, state.spin);
  }
});

window.addEventListener('keydown', (event) => {
  audio.unlock();
  if (event.code === 'KeyA') state.spin = -1;
  else if (event.code === 'KeyD') state.spin = 1;
  else if (event.code === 'ArrowLeft') state.aimOffset = Math.max(-0.05, state.aimOffset - 0.0022);
  else if (event.code === 'ArrowRight') state.aimOffset = Math.min(0.05, state.aimOffset + 0.0022);
  else if (event.code === 'KeyM') {
    const muted = audio.toggleMute();
    state.subMessage = muted ? 'Sound off. The cabin goes quiet.' : 'Sound on.';
  } else if (event.code === 'KeyP' || event.code === 'Escape') {
    if (state.screen === 'play') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'play';
  } else if (event.code === 'KeyR') {
    if (state.screen === 'play' || state.screen === 'paused') startMatch();
  } else if (event.code === 'Space' || event.code === 'Enter') {
    if (state.screen === 'menu') startMatch();
    else if (state.screen === 'endSummary') nextEnd();
    else if (state.screen === 'matchOver') startMatch();
    else if (state.screen === 'play' && state.phase === 'aim' && !event.repeat) {
      mouse.down = true;
      state.phase = 'charge';
      state.power = 0;
    } else if (state.screen === 'play' && state.phase === 'slide') mouse.down = true;
  } else return;
  event.preventDefault();
});
window.addEventListener('keyup', (event) => {
  if (event.code === 'Space') {
    window.dispatchEvent(new window.PointerEvent('pointerup'));
  }
});

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#2c1a0e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(viewScale, 0, 0, viewScale, viewX, viewY);
  drawScene(ctx, state, { buttons: buttons(), mouse }, now / 1000);
  requestAnimationFrame(frame);
}

// Staged scenes for screenshots (?shot=cover|aim|takeout|score&seed=N): real stones rolled
// to rest by the real physics, frozen mid-delivery with the brush down. See shots.js.
const shot = params.get('shot');
if (shot) {
  stageShot(state, shot, random);
  updateAim();
  ctx.setTransform(viewScale, 0, 0, viewScale, viewX, viewY);
  drawScene(ctx, state, { buttons: [], mouse }, 2.4);
  drawScene(ctx, state, { buttons: [], mouse }, 2.4);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
