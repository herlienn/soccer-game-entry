// Sunset Strikers — the crowd: two stands of dots that watch the match,
// bounce when the game gets loud, and erupt when the ball crosses the line.

import { CROWD, PITCH } from './config.js';
import { mulberry32, range } from './rng.js';

const SHIRT_COLORS = ['#ffd23f', '#ef476f', '#ffffff', '#8ecae6', '#ff9f1c', '#90be6d', '#f3722c', '#c77dff'];

export class Crowd {
  constructor(seed) {
    const rand = mulberry32(seed);
    this.fans = [];
    for (const stand of ['top', 'bottom']) {
      const rows = stand === 'top' ? CROWD.rowsTop : CROWD.rowsBottom;
      const y0 = stand === 'top' ? PITCH.originY - 14 - rows * 12 : PITCH.originY + PITCH.height + 14;
      for (let r = 0; r < rows; r++) {
        for (let x = PITCH.originX + 8; x < PITCH.originX + PITCH.width - 8; x += CROWD.dotGap) {
          this.fans.push({
            x: x + range(rand, -4, 4),
            y: y0 + r * 12 + range(rand, -2, 2),
            color: SHIRT_COLORS[Math.floor(rand() * SHIRT_COLORS.length)],
            phase: rand() * Math.PI * 2,
            hop: range(rand, 0.7, 1.4),
          });
        }
      }
    }
    this.excitement = 0.25; // 0 quiet, 1 roaring
    this.time = 0;
    this.confetti = [];
  }

  cheer(strength) {
    this.excitement = Math.min(1, this.excitement + strength);
    this.burstConfetti();
  }

  burstConfetti() {
    const colors = ['#ffd23f', '#ef476f', '#ffffff', '#8ecae6', '#ff9f1c'];
    for (let i = 0; i < 90; i++) {
      this.confetti.push({
        x: PITCH.originX + Math.random() * PITCH.width,
        y: PITCH.originY + Math.random() * PITCH.height * 0.6,
        vx: (Math.random() - 0.5) * 90,
        vy: 30 + Math.random() * 90,
        color: colors[i % colors.length],
        size: 3 + Math.random() * 4,
        life: 1.6 + Math.random() * 1.2,
      });
    }
  }

  update(dt, nearMiss) {
    this.time += dt;
    const target = nearMiss ? 0.7 : 0.22;
    this.excitement += (target - this.excitement) * Math.min(1, dt * 0.8);
    for (const c of this.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 40 * dt;
      c.life -= dt;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0);
  }

  draw(ctx) {
    for (const fan of this.fans) {
      const bounce = Math.sin(this.time * (3 + this.excitement * 7) + fan.phase) * this.excitement * 4 * fan.hop;
      ctx.fillStyle = fan.color;
      ctx.beginPath();
      ctx.arc(fan.x, fan.y - Math.max(0, bounce), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const c of this.confetti) {
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
    }
    ctx.globalAlpha = 1;
  }
}
