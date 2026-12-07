// Medan Derby — shared match constants. One source of truth for pitch size,
// teams, timing and physics so every module agrees on the same numbers.
'use strict';

const DerbyConfig = Object.freeze({
  canvasWidth: 1280,
  canvasHeight: 720,

  // Scoreboard strip at the top of the canvas; the pitch sits below it.
  hudHeight: 76,
  pitch: { left: 44, top: 92, right: 1236, bottom: 700 },

  goalMouthHalf: 78, // half-height of the goal opening, centred on midfield line
  goalDepth: 30, // how far the net pocket sticks out past the pitch edge
  postRadius: 6,

  matchSeconds: 120, // a full match lasts two minutes
  goalCelebrationSeconds: 3,

  home: {
    key: 'home',
    name: 'MERAH MEDAN FC',
    short: 'MEDAN',
    shirt: '#e5383b',
    trim: '#ffffff',
    socks: '#7f1d1d',
    attacksRight: true,
  },
  away: {
    key: 'away',
    name: 'BIRU BELAWAN UTD',
    short: 'BELAWAN',
    shirt: '#2563eb',
    trim: '#ffffff',
    socks: '#1e3a8a',
    attacksRight: false,
  },

  playersPerTeam: 5, // 1 keeper + 4 outfielders a side
  playerRadius: 17,
  ballRadius: 10,

  // Physics, per second.
  playerSpeed: 265,
  sprintMultiplier: 1.45,
  ballFriction: 0.42, // fraction of velocity lost per second
  ballBounce: 0.62,
  shootPower: 780,
  passPower: 520,
  dribblePush: 150,

  // AI
  aiReactionSeconds: 0.12,
  keeperRange: 120,
});

// Formation spots, in pitch fractions (0..1 across, 0..1 down), for the team
// that attacks to the right. The other team mirrors them horizontally.
const FORMATION_RIGHT = Object.freeze([
  { x: 0.06, y: 0.50 }, // keeper
  { x: 0.28, y: 0.18 },
  { x: 0.28, y: 0.82 },
  { x: 0.48, y: 0.32 },
  { x: 0.48, y: 0.68 },
]);

function formationSpot(teamKey, index, pitch) {
  const base = FORMATION_RIGHT[index % FORMATION_RIGHT.length];
  const x = teamKey === 'home'
    ? pitch.left + base.x * (pitch.right - pitch.left)
    : pitch.right - base.x * (pitch.right - pitch.left);
  const y = pitch.top + base.y * (pitch.bottom - pitch.top);
  return { x, y };
}
