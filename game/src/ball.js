// Derby Senja — the ball: rolling, lifting, trapping, passing and shooting.
// One job: ball physics and every kick; it never decides who runs where.

import {
  BALL_FRICTION, BALL_GRAVITY, BALL_R, DRIBBLE_GAP, GOAL, PASS_SPEED, PITCH,
  PLAYER_R, SHOT_SPEED, TRAP_RADIUS, clamp, dist,
} from './config.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    z: 0, // height above the turf; a shot lifts it, gravity brings it down
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null while it travels
    lastTouch: null,
    spin: 0,
  };
}

export function placeAtCentre(ball) {
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = null;
}

// The goal a team attacks: home attacks right in half 1, left in half 2.
export function attackedGoalX(team, attackRightHome) {
  const homeRight = attackRightHome;
  const attacksRight = team === 'home' ? homeRight : !homeRight;
  return attacksRight ? PITCH.x + PITCH.w : PITCH.x;
}

export function goalCentreY() {
  return PITCH.y + PITCH.h / 2;
}

// A kick straight at a point, with an optional lift (vz) for shots.
export function kickBall(ball, tx, ty, speed, lift, kicker) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = lift;
  ball.owner = null;
  ball.lastTouch = kicker;
}

// Pass to the mate the carrier can reach best: forward progress counts
// most, a clear lane second, and a mate already running counts extra.
export function choosePassTarget(carrier, mates) {
  const attackRight = carrier.team === 'home';
  const goalX = attackedGoalX(carrier.team, attackRight);
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === carrier || m.role === 'GK') continue;
    const forward = attackRight ? m.x - carrier.x : carrier.x - m.x;
    const gap = dist(carrier.x, carrier.y, m.x, m.y);
    if (gap < 40) continue;
    let score = forward * 1.4 - gap * 0.55;
    if (m.role === 'FW') score += 40;
    if (Math.abs(m.vx) + Math.abs(m.vy) > 60) score += 25; // a runner is a good pass
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function passBall(ball, carrier, mates) {
  const target = choosePassTarget(carrier, mates);
  if (!target) return false;
  // Lead the runner: aim where he will be, not where he stands.
  const lead = 0.35;
  kickBall(ball, target.x + target.vx * lead, target.y + target.vy * lead, PASS_SPEED, 0, carrier);
  return true;
}

export function shootBall(ball, shooter, aimY, attackRightHome) {
  const goalX = attackedGoalX(shooter.team, attackRightHome);
  const gy = goalCentreY();
  // Aim is nudged toward the held direction so a shooter can pick a corner.
  const pick = clamp(aimY, gy - GOAL.half + 10, gy + GOAL.half - 10);
  kickBall(ball, goalX, pick, SHOT_SPEED, 300, shooter);
}

// A shot is on target when it crosses the goal line inside the posts and
// under the bar. Returns 'home' | 'away' | null: who just scored.
function checkGoal(ball, attackRightHome) {
  const gy = goalCentreY();
  const insideMouth = Math.abs(ball.y - gy) < GOAL.half;
  const underBar = ball.z < GOAL.bar;
  if (ball.x <= PITCH.x && insideMouth && underBar) {
    // Crossed the left line: the team attacking left scores.
    return attackRightHome ? 'away' : 'home';
  }
  if (ball.x >= PITCH.x + PITCH.w && insideMouth && underBar) {
    return attackRightHome ? 'home' : 'away';
  }
  return null;
}

function bounceOffWalls(ball) {
  const top = PITCH.y + BALL_R;
  const bottom = PITCH.y + PITCH.h - BALL_R;
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * 0.62;
  } else if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * 0.62;
  }
  const gy = goalCentreY();
  const inMouth = Math.abs(ball.y - gy) < GOAL.half - 2;
  // The goal line is a wall everywhere except inside the mouth, where the
  // net catches the ball (it stops just past the line).
  if (ball.x < PITCH.x + BALL_R && !inMouth) {
    ball.x = PITCH.x + BALL_R;
    ball.vx = Math.abs(ball.vx) * 0.62;
  } else if (ball.x > PITCH.x + PITCH.w - BALL_R && !inMouth) {
    ball.x = PITCH.x + PITCH.w - BALL_R;
    ball.vx = -Math.abs(ball.vx) * 0.62;
  }
  // Inside the net, the ball dies against the back of it.
  if (ball.x < PITCH.x - GOAL.depth + BALL_R) {
    ball.x = PITCH.x - GOAL.depth + BALL_R;
    ball.vx = 0;
    ball.vy *= 0.4;
  } else if (ball.x > PITCH.x + PITCH.w + GOAL.depth - BALL_R) {
    ball.x = PITCH.x + PITCH.w + GOAL.depth - BALL_R;
    ball.vx = 0;
    ball.vy *= 0.4;
  }
}

// One frame of the ball. Returns 'home' | 'away' when a goal is scored,
// or null. `onTrap` / `onBounce` let the loop play sounds.
export function updateBall(ball, players, attackRightHome, dt, onTrap, onBounce) {
  if (ball.owner) {
    // Dribble: the ball rides just ahead of its owner, kept inside the
    // pitch so it never sticks out past a goal line while carried.
    const o = ball.owner;
    const dir = Math.hypot(o.vx, o.vy) > 20
      ? { x: o.vx / Math.hypot(o.vx, o.vy), y: o.vy / Math.hypot(o.vx, o.vy) }
      : { x: o.facing, y: 0 };
    ball.x = clamp(o.x + dir.x * DRIBBLE_GAP, PITCH.x + BALL_R, PITCH.x + PITCH.w - BALL_R);
    ball.y = clamp(o.y + dir.y * DRIBBLE_GAP, PITCH.y + BALL_R, PITCH.y + PITCH.h - BALL_R);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return null;
  }

  const speed = Math.hypot(ball.vx, ball.vy);
  const decay = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += speed * dt * 0.05;

  // Lift and gravity: a shot rises, then drops back to the turf.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= BALL_GRAVITY * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 120 && onBounce) onBounce();
      ball.vz = 0;
    }
  }

  const scorer = checkGoal(ball, attackRightHome);
  if (scorer) return scorer;
  bounceOffWalls(ball);

  // Trapping: a slow, low ball near a player is controlled by him.
  if (speed < 430 && ball.z < 16) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best && bestD < TRAP_RADIUS + PLAYER_R) {
      ball.owner = best;
      ball.lastTouch = best;
      if (onTrap) onTrap();
    }
  }
  return null;
}
