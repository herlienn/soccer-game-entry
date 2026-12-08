// Sunset Strikers — the players: movement, stamina, tackles, and the AI
// that presses, supports and guards the goal. One file owns every body
// on the pitch so the ball and the tactics can never drift apart.

import { AI, BALL, PITCH, PLAYER, TEAMS } from './config.js';
import { goalMouthTop, goalMouthBottom } from './pitch.js';

let nextNumber = 1;

export class Player {
  constructor(team, role, homeX, homeY) {
    this.team = team; // 'home' | 'away'
    this.role = role; // 'gk' | 'df' | 'fw'
    this.number = nextNumber++;
    this.homeX = homeX;
    this.homeY = homeY;
    this.x = homeX;
    this.y = homeY;
    this.vx = 0;
    this.vy = 0;
    this.facing = team === 'home' ? 0 : Math.PI;
    this.stamina = PLAYER.staminaMax;
    this.tackleAt = -99;
    this.target = null; // {x, y} the AI steers toward
    this.speed = 0;
  }

  get kit() {
    return TEAMS[this.team].kit;
  }

  get radius() {
    return PLAYER.radius;
  }

  get tired() {
    return this.stamina < PLAYER.tiredBelow;
  }

  topSpeed() {
    if (this.tired) return PLAYER.tiredSpeed;
    return PLAYER.walkSpeed;
  }

  // Steer toward a point, accelerating like a body, not teleporting.
  steerTo(tx, ty, dt, maxSpeed) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 3) {
      this.vx *= Math.exp(-6 * dt);
      this.vy *= Math.exp(-6 * dt);
      return;
    }
    const want = Math.min(maxSpeed, dist * 4);
    const ax = (dx / dist) * want - this.vx;
    const ay = (dy / dist) * want - this.vy;
    const acc = Math.min(PLAYER.accel * dt, Math.hypot(ax, ay));
    const alen = Math.hypot(ax, ay) || 1;
    this.vx += (ax / alen) * acc;
    this.vy += (ay / alen) * acc;
    this.facing = Math.atan2(this.vy, this.vx);
  }

  integrate(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.x = Math.max(PLAYER.radius, Math.min(PITCH.width - PLAYER.radius, this.x));
    this.y = Math.max(PLAYER.radius, Math.min(PITCH.height - PLAYER.radius, this.y));
    this.speed = Math.hypot(this.vx, this.vy);
    // Goalkeepers may step a little past the line into the mouth, and
    // come out as far as the edge of the penalty area.
    if (this.role === 'gk') {
      const minX = this.team === 'home' ? -PITCH.goalDepth + 6 : PITCH.width - 160;
      const maxX = this.team === 'home' ? 160 : PITCH.width + PITCH.goalDepth - 6;
      this.x = Math.max(minX, Math.min(maxX, this.x));
    }
  }

  drainStamina(dt, sprinting) {
    if (sprinting) {
      this.stamina = Math.max(0, this.stamina - PLAYER.sprintDrain * dt);
    } else {
      this.stamina = Math.min(PLAYER.staminaMax, this.stamina + PLAYER.staminaRegen * dt);
    }
  }

  draw(ctx, toScreen, controlled) {
    const p = toScreen(this.x, this.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + this.radius * 0.75, this.radius * 0.9, this.radius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Controlled player: a bright ring and a name tag.
    if (controlled) {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, this.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('YOU', p.x, p.y - this.radius - 12);
    }

    // Shirt.
    ctx.fillStyle = this.kit;
    ctx.beginPath();
    ctx.arc(p.x, p.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Facing tick: where the player is looking.
    ctx.strokeStyle = TEAMS[this.team].kitTrim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(this.facing) * (this.radius + 4), p.y + Math.sin(this.facing) * (this.radius + 4));
    ctx.stroke();
    // Number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.number), p.x, p.y + 0.5);
    ctx.textBaseline = 'alphabetic';

    // Tired legs: a small warning under the player.
    if (this.tired && this.role !== 'gk') {
      ctx.fillStyle = '#ffb703';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText('~', p.x, p.y + this.radius + 11);
    }
  }
}

// Formation slots, in pitch coordinates, for a 1-2-2 shape.
function formation(team) {
  const dir = TEAMS[team].attackDir;
  const cx = PITCH.width / 2;
  const cy = PITCH.height / 2;
  const gkX = team === 'home' ? 26 : PITCH.width - 26;
  const dfX = cx - 190 * dir;
  const fwX = cx + 120 * dir;
  return [
    { role: 'gk', x: gkX, y: cy },
    { role: 'df', x: dfX, y: cy - 105 },
    { role: 'df', x: dfX, y: cy + 105 },
    { role: 'fw', x: fwX, y: cy - 80 },
    { role: 'fw', x: fwX, y: cy + 80 },
  ];
}

export function createSquads() {
  nextNumber = 1;
  const squads = { home: [], away: [] };
  for (const team of ['home', 'away']) {
    for (const slot of formation(team)) {
      squads[team].push(new Player(team, slot.role, slot.x, slot.y));
    }
  }
  return squads;
}

export function lineUp(squads, kickoffTeam) {
  for (const team of ['home', 'away']) {
    for (const p of squads[team]) {
      p.x = p.homeX;
      p.y = p.homeY;
      p.vx = 0;
      p.vy = 0;
      p.stamina = PLAYER.staminaMax;
      p.tackleAt = -99;
      p.target = null;
    }
  }
  // The kickoff taker stands on the ball.
  const taker = squads[kickoffTeam].find((p) => p.role === 'fw');
  taker.x = PITCH.width / 2 - TEAMS[kickoffTeam].attackDir * 24;
  taker.y = PITCH.height / 2;
  taker.facing = TEAMS[kickoffTeam].attackDir > 0 ? 0 : Math.PI;
  return taker;
}

export function nearestPlayer(squads, team, x, y, exclude) {
  let best = null;
  let bestDist = Infinity;
  for (const p of squads[team]) {
    if (exclude && p === exclude) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

// --- AI: one decision per player, every frame, from the ball's position. ---

function goalkeeperSpot(team, ball) {
  const top = goalMouthTop();
  const bottom = goalMouthBottom();
  const lineX = team === 'home' ? AI.gkLine : PITCH.width - AI.gkLine;
  const goalX = team === 'home' ? 0 : PITCH.width;
  const t = Math.max(0, Math.min(1, (ball.y - top) / (bottom - top)));
  const y = top + (bottom - top) * t;
  // Step out toward the ball when it is close and loose.
  const distToBall = Math.hypot(ball.x - goalX, ball.y - (top + bottom) / 2);
  const rush = ball.carrier === null && distToBall < AI.gkRush ? 26 : 0;
  const x = lineX + (team === 'home' ? rush : -rush);
  return { x, y };
}

function aiTarget(player, squads, ball, controlled, now) {
  const team = player.team;
  const foe = team === 'home' ? 'away' : 'home';
  const attackDir = TEAMS[team].attackDir;
  const hasBall = ball.carrier !== null && ball.carrier.team === team;
  const ballX = ball.x;
  const ballY = ball.y;

  if (player.role === 'gk') return goalkeeperSpot(team, ball);

  if (player === controlled) return null; // the human drives this one

  if (hasBall) {
    // Support: push up the pitch, stay open, one runner ahead of the ball.
    const ahead = ballX + attackDir * AI.supportOffset;
    const lane = player.role === 'fw' ? ballY + (player.homeY > PITCH.height / 2 ? 60 : -60) : ballY;
    const x = Math.max(40, Math.min(PITCH.width - 40, ahead + (player.homeX - PITCH.width / 2) * 0.35));
    const y = Math.max(50, Math.min(PITCH.height - 50, lane * 0.6 + player.homeY * 0.4));
    return { x, y };
  }

  // Defending: the two nearest outfielders press, the rest cover goal-side.
  const distToBall = Math.hypot(player.x - ballX, player.y - ballY);
  const pressers = squads[team]
    .filter((p) => p.role !== 'gk' && p !== controlled)
    .sort((a, b) => Math.hypot(a.x - ballX, a.y - ballY) - Math.hypot(b.x - ballX, b.y - ballY))
    .slice(0, 2);
  if (pressers.includes(player) && distToBall < AI.pressRadius) {
    return { x: ballX, y: ballY };
  }
  // Cover: hold a goal-side line between the ball and our goal.
  const goalX = team === 'home' ? 0 : PITCH.width;
  const t = 0.45;
  const x = ballX + (goalX - ballX) * t * 0.6 + (player.homeX - PITCH.width / 2) * 0.25;
  const y = Math.max(40, Math.min(PITCH.height - 40, ballY * 0.7 + player.homeY * 0.3));
  return { x, y };
}

export function updateSquads(squads, ball, controlled, input, dt, now) {
  for (const team of ['home', 'away']) {
    for (const p of squads[team]) {
      if (p === controlled) continue;
      const target = aiTarget(p, squads, ball, controlled, now);
      if (target) p.steerTo(target.x, target.y, dt, p.topSpeed());
      p.drainStamina(dt, false);
      p.integrate(dt);
    }
  }
}

// --- Tackles and takeaways: the press that wins the ball back. ---

export function tryTackles(squads, ball, now) {
  if (!ball.carrier) return null;
  if (now < ball.protectUntil) return null; // no instant steal off a kickoff
  const carrier = ball.carrier;
  const foeTeam = carrier.team === 'home' ? 'away' : 'home';
  for (const p of squads[foeTeam]) {
    if (now - p.tackleAt < PLAYER.tackleCooldown) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < PLAYER.tackleRadius && ball.z < 12) {
      p.tackleAt = now;
      // The tackler wins it cleanly and the ball is loose at his feet.
      ball.carrier = null;
      ball.lastTouch = foeTeam;
      ball.x = p.x + Math.cos(p.facing) * 10;
      ball.y = p.y + Math.sin(p.facing) * 10;
      ball.vx = Math.cos(p.facing) * 120;
      ball.vy = Math.sin(p.facing) * 120;
      return p;
    }
  }
  return null;
}

// A loose ball near a player is trapped: the nearest player takes it.
// The pass's intended receiver may trap it while it is still travelling;
// anyone else, including a goalkeeper facing a shot, must wait for it
// to slow down.
export function tryTrap(squads, ball) {
  if (ball.carrier || ball.speed > 380 || ball.z > 14) return null;
  let best = null;
  let bestDist = Infinity;
  for (const team of ['home', 'away']) {
    for (const p of squads[team]) {
      const limit = p === ball.receiver ? 380 : 260;
      if (ball.speed > limit) continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < PLAYER.controlRadius && d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
  }
  if (best) {
    ball.carrier = best;
    ball.receiver = null;
    ball.lastTouch = best.team;
    best.facing = Math.atan2(ball.vy || 0, ball.vx || 1);
    return best;
  }
  return null;
}
