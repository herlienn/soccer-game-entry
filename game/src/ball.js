// Sunset Strikers — the ball: friction, kicks, shots that rise, and the
// calls that decide goals, throw-ins and corners. The ball never reads
// the clock or the input; it only answers to velocity and the pitch.

import { BALL, PITCH, PLAYER } from './config.js';
import { goalMouthTop, goalMouthBottom } from './pitch.js';

export class SoccerBall {
  constructor() {
    this.reset(PITCH.width / 2, PITCH.height / 2);
    this.carrier = null; // the Player dribbling it, or null when loose
    this.lastTouch = null; // 'home' | 'away' | null
    this.receiver = null; // the teammate a pass is meant for
    this.protectUntil = 0; // tackles are off until this game-time
    this.z = 0; // height above the grass, for shots
    this.zVel = 0;
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.z = 0;
    this.zVel = 0;
    this.carrier = null;
    this.spin = 0;
  }

  get speed() {
    return Math.hypot(this.vx, this.vy);
  }

  kick(angle, speed, lift, team) {
    this.carrier = null;
    this.receiver = null;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.zVel = lift;
    if (team) this.lastTouch = team;
  }

  // A pass that travels: fast along the ground, aimed ahead of the runner.
  // The intended receiver may trap it hot; anyone else must wait for it
  // to slow down, so a pass is receivable but a shot is not.
  passTo(fromX, fromY, targetX, targetY, team, receiver) {
    const angle = Math.atan2(targetY - fromY, targetX - fromX);
    this.kick(angle, BALL.passSpeed, 0, team);
    this.receiver = receiver || null;
  }

  // A shot that rises: hard, with lift, toward a point in the goal mouth.
  // No shot is perfectly placed: the further out, the wider the miss, so
  // a hopeful shot from distance can sail past the post instead of
  // finding the far corner every time.
  shootAt(fromX, fromY, targetX, targetY, team) {
    const dist = Math.hypot(targetX - fromX, targetY - fromY);
    const spread = 12 + dist * 0.08;
    targetY += (Math.random() * 2 - 1) * spread;
    const angle = Math.atan2(targetY - fromY, targetX - fromX);
    const speed = BALL.shotSpeed * (dist > 260 ? 1 : 0.82);
    this.kick(angle, speed, BALL.shotLift * (0.7 + Math.min(dist / 500, 0.5)), team);
  }

  update(dt) {
    if (this.carrier) {
      const c = this.carrier;
      const angle = c.facing;
      this.x = c.x + Math.cos(angle) * (c.radius + PLAYER.dribbleGap);
      this.y = c.y + Math.sin(angle) * (c.radius + PLAYER.dribbleGap);
      this.vx = 0;
      this.vy = 0;
      this.z = 0;
      this.zVel = 0;
      return 'carried';
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const damp = Math.exp(-BALL.friction * dt * 2.4);
    this.vx *= damp;
    this.vy *= damp;
    if (this.speed < BALL.stopSpeed) {
      this.vx = 0;
      this.vy = 0;
    }
    this.spin += this.speed * dt * 0.02;

    // Height: rise, then gravity pulls the ball back to the grass.
    if (this.z > 0 || this.zVel > 0) {
      this.z += this.zVel * dt;
      this.zVel -= 260 * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.zVel = 0;
      }
    }
    return this.checkBounds();
  }

  // The line itself decides: past it outside the mouth is a restart,
  // past it inside the mouth is a goal. The ball never sits dead behind
  // the goal.
  checkBounds() {
    const top = goalMouthTop();
    const bottom = goalMouthBottom();
    const r = BALL.radius;

    if (this.x < -r) {
      // Past the left goal line.
      if (this.y > top && this.y < bottom && this.z < 26) return 'goal-away';
      return this.lastTouch === 'home' ? 'goalkick-away' : 'corner-home';
    }
    if (this.x > PITCH.width + r) {
      if (this.y > top && this.y < bottom && this.z < 26) return 'goal-home';
      return this.lastTouch === 'away' ? 'goalkick-home' : 'corner-away';
    }
    if (this.y < -r || this.y > PITCH.height + r) return 'throw';
    return null;
  }

  draw(ctx, toScreen) {
    const p = toScreen(this.x, this.y);
    const groundY = p.y;
    const ballY = groundY - this.z * 0.55;

    // Shadow on the grass, shrinking as the ball rises.
    const shadowScale = Math.max(0.35, 1 - this.z / 120);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, groundY + 4, BALL.radius * shadowScale, BALL.radius * 0.55 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // The ball: white with black patches, spinning as it rolls.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x, ballY, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(this.spin) * 3, ballY + Math.sin(this.spin) * 3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x - Math.cos(this.spin + 1.2) * 3.4, ballY - Math.sin(this.spin + 1.2) * 3.4, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(p.x + Math.sin(this.spin + 2.4) * 3.2, ballY + Math.cos(this.spin + 2.4) * 3.2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}
