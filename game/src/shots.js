// Sunset Strikers — deterministic screenshot staging.
// ?shot=kickoff|attack|goal|fulltime (with &seed=) freezes the match in a
// scene that reads at a glance: the cover shows the whole game, the
// others show a move, a goal and the final whistle.

import { PITCH } from './config.js';
import { lineUp } from './players.js';

export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    shot: params.get('shot') || null,
    seed: Number(params.get('seed') || 7),
  };
}

export function applyShot(state, name) {
  const { squads, ball, crowd } = state;
  lineUp(squads, 'home');
  state.score = { home: 0, away: 0 };
  state.stats = freshStats();
  state.banner = null;
  state.goalTimer = 0;
  state.kickoffTimer = 0;

  if (name === 'kickoff') {
    state.phase = 'play';
    state.clock = 0;
    ball.reset(PITCH.width / 2, PITCH.height / 2);
    const taker = squads.home.find((p) => p.role === 'fw');
    ball.carrier = taker;
    ball.lastTouch = 'home';
    ball.protectUntil = 1.5;
    state.controlled = taker;
    return;
  }

  if (name === 'attack') {
    state.phase = 'play';
    state.clock = 84; // 01:24
    // A midfield build-up, not a goalmouth scramble: the ball is central
    // and both teams read across the whole frame, left to right.
    const striker = squads.home.find((p) => p.role === 'fw' && p.homeY < PITCH.height / 2);
    striker.x = 540;
    striker.y = 175;
    striker.facing = 0.15;
    ball.reset(540, 175);
    ball.carrier = striker;
    ball.lastTouch = 'home';
    ball.protectUntil = 2.5; // hold the scene for the screenshot
    state.controlled = striker;
    // A defender closing in from the left, a teammate free on the far side.
    const presser = squads.away.find((p) => p.role === 'df');
    presser.x = 492;
    presser.y = 208;
    const runner = squads.home.find((p) => p.role === 'fw' && p !== striker);
    runner.x = 648;
    runner.y = 300;
    const cover = squads.away.find((p) => p.role === 'df' && p !== presser);
    cover.x = 700;
    cover.y = 118;
    const support = squads.home.find((p) => p.role === 'df');
    support.x = 408;
    support.y = 122;
    const tracker = squads.away.find((p) => p.role === 'fw');
    tracker.x = 348;
    tracker.y = 296;
    const keeper = squads.away.find((p) => p.role === 'gk');
    keeper.x = PITCH.width - 30;
    keeper.y = 210;
    crowd.excitement = 0.55;
    // Freeze the frame: a live scene drifts for the ~2s a screenshot
    // takes to set up, and the staged positions are the composition.
    // The game still renders its own state; only the clock is held.
    state.frozen = true;
    return;
  }

  if (name === 'goal') {
    state.phase = 'goal';
    state.clock = 107; // 01:47
    state.score = { home: 1, away: 0 };
    state.stats.shots.home = 4;
    state.stats.shots.away = 2;
    ball.reset(PITCH.width + 12, PITCH.height / 2 - 18);
    ball.carrier = null;
    ball.lastTouch = 'home';
    state.banner = { text: 'GOAL!', sub: 'Ember Coast take the lead', color: '#ffd23f', t: 0.8 };
    state.goalTimer = 4.0; // hold the celebration long enough to photograph
    crowd.excitement = 1;
    crowd.burstConfetti();
    const scorer = squads.home.find((p) => p.role === 'fw');
    scorer.x = PITCH.width - 150;
    scorer.y = PITCH.height / 2 - 60;
    state.controlled = scorer;
    return;
  }

  if (name === 'fulltime') {
    state.phase = 'fulltime';
    state.clock = 180;
    state.score = { home: 2, away: 1 };
    state.stats = {
      shots: { home: 9, away: 6 },
      passes: { home: 41, away: 33 },
      tackles: { home: 12, away: 10 },
      possession: { home: 104, away: 76 },
    };
    ball.reset(PITCH.width / 2, PITCH.height / 2);
    state.banner = null;
    state.controlled = squads.home[3];
    return;
  }
}

export function freshStats() {
  return {
    shots: { home: 0, away: 0 },
    passes: { home: 0, away: 0 },
    tackles: { home: 0, away: 0 },
    possession: { home: 0, away: 0 },
  };
}
