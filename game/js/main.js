// Medan Derby — bootstrap: canvas, input, the frame loop, and the query
// params the screenshots and the playtest use (?scene=, ?autotest=1).
'use strict';

(function () {
  const canvas = document.getElementById('pitch');
  const ctx = canvas.getContext('2d');
  const stateBox = document.getElementById('state');
  const cfg = DerbyConfig;
  const state = newMatch(cfg);

  const params = new URLSearchParams(window.location.search);
  const scene = params.get('scene');
  const autotest = params.get('autotest') === '1';
  // ?shot=1 hides the page chrome so a screenshot is exactly the 1280x720
  // canvas: the game render itself, nothing else.
  if (params.get('shot') === '1') {
    document.body.style.padding = '0';
    document.body.style.gap = '0';
    document.querySelector('.bar').style.display = 'none';
    canvas.style.width = '1280px';
    canvas.style.height = '720px';
    canvas.style.borderRadius = '0';
  }
  if (scene) {
    applyScene(state, scene);
  } else if (autotest) {
    // Playtest mode: kick off at once with a short clock so a headless run
    // reaches full time quickly; the game itself is unchanged.
    state.clock = 8;
    startKickoff(state, false);
    state.kickoffTimer = 0.2;
    // The test driver moves the controlled player toward the ball and
    // shoots whenever it can, so goals are exercised too.
    state.autoplay = true;
  }

  function toGameCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (cfg.canvasWidth / rect.width),
      y: (clientY - rect.top) * (cfg.canvasHeight / rect.height),
    };
  }

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      e.preventDefault();
    }
    DerbyAudio.unlock();
    if (key === 'enter' && state.phase === 'menu') {
      startKickoff(state, true);
      return;
    }
    if (key === 'r' && state.phase === 'fulltime') {
      state.score = { home: 0, away: 0 };
      state.clock = cfg.matchSeconds;
      startKickoff(state, true);
      return;
    }
    if (key === 'm') {
      const muted = DerbyAudio.toggleMute();
      document.getElementById('mute').textContent = muted ? '🔇 muted (M)' : '🔊 sound on (M)';
      return;
    }
    state.keys[key] = true;
  });
  window.addEventListener('keyup', (e) => {
    state.keys[e.key.toLowerCase()] = false;
  });
  canvas.addEventListener('mousedown', (e) => {
    DerbyAudio.unlock();
    const p = toGameCoords(e.clientX, e.clientY);
    state.mouse.clickX = p.x;
    state.mouse.clickY = p.y;
    state.mouse.clicked = true;
  });
  document.getElementById('mute').addEventListener('click', () => {
    const muted = DerbyAudio.toggleMute();
    document.getElementById('mute').textContent = muted ? '🔇 muted (M)' : '🔊 sound on (M)';
  });

  // Autotest driver: chase the ball and shoot on sight. It plays through
  // the same input path a human uses (keys + shoot), nothing is scripted
  // past the match rules.
  function autoplayStep() {
    if (!state.autoplay || state.phase !== 'play' || !state.controlled) return;
    const p = state.controlled;
    const dx = state.ball.x - p.x;
    const dy = state.ball.y - p.y;
    state.keys = {};
    if (dx > 8) state.keys['d'] = true;
    if (dx < -8) state.keys['a'] = true;
    if (dy > 8) state.keys['s'] = true;
    if (dy < -8) state.keys['w'] = true;
    const dist = Math.hypot(dx, dy);
    if (dist < cfg.playerRadius + cfg.ballRadius + 14) {
      const target = { x: cfg.pitch.right, y: (cfg.pitch.top + cfg.pitch.bottom) / 2 };
      const angle = Math.atan2(target.y - p.y, target.x - p.x);
      humanShoot(state, angle);
    }
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    autoplayStep();
    tick(state, dt);
    drawScene(ctx, state, cfg);
    stateBox.textContent = stateSummary(state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
