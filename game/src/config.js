// Sunset Strikers — tuning, teams and layout constants.
// Every number the game balances on lives here, so a tweak is one line.

export const PITCH = {
  width: 1000,
  height: 420,
  // Where the pitch sits on a 1280x720 canvas.
  originX: 140,
  originY: 148,
  goalDepth: 26,
  goalMouth: 130,
  lineWidth: 3,
};

export const CANVAS = { width: 1280, height: 720 };

export const MATCH_SECONDS = 180; // 3:00, then full time.

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Coast',
    short: 'EMB',
    kit: '#e4572e', // coral red shirts
    kitTrim: '#ffffff',
    socks: '#7a2410',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'Bay Gulls',
    short: 'BAY',
    kit: '#17877b', // teal shirts
    kitTrim: '#ffffff',
    socks: '#0b3f3a',
    attackDir: -1, // attacks the left-hand goal
  },
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 152,
  sprintSpeed: 218,
  tiredSpeed: 108,
  accel: 900,
  staminaMax: 100,
  sprintDrain: 24, // per second
  staminaRegen: 15, // per second while not sprinting
  tiredBelow: 25, // stamina under this slows the player
  controlRadius: 20, // how close the ball must be to take it
  tackleRadius: 20, // was 24: tackles were landing every other second
  tackleCooldown: 1.8, // was 1.1: one player cannot tackle, tackle, tackle
  dribbleGap: 17, // ball sits this far ahead of its carrier
};

export const BALL = {
  radius: 7,
  friction: 0.55, // velocity kept per second (exponential damp)
  stopSpeed: 8,
  passSpeed: 430,
  shotSpeed: 640,
  shotLift: 46, // visual height of a shot at its peak
  looseKick: 300,
};

export const AI = {
  pressRadius: 200, // was 260: only the nearest pressers commit now
  supportOffset: 90, // teammates push this far ahead of the ball
  gkLine: 34, // goalkeeper stands this far off his line
  gkRush: 120, // was 150: the keeper charges loose balls less often
  gkDiveSpeed: 360, // was 300: close-range far-corner shots beat the dive
  gkDiveRange: 340, // was 220: must cover the whole AI shoot range (320) — shots from 220–320u never triggered a dive and scored every time
  passLead: 0.35, // seconds of lead when passing to a runner
  shootRange: 320, // inside this the AI shoots instead of passing
  reaction: 0.12, // seconds between AI decisions
};

export const CROWD = {
  rowsTop: 3,
  rowsBottom: 3,
  dotGap: 15,
  cheerSeconds: 3.2,
};

export const GOAL_PAUSE = 2.6; // seconds the GOAL banner holds the game
export const KICKOFF_PAUSE = 1.0; // seconds of "KICK OFF" before play resumes
