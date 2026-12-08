// Derby Senja — staged scenes for reproducible screenshots.
// One job: given ?shot=start|play|goal|end, put the real game into that scene.
// Nothing here invents pixels: every scene is the match, players and ball
// arranged by the same state the live game uses, then left to render.

import { PITCH, seededRandom } from './config.js';
import { celebrateGoal, endMatch, startPlay } from './state.js';
import { goalCentreY } from './ball.js';

// Scatter both squads into believable open-play positions around the ball.
function scatterSquads(home, away, rng, ballX, ballY) {
  const place = (squad, attackRight) => {
    squad.forEach((p, i) => {
      if (p.role === 'GK') return; // keepers stay on their line
      const spreadX = 180 + rng() * 420;
      const spreadY = 60 + rng() * (PITCH.h - 120);
      p.x = attackRight
        ? PITCH.x + PITCH.w / 2 - 120 + (rng() - 0.5) * spreadX
        : PITCH.x + PITCH.w / 2 + 120 - (rng() - 0.5) * spreadX;
      p.y = PITCH.y + spreadY;
      p.vx = (rng() - 0.5) * 160;
      p.vy = (rng() - 0.5) * 120;
      p.facing = p.x < ballX ? 1 : -1;
    });
  };
  place(home, true);
  place(away, false);
}

export function applyShot(world, name, seed) {
  const { match, ball, home, away } = world;
  const rng = seededRandom(seed || 7);
  const gy = goalCentreY();
  if (name === 'start') {
    // Title screen over a kick-off: both teams in formation, ball centred.
    match.phase = 'title';
    match.phaseTime = 0;
    match.clock = 0;
    match.score = [0, 0];
    return;
  }
  if (name === 'play') {
    // Mid-play, late in the first half: Garuda pressing, the ball rolling
    // toward the Elang box with a forward about to shoot.
    startPlay(match);
    match.clock = 61;
    match.score = [0, 0];
    ball.x = PITCH.x + PITCH.w * 0.72;
    ball.y = gy - 40;
    ball.vx = 320;
    ball.vy = 60;
    ball.owner = null;
    scatterSquads(home, away, rng, ball.x, ball.y);
    const fw = home.find((p) => p.role === 'FW');
    fw.x = ball.x - 46;
    fw.y = ball.y + 12;
    fw.vx = 200;
    const df = away.find((p) => p.role === 'DF');
    df.x = ball.x + 60;
    df.y = ball.y - 30;
    match.excitement = 0.55;
    return;
  }
  if (name === 'goal') {
    // The moment after a goal: the ball in the net, scorer celebrating,
    // crowd on its feet.
    startPlay(match);
    match.clock = 74;
    ball.x = PITCH.x + PITCH.w + 18;
    ball.y = gy + 8;
    ball.vx = 0;
    ball.vy = 0;
    ball.owner = null;
    scatterSquads(home, away, rng, ball.x, ball.y);
    const scorer = home.find((p) => p.role === 'FW');
    scorer.x = PITCH.x + PITCH.w - 150;
    scorer.y = gy - 60;
    scorer.celebrate = 3;
    celebrateGoal(match, 'home', scorer.name);
    return;
  }
  if (name === 'end') {
    // Full time: 2–1 to Garuda, the final whistle blown.
    match.half = 2;
    match.clock = 90;
    match.score = [2, 1];
    endMatch(match);
    ball.x = PITCH.x + PITCH.w / 2;
    ball.y = PITCH.y + PITCH.h / 2;
    ball.owner = null;
    scatterSquads(home, away, rng, ball.x, ball.y);
    return;
  }
}
