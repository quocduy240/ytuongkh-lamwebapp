#!/usr/bin/env node
/**
 * Local WebP Image Optimizer for `src/assets/images/`
 * Generates 1600w (`<name>.webp`) and 800w mobile (`<name>-800w.webp`) variants
 * while keeping original JPG/PNG files untouched for admin/print usage.
 *
 * Usage:
 *   node scripts/optimize-images.mjs
 *
 * Supports `sharp` (recommended: `npm i -D sharp`) and falls back to ImageMagick `convert`.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const IMAGES_DIR = path.resolve(process.cwd(), 'src/assets/images');
const DESKTOP_MAX_WIDTH = 1600;
const MOBILE_MAX_WIDTH = 800;
const DESKTOP_QUALITY = 78;
const MOBILE_QUALITY = 76;

async function loadSharp() {
  try {
    const mod = await import('sharp');
    return mod.default || mod;
  } catch {
    return null;
  }
}

function hasImageMagick() {
  try {
    execFileSync('convert', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function run() {
  if (!fs.existsSync(IMAGES_DIR)) {
    console.error(`Directory not found: ${IMAGES_DIR}`);
    process.exit(1);
  }

  const sharp = await loadSharp();
  const useMagick = !sharp && hasImageMagick();

  if (!sharp && !useMagick) {
    console.error('Neither `sharp` nor ImageMagick `convert` is available.');
    console.error('Install sharp locally: npm install -D sharp');
    process.exit(1);
  }

  const entries = fs
    .readdirSync(IMAGES_DIR)
    .filter((file) => /\.(jpe?g|png)$/i.test(file))
    .sort();

  let converted = 0;

  for (const file of entries) {
    const srcPath = path.join(IMAGES_DIR, file);
    const baseName = file.replace(/\.(jpe?g|png)$/i, '');
    const desktopOut = path.join(IMAGES_DIR, `${baseName}.webp`);
    const mobileOut = path.join(IMAGES_DIR, `${baseName}-800w.webp`);

    if (sharp) {
      await sharp(srcPath)
        .rotate()
        .resize({ width: DESKTOP_MAX_WIDTH, withoutEnlargement: true })
        .webp({ quality: DESKTOP_QUALITY, effort: 5 })
        .toFile(desktopOut);

      await sharp(srcPath)
        .rotate()
        .resize({ width: MOBILE_MAX_WIDTH, withoutEnlargement: true })
        .webp({ quality: MOBILE_QUALITY, effort: 5 })
        .toFile(mobileOut);
    } else {
      execFileSync('convert', [
        srcPath,
        '-auto-orient',
        '-strip',
        '-resize',
        `${DESKTOP_MAX_WIDTH}x${DESKTOP_MAX_WIDTH}>`,
        '-quality',
        String(DESKTOP_QUALITY),
        '-define',
        'webp:method=6',
        desktopOut,
      ]);
      execFileSync('convert', [
        srcPath,
        '-auto-orient',
        '-strip',
        '-resize',
        `${MOBILE_MAX_WIDTH}x${MOBILE_MAX_WIDTH}>`,
        '-quality',
        String(MOBILE_QUALITY),
        '-define',
        'webp:method=6',
        mobileOut,
      ]);
    }

    const origKb = Math.round(fs.statSync(srcPath).size / 1024);
    const deskKb = Math.round(fs.statSync(desktopOut).size / 1024);
    const mobKb = Math.round(fs.statSync(mobileOut).size / 1024);
    console.log(
      `[OK] ${file} (${origKb} KB) -> ${baseName}.webp (${deskKb} KB) | ${baseName}-800w.webp (${mobKb} KB)`
    );
    converted += 1;
  }

  console.log(`\nDone. Optimized ${converted} source image(s) using ${sharp ? 'sharp' : 'ImageMagick'}.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
