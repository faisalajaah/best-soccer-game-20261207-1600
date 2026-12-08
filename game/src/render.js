// Derby Senja — drawing only: match state in, pixels out.
// One job: the pitch, the crowd, the players, the ball and every overlay.

import {
  BALL_R, GOAL, PITCH, PLAYER_R, TEAMS, VIEW_H, VIEW_W, clamp,
} from './config.js';
import { goalCentreY } from './ball.js';
import { halfLabel, matchClockText } from './state.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// The crowd is a fixed set of dots per band, seeded once so it never shimmers.
const CROWD = [];
{
  let seed = 20261207;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const palette = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e7e5e4', '#a78bfa'];
  for (let band = 0; band < 2; band++) {
    for (let i = 0; i < 260; i++) {
      CROWD.push({
        x: 30 + rnd() * (VIEW_W - 60),
        band,
        color: palette[Math.floor(rnd() * palette.length)],
        phase: rnd() * Math.PI * 2,
        size: 3 + rnd() * 3.5,
      });
    }
  }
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

function drawCrowd(ctx, match, now) {
  const bands = [
    { y: PITCH.y - 34, h: 26 },
    { y: PITCH.y + PITCH.h + 8, h: 26 },
  ];
  ctx.save();
  for (const [i, band] of bands.entries()) {
    ctx.fillStyle = '#1c2733';
    roundRect(ctx, 24, band.y, VIEW_W - 48, band.h, 8);
    ctx.fill();
  }
  for (const fan of CROWD) {
    const band = bands[fan.band];
    const jump = match.excitement * Math.max(0, Math.sin(now * 9 + fan.phase)) * 7;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, band.y + band.h / 2 + 3 - jump, fan.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPitch(ctx) {
  // Turf with mowing stripes.
  ctx.fillStyle = '#2f9e44';
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  for (let i = 0; i < 14; i++) {
    if (i % 2 === 0) continue;
    ctx.fillStyle = '#2b8f3e';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / 14, PITCH.y, PITCH.w / 14, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  // Boundary, halfway line and centre circle.
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  // Penalty areas and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const left = side === 0;
    const bx = left ? PITCH.x : PITCH.x + PITCH.w - 168;
    ctx.strokeRect(bx, PITCH.y + PITCH.h / 2 - 128, 168, 256);
    const sx = left ? PITCH.x : PITCH.x + PITCH.w - 68;
    ctx.strokeRect(sx, PITCH.y + PITCH.h / 2 - 72, 68, 144);
    // Penalty spot and arc.
    const px = left ? PITCH.x + 118 : PITCH.x + PITCH.w - 118;
    ctx.beginPath();
    ctx.arc(px, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, PITCH.y + PITCH.h / 2, 92, left ? -0.9 : Math.PI - 0.9, left ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
    [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
    [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const gy = goalCentreY();
  for (const side of [0, 1]) {
    const left = side === 0;
    const gx = left ? PITCH.x : PITCH.x + PITCH.w;
    const nx = left ? gx - GOAL.depth : gx;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(nx, gx), gy - GOAL.half, GOAL.depth, GOAL.half * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.min(nx, gx) + (i * GOAL.depth) / 4, gy - GOAL.half);
      ctx.lineTo(Math.min(nx, gx) + (i * GOAL.depth) / 4, gy + GOAL.half);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, gy - GOAL.half);
    ctx.lineTo(gx, gy + GOAL.half);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(gx, gy - GOAL.half, 4, 0, Math.PI * 2);
    ctx.arc(gx, gy + GOAL.half, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, controlled, now) {
  const team = TEAMS[p.team];
  const bob = p.celebrate > 0 ? Math.abs(Math.sin(now * 10 + p.number)) * 10 : 0;
  const cx = p.x;
  const cy = p.y - bob;
  // Shadow and the ring that marks the player you control.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (p === controlled) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, PLAYER_R + 6, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Legs, body, head: a top-down player with a readable kit.
  ctx.fillStyle = team.shorts;
  ctx.fillRect(cx - 6, cy + 4, 5, 9);
  ctx.fillRect(cx + 1, cy + 4, 5, 9);
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(cx, cy - 1, PLAYER_R - 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.trim;
  ctx.fillRect(cx - (PLAYER_R - 2), cy - 3, (PLAYER_R - 2) * 2, 3);
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(cx, cy - 3, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Hair and shirt number.
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(cx, cy - 6, 6.5, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), cx, cy + 1);
  // Name tag on the controlled player only, so the pitch stays readable.
  if (p === controlled) {
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const label = p.name;
    const w = ctx.measureText(label).width + 12;
    roundRect(ctx, cx - w / 2, cy - PLAYER_R - 26, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(label, cx, cy - PLAYER_R - 17);
  }
}

function drawBall(ctx, ball) {
  const shadowScale = clamp(1 - ball.z / 220, 0.55, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL_R * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagons that spin as the ball rolls, so it reads at speed.
  ctx.fillStyle = '#1f2937';
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 4.5, by + Math.sin(a) * 4.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, match, controlled) {
  // Top bar: clubs, score, clock, half.
  ctx.fillStyle = '#12233a';
  ctx.fillRect(0, 0, VIEW_W, 96);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(0, 96, VIEW_W, 4);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText('DERBY SENJA', VIEW_W / 2, 26);
  ctx.font = `600 15px ${FONT}`;
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Garuda Senja  ·  Elang Pantai  ·  Stadion Senja, Jakarta', VIEW_W / 2, 54);

  const drawSide = (team, score, x, align) => {
    ctx.textAlign = align;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillStyle = team.shirt;
    ctx.fillText(team.short, x, 82);
    ctx.fillStyle = '#fff';
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(String(score), align === 'right' ? x + 78 : x - 78, 82);
  };
  drawSide(TEAMS.home, match.score[0], VIEW_W / 2 - 150, 'right');
  drawSide(TEAMS.away, match.score[1], VIEW_W / 2 + 150, 'left');
  ctx.fillStyle = '#fff';
  ctx.font = `800 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(matchClockText(match), VIEW_W / 2, 82);
  // Half label sits at the bar's right end, clear of the score and clock.
  ctx.font = `700 15px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.textAlign = 'right';
  ctx.fillText(halfLabel(match), VIEW_W - 28, 82);

  // Stamina bar for the player you control, bottom left.
  if (controlled && match.phase === 'play') {
    ctx.textAlign = 'left';
    ctx.font = `700 14px ${FONT}`;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`STAMINA — ${controlled.name}`, 28, VIEW_H - 34);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, 28, VIEW_H - 26, 180, 10, 5);
    ctx.fill();
    ctx.fillStyle = controlled.stamina > 30 ? '#4ade80' : '#f87171';
    roundRect(ctx, 28, VIEW_H - 26, 180 * (controlled.stamina / 100), 10, 5);
    ctx.fill();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('WASD move · Space/J shoot · K/X pass · Shift sprint', VIEW_W - 28, VIEW_H - 30);
  }
}

function panel(ctx, title, lines, button) {
  ctx.fillStyle = 'rgba(8,15,26,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 620;
  const h = 150 + lines.length * 34 + (button ? 74 : 20);
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.fillStyle = '#12233a';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = `800 40px ${FONT}`;
  ctx.fillText(title, VIEW_W / 2, y + 52);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `600 19px ${FONT}`;
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, y + 108 + i * 34));
  if (button) {
    const bw = 280;
    const bh = 52;
    const bx = (VIEW_W - bw) / 2;
    const by = y + h - 68;
    ctx.fillStyle = '#d7263d';
    roundRect(ctx, bx, by, bw, bh, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText(button.label, VIEW_W / 2, by + bh / 2 + 1);
    button.rect = { x: bx, y: by, w: bw, h: bh };
  }
  return button ? button.rect : null;
}

export function drawGame(ctx, world, now) {
  const { match, ball, home, away, controlled } = world;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  // Evening sky and floodlights around the ground.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, '#1b2a4a');
  sky.addColorStop(0.45, '#27395e');
  sky.addColorStop(1, '#101c30');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fde68a';
  for (const [lx, ly] of [[60, 60], [VIEW_W - 60, 60], [60, VIEW_H - 60], [VIEW_W - 60, VIEW_H - 60]]) {
    ctx.beginPath();
    ctx.arc(lx, ly, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCrowd(ctx, match, now);
  drawPitch(ctx);
  drawGoals(ctx);
  for (const p of [...away, ...home]) drawPlayer(ctx, p, controlled, now);
  drawBall(ctx, ball);
  drawHud(ctx, match, controlled);

  // Goal banner: big, brief, and loud in the crowd's colours.
  if (match.phase === 'goal' && match.goalFlash > 0) {
    const pop = 1 + Math.max(0, (3.6 - match.goalFlash)) * 0.02;
    ctx.save();
    ctx.translate(VIEW_W / 2, 300);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.font = `900 92px ${FONT}`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText('GOOOL!', 0, 0);
    ctx.fillStyle = '#ffd166';
    ctx.fillText('GOOOL!', 0, 0);
    ctx.font = `700 26px ${FONT}`;
    ctx.fillStyle = '#fff';
    ctx.fillText(`${match.scorerName} scores for ${TEAMS[match.scorer].name}`, 0, 52);
    ctx.restore();
  }

  if (match.phase === 'title') {
    buttons.start = panel(ctx, 'DERBY SENJA', [
      'Garuda Senja vs Elang Pantai — 5-a-side under the lights.',
      'WASD / arrows to move · Space or J to shoot · K or X to pass',
      'Hold Shift to sprint — sprinting drains stamina.',
      'Two halves of 90 seconds. Most goals wins the derby.',
    ], { label: 'KICK OFF' });
  } else if (match.phase === 'halftime') {
    panel(ctx, 'HALF TIME', [
      `${TEAMS.home.name} ${match.score[0]} — ${match.score[1]} ${TEAMS.away.name}`,
      'Sides swap. Second half kicks off shortly.',
    ], null);
  } else if (match.phase === 'fulltime') {
    const [h, a] = match.score;
    const verdict = h > a
      ? 'Garuda Senja take the derby!'
      : a > h ? 'Elang Pantai steal the derby!' : 'Honours even at Stadion Senja.';
    buttons.rematch = panel(ctx, 'FULL TIME', [
      `${TEAMS.home.name} ${h} — ${a} ${TEAMS.away.name}`,
      verdict,
      'Press R or click below for a rematch.',
    ], { label: 'REMATCH' });
  }
}

// The button rects the loop needs for mouse clicks; filled by drawGame's panels.
export const buttons = { start: null, rematch: null };
