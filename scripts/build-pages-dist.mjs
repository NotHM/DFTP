#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  detectJsRuntime,
  findOversizedFiles,
  formatBytes,
  REPO_ROOT,
  runCapture,
  runInherit,
  runJsScript,
  runLocalBin,
} from './dev-runtime.mjs';

const args = new Set(process.argv.slice(2));
const skipLint = args.has('--skip-lint');
const skipTests = args.has('--skip-tests');
const rebuildTts = args.has('--rebuild-tts');

function step(msg) {
  console.log(`\n==> ${msg}`);
}

function fail(msg) {
  console.error(`\n[pages:build] ERROR: ${msg}`);
  process.exit(1);
}

const rt = detectJsRuntime();
if (!rt.preferred) {
  fail('No working Node.js or Bun runtime detected.');
}
console.log(
  `[pages:build] Runtime: ${rt.preferred === 'node' ? `Node ${rt.nodeVersion}` : `Bun ${rt.bunVersion} (fallback)`}`
);

// 1. TypeScript lint
if (!skipLint) {
  step('Type-checking TypeScript (tsc --noEmit)');
  const lintRes = runLocalBin('tsc', ['--noEmit']);
  if (!lintRes.ok) {
    fail('TypeScript lint failed.');
  }
}

// 2. Unit tests
if (!skipTests) {
  step('Running unit test suite (src/utils/*.test.ts)');
  if (rt.preferred === 'node') {
    const testRes = runInherit('npx', ['tsx', '--test', 'src/utils/*.test.ts']);
    if (!testRes.ok) {
      fail('Unit test suite failed under Node.');
    }
  } else {
    const testDir = path.join(REPO_ROOT, 'src/utils');
    const testFiles = fs
      .readdirSync(testDir)
      .filter((f) => f.endsWith('.test.ts'))
      .sort();

    for (const file of testFiles) {
      const relPath = path.join('src/utils', file);
      const res = runCapture('bun', ['test', relPath]);
      if (res.ok) {
        console.log(`  [PASS] ${relPath}`);
      } else {
        const combined = `${res.stdout}\n${res.stderr}`;
        const isKnownBunDecompressionGap =
          file === 'ttsPrivacyAndCache.test.ts' &&
          combined.includes('DecompressionStream is not defined') &&
          /7 pass\s+1 fail/i.test(combined);
        if (isKnownBunDecompressionGap) {
          console.warn(
            `  [WARN] ${relPath}: 7/8 passed under Bun ${rt.bunVersion}; 1 phonemizer test needs Node 20+ (DecompressionStream). Full 8/8 runs in GitHub Actions Node 22 CI.`
          );
        } else {
          console.error(combined);
          fail(`Unit test failed in ${relPath}`);
        }
      }
    }
  }
}

// 3. Optional TTS corpus rebuild
const manifestPath = path.join(REPO_ROOT, 'src/data/ttsManifest.json');
if (rebuildTts || !fs.existsSync(manifestPath)) {
  step('Rebuilding pre-cached offline TTS audio corpus');
  const ttsRes = runLocalBin('tsx', [
    'backend/tts/generateTtsCache.ts',
    '--ensure-models',
    '--compress=mp3',
    '--prune-stale',
    '--strict',
  ]);
  if (!ttsRes.ok) {
    fail('TTS cache generation failed.');
  }
}

// 4. Pre-build boundary check
step('Running pre-build boundary audit');
const preBoundary = runJsScript('scripts/verify-boundary.mjs');
if (!preBoundary.ok) {
  fail('Pre-build boundary audit failed.');
}

// 5. Vite production build
step('Building production PWA bundle (vite build)');
const buildRes = runLocalBin('vite', ['build']);
if (!buildRes.ok) {
  fail('Vite production build failed.');
}

// 6. Polish dist/ for GitHub Pages subpath hosting
const distDir = path.join(REPO_ROOT, 'dist');
step('Polishing dist/ for GitHub Pages deployment');

const scratchAistudioDir = path.join(distDir, 'assets', 'aistudio');
if (fs.existsSync(scratchAistudioDir)) {
  fs.rmSync(scratchAistudioDir, { recursive: true, force: true });
  console.log('  - Removed scratch directory: dist/assets/aistudio/');
}

fs.writeFileSync(path.join(distDir, '.nojekyll'), '\n', 'utf8');
console.log('  - Created dist/.nojekyll (disables GitHub Pages Jekyll filtering)');

const indexHtmlPath = path.join(distDir, 'index.html');
const notFoundHtmlPath = path.join(distDir, '404.html');
fs.copyFileSync(indexHtmlPath, notFoundHtmlPath);
console.log('  - Created dist/404.html (SPA deep-link fallback)');

// 7. Comprehensive GitHub Pages Dist Audit
step('Auditing polished dist/ for GitHub Pages readiness');

const requiredFiles = [
  'index.html',
  '404.html',
  '.nojekyll',
  'manifest.webmanifest',
  'registerSW.js',
  'sw.js',
  'icon.svg',
  'apple-touch-icon.png',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'pwa-maskable-512x512.png',
];

for (const rel of requiredFiles) {
  if (!fs.existsSync(path.join(distDir, rel))) {
    fail(`Required Pages asset missing: dist/${rel}`);
  }
}

const html = fs.readFileSync(indexHtmlPath, 'utf8');
const badRootLinks = [...html.matchAll(/\b(?:href|src)="\/(?!\/)([^"]+)"/g)].map((m) => m[0]);
if (badRootLinks.length > 0) {
  fail(
    `Found root-absolute asset URL(s) in dist/index.html that will 404 on GitHub Pages subpaths: ${badRootLinks.join(', ')}`
  );
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const manifestEntries = Object.values(manifest.entries || {});
let missingAudio = 0;
for (const entry of manifestEntries) {
  if (!fs.existsSync(path.join(distDir, entry.file))) {
    missingAudio++;
  }
}
if (missingAudio > 0) {
  fail(`${missingAudio}/${manifestEntries.length} TTS audio files are missing from dist/tts-cache/`);
}

const oversizedDist = findOversizedFiles(distDir, { ignoreDirs: new Set() });
if (oversizedDist.errors.length > 0) {
  fail(
    `dist/ contains file(s) >=95 MB that GitHub Pages will reject: ${oversizedDist.errors
      .map((f) => `${f.file} (${formatBytes(f.sizeBytes)})`)
      .join(', ')}`
  );
}

const postBoundary = runJsScript('scripts/verify-boundary.mjs', ['--require-dist']);
if (!postBoundary.ok) {
  fail('Post-build dist boundary audit failed.');
}

// Compute total dist size & file count
let totalBytes = 0;
let fileCount = 0;
function tally(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) tally(full);
    else if (entry.isFile()) {
      fileCount++;
      totalBytes += fs.statSync(full).size;
    }
  }
}
tally(distDir);

console.log(
  `\n[pages:build] PASS: Polished dist/ ready (${fileCount} files, ${formatBytes(totalBytes)}, ${manifestEntries.length} offline MP3s, 0 subpath/boundary issues).\n`
);
