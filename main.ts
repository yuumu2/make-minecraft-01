// The hand-in program for FALLAWAY ISLE (Node 22+, standard library only). The game is this
// repository's game/ folder: plain static files a desktop browser loads offline (index.html and its
// ES modules, with three.js vendored as game/vendor/three.module.min.js), so there is no build step.
// This program copies game/ and screenshots/ from beside itself to /output and writes
// /output/dossier.json with the kit's library, which is the summary the judge reads.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The game it hands in: a seeded voxel sky island at dusk. The player walks, mines and builds in
// first person while a crumble clock sheds the island's rim into the sky on an accelerating
// schedule; mining a natural crystal block banks a shard, ten shards save the isle, a fall or an
// empty island ends it, and both end screens offer a fresh seed.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The whole hand-in sits in /output: the game, its screenshots and the dossier beside them.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

// Leave the scorer's own caps in place (reference/gate.json shapes them): at most 4 screenshots of
// 256 KiB each, at most 993 files and 48 MiB under game/, and no game path over 1000 bytes. The
// dossier text itself is capped at 160 KiB.
writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
