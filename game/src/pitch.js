// Sunset Strikers — the pitch itself: grass stripes, marked areas, goals.
// Drawn once per frame from the same numbers the physics uses, so what
// the eye sees and what the ball bounces off can never disagree.

import { PITCH } from './config.js';

const STRIPE_A = '#3f9e4d';
const STRIPE_B = '#379146';
const LINE = 'rgba(255,255,255,0.92)';
const NET = 'rgba(255,255,255,0.85)';

export function pitchToScreen(x, y) {
  return { x: PITCH.originX + x, y: PITCH.originY + y };
}

export function screenToPitch(sx, sy) {
  return { x: sx - PITCH.originX, y: sy - PITCH.originY };
}

export function goalMouthTop() {
  return (PITCH.height - PITCH.goalMouth) / 2;
}

export function goalMouthBottom() {
  return (PITCH.height + PITCH.goalMouth) / 2;
}

export function drawPitch(ctx) {
  const ox = PITCH.originX;
  const oy = PITCH.originY;
  const w = PITCH.width;
  const h = PITCH.height;

  // Grass: alternating mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? STRIPE_A : STRIPE_B;
    ctx.fillRect(ox + (w / stripes) * i, oy, w / stripes + 1, h);
  }

  // Surround: darker green apron around the pitch.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(ox - 1, oy - 1, w + 2, h + 2);

  ctx.strokeStyle = LINE;
  ctx.lineWidth = PITCH.lineWidth;
  ctx.fillStyle = LINE;

  // Boundary.
  ctx.strokeRect(ox, oy, w, h);

  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(ox + w / 2, oy);
  ctx.lineTo(ox + w / 2, oy + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ox + w / 2, oy + h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ox + w / 2, oy + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? ox : ox + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, oy + h / 2 - 78, 132 * dir, 156);
    ctx.strokeRect(x0, oy + h / 2 - 42, 58 * dir, 84);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(x0 + 92 * dir, oy + h / 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [oy, oy + h]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawGoals(ctx);
}

function drawGoals(ctx) {
  const ox = PITCH.originX;
  const oy = PITCH.originY;
  const top = oy + goalMouthTop();
  const bottom = oy + goalMouthBottom();
  const d = PITCH.goalDepth;

  for (const side of [0, 1]) {
    const gx = side === 0 ? ox : ox + PITCH.width;
    const out = side === 0 ? -d : d;
    // Net: white mesh on a dark frame.
    ctx.fillStyle = 'rgba(10,20,14,0.55)';
    ctx.fillRect(Math.min(gx, gx + out), top, d, bottom - top);
    ctx.strokeStyle = NET;
    ctx.lineWidth = 1;
    for (let x = Math.min(gx, gx + out); x <= Math.max(gx, gx + out); x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
    }
    for (let y = top; y <= bottom; y += 8) {
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, gx + out), y);
      ctx.lineTo(Math.max(gx, gx + out), y);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx + out, top);
    ctx.lineTo(gx + out, bottom);
    ctx.lineTo(gx, bottom);
    ctx.stroke();
  }
  ctx.lineWidth = PITCH.lineWidth;
}
