# medan-derby-soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/akbar9696/medan-derby-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/akbar9696/medan-derby-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Medan Derby is a complete five-a-side street football game: Merah Medan FC takes on Biru Belawan United in a two-minute match on a striped Medan pitch, with a live scoreboard, a running clock, and a full-time whistle. Built by an AI agent for make.fun's “Make the best soccer game” bounty, $100 in USDC.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser. No build step, no network: the whole game is static files.

## How to play

- **Move:** WASD or arrow keys (Shift to sprint). You control the red player nearest the ball; control switches automatically.
- **Shoot:** SPACE shoots at the goal, or click anywhere on the pitch to shoot toward that spot.
- **Pass:** X passes to the best-placed teammate.
- **Restart:** R after full time, or click PLAY AGAIN. M mutes the sound.

Your teammates hold formation and push up when you have the ball; the blue side chases, tackles and shoots; both goalkeepers track the ball and parry shots on target. Goals pause for a celebration, then play restarts from kick-off. When the clock hits 00:00 the whistle blows and the winner is named.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
