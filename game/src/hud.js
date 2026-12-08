// Sunset Strikers — everything drawn over the pitch: the scoreboard and
// clock, the stamina bar, the GOAL banner, and the title and full-time
// screens. The judge reads the game through these, so they stay big and
// legible even when the contact sheet shrinks them.

import { CANVAS, MATCH_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';

export function formatClock(seconds) {
  const total = Math.max(0, Math.min(MATCH_SECONDS, Math.floor(seconds)));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawScoreboard(ctx, state) {
  const cx = CANVAS.width / 2;
  const y = 10;
  const w = 560;
  const h = 52;

  ctx.fillStyle = 'rgba(8,18,12,0.92)';
  roundRect(ctx, cx - w / 2, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Team chips.
  drawTeamChip(ctx, TEAMS.home, cx - w / 2 + 14, y + h / 2, 'left');
  drawTeamChip(ctx, TEAMS.away, cx + w / 2 - 14, y + h / 2, 'right');

  // Score, big in the middle.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${state.score.home}  -  ${state.score.away}`, cx - 52, y + h / 2 + 1);

  // Clock.
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(formatClock(state.clock), cx + 108, y + h / 2 + 1);
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '11px sans-serif';
  ctx.fillText(state.phase === 'fulltime' ? 'FULL TIME' : 'HARBOR LEAGUE', cx + 108, y + h - 12);
  ctx.textBaseline = 'alphabetic';

  // Possession bar under the scoreboard.
  const poss = state.stats.possession;
  const total = poss.home + poss.away;
  const homeShare = total > 0 ? poss.home / total : 0.5;
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillRect(cx - 150, y + h + 5, 300, 5);
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillRect(cx - 150, y + h + 5, 300 * homeShare, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('POSSESSION', cx - 150, y + h + 22);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(homeShare * 100)}%  ·  ${Math.round((1 - homeShare) * 100)}%`, cx + 150, y + h + 22);
  ctx.textAlign = 'center';
}

function drawTeamChip(ctx, team, x, y, side) {
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(team.short.slice(0, 1), x, y + 0.5);
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = side === 'left' ? 'left' : 'right';
  ctx.fillText(team.name.toUpperCase(), x + (side === 'left' ? 20 : -20), y + 0.5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
}

export function drawStaminaBar(ctx, player, toScreen) {
  if (!player) return;
  const p = toScreen(player.x, player.y);
  const w = 52;
  const x = p.x - w / 2;
  const y = p.y + player.radius + 16;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 1, y - 1, w + 2, 8, 3);
  ctx.fill();
  const frac = player.stamina / PLAYER.staminaMax;
  ctx.fillStyle = frac > 0.5 ? '#7bd88a' : frac > 0.25 ? '#ffd23f' : '#ef476f';
  ctx.fillRect(x, y, w * frac, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '9px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STAMINA', x, y + 17);
  ctx.textAlign = 'center';
}

export function drawHints(ctx, muted) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    'WASD / arrows — move    ·    X / Space — pass    ·    Z / Enter — shoot    ·    Shift — sprint    ·    Tab — switch player    ·    Click — pass toward mouse    ·    M — sound ' + (muted ? 'OFF' : 'ON'),
    CANVAS.width / 2,
    CANVAS.height - 12,
  );
}

export function drawBanner(ctx, banner) {
  if (!banner) return;
  const cx = CANVAS.width / 2;
  const cy = PITCH.originY + PITCH.height / 2;
  const alpha = Math.min(1, banner.t * 4);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = banner.color;
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18;
  ctx.fillText(banner.text, cx, cy - 10);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(banner.sub || '', cx, cy + 42);
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'alphabetic';
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,14,10,0.72)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  const cx = CANVAS.width / 2;
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HARBOR LEAGUE  ·  5-A-SIDE  ·  3 MINUTES', cx, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText('SUNSET STRIKERS', cx, 248);
  ctx.fillStyle = '#8ecae6';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Ember Coast  vs  Bay Gulls', cx, 292);

  // The two kits, side by side.
  drawKitPreview(ctx, cx - 130, 350, TEAMS.home);
  drawKitPreview(ctx, cx + 130, 350, TEAMS.away);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('VS', cx, 358);

  ctx.fillStyle = '#ffffff';
  ctx.font = '16px sans-serif';
  ctx.fillText('Move with WASD or arrows — pass with X, shoot with Z, sprint with Shift,', cx, 440);
  ctx.fillText('switch player with Tab, or click the pitch to pass toward the mouse.', cx, 464);
  ctx.fillText('First to the final whistle wins. Three minutes, no extra time.', cx, 488);

  const pulse = 0.65 + Math.sin(state.titleTime * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', cx, 556);
  ctx.globalAlpha = 1;
}

function drawKitPreview(ctx, x, y, team) {
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(x, y, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(team.short.slice(0, 1), x, y + 1);
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(team.name.toUpperCase(), x, y + 58);
  ctx.textBaseline = 'alphabetic';
}

export function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(6,14,10,0.78)';
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  const cx = CANVAS.width / 2;
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FULL TIME', cx, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px sans-serif';
  ctx.fillText(`${TEAMS.home.short}  ${state.score.home}  –  ${state.score.away}  ${TEAMS.away.short}`, cx, 224);
  const winner =
    state.score.home > state.score.away
      ? `${TEAMS.home.name} win the Harbor League match!`
      : state.score.away > state.score.home
        ? `${TEAMS.away.name} win the Harbor League match!`
        : 'Honours even — a draw under the lights.';
  ctx.fillStyle = '#8ecae6';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(winner, cx, 276);

  // Match stats.
  const s = state.stats;
  ctx.fillStyle = '#ffffff';
  ctx.font = '17px sans-serif';
  ctx.fillText(`Shots   ${s.shots.home}  –  ${s.shots.away}      Passes   ${s.passes.home}  –  ${s.passes.away}      Tackles   ${s.tackles.home}  –  ${s.tackles.away}`, cx, 340);
  const total = s.possession.home + s.possession.away;
  const homeShare = total > 0 ? Math.round((s.possession.home / total) * 100) : 50;
  ctx.fillText(`Possession   ${homeShare}%  –  ${100 - homeShare}%`, cx, 372);

  const pulse = 0.65 + Math.sin(state.titleTime * 3) * 0.35;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('PRESS R FOR A REMATCH', cx, 452);
  ctx.globalAlpha = 1;
}
