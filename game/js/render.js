// Medan Derby — everything the player sees is drawn here on one canvas:
// striped pitch, goals with nets, players, ball, scoreboard and overlays.
'use strict';

function drawPitch(ctx, cfg) {
  const p = cfg.pitch;
  const midX = (p.left + p.right) / 2;
  const midY = (p.top + p.bottom) / 2;

  // Mown stripes, alternating light and dark green.
  const stripes = 12;
  const stripeW = (p.right - p.left) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9b4f' : '#358a45';
    ctx.fillRect(p.left + i * stripeW, p.top, stripeW + 1, p.bottom - p.top);
  }

  // Apron outside the pitch, darker, so the field pops.
  ctx.strokeStyle = '#1d5c2a';
  ctx.lineWidth = 10;
  ctx.strokeRect(p.left - 5, p.top - 5, p.right - p.left + 10, p.bottom - p.top + 10);

  // White markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(p.left, p.top, p.right - p.left, p.bottom - p.top);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(midX, p.top);
  ctx.lineTo(midX, p.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(midX, midY, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes + six-yard boxes, both ends.
  for (const side of [1, -1]) {
    const x0 = side === 1 ? p.left : p.right;
    const w = 150;
    ctx.strokeRect(
      side === 1 ? x0 : x0 - w, midY - 150, w, 300,
    );
    ctx.strokeRect(
      side === 1 ? x0 : x0 - 62, midY - 78, 62, 156,
    );
    ctx.beginPath();
    ctx.arc(side === 1 ? x0 + 108 : x0 - 108, midY, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [p.left, p.top, 0], [p.right, p.top, Math.PI / 2],
    [p.right, p.bottom, Math.PI], [p.left, p.bottom, Math.PI * 1.5],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoal(ctx, cfg, side) {
  const p = cfg.pitch;
  const midY = (p.top + p.bottom) / 2;
  const mouthTop = midY - cfg.goalMouthHalf;
  const mouthBottom = midY + cfg.goalMouthHalf;
  const outer = side === 'left' ? p.left - cfg.goalDepth : p.right + cfg.goalDepth;
  const line = side === 'left' ? p.left : p.right;

  // Net pocket, drawn behind the line.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(
    Math.min(line, outer), mouthTop,
    Math.abs(outer - line), mouthBottom - mouthTop,
  );
  // Net mesh.
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  for (let y = mouthTop + 12; y < mouthBottom; y += 12) {
    ctx.beginPath();
    ctx.moveTo(Math.min(line, outer), y);
    ctx.lineTo(Math.max(line, outer), y);
    ctx.stroke();
  }
  for (let x = Math.min(line, outer) + 10; x < Math.max(line, outer); x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, mouthTop);
    ctx.lineTo(x, mouthBottom);
    ctx.stroke();
  }
  // Frame: two posts + crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(line, mouthTop);
  ctx.lineTo(outer, mouthTop);
  ctx.lineTo(outer, mouthBottom);
  ctx.lineTo(line, mouthBottom);
  ctx.stroke();
  // Posts as bright caps.
  ctx.fillStyle = '#ffd60a';
  for (const y of [mouthTop, mouthBottom]) {
    ctx.beginPath();
    ctx.arc(line, y, cfg.postRadius + 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, ball, cfg) {
  // Soft shadow, then the ball with a pentagon and seams.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 3, ball.y + 5, cfg.ballRadius, cfg.ballRadius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, cfg.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Rotating seam ticks so motion reads on screen.
  ctx.strokeStyle = '#444444';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(ball.x + Math.cos(a) * 4, ball.y + Math.sin(a) * 4);
    ctx.lineTo(ball.x + Math.cos(a) * 8, ball.y + Math.sin(a) * 8);
    ctx.stroke();
  }
}

function drawPlayer(ctx, p, cfg, isControlled, isNearest) {
  const team = p.team === 'home' ? cfg.home : cfg.away;
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 4, cfg.playerRadius, cfg.playerRadius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring + arrow so the human always knows who they are.
  if (isControlled) {
    ctx.strokeStyle = '#ffd60a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, cfg.playerRadius + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - cfg.playerRadius - 16);
    ctx.lineTo(p.x - 7, p.y - cfg.playerRadius - 26);
    ctx.lineTo(p.x + 7, p.y - cfg.playerRadius - 26);
    ctx.closePath();
    ctx.fill();
  } else if (isNearest) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, cfg.playerRadius + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shirt.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, cfg.playerRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Facing tick: a small nose showing run direction.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.facing) * (cfg.playerRadius - 3), p.y + Math.sin(p.facing) * (cfg.playerRadius - 3));
  ctx.lineTo(p.x + Math.cos(p.facing) * (cfg.playerRadius + 5), p.y + Math.sin(p.facing) * (cfg.playerRadius + 5));
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 1);
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

function drawScoreboard(ctx, state, cfg) {
  const W = cfg.canvasWidth;
  const H = cfg.hudHeight;
  // Bar.
  ctx.fillStyle = '#101828';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1d2939';
  ctx.fillRect(0, H - 4, W, 4);

  ctx.textBaseline = 'middle';
  // Home (left) and away (right), kept clear of the centre score.
  ctx.textAlign = 'right';
  ctx.fillStyle = cfg.home.shirt;
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(cfg.home.name, 500, H / 2 - 2);
  // Away (right).
  ctx.textAlign = 'left';
  ctx.fillStyle = cfg.away.shirt;
  ctx.fillText(cfg.away.name, W - 500, H / 2 - 2);
  // Score in the middle.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillText(state.score.home + '  :  ' + state.score.away, W / 2, H / 2 - 4);
  // Clock chip under the score.
  const clock = formatClock(state.clock);
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.fillStyle = state.phase === 'fulltime' ? '#ffd60a' : '#ffffff';
  ctx.fillText('⏱ ' + clock, W / 2, H - 16);
  // Derby label, left corner.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#98a2b3';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('MEDAN DERBY', 20, 24);
  ctx.fillStyle = '#667085';
  ctx.font = '13px Arial, sans-serif';
  ctx.fillText('2:00 · 5 v 5 · first to the whistle wins', 20, 48);
}

function drawBanner(ctx, cfg, title, sub, color) {
  const W = cfg.canvasWidth;
  const H = cfg.canvasHeight;
  ctx.fillStyle = 'rgba(10,15,25,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color || '#ffd60a';
  ctx.font = 'bold 84px Arial, sans-serif';
  ctx.fillText(title, W / 2, H / 2 - 40);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '28px Arial, sans-serif';
    ctx.fillText(sub, W / 2, H / 2 + 36);
  }
}

function drawMenu(ctx, state, cfg) {
  const W = cfg.canvasWidth;
  const H = cfg.canvasHeight;
  ctx.fillStyle = 'rgba(10,15,25,0.55)';
  ctx.fillRect(0, cfg.hudHeight, W, H - cfg.hudHeight);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 72px Arial, sans-serif';
  ctx.fillText('MEDAN DERBY', W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = '30px Arial, sans-serif';
  ctx.fillText('Merah Medan FC  vs  Biru Belawan United', W / 2, 320);
  ctx.font = '22px Arial, sans-serif';
  ctx.fillStyle = '#d0d5dd';
  ctx.fillText('Five-a-side street football. Two minutes, no mercy.', W / 2, 368);
  // Start button.
  const bw = 340;
  const bh = 64;
  const bx = W / 2 - bw / 2;
  const by = 420;
  ctx.fillStyle = '#e5383b';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('▶  KICK OFF', W / 2, by + bh / 2 + 1);
  ctx.font = '18px Arial, sans-serif';
  ctx.fillStyle = '#98a2b3';
  ctx.fillText('or press ENTER — WASD / arrows to move, SPACE to shoot, X to pass', W / 2, 530);
  state.ui.startButton = { x: bx, y: by, w: bw, h: bh };
}

function drawFullTime(ctx, state, cfg) {
  const W = cfg.canvasWidth;
  const H = cfg.canvasHeight;
  const homeWon = state.score.home > state.score.away;
  const draw = state.score.home === state.score.away;
  const title = draw ? 'DRAW!' : homeWon ? 'MERAH MEDAN WIN!' : 'BIRU BELAWAN WIN!';
  const color = draw ? '#ffffff' : homeWon ? cfg.home.shirt : cfg.away.shirt;
  drawBanner(ctx, cfg, 'FULL TIME', title, color);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px Arial, sans-serif';
  ctx.fillText(
    cfg.home.short + ' ' + state.score.home + ' — ' + state.score.away + ' ' + cfg.away.short,
    W / 2, H / 2 + 96,
  );
  // Restart button.
  const bw = 340;
  const bh = 64;
  const bx = W / 2 - bw / 2;
  const by = H / 2 + 130;
  ctx.fillStyle = '#e5383b';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText('↻  PLAY AGAIN', W / 2, by + bh / 2 + 1);
  ctx.font = '18px Arial, sans-serif';
  ctx.fillStyle = '#d0d5dd';
  ctx.fillText('or press R', W / 2, by + bh + 30);
  state.ui.restartButton = { x: bx, y: by, w: bw, h: bh };
}

function drawGoalFlash(ctx, state, cfg) {
  // A band across the middle, not a full-screen dim: the pitch, goals and
  // players stay bright behind the celebration text.
  const W = cfg.canvasWidth;
  const H = cfg.canvasHeight;
  const scorer = state.lastScorer === 'home' ? cfg.home : cfg.away;
  ctx.fillStyle = 'rgba(10,15,25,0.78)';
  ctx.fillRect(0, H / 2 - 110, W, 220);
  ctx.fillStyle = '#ffd60a';
  ctx.fillRect(0, H / 2 - 110, W, 5);
  ctx.fillRect(0, H / 2 + 105, W, 5);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px Arial, sans-serif';
  ctx.fillText('GOAL!', W / 2, H / 2 - 36);
  ctx.font = '28px Arial, sans-serif';
  ctx.fillText(scorer.name + ' score — ' + state.score.home + ' : ' + state.score.away, W / 2, H / 2 + 46);
}

function drawScene(ctx, state, cfg) {
  ctx.clearRect(0, 0, cfg.canvasWidth, cfg.canvasHeight);
  // Stands backdrop behind everything.
  ctx.fillStyle = '#123f22';
  ctx.fillRect(0, 0, cfg.canvasWidth, cfg.canvasHeight);
  drawPitch(ctx, cfg);
  drawGoal(ctx, cfg, 'left');
  drawGoal(ctx, cfg, 'right');
  // Players, away first so home draws on top.
  for (const p of state.players) {
    if (p.team !== 'home') drawPlayer(ctx, p, cfg, false, false);
  }
  for (const p of state.players) {
    if (p.team === 'home') {
      const isControlled = state.controlled === p;
      const isNearest = !isControlled && state.nearestHome === p;
      drawPlayer(ctx, p, cfg, isControlled, isNearest);
    }
  }
  drawBall(ctx, state.ball, cfg);
  drawScoreboard(ctx, state, cfg);
  if (state.phase === 'menu') drawMenu(ctx, state, cfg);
  else if (state.phase === 'goal') drawGoalFlash(ctx, state, cfg);
  else if (state.phase === 'fulltime') drawFullTime(ctx, state, cfg);
  else if (state.phase === 'kickoff') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText('KICK OFF', cfg.canvasWidth / 2, cfg.canvasHeight / 2 - 120);
  }
}
