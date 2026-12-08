// Derby Senja — tunables, pitch geometry and the two clubs.
// One job: every number the rest of the game reads, in one place.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The pitch sits between two crowd bands; the HUD bar lives above it.
export const PITCH = { x: 80, y: 132, w: 1120, h: 536 };
export const GOAL = { half: 48, depth: 36, bar: 30 }; // mouth half-height, net depth, crossbar height
export const HALF_SECONDS = 90; // one real half lasts 90 seconds, shown as 45 match minutes
export const MATCH_MINUTES_PER_HALF = 45;

export const PLAYER_R = 13;
export const BALL_R = 8;
export const WALK_SPEED = 215;
export const SPRINT_SPEED = 318;
export const SPRINT_DRAIN = 34; // stamina points per second while sprinting
export const STAMINA_REGEN = 20;
export const STAMINA_FLOOR = 12; // below this, sprint is locked out
export const PASS_SPEED = 560;
export const SHOT_SPEED = 780;
export const DRIBBLE_GAP = 30; // how far ahead of its owner the ball sits
export const TRAP_RADIUS = 26; // a loose ball is trapped inside this distance
export const BALL_FRICTION = 0.55; // per-second velocity decay while rolling
export const BALL_GRAVITY = 980; // pulls a lifted ball back to the turf

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Garuda Senja',
    short: 'GSJ',
    shirt: '#d7263d',
    shirtDark: '#8f1626',
    shorts: '#f4f1e8',
    trim: '#ffd166',
    skin: ['#8d5524', '#c68642', '#e0ac69', '#f1c27d', '#a0663a'],
  },
  away: {
    key: 'away',
    name: 'Elang Pantai',
    short: 'ELP',
    shirt: '#2563eb',
    shirtDark: '#173a8a',
    shorts: '#0f172a',
    trim: '#7dd3fc',
    skin: ['#8d5524', '#c68642', '#e0ac69', '#f1c27d', '#a0663a'],
  },
};

// Formation spots, as fractions of the pitch, for a 5-a-side side
// (goalkeeper, two defenders, one midfielder, one forward).
// `attackRight` flips the side so each team defends its own goal.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.46, y: 0.5 },
  { role: 'FW', x: 0.62, y: 0.5 },
];

export function spotFor(index, attackRight) {
  const spot = FORMATION[index];
  const fx = attackRight ? spot.x : 1 - spot.x;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + spot.y * PITCH.h };
}

// Small deterministic generator so staged screenshots render the same every run.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
