// Derby Senja — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ beside this file into
// /output (or MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with the vendored make.fun library, exactly the
// summary the judge reads. Run it locally first:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, so a local run refuses exactly what the gate would.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
  const dossierBytes = lstatSync(join(outDir, 'dossier.json')).size;
  const shotCount = existsSync(join(outDir, 'screenshots'))
    ? readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.')).length
    : 0;
  console.log(`dossier.json written to ${outDir} (${dossierBytes} bytes, ${shotCount} screenshots)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written — ${err.message}`);
  for (const line of listViolations(outDir)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// A plain-English list of everything buildDossier would refuse, so a local
// run shows all the problems at once instead of stopping at the first.
function listViolations(dir: string): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  const countTree = (path: string, rel: string): { entries: number; bytes: number } => {
    let entries = 0;
    let bytes = 0;
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      entries++;
      const childRel = rel ? `${rel}/${entry.name}` : entry.name;
      if (Buffer.byteLength(childRel) > GAME_PATH_MAX_BYTES) {
        found.push(`game/${childRel}: path is over ${GAME_PATH_MAX_BYTES} bytes`);
      }
      const child = join(path, entry.name);
      if (!entry.isFile() && !entry.isDirectory()) {
        found.push(`game/${childRel}: not a plain file or directory`);
      } else if (entry.isDirectory()) {
        const sub = countTree(child, childRel);
        entries += sub.entries;
        bytes += sub.bytes;
      } else {
        bytes += lstatSync(child).size;
      }
    }
    return { entries, bytes };
  };
  try {
    const tree = countTree(gameDir, '');
    if (tree.entries > 993) found.push(`game/: ${tree.entries} files and directories (max 993)`);
    if (tree.bytes > 50331648) found.push(`game/: ${tree.bytes} bytes in all (max 48 MiB)`);
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) found.push('game/index.html is missing');
    else if (lstatSync(index).size > INDEX_HTML_MAX_BYTES) {
      found.push(`game/index.html is over ${INDEX_HTML_MAX_BYTES} bytes`);
    }
  } catch {
    found.push('game/ cannot be read');
  }
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('screenshots/ holds no image');
    if (shots.length > DOSSIER_MAX_IMAGES) {
      found.push(`screenshots/ has ${shots.length} files (max ${DOSSIER_MAX_IMAGES})`);
    }
    for (const name of shots) {
      const file = join(shotsDir, name);
      if (lstatSync(file).size > DOSSIER_MAX_BYTES) {
        found.push(`screenshots/${name} is over ${DOSSIER_MAX_BYTES} bytes`);
      }
      const head = readFileSync(file).subarray(0, 8);
      const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
        found.push(`screenshots/${name} is neither a PNG nor a JPEG`);
      }
    }
  } catch {
    found.push('screenshots/ cannot be read');
  }
  return found;
}
