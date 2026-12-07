// Medan Derby — movement and collisions. The ball is a free body with
// friction and bounces; players are circles that push it and each other.
'use strict';

function makeBall(pitch) {
  const cx = (pitch.left + pitch.right) / 2;
  const cy = (pitch.top + pitch.bottom) / 2;
  return { x: cx, y: cy, vx: 0, vy: 0, lastTouch: null, spin: 0 };
}

function makePlayer(teamKey, index, pitch) {
  const spot = formationSpot(teamKey, index, pitch);
  return {
    team: teamKey,
    index,
    number: index + 1,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    homeX: spot.x,
    homeY: spot.y,
    facing: teamKey === 'home' ? 0 : Math.PI, // radians, 0 = facing right
    speed: 0,
    kickCooldown: 0,
  };
}

function clampToPitchCircle(p, pitch, radius) {
  p.x = Math.max(pitch.left + radius, Math.min(pitch.right - radius, p.x));
  p.y = Math.max(pitch.top + radius, Math.min(pitch.bottom - radius, p.y));
}

// Move a player by a direction vector (already normalised) for dt seconds.
function movePlayer(p, dx, dy, dt, cfg, sprint) {
  const len = Math.hypot(dx, dy);
  if (len < 0.001) {
    p.vx *= 0.8;
    p.vy *= 0.8;
    p.speed = 0;
    return;
  }
  const speed = cfg.playerSpeed * (sprint ? cfg.sprintMultiplier : 1);
  p.vx = (dx / len) * speed;
  p.vy = (dy / len) * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.facing = Math.atan2(dy, dx);
  p.speed = speed;
  clampToPitchCircle(p, cfg.pitch, cfg.playerRadius);
  if (p.kickCooldown > 0) p.kickCooldown -= dt;
}

// Keep two players from overlapping: push the lighter one (the second) away.
function separatePlayers(a, b, minDist) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  if (d >= minDist || d < 0.0001) return;
  const push = (minDist - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
}

// Advance the ball one step. Returns 'goal-home' | 'goal-away' | 'post' |
// 'wall' | null. Goals are scored when the ball crosses the goal line inside
// the mouth; anywhere else the boards bounce it back.
function stepBall(ball, dt, cfg) {
  const pitch = cfg.pitch;
  const r = cfg.ballRadius;
  const friction = Math.max(0, 1 - cfg.ballFriction * dt);
  ball.vx *= friction;
  ball.vy *= friction;
  if (Math.hypot(ball.vx, ball.vy) < 4) { ball.vx = 0; ball.vy = 0; }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

  const midY = (pitch.top + pitch.bottom) / 2;
  const inMouth = Math.abs(ball.y - midY) < cfg.goalMouthHalf;

  // Left / right goal lines. A goal counts once the whole ball is past the
  // line inside the mouth; anywhere else the boards bounce it back. The net
  // pocket lets the ball travel goalDepth past the line before it stops.
  if (ball.x + r < pitch.left && inMouth) return 'goal-away';
  if (ball.x - r > pitch.right && inMouth) return 'goal-home';
  if (ball.x - r < pitch.left) {
    if (inMouth) {
      const back = pitch.left - cfg.goalDepth + r;
      if (ball.x < back) { ball.x = back; ball.vx = Math.abs(ball.vx) * cfg.ballBounce; }
    } else {
      ball.x = pitch.left + r;
      ball.vx = Math.abs(ball.vx) * cfg.ballBounce;
      DerbyAudio.bounce();
      return 'wall';
    }
  }
  if (ball.x + r > pitch.right) {
    if (inMouth) {
      const back = pitch.right + cfg.goalDepth - r;
      if (ball.x > back) { ball.x = back; ball.vx = -Math.abs(ball.vx) * cfg.ballBounce; }
    } else {
      ball.x = pitch.right - r;
      ball.vx = -Math.abs(ball.vx) * cfg.ballBounce;
      DerbyAudio.bounce();
      return 'wall';
    }
  }
  // Top / bottom boards, and the back of the net pockets.
  if (ball.y - r < pitch.top) {
    ball.y = pitch.top + r;
    ball.vy = Math.abs(ball.vy) * cfg.ballBounce;
    return 'wall';
  }
  if (ball.y + r > pitch.bottom) {
    ball.y = pitch.bottom - r;
    ball.vy = -Math.abs(ball.vy) * cfg.ballBounce;
    return 'wall';
  }
  // Goal posts: two small circles at each mouth corner.
  for (const post of goalPosts(cfg)) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const d = Math.hypot(dx, dy);
    const min = r + cfg.postRadius;
    if (d < min && d > 0.001) {
      const nx = dx / d;
      const ny = dy / d;
      ball.x = post.x + nx * min;
      ball.y = post.y + ny * min;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= cfg.ballBounce;
        ball.vy *= cfg.ballBounce;
        DerbyAudio.bounce();
        return 'post';
      }
    }
  }
  return null;
}

function goalPosts(cfg) {
  const pitch = cfg.pitch;
  const midY = (pitch.top + pitch.bottom) / 2;
  return [
    { x: pitch.left, y: midY - cfg.goalMouthHalf },
    { x: pitch.left, y: midY + cfg.goalMouthHalf },
    { x: pitch.right, y: midY - cfg.goalMouthHalf },
    { x: pitch.right, y: midY + cfg.goalMouthHalf },
  ];
}

// A player touching the ball dribbles it: the ball is nudged along with the
// player's motion and sticks close instead of rolling away.
function dribbleContact(player, ball, dt, cfg) {
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const d = Math.hypot(dx, dy);
  const touch = cfg.playerRadius + cfg.ballRadius - 2;
  if (d > touch || d < 0.001) return false;
  const nx = dx / d;
  const ny = dy / d;
  // Overlap resolved by moving the ball out to the touch distance.
  ball.x = player.x + nx * touch;
  ball.y = player.y + ny * touch;
  // The ball inherits part of the player's velocity: a dribble, not a kick.
  const inherit = 0.85;
  ball.vx = ball.vx * (1 - inherit) + player.vx * inherit * 0.9;
  ball.vy = ball.vy * (1 - inherit) + player.vy * inherit * 0.9;
  ball.lastTouch = player.team;
  return true;
}

// A goalkeeper meeting the ball: a fast shot on target is parried away from
// the goal (never caught clean), a slow ball is smothered and dribbled.
function keeperSave(keeper, ball, dt, cfg) {
  const dx = ball.x - keeper.x;
  const dy = ball.y - keeper.y;
  const d = Math.hypot(dx, dy);
  const touch = cfg.playerRadius + cfg.ballRadius;
  if (d > touch || d < 0.001) return false;
  const nx = dx / d;
  const ny = dy / d;
  ball.x = keeper.x + nx * touch;
  ball.y = keeper.y + ny * touch;
  const speed = Math.hypot(ball.vx, ball.vy);
  const towardGoal = keeper.team === 'home' ? ball.vx < 0 : ball.vx > 0;
  if (towardGoal && speed > 200) {
    // Parry: reverse the goal-bound component, deflect off the hands.
    const out = keeper.team === 'home' ? 1 : -1;
    ball.vx = -ball.vx * 0.45 + out * 140;
    ball.vy = ball.vy * 0.7 + ny * 300;
    ball.lastTouch = keeper.team;
    DerbyAudio.bounce();
    return true;
  }
  return dribbleContact(keeper, ball, dt, cfg);
}
function shootBall(player, ball, angle, power, cfg) {
  ball.vx = Math.cos(angle) * power;
  ball.vy = Math.sin(angle) * power;
  ball.x = player.x + Math.cos(angle) * (cfg.playerRadius + cfg.ballRadius);
  ball.y = player.y + Math.sin(angle) * (cfg.playerRadius + cfg.ballRadius);
  ball.lastTouch = player.team;
  player.kickCooldown = 0.35;
  DerbyAudio.kick(Math.min(1, power / cfg.shootPower));
}
