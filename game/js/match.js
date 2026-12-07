// Medan Derby — the match itself: phases, clock, goals, input, and the
// fixed scene presets the screenshots are taken from. The game is fully
// playable from the menu; the presets only choose a starting picture.
'use strict';

function newMatch(cfg) {
  const players = [];
  for (const team of ['home', 'away']) {
    for (let i = 0; i < cfg.playersPerTeam; i++) {
      players.push(makePlayer(team, i, cfg.pitch));
    }
  }
  return {
    cfg,
    phase: 'menu', // menu | kickoff | play | goal | fulltime
    players,
    ball: makeBall(cfg.pitch),
    score: { home: 0, away: 0 },
    clock: cfg.matchSeconds,
    goalTimer: 0,
    kickoffTimer: 0,
    lastScorer: null,
    controlled: null,
    nearestHome: null,
    keys: {},
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    ui: { startButton: null, restartButton: null },
    shotCount: 0,
    passCount: 0,
  };
}

function resetPositions(state) {
  const cfg = state.cfg;
  for (const p of state.players) {
    const spot = formationSpot(p.team, p.index, cfg.pitch);
    p.x = spot.x;
    p.y = spot.y;
    p.homeX = spot.x;
    p.homeY = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = p.team === 'home' ? 0 : Math.PI;
    p.kickCooldown = 0;
  }
  state.ball = makeBall(cfg.pitch);
  state.controlled = null;
  state.nearestHome = null;
}

function startKickoff(state, firstWhistle) {
  resetPositions(state);
  state.phase = 'kickoff';
  state.kickoffTimer = 1.1;
  if (firstWhistle) DerbyAudio.whistle('kickoff');
}

function endMatch(state) {
  state.phase = 'fulltime';
  state.clock = 0;
  DerbyAudio.whistle('fulltime');
}

function onGoal(state, side) {
  // side: 'goal-home' means the ball entered the right-hand goal, so the
  // home team (attacking right) scored; 'goal-away' is the reverse.
  if (side === 'goal-home') { state.score.home++; state.lastScorer = 'home'; }
  else { state.score.away++; state.lastScorer = 'away'; }
  state.phase = 'goal';
  state.goalTimer = state.cfg.goalCelebrationSeconds;
  DerbyAudio.whistle('goal');
  DerbyAudio.cheer();
}

// The human always controls the home outfielder nearest the ball. Switching
// is automatic, so play never stalls on a player standing far away.
function refreshControl(state) {
  const home = state.players.filter((p) => p.team === 'home' && p.index > 0);
  state.nearestHome = nearestTo(home, state.ball.x, state.ball.y);
  if (!state.controlled || state.controlled.team !== 'home') {
    state.controlled = state.nearestHome;
  } else if (state.ball.lastTouch === 'away' || state.controlled !== state.nearestHome) {
    // Re-take control when the ball changes hands or a teammate gets closer.
    const dNow = Math.hypot(state.controlled.x - state.ball.x, state.controlled.y - state.ball.y);
    const dNear = Math.hypot(state.nearestHome.x - state.ball.x, state.nearestHome.y - state.ball.y);
    if (dNear < dNow - 60) state.controlled = state.nearestHome;
  }
}

function readMoveInput(state) {
  const k = state.keys;
  let dx = 0;
  let dy = 0;
  if (k['arrowleft'] || k['a']) dx -= 1;
  if (k['arrowright'] || k['d']) dx += 1;
  if (k['arrowup'] || k['w']) dy -= 1;
  if (k['arrowdown'] || k['s']) dy += 1;
  return { dx, dy, sprint: !!(k['shift']) };
}

function humanShoot(state, angle) {
  const p = state.controlled;
  if (!p || p.kickCooldown > 0) return;
  const d = Math.hypot(state.ball.x - p.x, state.ball.y - p.y);
  if (d > state.cfg.playerRadius + state.cfg.ballRadius + 14) return;
  shootBall(p, state.ball, angle, state.cfg.shootPower, state.cfg);
  state.shotCount++;
}

function humanPass(state) {
  const p = state.controlled;
  if (!p || p.kickCooldown > 0) return;
  const d = Math.hypot(state.ball.x - p.x, state.ball.y - p.y);
  if (d > state.cfg.playerRadius + state.cfg.ballRadius + 14) return;
  const mates = state.players.filter((q) => q.team === 'home');
  const opps = state.players.filter((q) => q.team === 'away');
  const target = pickPassTarget(p, mates, opps);
  if (!target) return;
  const angle = Math.atan2(target.y - p.y, target.x - p.x);
  shootBall(p, state.ball, angle, state.cfg.passPower, state.cfg);
  state.passCount++;
}

function handleClick(state) {
  const m = state.mouse;
  if (!m.clicked) return;
  m.clicked = false;
  const x = m.clickX;
  const y = m.clickY;
  if (state.phase === 'menu' && state.ui.startButton) {
    const b = state.ui.startButton;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      DerbyAudio.click();
      startKickoff(state, true);
      return;
    }
  }
  if (state.phase === 'fulltime' && state.ui.restartButton) {
    const b = state.ui.restartButton;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      DerbyAudio.click();
      state.score = { home: 0, away: 0 };
      state.clock = state.cfg.matchSeconds;
      startKickoff(state, true);
      return;
    }
  }
  if (state.phase === 'play' && state.controlled) {
    // Click anywhere on the pitch: shoot toward that spot.
    const angle = Math.atan2(y - state.controlled.y, x - state.controlled.x);
    humanShoot(state, angle);
  }
}

function tick(state, dt) {
  const cfg = state.cfg;
  dt = Math.min(dt, 0.05); // clamp tab-switch jumps
  handleClick(state);

  if (state.phase === 'menu' || state.phase === 'fulltime') {
    // Idle drift so the menu/full-time scenes still feel alive.
    for (const p of state.players) {
      if (state.phase === 'menu') {
        const spot = { x: p.homeX, y: p.homeY };
        steerToward(p, spot.x, spot.y, dt, cfg, false);
      }
    }
    return;
  }

  if (state.phase === 'kickoff') {
    state.kickoffTimer -= dt;
    if (state.kickoffTimer <= 0) state.phase = 'play';
    return;
  }

  if (state.phase === 'goal') {
    stepBall(state.ball, dt, cfg);
    state.goalTimer -= dt;
    if (state.goalTimer <= 0) {
      if (state.clock <= 0) endMatch(state);
      else startKickoff(state, false);
    }
    return;
  }

  // --- phase 'play' ---
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    // Let the ball settle, then blow the whistle.
    stepBall(state.ball, dt, cfg);
    endMatch(state);
    return;
  }

  refreshControl(state);
  const p = state.controlled;
  if (p) {
    const input = readMoveInput(state);
    movePlayer(p, input.dx, input.dy, dt, cfg, input.sprint);
    dribbleContact(p, state.ball, dt, cfg);
    if (state.keys[' ']) {
      // Shoot toward the goal the home team attacks.
      const target = { x: cfg.pitch.right, y: (cfg.pitch.top + cfg.pitch.bottom) / 2 };
      const angle = Math.atan2(target.y - p.y, target.x - p.x);
      humanShoot(state, angle);
      state.keys[' '] = false;
    }
    if (state.keys['x']) {
      humanPass(state);
      state.keys['x'] = false;
    }
  }

  // AI for the away team and the other home players.
  runTeamAi('away', state.players, state.ball, dt, cfg, null);
  runTeamAi('home', state.players, state.ball, dt, cfg, p);

  // Keep players from stacking on each other.
  for (let i = 0; i < state.players.length; i++) {
    for (let j = i + 1; j < state.players.length; j++) {
      separatePlayers(state.players[i], state.players[j], cfg.playerRadius * 2 - 2);
      clampToPitchCircle(state.players[i], cfg.pitch, cfg.playerRadius);
      clampToPitchCircle(state.players[j], cfg.pitch, cfg.playerRadius);
    }
  }

  const result = stepBall(state.ball, dt, cfg);
  if (result === 'goal-home' || result === 'goal-away') onGoal(state, result);
}

// --- Scene presets: fixed, deterministic setups for the screenshots. ---
// Each one is a real game state (same objects, same renderer); only the
// starting positions, score and clock are chosen so the picture tells the
// story of a match in progress.
function applyScene(state, name) {
  const cfg = state.cfg;
  const pitch = cfg.pitch;
  const midY = (pitch.top + pitch.bottom) / 2;
  resetPositions(state);
  if (name === 'kickoff') {
    state.phase = 'kickoff';
    state.kickoffTimer = 999; // hold the kickoff pose for the picture
    state.clock = cfg.matchSeconds;
  } else if (name === 'attack') {
    state.phase = 'play';
    state.clock = 72; // 01:12 on the clock
    state.score = { home: 1, away: 0 };
    state.ball.x = pitch.right - 260;
    state.ball.y = midY - 40;
    state.ball.vx = 120;
    state.ball.vy = 30;
    state.ball.lastTouch = 'home';
    const red = state.players.filter((p) => p.team === 'home');
    const blue = state.players.filter((p) => p.team === 'away');
    red[1].x = pitch.right - 330; red[1].y = midY - 110;
    red[2].x = pitch.right - 300; red[2].y = midY + 90;
    red[3].x = pitch.right - 210; red[3].y = midY - 30;
    red[4].x = pitch.right - 420; red[4].y = midY + 150;
    blue[0].x = pitch.right - 60; blue[0].y = midY + 10;
    blue[1].x = pitch.right - 190; blue[1].y = midY - 140;
    blue[2].x = pitch.right - 170; blue[2].y = midY + 130;
    blue[3].x = pitch.right - 380; blue[3].y = midY - 60;
    blue[4].x = pitch.right - 480; blue[4].y = midY + 40;
    state.controlled = red[3];
    state.nearestHome = red[3];
  } else if (name === 'goal') {
    state.phase = 'goal';
    state.goalTimer = 999; // hold the celebration for the picture
    state.clock = 47; // 00:47 left
    state.score = { home: 2, away: 0 };
    state.lastScorer = 'home';
    state.ball.x = pitch.right + 12;
    state.ball.y = midY + 12;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.lastTouch = 'home';
    const red = state.players.filter((p) => p.team === 'home');
    const blue = state.players.filter((p) => p.team === 'away');
    red[3].x = pitch.right - 120; red[3].y = midY - 60;
    red[4].x = pitch.right - 190; red[4].y = midY + 70;
    blue[0].x = pitch.right - 40; blue[0].y = midY - 30;
    blue[1].x = pitch.right - 220; blue[1].y = midY - 120;
  } else if (name === 'fulltime') {
    state.phase = 'fulltime';
    state.clock = 0;
    state.score = { home: 3, away: 1 };
    state.lastScorer = 'home';
    state.ball.x = (pitch.left + pitch.right) / 2;
    state.ball.y = midY;
    state.ball.vx = 0;
    state.ball.vy = 0;
  }
  return state;
}

function stateSummary(state) {
  const phaseText = {
    menu: 'MENU', kickoff: 'KICK OFF', play: 'PLAYING',
    goal: 'GOAL', fulltime: 'FULL TIME',
  }[state.phase] || state.phase;
  return phaseText + ' | ' + state.cfg.home.short + ' ' + state.score.home +
    ' - ' + state.score.away + ' ' + state.cfg.away.short +
    ' | clock ' + formatClock(state.clock) +
    ' | shots ' + state.shotCount + ' passes ' + state.passCount;
}
