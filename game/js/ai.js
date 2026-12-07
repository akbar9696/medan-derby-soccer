// Medan Derby — simple team AI. One brain per team, three jobs: chase the
// ball with the nearest outfielder, hold formation otherwise, and keep the
// goalkeeper glued to the goal mouth. No learning, no network: pure rules.
'use strict';

function nearestTo(players, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function steerToward(p, tx, ty, dt, cfg, sprint) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 6) { movePlayer(p, 0, 0, dt, cfg, false); return; }
  movePlayer(p, dx / d, dy / d, dt, cfg, sprint);
}

// Where a player should stand when their team does NOT have the ball:
// formation spot pulled toward the ball, so the team shifts as a unit.
function holdingSpot(p, ball, cfg) {
  const pull = 0.35;
  return {
    x: p.homeX + (ball.x - p.homeX) * pull * 0.5,
    y: p.homeY + (ball.y - p.homeY) * pull,
  };
}

// Where a player should stand when their team HAS the ball: push up the
// pitch and spread out so a pass always has somewhere to go.
function attackingSpot(p, ball, cfg) {
  const dir = p.team === 'home' ? 1 : -1;
  const push = 90;
  return {
    x: p.homeX + dir * push + (ball.x - p.homeX) * 0.2,
    y: p.homeY + (ball.y - p.homeY) * 0.25,
  };
}

function keeperSpot(p, ball, cfg) {
  const pitch = cfg.pitch;
  const ownGoalX = p.team === 'home' ? pitch.left + 26 : pitch.right - 26;
  const midY = (pitch.top + pitch.bottom) / 2;
  const closing = (p.team === 'home' ? ball.vx < 0 : ball.vx > 0) &&
    Math.abs(ball.x - ownGoalX) < 380;
  // A shot closing on goal: track most of its height, never all of it — a
  // keeper who read every shot would never concede. Otherwise shade toward
  // the ball's height, clamped so the keeper never leaves the mouth.
  const y = closing
    ? Math.max(midY - cfg.keeperRange, Math.min(midY + cfg.keeperRange, midY + (ball.y - midY) * 0.8))
    : Math.max(
      midY - cfg.keeperRange,
      Math.min(midY + cfg.keeperRange, midY + (ball.y - midY) * 0.55),
    );
  // Step out when the ball is close, hug the line when it is far.
  const ballDist = Math.abs(ball.x - ownGoalX);
  const x = ownGoalX + (p.team === 'home' ? 1 : -1) * Math.max(0, 110 - ballDist * 0.35);
  return { x, y, closing };
}

// One AI tick for a whole team. `controlled` is the human's player (home
// team only): the AI skips them. Returns the player that just shot, if any.
function runTeamAi(team, players, ball, dt, cfg, controlled) {
  const mine = players.filter((p) => p.team === team);
  const keeper = mine[0];
  const outfield = mine.slice(1);
  const chaser = nearestTo(outfield, ball.x, ball.y);
  const hasBall = ball.lastTouch === team;

  // Goalkeeper: always AI, always guarding.
  const ks = keeperSpot(keeper, ball, cfg);
  steerToward(keeper, ks.x, ks.y, dt, cfg, false);
  keeperSave(keeper, ball, dt, cfg);

  for (const p of outfield) {
    if (controlled && p === controlled) continue;
    if (p === chaser) {
      // Chase the ball; shoot only from close range, and only when the
      // keeper is not standing square in the shooting lane.
      steerToward(p, ball.x, ball.y, dt, cfg, true);
      if (dribbleContact(p, ball, dt, cfg)) {
        const target = team === 'home' ? cfg.pitch.right : cfg.pitch.left;
        const dist = Math.abs(target - ball.x);
        // Aim at a random spot inside the mouth, not the keeper's chest.
        const aimY = (cfg.pitch.top + cfg.pitch.bottom) / 2 + (Math.random() - 0.5) * 120;
        const angle = Math.atan2(aimY - ball.y, target - ball.x);
        const foeKeeper = players.find((q) => q.team !== team && q.index === 0);
        const keeperInLane = foeKeeper &&
          Math.abs(foeKeeper.y - ball.y) < 46 &&
          Math.abs(foeKeeper.x - ball.x) < dist;
        if (dist < 210 && p.kickCooldown <= 0 && !keeperInLane) {
          shootBall(p, ball, angle + (Math.random() - 0.5) * 0.15, cfg.shootPower * 0.9, cfg);
        }
      }
    } else {
      const spot = hasBall ? attackingSpot(p, ball, cfg) : holdingSpot(p, ball, cfg);
      steerToward(p, spot.x, spot.y, dt, cfg, false);
      dribbleContact(p, ball, dt, cfg);
    }
  }
}

// Pick the best pass target for a player: the teammate furthest up-field
// with the clearest lane, i.e. not standing behind an opponent.
function pickPassTarget(passer, teammates, opponents) {
  const dir = passer.team === 'home' ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const forward = (mate.x - passer.x) * dir;
    const dist = Math.hypot(mate.x - passer.x, mate.y - passer.y);
    if (dist < 40) continue;
    let blocked = 0;
    for (const opp of opponents) {
      const d = Math.hypot(opp.x - (passer.x + mate.x) / 2, opp.y - (passer.y + mate.y) / 2);
      if (d < 46) blocked++;
    }
    const score = forward * 1.4 - dist * 0.25 - blocked * 120;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}
