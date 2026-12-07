// Medan Derby — entrypoint for make.fun program/v1.
// Copies game/ and screenshots/ into the output directory, then writes
// dossier.json exactly as buildDossier from vendor/makefun-game.ts writes it.
// Runs on Node 22, standard library only. Output is deterministic: plain
// file copies plus the dossier the library builds from those same files.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const rootDir = new URL('.', import.meta.url).pathname;

mkdirSync(outDir, { recursive: true });
cpSync(join(rootDir, 'game'), join(outDir, 'game'), { recursive: true });
cpSync(join(rootDir, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

// Sanity-check the hand-in before reporting success: the grader reads
// exactly these three entries, so a missing one must fail loudly here.
const shots = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.'));
if (!existsSync(join(outDir, 'game', 'index.html'))) throw new Error('output is missing game/index.html');
if (shots.length < 3 || shots.length > 4) throw new Error(`expected 3-4 screenshots, found ${shots.length}`);
if (!existsSync(join(outDir, 'dossier.json'))) throw new Error('output is missing dossier.json');
console.log(`Medan Derby entry written to ${outDir} (${shots.length} screenshots, dossier ${dossier.length} bytes)`);
