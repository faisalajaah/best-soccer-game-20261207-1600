// Derby Senja — boot and the one loop.
// One job: read input, advance the match, and paint. The match moves
// between title, kick-off, play, goal, half-time and full-time screens.
//
// ?seed=N fixes the staged scenes. ?shot=start|play|goal|end (with &seed=N)
// stages that scene for a screenshot, deterministically.

import { GOAL, PITCH, VIEW_H, VIEW_W, dist } from './config.js';
import { SoundBank } from './sound.js';
import {
  celebrateGoal, createMatch, endMatch, startHalftime, startKickoff,
  startPlay, tickMatch,
} from './state.js';
import { buildSquad, resetSquads, updateSquads } from './players.js';
import {
  attackedGoalX, createBall, goalCentreY, passBall, placeAtCentre,
  shootBall, updateBall,
} from './ball.js';
import { Input } from './input.js';
import { buttons, drawGame } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const input = new Input(canvas);
const sound = new SoundBank();
const statusLine = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const world = {
  match: createMatch(),
  ball: createBall(),
  home: buildSquad('home', true),
  away: buildSquad('away', false),
  controlled: null,
};
world.controlled = world.home[3];

// The team without the ball gets the next kick-off.
function kickoffFor(concededTeam) {
  return concededTeam === 'home' ? 'away' : 'home';
}

function setKickoff(team) {
  const { match, ball, home, away } = world;
  resetSquads(home, away, match.attackRight);
  placeAtCentre(ball);
  const squad = team === 'home' ? home : away;
  const forward = squad.find((p) => p.role === 'FW');
  forward.x = PITCH.x + PITCH.w / 2;
  forward.y = PITCH.y + PITCH.h / 2;
  ball.owner = forward;
  startKickoff(match, team);
}

// AI decisions for a computer-controlled carrier: shoot when close, pass
// when the lane is there, otherwise dribble at the goal.
let aiThink = 0;
function opponentCarrierThink(dt) {
  const { match, ball, home, away } = world;
  const owner = ball.owner;
  if (!owner || owner.team === 'home') return;
  aiThink += dt;
  if (aiThink < 0.45) return;
  aiThink = 0;
  const goalX = attackedGoalX('away', match.attackRight);
  const d = dist(owner.x, owner.y, goalX, goalCentreY());
  const roll = Math.random();
  if (d < 300 && roll < 0.55) {
    const aim = goalCentreY() + (Math.random() - 0.5) * (GOAL.half * 1.4);
    shootBall(ball, owner, aim, match.attackRight);
    sound.kick(1);
    match.excitement = Math.min(1, match.excitement + 0.25);
  } else if (roll < 0.35) {
    if (passBall(ball, owner, away)) sound.kick(0.45);
  } else {
    // Dribble: nudge the carrier toward goal by steering his target.
    owner.x += (goalX > owner.x ? 1 : -1) * 26;
  }
}

// A home AI carrier (a mate trapped the ball while you were elsewhere)
// looks for you quickly, then shoots if he is through on goal.
let mateThink = 0;
function mateCarrierThink(dt) {
  const { match, ball, home } = world;
  const owner = ball.owner;
  if (!owner || owner.team !== 'home' || owner === world.controlled) return;
  mateThink += dt;
  if (mateThink < 0.7) return;
  mateThink = 0;
  const goalX = attackedGoalX('home', match.attackRight);
  const d = dist(owner.x, owner.y, goalX, goalCentreY());
  if (d < 260) {
    shootBall(ball, owner, goalCentreY() + (Math.random() - 0.5) * 60, match.attackRight);
    sound.kick(1);
  } else if (passBall(ball, owner, home)) {
    sound.kick(0.4);
  }
}

const TEAMS_NAME = { home: 'Garuda Senja', away: 'Elang Pantai' };

function onGoal(team) {
  const { match, ball, home, away } = world;
  const scorer = ball.lastTouch;
  const name = scorer ? scorer.name : TEAMS_NAME[team];
  const squad = team === 'home' ? home : away;
  for (const p of squad) p.celebrate = 3;
  celebrateGoal(match, team, name);
  sound.cheer();
  sound.whistle('short');
  statusLine.textContent = `Goal! ${name} scores. ${match.score[0]}-${match.score[1]}`;
}

function clickedInside(rect) {
  if (!rect) return false;
  const m = input.mouse;
  return m.x >= rect.x && m.x <= rect.x + rect.w && m.y >= rect.y && m.y <= rect.y + rect.h;
}

function step(dt) {
  const { match, ball, home, away } = world;
  // Taps during a dead phase (kick-off, goal, half-time) must not queue a
  // shot for the moment play resumes; full time keeps its own R latch.
  if (match.phase !== 'play' && match.phase !== 'fulltime') input.clearPressed();
  const ended = tickMatch(match, dt);

  if (match.phase === 'title') {
    // Any key starts; a mouse click must land on the KICK OFF button.
    const clicked = input.consumeClick();
    if (input.consumeAnyKey() || (clicked && clickedInside(buttons.start))) {
      sound.ensure();
      sound.click();
      setKickoff('home');
      sound.whistle('short');
      statusLine.textContent = 'Kick-off! Garuda Senja start the derby.';
    }
    return;
  }

  if (match.phase === 'fulltime') {
    const clicked = input.consumeClick();
    if (input.pressed('r') || (clicked && clickedInside(buttons.rematch))) {
      sound.click();
      world.match = createMatch();
      world.ball = createBall();
      world.home = buildSquad('home', true);
      world.away = buildSquad('away', false);
      world.controlled = world.home[3];
      setKickoff('home');
      sound.whistle('short');
    }
    return;
  }

  if (match.phase === 'kickoff') {
    if (match.phaseTime > 1.0) {
      startPlay(match);
      sound.whistle('short');
    }
    return;
  }

  if (match.phase === 'goal') {
    if (match.phaseTime > 3.6) {
      setKickoff(kickoffFor(match.scorer));
      sound.whistle('short');
    }
    return;
  }

  if (match.phase === 'halftime') {
    if (match.phaseTime > 4) {
      setKickoff('away');
      sound.whistle('short');
    }
    return;
  }

  if (match.phase !== 'play') return;

  // Shooting and passing are edge-triggered: one press, one kick.
  const owner = ball.owner;
  if (owner === world.controlled) {
    if (input.pressed('space', 'j')) {
      const aim = goalCentreY() + input.moveVector().y * 34;
      shootBall(ball, owner, aim, match.attackRight);
      sound.kick(1);
      match.excitement = Math.min(1, match.excitement + 0.2);
    } else if (input.pressed('k', 'x')) {
      if (passBall(ball, owner, home)) sound.kick(0.45);
    }
  }
  input.clearPressed();

  world.controlled = updateSquads(home, away, ball, input, match.attackRight, dt);
  opponentCarrierThink(dt);
  mateCarrierThink(dt);

  const scorer = updateBall(
    ball,
    [...home, ...away],
    match.attackRight,
    dt,
    () => sound.thump(0.15),
    () => sound.bounce(),
  );
  if (scorer) {
    onGoal(scorer);
    return;
  }
  if (ended === 'halftime') {
    startHalftime(match);
    sound.whistle('half');
    statusLine.textContent = `Half time: Garuda Senja ${match.score[0]}-${match.score[1]} Elang Pantai.`;
  } else if (ended === 'fulltime') {
    endMatch(match);
    sound.whistle('full');
    sound.cheer();
    statusLine.textContent = `Full time: Garuda Senja ${match.score[0]}-${match.score[1]} Elang Pantai.`;
  }
  sound.setCrowd(match.phase === 'play' ? match.excitement : 0.1);
}

// Staged screenshot scenes, applied once at boot.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);
if (shot) {
  applyShot(world, shot, seed);
  world.controlled = world.home.find((p) => p.role === 'FW');
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  drawGame(ctx, world, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// For play-testing and debugging from the console.
window.__derby = world;
