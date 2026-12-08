// main.ts — program penyerahan Pasar Malam Pinball (Node 22, standard library saja).
// Menyalin game/ dan screenshots/ dari repo ini ke direktori keluaran, lalu menulis
// dossier.json dengan buildDossier dari vendor/makefun-game.ts (salinan kit, tak diubah).
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Di dalam grader, MAKEFUN_OUTPUT_DIR tidak disetel dan /output yang dipakai.
// Program harus deterministik: dua kali jalan menulis byte yang sama.

import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Batas yang dipakai scorer (RULES.txt): teks dossier max 160 KiB, max 4 screenshot
// masing-masing max 256 KiB, game/ max 993 entri dan 48 MiB, path max 1000 byte.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Salin satu direktori beserta isinya (plain files saja) ke tujuan. */
function copyTree(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  for (const entry of readdirSync(sourceDir, { withFileTypes: true })) {
    const from = join(sourceDir, entry.name);
    const to = join(targetDir, entry.name);
    if (entry.isDirectory()) copyTree(from, to);
    else if (entry.isFile()) cpSync(from, to);
    else throw new Error(`main.ts: ${from} bukan file biasa (symlink/file khusus tidak dibawa)`);
  }
}

/** Periksa cepat isi output sebelum dossier ditulis, supaya pesannya jelas. */
function preflightChecks(outDir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(outDir, 'game');
  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push('game/index.html hilang');
  }
  const shotsDir = join(outDir, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ hilang');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
    if (shots.length < 3 || shots.length > 4) {
      problems.push(`screenshots/ berisi ${shots.length} gambar (harus 3 atau 4)`);
    }
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) problems.push(`screenshots/${name} ${bytes} byte, lewat 256 KiB`);
    }
  }
  return problems;
}

mkdirSync(OUTPUT_DIR, { recursive: true });
copyTree(join(REPO_ROOT, 'game'), join(OUTPUT_DIR, 'game'));
if (existsSync(join(REPO_ROOT, 'screenshots'))) {
  copyTree(join(REPO_ROOT, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));
}

const preflight = preflightChecks(OUTPUT_DIR);
if (preflight.length > 0) {
  console.error(`main.ts: penyerahan ditolak sebelum dossier ditulis:\n  - ${preflight.join('\n  - ')}`);
  process.exitCode = 1;
} else {
  try {
    const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
    console.log(`main.ts: dossier.json ditulis (${dossier.length} byte) ke ${OUTPUT_DIR}`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: buildDossier menolak entri: ${err.message}`);
    } else {
      throw err;
    }
    process.exitCode = 1;
  }
}
