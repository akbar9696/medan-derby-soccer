// Medan Derby — all sound is synthesised with WebAudio. No audio files, no
// network: every whistle, kick and cheer is built from oscillators + noise.
'use strict';

const DerbyAudio = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, gain, filterFreq, when = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = ac.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(g).connect(ac.destination);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },

    // Short low thump when a foot meets the ball.
    kick(power = 1) {
      tone(150, 0.09, 'sine', 0.5 * power, 0, 55);
      noiseBurst(0.06, 0.18 * power, 900);
    },
    // Soft bounce when the ball hits a post or the boards.
    bounce() {
      tone(220, 0.07, 'triangle', 0.22, 0, 140);
    },
    // Referee whistle: two quick peeps for kick-off, one long blast for full time.
    whistle(kind) {
      if (kind === 'kickoff') {
        tone(2350, 0.16, 'square', 0.10);
        tone(2350, 0.16, 'square', 0.10, 0.22);
      } else if (kind === 'goal') {
        tone(2350, 0.35, 'square', 0.10);
      } else {
        tone(2350, 0.5, 'square', 0.12);
        tone(2350, 0.5, 'square', 0.12, 0.6);
        tone(2350, 0.9, 'square', 0.12, 1.2);
      }
    },
    // Crowd swell after a goal: filtered noise rising, then happy chirps.
    cheer() {
      noiseBurst(1.4, 0.30, 1100);
      noiseBurst(1.1, 0.20, 1800, 0.15);
      tone(523, 0.18, 'triangle', 0.16, 0.1);
      tone(659, 0.18, 'triangle', 0.16, 0.28);
      tone(784, 0.3, 'triangle', 0.18, 0.46);
    },
    // Click on a menu button.
    click() { tone(660, 0.06, 'sine', 0.2); },
  };
})();
