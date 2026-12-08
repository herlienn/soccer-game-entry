// Sunset Strikers — the match itself: the state machine, the loop, and
// every human action (move, pass, shoot, switch). This file wires the
// modules together and owns nothing the other files already own.

import { AI, BALL, CANVAS, GOAL_PAUSE, KICKOFF_PAUSE, MATCH_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';
import { SoccerBall } from './ball.js';
import { Crowd } from './crowd.js';
import { SoundBank } from './audio.js';
import { InputTracker } from './input.js';
import { createSquads, lineUp, nearestPlayer, tryTackles, tryTrap, updateSquads } from './players.js';
import { drawPitch, pitchToScreen, screenToPitch, goalMouthTop, goalMouthBottom } from './pitch.js';
import { drawBanner, drawFullTime, drawHints, drawScoreboard, drawStaminaBar, drawTitle } from './hud.js';
import { applyShot, freshStats, readShotParams } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS.width;
canvas.height = CANVAS.height;

const input = new InputTracker(canvas);
const sounds = new SoundBank();
const { shot, seed } = readShotParams();

const state = {
  phase: 'title', // title | kickoff | play | goal | fulltime
  clock: 0,
  score: { home: 0, away: 0 },
  stats: freshStats(),
  ball: new SoccerBall(),
  squads: createSquads(),
  crowd: new Crowd(seed),
  controlled: null,
  kickoffTeam: 'home',
  kickoffTimer: 0,
  goalTimer: 0,
  banner: null,
  titleTime: 0,
  nearMiss: false,
  aiShotAt: -99, // game-time of the last AI shot, so it shoots once, not every frame
  frozen: false, // a staged screenshot holds its frame; real visits never set this
  now: 0,
};
state.controlled = state.squads.home[3];
window.__soccer = state; // live state for play-testing and verification
window.__sounds = sounds; // live sound bank, so a test can read its state

function startMatch() {
  sounds.unlock();
  state.score = { home: 0, away: 0 };
  state.stats = freshStats();
  state.clock = 0;
  state.kickoffTeam = 'home';
  beginKickoff('home');
  sounds.whistle(1);
}

function beginKickoff(team) {
  const taker = lineUp(state.squads, team);
  state.ball.reset(PITCH.width / 2, PITCH.height / 2);
  state.ball.carrier = taker;
  state.ball.lastTouch = team;
  state.ball.protectUntil = state.now + 1.2; // a fair second to play out
  state.controlled = taker;
  state.phase = 'kickoff';
  state.kickoffTimer = KICKOFF_PAUSE;
  state.banner = { text: 'KICK OFF', sub: `${TEAMS[team].name} to start`, color: '#ffffff', t: 0 };
}

function onGoal(scoringTeam) {
  state.score[scoringTeam] += 1;
  state.phase = 'goal';
  state.goalTimer = GOAL_PAUSE;
  state.banner = {
    text: 'GOAL!',
    sub: `${TEAMS[scoringTeam].name} score — ${state.score.home} : ${state.score.away}`,
    color: '#ffd23f',
    t: 0,
  };
  state.crowd.cheer(1);
  sounds.cheer();
  sounds.whistle(1);
  state.kickoffTeam = scoringTeam === 'home' ? 'away' : 'home';
}

function restartAfterGoal() {
  beginKickoff(state.kickoffTeam);
}

function onFullTime() {
  state.phase = 'fulltime';
  state.banner = null;
  state.ball.carrier = null;
  sounds.whistle(3);
}

// --- Restarts: throw-in, corner, goal kick. ---

function restartThrowIn(ball, outAtTop) {
  const x = Math.max(10, Math.min(PITCH.width - 10, ball.x));
  const y = outAtTop ? 6 : PITCH.height - 6;
  const takerTeam = ball.lastTouch === 'home' ? 'away' : 'home';
  const taker = nearestPlayer(state.squads, takerTeam, x, y);
  taker.x = x;
  taker.y = y + (outAtTop ? 14 : -14);
  ball.reset(x, y + (outAtTop ? 14 : -14));
  ball.carrier = taker;
  ball.lastTouch = takerTeam;
  if (takerTeam === 'home') state.controlled = taker;
}

function restartCorner(ball, attackingTeam) {
  const rightSide = ball.x > PITCH.width / 2;
  const x = rightSide ? PITCH.width - 8 : 8;
  const y = ball.y < PITCH.height / 2 ? 8 : PITCH.height - 8;
  const taker = nearestPlayer(state.squads, attackingTeam, x, y, null);
  const forward = state.squads[attackingTeam].find((p) => p.role === 'fw');
  const kicker = forward || taker;
  kicker.x = x + (rightSide ? -26 : 26);
  kicker.y = y + (y < PITCH.height / 2 ? 26 : -26);
  ball.reset(x, y);
  ball.carrier = kicker;
  ball.lastTouch = attackingTeam;
  if (attackingTeam === 'home') state.controlled = kicker;
}

function restartGoalKick(defendingTeam) {
  const keeper = state.squads[defendingTeam].find((p) => p.role === 'gk');
  keeper.x = defendingTeam === 'home' ? 40 : PITCH.width - 40;
  keeper.y = PITCH.height / 2;
  state.ball.reset(keeper.x + (defendingTeam === 'home' ? 26 : -26), PITCH.height / 2);
  state.ball.carrier = keeper;
  state.ball.lastTouch = defendingTeam;
  if (defendingTeam === 'home') state.controlled = keeper;
}

// --- Human actions. ---

function bestPassTarget(carrier, aimAngle) {
  const mates = state.squads[carrier.team].filter((p) => p !== carrier && p.role !== 'gk');
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 520) continue;
    const ang = Math.atan2(dy, dx);
    let diff = Math.abs(ang - aimAngle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    // Prefer the teammate most in the aim direction, and further upfield.
    const score = Math.cos(diff) * 2 - dist / 520 + (mate.x - carrier.x) * TEAMS[carrier.team].attackDir * 0.001;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function doPass(carrier) {
  const mouse = input.mouse;
  let aimAngle = carrier.facing;
  if (mouse.inside) {
    const p = screenToPitch(mouse.x, mouse.y);
    if (p.x >= 0 && p.x <= PITCH.width && p.y >= 0 && p.y <= PITCH.height) {
      aimAngle = Math.atan2(p.y - carrier.y, p.x - carrier.x);
    }
  }
  const target = bestPassTarget(carrier, aimAngle);
  if (!target) return;
  const tx = target.x + target.vx * AI.passLead;
  const ty = target.y + target.vy * AI.passLead;
  state.ball.passTo(carrier.x, carrier.y, tx, ty, carrier.team, target);
  state.stats.passes[carrier.team] += 1;
  sounds.pass();
}

function doShoot(carrier) {
  const goalX = TEAMS[carrier.team].attackDir > 0 ? PITCH.width : 0;
  const top = goalMouthTop();
  const bottom = goalMouthBottom();
  // Aim at the far corner from the carrier, or at the mouse when it is
  // inside the goal mouth.
  let targetY = carrier.y < PITCH.height / 2 ? bottom - 22 : top + 22;
  const mouse = input.mouse;
  if (mouse.inside) {
    const p = screenToPitch(mouse.x, mouse.y);
    const nearGoal = TEAMS[carrier.team].attackDir > 0 ? p.x > PITCH.width - 120 : p.x < 120;
    if (nearGoal && p.y > top && p.y < bottom) targetY = p.y;
  }
  state.ball.shootAt(carrier.x, carrier.y, goalX, targetY, carrier.team);
  state.stats.shots[carrier.team] += 1;
  sounds.kick();
  state.nearMiss = false;
}

function switchPlayer() {
  const ball = state.ball;
  const next = nearestPlayer(state.squads, 'home', ball.x, ball.y, state.controlled);
  if (next) state.controlled = next;
}

function updateControlled(dt) {
  const c = state.controlled;
  if (!c) return;
  const move = input.moveVector();
  const sprinting = input.sprinting() && c.stamina > 0 && (move.x !== 0 || move.y !== 0);
  const maxSpeed = sprinting ? PLAYER.sprintSpeed : c.topSpeed();
  if (move.x !== 0 || move.y !== 0) {
    // Steer at a point well ahead: a close target caps the speed.
    c.steerTo(c.x + move.x * 120, c.y + move.y * 120, dt, maxSpeed);
  } else {
    c.vx *= Math.exp(-6 * dt);
    c.vy *= Math.exp(-6 * dt);
  }
  c.drainStamina(dt, sprinting);
  c.integrate(dt);

  if (state.ball.carrier === c) {
    if (input.pressed('KeyX') || input.pressed('Space')) doPass(c);
    else if (input.pressed('KeyZ') || input.pressed('Enter')) doShoot(c);
    const click = input.takeClick();
    if (click) {
      const p = screenToPitch(click.x, click.y);
      if (p.x >= 0 && p.x <= PITCH.width && p.y >= 0 && p.y <= PITCH.height) {
        // Click with the ball: pass toward the click; without it, the
        // click is just a look, the keys do the moving.
        doPass(c);
      }
    }
  } else if (input.pressed('Tab') || input.pressed('KeyQ')) {
    switchPlayer();
  }
  if (input.pressed('KeyM')) sounds.toggleMute();
}

// --- The frame. ---

function update(dt) {
  // A staged screenshot holds its frame: the game renders, nothing moves.
  if (state.frozen) return;
  state.now += dt;
  state.titleTime += dt;
  if (state.banner) state.banner.t += dt;
  state.crowd.update(dt, state.nearMiss);

  if (state.phase === 'title') {
    if (input.pressed('Enter') || input.takeClick()) startMatch();
    return;
  }
  if (state.phase === 'fulltime') {
    if (input.pressed('KeyR') || input.takeClick()) startMatch();
    return;
  }
  if (state.phase === 'kickoff') {
    state.kickoffTimer -= dt;
    if (state.kickoffTimer <= 0) {
      state.phase = 'play';
      state.banner = null;
    }
    return;
  }
  if (state.phase === 'goal') {
    state.goalTimer -= dt;
    state.ball.update(dt);
    if (state.goalTimer <= 0) restartAfterGoal();
    return;
  }

  // phase === 'play'
  state.clock += dt;
  if (state.clock >= MATCH_SECONDS) {
    state.clock = MATCH_SECONDS;
    onFullTime();
    return;
  }

  // Possession: whoever holds the ball owns the second.
  const holder = state.ball.carrier ? state.ball.carrier.team : state.ball.lastTouch;
  if (holder) state.stats.possession[holder] += dt;

  updateControlled(dt);
  updateSquads(state.squads, state.ball, state.controlled, input, dt, state.now);

  // AI shooting: a carrier the human does not control takes the shot once
  // he is inside range, instead of dribbling forever. The same far-corner
  // aim the human uses, and the same keeper dive answers it.
  const aiCarrier = state.ball.carrier;
  if (aiCarrier && aiCarrier !== state.controlled && state.now > state.aiShotAt + 1.5) {
    const goalX = TEAMS[aiCarrier.team].attackDir > 0 ? PITCH.width : 0;
    const dist = Math.hypot(goalX - aiCarrier.x, PITCH.height / 2 - aiCarrier.y);
    if (dist < AI.shootRange) {
      state.aiShotAt = state.now;
      const top = goalMouthTop();
      const bottom = goalMouthBottom();
      const targetY = aiCarrier.y < PITCH.height / 2 ? bottom - 22 : top + 22;
      state.ball.shootAt(aiCarrier.x, aiCarrier.y, goalX, targetY, aiCarrier.team);
      state.stats.shots[aiCarrier.team] += 1;
      sounds.kick();
    }
  }

  const tackler = tryTackles(state.squads, state.ball, state.now);
  if (tackler) {
    state.stats.tackles[tackler.team] += 1;
    sounds.kick();
    if (tackler.team === 'home') state.controlled = tackler;
  }
  const trapper = tryTrap(state.squads, state.ball);
  if (trapper && trapper.team === 'home' && state.ball.carrier && state.ball.carrier.team === 'home') {
    // The human's nearest player wins a loose ball: hand over control.
    if (state.controlled !== trapper && state.ball.carrier === trapper) state.controlled = trapper;
  }

  const outcome = state.ball.update(dt);
  if (outcome === 'goal-home') onGoal('home');
  else if (outcome === 'goal-away') onGoal('away');
  else if (outcome === 'throw') restartThrowIn(state.ball, state.ball.y < 0);
  else if (outcome === 'corner-home') restartCorner(state.ball, 'home');
  else if (outcome === 'corner-away') restartCorner(state.ball, 'away');
  else if (outcome === 'goalkick-home') restartGoalKick('home');
  else if (outcome === 'goalkick-away') restartGoalKick('away');
}

function render() {
  ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
  // Night-match backdrop.
  ctx.fillStyle = '#12241a';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  // Floodlight glow over the pitch.
  const glow = ctx.createRadialGradient(640, 360, 80, 640, 360, 700);
  glow.addColorStop(0, 'rgba(255,244,200,0.10)');
  glow.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);

  drawPitch(ctx);
  state.crowd.draw(ctx);

  const toScreen = (x, y) => pitchToScreen(x, y);
  for (const team of ['home', 'away']) {
    for (const p of state.squads[team]) {
      p.draw(ctx, toScreen, p === state.controlled && state.phase === 'play');
    }
  }
  state.ball.draw(ctx, toScreen);

  drawScoreboard(ctx, state);
  if (state.phase === 'play') {
    drawStaminaBar(ctx, state.controlled, toScreen);
    drawHints(ctx, sounds.muted);
  }
  if (state.banner) drawBanner(ctx, state.banner);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'fulltime') drawFullTime(ctx, state);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}

// A staged screenshot starts straight in its scene; a real visit starts
// at the title screen.
if (shot) applyShot(state, shot);
requestAnimationFrame(frame);
