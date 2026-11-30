// Pulau Senja — the hand-in program (Node 22, standard library only). It
// copies game/ and screenshots/ from beside this file to /output and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all,
// or a path under game/ over 1000 bytes).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

/**
 * Every refusal buildDossier would make of the output directory, one line
 * each, where buildDossier itself stops at the first: it walks game/ and
 * screenshots/ and checks the counts, sizes, paths and image headers.
 */
function refusalReport(dir, err) {
  const found = [];
  const count = (value) => value.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');

  try {
    const entries = [];
    const files = [];
    const stack = [''];
    while (stack.length > 0) {
      const rel = stack.pop();
      for (const entry of readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true })) {
        const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
        entries.push(path);
        if (Buffer.byteLength(path) > 1000) found.push(`dossier cap: game/${path} is a path over 1,000 bytes`);
        const stat = lstatSync(join(gameDir, path));
        if (stat.isDirectory()) stack.push(path);
        else if (stat.isFile()) files.push({ path, bytes: stat.size });
        else found.push(`dossier: game/${path} is a symbolic link or special file`);
      }
    }
    if (entries.length > 993) found.push(`dossier cap: game/ has ${count(entries.length)} files and directories (max 993)`);
    const total = files.reduce((sum, file) => sum + file.bytes, 0);
    if (total > 50331648) found.push(`dossier cap: game/'s files come to ${count(total)} bytes (max 50,331,648)`);
    const index = files.find((file) => file.path === 'index.html');
    if (!index) found.push('dossier: game/index.html is missing');
    else if (index.bytes > 1048576) found.push(`dossier cap: game/index.html is ${count(index.bytes)} bytes (max 1,048,576)`);
  } catch {
    found.push('dossier: game/ cannot be read');
  }

  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort();
    if (shots.length === 0) found.push('dossier: screenshots/ holds no image');
    if (shots.length > 4) found.push(`dossier cap: screenshots/ has ${count(shots.length)} files (max 4)`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) found.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      const path = join(shotsDir, name);
      if (lstatSync(path).size > 262144) found.push(`dossier cap: screenshots/${name} is over 256 KiB`);
      const head = readFileSync(path).subarray(0, 8);
      if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  } catch {
    found.push('dossier: screenshots/ cannot be read');
  }

  if (found.length === 0) return `main.ts: no dossier.json written: ${err.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} ${found.length === 1 ? 'reason' : 'reasons'}):`,
    ...found.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${err.message})`,
  ].join('\n');
}
