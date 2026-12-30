// Drawing only: match state in, pixels out. A warm cabin wall of pine boards frames the sheet,
// the scoreboard is a parchment poster card, and the ice is cream with painted rings — a
// vintage bonspiel programme come to life, seen from directly above the sheet.
import { FONT, PALETTE, SHEET, STAGE, STONE, TEAMS, WEIGHT } from './config.js';
import { distanceToButton, inHouse, scoreEnd } from './physics.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, colour, align = 'center', font = FONT.body, weight = 'bold') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

// Deterministic ice pebble: the same speckle every frame, no flicker, no allocation.
const PEBBLES = [];
{
  let seed = 1234567;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 900; i++) {
    PEBBLES.push({
      x: SHEET.left + rand() * (SHEET.right - SHEET.left),
      y: SHEET.top + rand() * (SHEET.bottom - SHEET.top),
      r: 0.8 + rand() * 1.7,
      light: rand() > 0.5,
    });
  }
}

function drawCabinWall(ctx, time) {
  ctx.fillStyle = PALETTE.cabin;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  for (let x = 0; x < STAGE.width; x += 64) {
    ctx.fillStyle = (x / 64) % 2 ? PALETTE.cabin : '#634026';
    ctx.fillRect(x, 0, 64, STAGE.height);
    ctx.fillStyle = PALETTE.plankLine;
    ctx.fillRect(x, 0, 3, STAGE.height);
    ctx.fillStyle = 'rgba(246,234,210,0.05)';
    ctx.fillRect(x + 8, 0, 2, STAGE.height);
  }
  // Hearth glow breathing in the corners, like lamplight on wood.
  const glow = 0.10 + Math.sin(time * 1.7) * 0.015;
  for (const [gx, gy] of [[60, 60], [1220, 60], [60, 660], [1220, 660]]) {
    const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, 340);
    grad.addColorStop(0, `rgba(255,176,84,${glow + 0.08})`);
    grad.addColorStop(1, 'rgba(255,176,84,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  }
}

function drawSheet(ctx) {
  // Wooden rink boards around the ice.
  ctx.fillStyle = PALETTE.cabinDark;
  roundRect(ctx, SHEET.left - 26, SHEET.top - 18, SHEET.right - SHEET.left + 52, SHEET.bottom - SHEET.top + 36, 18);
  ctx.fill();
  ctx.fillStyle = PALETTE.cabinLight;
  roundRect(ctx, SHEET.left - 18, SHEET.top - 11, SHEET.right - SHEET.left + 36, SHEET.bottom - SHEET.top + 22, 13);
  ctx.fill();
  // Ice.
  const ice = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  ice.addColorStop(0, PALETTE.ice);
  ice.addColorStop(0.55, '#e6efe4');
  ice.addColorStop(1, PALETTE.iceShade);
  ctx.fillStyle = ice;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 8);
  ctx.fill();
  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 8);
  ctx.clip();
  for (const p of PEBBLES) {
    ctx.fillStyle = p.light ? 'rgba(255,255,255,0.55)' : 'rgba(140,165,150,0.28)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // House rings: red twelve, white, blue four, white button ring, red button.
  const rings = [
    [SHEET.ring12, PALETTE.ringRed],
    [SHEET.ring8, '#fbf7ea'],
    [SHEET.ring4, PALETTE.ringBlue],
    [SHEET.button + 14, '#fbf7ea'],
    [SHEET.button, PALETTE.ringRed],
  ];
  for (const [r, colour] of rings) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(SHEET.centreX, SHEET.houseY, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(51,36,26,0.18)';
  ctx.lineWidth = 1.5;
  for (const [r] of rings) {
    ctx.beginPath();
    ctx.arc(SHEET.centreX, SHEET.houseY, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Painted lines: centre, tee, hog (red), back, and the hack footholds.
  ctx.strokeStyle = 'rgba(46,95,122,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(SHEET.centreX, SHEET.top);
  ctx.lineTo(SHEET.centreX, SHEET.bottom);
  ctx.moveTo(SHEET.left, SHEET.houseY);
  ctx.lineTo(SHEET.right, SHEET.houseY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(200,67,43,0.8)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(SHEET.left, SHEET.hogY);
  ctx.lineTo(SHEET.right, SHEET.hogY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(51,36,26,0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(SHEET.left, SHEET.backY);
  ctx.lineTo(SHEET.right, SHEET.backY);
  ctx.stroke();
  ctx.fillStyle = '#8a6a4a';
  for (const dx of [-26, 26]) {
    roundRect(ctx, SHEET.centreX + dx - 13, SHEET.hackY + 12, 26, 9, 4);
    ctx.fill();
  }
  text(ctx, 'HOG LINE', SHEET.right - 58, SHEET.hogY - 16, 13, 'rgba(147,48,30,0.75)', 'center', FONT.body);
  ctx.restore();
}

function drawStone(ctx, stone, time, isShot) {
  const team = TEAMS[stone.team];
  ctx.fillStyle = PALETTE.shadow;
  ctx.beginPath();
  ctx.ellipse(stone.x + 4, stone.y + 6, STONE.radius, STONE.radius * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  const granite = ctx.createRadialGradient(stone.x - 6, stone.y - 7, 3, stone.x, stone.y, STONE.radius);
  granite.addColorStop(0, '#cfd4d1');
  granite.addColorStop(0.7, '#9aa39e');
  granite.addColorStop(1, '#6f7a74');
  ctx.fillStyle = granite;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(51,36,26,0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Running band and the coloured handle plate that names the team at a glance.
  ctx.fillStyle = '#e8ece9';
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE.radius * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.colour;
  ctx.beginPath();
  ctx.arc(stone.x, stone.y, STONE.radius * 0.58, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(stone.x, stone.y);
  ctx.rotate(stone.angle);
  ctx.fillStyle = team.dark;
  roundRect(ctx, -11, -3.4, 22, 6.8, 3.4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  roundRect(ctx, -11, -3.4, 22, 2.4, 1.2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.arc(stone.x - 6, stone.y - 8, 3.2, 0, Math.PI * 2);
  ctx.fill();
  if (isShot) {
    const pulse = 3 + Math.sin(time * 4) * 1.6;
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE.radius + pulse + 3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBrushTrail(ctx, trail) {
  if (trail.length < 2) return;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass === 0 ? 'rgba(255,252,240,0.34)' : 'rgba(217,164,65,0.30)';
    ctx.lineWidth = pass === 0 ? 34 : 15;
    ctx.beginPath();
    ctx.moveTo(trail[0].x, trail[0].y);
    for (const point of trail) ctx.lineTo(point.x, point.y);
    ctx.stroke();
  }
  // Broom streaks inside the swept band.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (const offset of [-11, 0, 11]) {
    ctx.beginPath();
    trail.forEach((point, i) => {
      const x = point.x + offset;
      if (i === 0) ctx.moveTo(x, point.y);
      else ctx.lineTo(x, point.y);
    });
    ctx.stroke();
  }
}

function drawBrush(ctx, x, y, intensity, time) {
  const wiggle = Math.sin(time * 26) * (3 + intensity * 7);
  ctx.save();
  ctx.translate(x + wiggle, y);
  ctx.rotate(-0.5 + Math.sin(time * 26) * 0.14);
  ctx.strokeStyle = '#8a5a33';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(58, 74);
  ctx.stroke();
  ctx.fillStyle = PALETTE.brass;
  roundRect(ctx, -27, -9, 54, 17, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(51,36,26,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(246,234,210,0.9)';
  ctx.lineWidth = 2;
  for (let i = -24; i <= 24; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 7);
    ctx.lineTo(i + (i % 12 === 0 ? 3 : -3), 15);
    ctx.stroke();
  }
  ctx.restore();
}

function parchmentCard(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  roundRect(ctx, x + 5, y + 7, w, h, 14);
  ctx.fill();
  ctx.fillStyle = PALETTE.parchment;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(122,82,48,0.5)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 7, y + 7, w - 14, h - 14, 10);
  ctx.stroke();
}

function drawScoreboard(ctx, state) {
  const x = 34;
  const y = 34;
  const w = 322;
  parchmentCard(ctx, x, y, w, 652);
  text(ctx, 'EMBER & ICE', x + w / 2, y + 42, 31, PALETTE.ink, 'center', FONT.poster);
  text(ctx, 'C U R L I N G   C L U B', x + w / 2, y + 72, 15, PALETTE.emberDark);
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 34, y + 92);
  ctx.lineTo(x + w - 34, y + 92);
  ctx.stroke();

  const endLabel = state.extraEnd ? `EXTRA END` : `END ${state.end} OF ${state.endsTotal}`;
  ctx.fillStyle = PALETTE.cabinDark;
  roundRect(ctx, x + 62, y + 106, w - 124, 40, 20);
  ctx.fill();
  text(ctx, endLabel, x + w / 2, y + 127, 21, PALETTE.cream, 'center', FONT.poster);

  // Team rows with hammer badge: the hammer is the last stone of the end, and it matters.
  TEAMS.forEach((team, i) => {
    const rowY = y + 196 + i * 86;
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.arc(x + 52, rowY, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbf7ea';
    ctx.beginPath();
    ctx.arc(x + 52, rowY, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.dark;
    roundRect(ctx, x + 41, rowY - 3, 22, 6, 3);
    ctx.fill();
    text(ctx, team.name.toUpperCase(), x + 86, rowY - 13, 21, PALETTE.ink, 'left', FONT.poster);
    text(ctx, i === 0 ? 'your rink' : 'the visitors', x + 86, rowY + 13, 14, '#7a5c40', 'left', FONT.body, 'normal');
    text(ctx, String(state.scores[i]), x + w - 52, rowY, 52, PALETTE.ink, 'center', FONT.poster);
    if (state.hammer === i) {
      ctx.fillStyle = PALETTE.brass;
      roundRect(ctx, x + 80, rowY + 28, 172, 24, 12);
      ctx.fill();
      text(ctx, 'HAMMER — LAST STONE', x + 166, rowY + 41, 11.5, PALETTE.ink);
    }
  });

  // Per-end line score, the way a clubhouse board keeps it.
  const gridY = y + 386;
  text(ctx, 'END BY END', x + w / 2, gridY, 14, '#7a5c40');
  const cols = Math.max(state.endsTotal, state.endScores.length);
  const cellW = Math.min(34, (w - 92) / cols);
  const startX = x + w / 2 - (cellW * cols) / 2;
  for (let e = 0; e < cols; e++) {
    const cx = startX + e * cellW + cellW / 2;
    text(ctx, String(e + 1), cx, gridY + 24, 13, e + 1 === state.end && !state.extraEnd ? PALETTE.ember : '#7a5c40');
    for (let t = 0; t < 2; t++) {
      const value = state.endScores[e] ? state.endScores[e][t] : null;
      ctx.fillStyle = t === 0 ? 'rgba(200,67,43,0.13)' : 'rgba(31,111,107,0.13)';
      roundRect(ctx, cx - cellW / 2 + 2, gridY + 38 + t * 30, cellW - 4, 26, 5);
      ctx.fill();
      if (value !== null) text(ctx, String(value), cx, gridY + 52 + t * 30, 16, PALETTE.ink);
    }
  }

  // Stones still to throw this end.
  const pipY = gridY + 128;
  text(ctx, 'STONES LEFT THIS END', x + w / 2, pipY, 13, '#7a5c40');
  TEAMS.forEach((team, t) => {
    const left = state.stonesLeft[t];
    for (let i = 0; i < STONE.stonesPerEnd; i++) {
      const px = x + 62 + i * 26;
      const py = pipY + 28 + t * 30;
      ctx.fillStyle = i < left ? team.colour : 'rgba(122,92,64,0.22)';
      ctx.beginPath();
      ctx.arc(px, py, 9, 0, Math.PI * 2);
      ctx.fill();
      if (i < left) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(px - 3, py - 3, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    text(ctx, team.short, x + 36, pipY + 28 + t * 30, 13, team.dark, 'center');
  });
}

export function weightName(speed) {
  if (speed < WEIGHT.guardSpeed - 12) return 'Guard weight';
  if (speed < WEIGHT.drawSpeed + 26) return 'Draw weight';
  if (speed < WEIGHT.takeoutSpeed - 55) return 'Firm — hit and stay';
  if (speed < WEIGHT.takeoutSpeed + 55) return 'Takeout weight';
  return 'Peel weight — clearing house';
}

function drawCallCard(ctx, state, ui) {
  const x = 924;
  const y = 34;
  const w = 322;
  parchmentCard(ctx, x, y, w, 652);
  text(ctx, 'THE CALL', x + w / 2, y + 40, 24, PALETTE.ink, 'center', FONT.poster);
  const count = scoreEnd(state.stones);
  const countLine = count.team === -1
    ? 'House empty'
    : `${TEAMS[count.team].name} counts ${count.points}`;
  ctx.fillStyle = count.team === -1 ? '#7a5c40' : TEAMS[count.team].colour;
  roundRect(ctx, x + 52, y + 60, w - 104, 36, 18);
  ctx.fill();
  text(ctx, countLine.toUpperCase(), x + w / 2, y + 79, 17, '#fff8ea');

  wrapText(ctx, state.message, x + w / 2, y + 128, w - 52, 21, PALETTE.ink, FONT.poster);
  wrapText(ctx, state.subMessage, x + w / 2, y + 186, w - 56, 15.5, '#6b4e33', FONT.body, 'normal');

  // Weight meter with the sport's own landmarks marked on it.
  const meterX = x + 42;
  const meterY = y + 268;
  const meterW = w - 84;
  text(ctx, 'WEIGHT', x + w / 2, meterY - 24, 14, '#7a5c40');
  ctx.fillStyle = 'rgba(122,92,64,0.22)';
  roundRect(ctx, meterX, meterY, meterW, 26, 13);
  ctx.fill();
  const frac = (state.displaySpeed - WEIGHT.minSpeed) / (WEIGHT.maxSpeed - WEIGHT.minSpeed);
  const grad = ctx.createLinearGradient(meterX, 0, meterX + meterW, 0);
  grad.addColorStop(0, PALETTE.teal);
  grad.addColorStop(0.55, PALETTE.brass);
  grad.addColorStop(1, PALETTE.ember);
  ctx.fillStyle = grad;
  if (frac > 0.01) {
    roundRect(ctx, meterX, meterY, Math.max(26, meterW * Math.min(1, frac)), 26, 13);
    ctx.fill();
  }
  for (const [speed, label] of [[WEIGHT.guardSpeed, 'GUARD'], [WEIGHT.drawSpeed, 'DRAW'], [WEIGHT.takeoutSpeed, 'TAKEOUT']]) {
    const mx = meterX + meterW * ((speed - WEIGHT.minSpeed) / (WEIGHT.maxSpeed - WEIGHT.minSpeed));
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(mx - 1, meterY - 5, 2, 36);
    text(ctx, label, mx + (label === 'GUARD' ? -14 : label === 'DRAW' ? 16 : 0), meterY + 48, 11.5, '#7a5c40');
  }
  text(ctx, state.displaySpeed > WEIGHT.minSpeed + 2 ? weightName(state.displaySpeed) : 'Hold mouse / Space to charge', x + w / 2, meterY + 76, 16, PALETTE.emberDark, 'center', FONT.poster);

  // Turn (curl) selector readout.
  const turnY = meterY + 128;
  text(ctx, 'HANDLE TURN — CURL', x + w / 2, turnY - 26, 13, '#7a5c40');
  const options = [
    [-1, 'A · OUT-TURN', 'curls left'],
    [1, 'D · IN-TURN', 'curls right'],
  ];
  options.forEach(([spin, label, sub], i) => {
    const bx = x + 34 + i * 134;
    const active = state.spin === spin;
    ctx.fillStyle = active ? PALETTE.cabinDark : 'rgba(122,92,64,0.16)';
    roundRect(ctx, bx, turnY - 8, 124, 52, 10);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = PALETTE.brass;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    text(ctx, label, bx + 62, turnY + 8, 14, active ? PALETTE.cream : PALETTE.ink);
    text(ctx, sub, bx + 62, turnY + 28, 12, active ? PALETTE.brass : '#7a5c40', 'center', FONT.body, 'normal');
  });

  // Sweeping gauge: proof the broom is doing work, not decoration.
  const sweepY = turnY + 86;
  text(ctx, 'SWEEPING', x + w / 2, sweepY - 20, 13, '#7a5c40');
  ctx.fillStyle = 'rgba(122,92,64,0.22)';
  roundRect(ctx, meterX, sweepY, meterW, 18, 9);
  ctx.fill();
  if (state.sweeping > 0.02) {
    ctx.fillStyle = PALETTE.brass;
    roundRect(ctx, meterX, sweepY, Math.max(18, meterW * state.sweeping), 18, 9);
    ctx.fill();
  }
  text(ctx, state.sweeping > 0.02 ? 'Ice warming — stone runs farther, straighter' : 'Hold + wiggle mouse while it slides', x + w / 2, sweepY + 36, 12.5, '#6b4e33', 'center', FONT.body, 'normal');

  const help = [
    'Mouse — aim the broom',
    'Hold & release — weight',
    'A / D — turn · ← → — fine aim',
    'Hold + wiggle — sweep',
    'P pause · R restart · M mute',
  ];
  help.forEach((line, i) => text(ctx, line, x + w / 2, y + 596 + i * 19 - 38, 13, '#7a5c40', 'center', FONT.body, 'normal'));
  void ui;
}

function wrapText(ctx, value, cx, y, maxWidth, size, colour, font, weight = 'bold') {
  if (!value) return;
  ctx.font = `${weight} ${size}px ${font}`;
  const words = value.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  lines.slice(0, 3).forEach((l, i) => text(ctx, l, cx, y + i * (size + 5), size, colour, 'center', font, weight));
}

function drawAimGuide(ctx, state) {
  if (!state.aimPath || state.aimPath.length < 2) return;
  state.aimPath.forEach((point, i) => {
    if (i % 2) return;
    ctx.fillStyle = 'rgba(255,248,234,0.9)';
    ctx.beginPath();
    ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(147,48,30,0.95)';
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });
  const end = state.aimPath[state.aimPath.length - 1];
  ctx.strokeStyle = PALETTE.ember;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(end.x, end.y, STONE.radius + 3, 0, Math.PI * 2);
  ctx.stroke();
  // The skip's broom planted where you are aiming.
  drawBrush(ctx, state.aimPoint.x, state.aimPoint.y, 0, 0);
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.fillStyle = `rgba(255,244,214,${Math.max(0, p.life)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawButton(ctx, button, mouse) {
  const hover = mouse.x >= button.x && mouse.x <= button.x + button.w && mouse.y >= button.y && mouse.y <= button.y + button.h;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  roundRect(ctx, button.x + 3, button.y + 5, button.w, button.h, 12);
  ctx.fill();
  ctx.fillStyle = button.active ? PALETTE.ember : hover ? PALETTE.cabinLight : PALETTE.cabinDark;
  roundRect(ctx, button.x, button.y, button.w, button.h, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass;
  ctx.lineWidth = button.active ? 3 : 2;
  ctx.stroke();
  text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2, button.size || 19, PALETTE.cream, 'center', FONT.poster);
}

function overlayPanel(ctx, w, h) {
  ctx.fillStyle = 'rgba(38,22,12,0.55)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  const x = (STAGE.width - w) / 2;
  const y = (STAGE.height - h) / 2;
  parchmentCard(ctx, x, y, w, h);
  return { x, y };
}

export function drawScene(ctx, state, ui, time) {
  drawCabinWall(ctx, time);
  drawSheet(ctx);
  drawBrushTrail(ctx, state.trail);
  if (state.phase === 'aim' || state.phase === 'charge') drawAimGuide(ctx, state);
  const count = scoreEnd(state.stones);
  const shotId = count.counting[0] ? count.counting[0].id : -1;
  const sorted = [...state.stones].filter((s) => !s.out).sort((a, b) => a.y - b.y);
  for (const stone of sorted) drawStone(ctx, stone, time, stone.id === shotId && inHouse(stone));
  if (state.activeStone && !state.activeStone.out && state.phase === 'slide') {
    drawStone(ctx, state.activeStone, time, false);
    if (state.sweeping > 0.02 || state.brushShown) {
      drawBrush(ctx, state.activeStone.x, state.activeStone.y - STONE.radius - 16, state.sweeping, time);
    }
    if (state.sweeping > 0.35) {
      text(ctx, 'SWEEP!', state.activeStone.x + 104, state.activeStone.y - 40, 24, PALETTE.emberDark, 'center', FONT.poster);
    }
  }
  drawParticles(ctx, state.particles);
  drawScoreboard(ctx, state);
  drawCallCard(ctx, state, ui);
  if (state.screen === 'menu') drawMenu(ctx, state);
  else if (state.screen === 'tutorial') drawTutorial(ctx, state);
  else if (state.screen === 'paused') drawPaused(ctx);
  else if (state.screen === 'endSummary') drawEndSummary(ctx, state);
  else if (state.screen === 'matchOver') drawMatchOver(ctx, state);
  for (const button of ui.buttons) drawButton(ctx, button, ui.mouse);
  void distanceToButton;
}

function drawMenu(ctx, state) {
  const { x, y } = overlayPanel(ctx, 680, 560);
  text(ctx, 'EMBER & ICE', x + 340, y + 74, 58, PALETTE.ink, 'center', FONT.poster);
  text(ctx, 'C U R L I N G   C L U B', x + 340, y + 118, 20, PALETTE.emberDark);
  text(ctx, 'A warm cabin, cold granite, and the hammer in the last end.', x + 340, y + 152, 16.5, '#6b4e33', 'center', FONT.body, 'normal');
  text(ctx, 'MATCH LENGTH', x + 340, y + 196, 14, '#7a5c40');
  text(ctx, 'OPPOSITION', x + 340, y + 292, 14, '#7a5c40');
  text(ctx, `You throw Ember red. ${state.difficultyLabel} Pine throws teal.`, x + 340, y + 378, 15, '#6b4e33', 'center', FONT.body, 'normal');
}

const TUTORIAL = [
  ['1 · Aim with the broom', 'Move the mouse to plant the skip\u2019s broom. The dotted line is where your stone will travel, curl and all. Arrow keys nudge the aim a hair at a time.'],
  ['2 · Put a turn on it', 'Press A for an out-turn (curls left) or D for an in-turn (curls right). The bend grows as the stone slows — real curl happens late.'],
  ['3 · Throw your weight', 'Hold the mouse or Space to charge, release to deliver. Guard weight stops short, draw weight reaches the button, takeout weight clears their stone out.'],
  ['4 · Sweep!', 'While your stone slides, hold and wiggle the mouse. Sweeping warms the ice: the stone runs farther and holds a straighter line. It can save a light draw — or ruin a heavy one.'],
  ['5 · Count the end', 'Eight stones each, alternating. Only the team closest to the button scores, one point per stone inside their best. Score and you give up the hammer; blank the end and you keep it.'],
];

function drawTutorial(ctx, state) {
  const { x, y } = overlayPanel(ctx, 700, 470);
  const [title, body] = TUTORIAL[Math.min(state.tutorialStep, TUTORIAL.length - 1)];
  text(ctx, 'HOW TO PLAY', x + 350, y + 56, 20, PALETTE.emberDark);
  text(ctx, title, x + 350, y + 116, 36, PALETTE.ink, 'center', FONT.poster);
  wrapText(ctx, body, x + 350, y + 190, 560, 19, '#4c3623', FONT.body, 'normal');
  for (let i = 0; i < TUTORIAL.length; i++) {
    ctx.fillStyle = i === state.tutorialStep ? PALETTE.ember : 'rgba(122,92,64,0.35)';
    ctx.beginPath();
    ctx.arc(x + 350 + (i - 2) * 26, y + 356, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPaused(ctx) {
  const { x, y } = overlayPanel(ctx, 460, 380);
  text(ctx, 'PAUSED', x + 230, y + 70, 44, PALETTE.ink, 'center', FONT.poster);
  text(ctx, 'The kettle is on. The ice will keep.', x + 230, y + 116, 16, '#6b4e33', 'center', FONT.body, 'normal');
}

function drawEndSummary(ctx, state) {
  const { x, y } = overlayPanel(ctx, 560, 400);
  const summary = state.lastEnd;
  text(ctx, summary.title, x + 280, y + 66, 40, PALETTE.ink, 'center', FONT.poster);
  wrapText(ctx, summary.detail, x + 280, y + 126, 460, 18, '#4c3623', FONT.body, 'normal');
  text(ctx, `Ember ${state.scores[0]}  —  ${state.scores[1]} Pine`, x + 280, y + 196, 34, PALETTE.ink, 'center', FONT.poster);
  text(ctx, summary.hammerLine, x + 280, y + 240, 16, PALETTE.emberDark);
}

function drawMatchOver(ctx, state) {
  const { x, y } = overlayPanel(ctx, 620, 440);
  const won = state.scores[0] > state.scores[1];
  text(ctx, won ? 'THE CLUB TROPHY IS YOURS' : 'PINE TAKES THE TROPHY', x + 310, y + 78, 38, PALETTE.ink, 'center', FONT.poster);
  text(ctx, `Ember ${state.scores[0]}  —  ${state.scores[1]} Pine`, x + 310, y + 150, 46, PALETTE.ink, 'center', FONT.poster);
  wrapText(ctx, won
    ? 'Hammer handled, guards respected, and the last stone exactly where the skip asked for it. Good curling.'
    : 'A proper bonspiel scrap. Shake hands, sweep the sheet, and run it back — the hammer is yours next match.',
  x + 310, y + 214, 480, 17, '#4c3623', FONT.body, 'normal');
}
