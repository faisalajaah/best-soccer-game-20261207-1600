// Derby Senja — the footballers: squads, control switching and team AI.
// One job: decide where every player runs and who the human controls.

import {
  BALL_R, DRIBBLE_GAP, FORMATION, GOAL, PITCH, PLAYER_R, SPRINT_DRAIN, SPRINT_SPEED,
  STAMINA_FLOOR, STAMINA_REGEN, TEAMS, WALK_SPEED, clamp, dist, lerp, spotFor,
} from './config.js';

const HOME_NAMES = ['Bima', 'Raka', 'Dimas', 'Fajar', 'Agus'];
const AWAY_NAMES = ['Yusuf', 'Budi', 'Eko', 'Joko', 'Rian'];
const FORMATION_ROLES = FORMATION.map((s) => s.role);

export function buildSquad(teamKey, attackRight) {
  const team = TEAMS[teamKey];
  const names = teamKey === 'home' ? HOME_NAMES : AWAY_NAMES;
  return FORMATION_ROLES.map((role, i) => {
    const spot = spotFor(i, attackRight);
    return {
      team: teamKey,
      role,
      name: names[i],
      number: i + 1,
      x: spot.x,
      y: spot.y,
      homeX: spot.x,
      homeY: spot.y,
      vx: 0,
      vy: 0,
      facing: attackRight ? 1 : -1,
      stamina: 100,
      sprinting: false,
      celebrate: 0, // seconds left of a goal celebration jump
      skin: team.skin[i % team.skin.length],
    };
  });
}

export function allPlayers(home, away) {
  return [...home, ...away];
}

export function nearestPlayer(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// The human controls the home outfielder nearest the ball, or the home
// player who has it. Goalkeepers are never handed to the human.
function pickControlled(home, ball) {
  if (ball.owner && ball.owner.team === 'home' && ball.owner.role !== 'GK') return ball.owner;
  let best = null;
  let bestD = Infinity;
  for (const p of home) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  const s = Math.min(speed, d / dt);
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.facing = dx >= 0 ? 1 : -1;
}

function clampToPitch(p) {
  p.x = clamp(p.x, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
  p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}

// A goalkeeper shuffles along his line tracking the ball, and rushes out
// to smother a shot that comes straight at him. `attackRight` says whether
// his own team attacks right, so he knows which line is his.
function updateKeeper(p, ball, attackRightHome, dt) {
  const attackRight = p.team === 'home' ? attackRightHome : !attackRightHome;
  const lineX = attackRight
    ? PITCH.x + PLAYER_R + 6
    : PITCH.x + PITCH.w - PLAYER_R - 6;
  const goalY = PITCH.y + PITCH.h / 2;
  const danger = ball.owner == null && Math.abs(ball.vx) > 420
    && ((attackRight && ball.vx < 0) || (!attackRight && ball.vx > 0))
    && Math.abs(ball.x - lineX) < 340;
  if (danger) {
    const ty = clamp(ball.y + ball.vy * 0.12, goalY - GOAL.half, goalY + GOAL.half);
    moveToward(p, lineX + (attackRight ? 26 : -26), ty, 330, dt);
  } else {
    const ty = clamp(goalY + (ball.y - goalY) * 0.35, goalY - GOAL.half - 14, goalY + GOAL.half + 14);
    moveToward(p, lineX, ty, 170, dt);
  }
  clampToPitch(p);
}

// Where a player stands when his side does not have the ball: his formation
// spot, pulled toward the ball so the team stays compact.
function defensiveSpot(p, ball) {
  const pull = 0.32;
  return {
    x: lerp(p.homeX, ball.x, pull),
    y: lerp(p.homeY, ball.y, pull),
  };
}

function updateOutfieldAI(p, ball, mates, foes, controlled, dt) {
  if (p === controlled) return; // the human drives this one
  const myBall = ball.owner && ball.owner.team === p.team;
  const theirBall = ball.owner && ball.owner.team !== p.team;
  const loose = !ball.owner;

  if (myBall) {
    // Off the ball: the furthest forward mate bends a run toward goal,
    // the rest hold a passing shape around the carrier.
    if (p.role === 'FW' || (p.role === 'MF' && ball.owner.role !== 'FW')) {
      const goalX = p.team === 'home'
        ? PITCH.x + PITCH.w - 60
        : PITCH.x + 60;
      const goalY = PITCH.y + PITCH.h / 2 + (p.role === 'FW' ? 0 : (p.y < PITCH.y + PITCH.h / 2 ? -70 : 70));
      moveToward(p, goalX, goalY, WALK_SPEED * 0.92, dt);
    } else {
      const spot = defensiveSpot(p, ball);
      moveToward(p, spot.x, spot.y, WALK_SPEED * 0.75, dt);
    }
    return;
  }

  if (theirBall || loose) {
    // Press: the nearest outfielder closes the carrier down, the rest
    // drop into a compact shape behind him.
    const presser = nearestPlayer(mates.filter((m) => m.role !== 'GK'), ball.x, ball.y);
    if (p === presser) {
      const speed = ball.owner ? WALK_SPEED * 1.02 : WALK_SPEED * 1.1;
      moveToward(p, ball.x, ball.y, speed, dt);
    } else {
      const spot = defensiveSpot(p, ball);
      moveToward(p, spot.x, spot.y, WALK_SPEED * 0.8, dt);
    }
    return;
  }
  const spot = defensiveSpot(p, ball);
  moveToward(p, spot.x, spot.y, WALK_SPEED * 0.7, dt);
}

// Drive the controlled player from the keyboard. Returns nothing; the
// caller reads `controlled` for the HUD ring and stamina bar.
export function driveControlled(p, input, dt) {
  const mv = input.moveVector();
  const wantSprint = input.sprinting() && p.stamina > STAMINA_FLOOR && (mv.x !== 0 || mv.y !== 0);
  p.sprinting = wantSprint;
  const speed = wantSprint ? SPRINT_SPEED : WALK_SPEED;
  p.vx = mv.x * speed;
  p.vy = mv.y * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (mv.x !== 0) p.facing = mv.x > 0 ? 1 : -1;
  if (wantSprint) p.stamina = Math.max(0, p.stamina - SPRINT_DRAIN * dt);
  else p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
  clampToPitch(p);
}

// One frame of every player. Returns the player the human controls.
export function updateSquads(home, away, ball, input, attackRightHome, dt) {
  const controlled = pickControlled(home, ball);
  for (const p of allPlayers(home, away)) {
    if (p.celebrate > 0) p.celebrate -= dt;
    if (p.role === 'GK') {
      updateKeeper(p, ball, attackRightHome, dt);
      continue;
    }
    if (p === controlled) {
      driveControlled(p, input, dt);
    } else {
      const mates = p.team === 'home' ? home : away;
      const foes = p.team === 'home' ? away : home;
      updateOutfieldAI(p, ball, mates, foes, controlled, dt);
    }
    // Players are solid: push apart any pair that overlaps.
    for (const q of allPlayers(home, away)) {
      if (q === p) continue;
      const d = dist(p.x, p.y, q.x, q.y);
      const min = PLAYER_R * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = (p.x - q.x) / d;
        const ny = (p.y - q.y) / d;
        p.x += nx * push;
        p.y += ny * push;
      }
    }
    clampToPitch(p);
  }
  return controlled;
}

// Reset both squads to their formation spots for a kick-off.
export function resetSquads(home, away, attackRightHome) {
  for (const [squad, attackRight] of [[home, attackRightHome], [away, !attackRightHome]]) {
    squad.forEach((p, i) => {
      const spot = spotFor(i, attackRight);
      p.x = spot.x;
      p.y = spot.y;
      p.homeX = spot.x;
      p.homeY = spot.y;
      p.vx = 0;
      p.vy = 0;
      p.stamina = 100;
      p.celebrate = 0;
    });
  }
}
