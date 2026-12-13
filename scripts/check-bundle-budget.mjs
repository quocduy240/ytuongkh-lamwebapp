#!/usr/bin/env node
/**
 * Bundle Budget Gate (`npm run check:budget`)
 * Reads `dist/index.html`, sums the gzipped byte size of all referenced initial `.js`
 * bundles (`<script src="...">` and `<link rel="modulepreload" href="...">`),
 * and exits with code 1 if total exceeds 260 KB gzip.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const BUDGET_KB = 260;
const BUDGET_BYTES = BUDGET_KB * 1024;
const DIST_DIR = path.resolve(process.cwd(), 'dist');
const INDEX_HTML_PATH = path.join(DIST_DIR, 'index.html');

if (!fs.existsSync(INDEX_HTML_PATH)) {
  console.error(`[check:budget] Missing ${INDEX_HTML_PATH}. Run "npm run build" first.`);
  process.exit(1);
}

const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
const jsRefRegex = /(?:src|href)=["']([^"']+\.js(?:\?[^"']*)?)["']/gi;
const seen = new Set();
const refs = [];

let match;
while ((match = jsRefRegex.exec(html)) !== null) {
  const rawUrl = match[1];
  if (/^https?:\/\//i.test(rawUrl)) continue;
  const cleanPath = rawUrl.split('?')[0].replace(/^\/+/, '');
  if (!seen.has(cleanPath)) {
    seen.add(cleanPath);
    refs.push(cleanPath);
  }
}

if (refs.length === 0) {
  console.error('[check:budget] No initial .js bundles referenced in dist/index.html.');
  process.exit(1);
}

let totalRawBytes = 0;
let totalGzipBytes = 0;

console.log('[check:budget] Initial JS chunks referenced by dist/index.html:');
for (const relPath of refs) {
  const absPath = path.join(DIST_DIR, relPath);
  if (!fs.existsSync(absPath)) {
    console.error(`[check:budget] Referenced JS file not found on disk: ${absPath}`);
    process.exit(1);
  }
  const buf = fs.readFileSync(absPath);
  const gzBytes = zlib.gzipSync(buf, { level: 9 }).length;
  totalRawBytes += buf.length;
  totalGzipBytes += gzBytes;
  console.log(
    `  - /${relPath}: ${(buf.length / 1024).toFixed(1)} KB raw | ${(gzBytes / 1024).toFixed(1)} KB gzip`
  );
}

const totalRawKb = (totalRawBytes / 1024).toFixed(1);
const totalGzipKb = (totalGzipBytes / 1024).toFixed(1);
console.log(
  `[check:budget] Total initial JS: ${totalRawKb} KB raw | ${totalGzipKb} KB gzip (budget <= ${BUDGET_KB} KB gzip)`
);

if (totalGzipBytes > BUDGET_BYTES) {
  console.error(
    `[check:budget] FAILED: Initial JS (${totalGzipKb} KB gzip) exceeds budget of ${BUDGET_KB} KB gzip.`
  );
  process.exit(1);
}

console.log(`[check:budget] PASSED (${totalGzipKb} KB <= ${BUDGET_KB} KB gzip).`);
