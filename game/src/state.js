// Derby Senja — the match itself: phases, clock, score and what happens next.
// One job: hold match state and move it between phases; it never draws or moves players.

import { HALF_SECONDS, MATCH_MINUTES_PER_HALF } from './config.js';

// Phases: title -> kickoff -> play -> goal -> kickoff -> ... -> halftime -> play -> fulltime
export function createMatch() {
  return {
    phase: 'title', // title | kickoff | play | goal | halftime | fulltime
    phaseTime: 0, // seconds spent in the current phase
    half: 1,
    clock: 0, // real seconds played in the current half
    score: [0, 0], // [Garuda Senja, Elang Pantai]
    scorer: null, // 'home' | 'away' | null, set while a goal is celebrated
    scorerName: '',
    message: '',
    excitement: 0.25, // crowd energy 0..1, render and audio read this
    kickoffTeam: 'home',
    attackRight: true, // the home side attacks right in half 1, left in half 2
    goalFlash: 0, // counts down after a goal; the banner reads it
  };
}

// Match minutes shown on the clock: 90 real seconds stand for 45 match minutes.
export function matchClockText(match) {
  const total = (match.half - 1) * MATCH_MINUTES_PER_HALF
    + (match.clock / HALF_SECONDS) * MATCH_MINUTES_PER_HALF;
  const minutes = Math.floor(total);
  const seconds = Math.floor((total - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function halfLabel(match) {
  if (match.phase === 'fulltime') return 'FT';
  return match.half === 1 ? '1st Half' : '2nd Half';
}

export function startKickoff(match, team) {
  match.phase = 'kickoff';
  match.phaseTime = 0;
  match.kickoffTeam = team;
  match.scorer = null;
  match.message = team === 'home' ? 'Garuda Senja to kick off' : 'Elang Pantai to kick off';
}

export function startPlay(match) {
  match.phase = 'play';
  match.phaseTime = 0;
  match.message = '';
}

export function celebrateGoal(match, team, scorerName) {
  match.phase = 'goal';
  match.phaseTime = 0;
  match.score[team === 'home' ? 0 : 1] += 1;
  match.scorer = team;
  match.scorerName = scorerName;
  match.excitement = 1;
  match.goalFlash = 3.6;
  match.message = 'GOOOL!';
}

export function startHalftime(match) {
  match.phase = 'halftime';
  match.phaseTime = 0;
  match.half = 2;
  match.clock = 0;
  match.attackRight = false; // sides swap, as in a real derby
  match.message = 'Half time — sides swapped';
}

export function endMatch(match) {
  match.phase = 'fulltime';
  match.phaseTime = 0;
  match.message = 'Full time';
}

// Advance the clock and phase timers. Returns 'halftime' | 'fulltime' | null
// when a half runs out, so the caller can whistle and reset positions.
export function tickMatch(match, dt) {
  match.phaseTime += dt;
  match.excitement = Math.max(0.25, match.excitement - dt * 0.12);
  if (match.goalFlash > 0) match.goalFlash -= dt;
  if (match.phase !== 'play') return null;
  match.clock += dt;
  if (match.clock >= HALF_SECONDS) {
    if (match.half === 1) return 'halftime';
    return 'fulltime';
  }
  return null;
}
