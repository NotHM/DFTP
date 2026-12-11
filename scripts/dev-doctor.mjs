#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {
  detectJsRuntime,
  findOversizedFiles,
  formatBytes,
  REPO_ROOT,
  resolveGithubAccount,
  runCapture,
  runJsScript,
  scanWorkspaceSecrets,
} from './dev-runtime.mjs';

const args = new Set(process.argv.slice(2));
const strictMode = args.has('--strict');
const jsonMode = args.has('--json');

const checks = [];
function addCheck(name, status, detail, hint = '') {
  checks.push({ name, status, detail, hint });
}

// 1. JS Runtime check
const rt = detectJsRuntime();
if (rt.nodeHealthy) {
  addCheck('Node.js Runtime', 'pass', `Node ${rt.nodeVersion}${rt.bunHealthy ? ` (Bun ${rt.bunVersion} also available)` : ''}`);
} else if (rt.bunHealthy) {
  const isLlhttp = /libllhttp/i.test(rt.nodeError || '');
  addCheck(
    'Node.js Runtime',
    'warn',
    `System node failed (${(rt.nodeError || '').split('\n')[0]}); using Bun ${rt.bunVersion} fallback`,
    isLlhttp ? 'Fix Homebrew Node linkage with: brew reinstall node' : 'Install/repair Node.js 20.19+ or 22+'
  );
} else {
  addCheck('Node.js Runtime', 'fail', 'Neither Node.js nor Bun is runnable on PATH.');
}

// 2. Git & Remote status
const gitVer = runCapture('git', ['--version']);
if (!gitVer.ok) {
  addCheck('Git CLI', 'fail', 'git is not installed on PATH.');
} else {
  const inRepo = runCapture('git', ['rev-parse', '--is-inside-work-tree']);
  if (!inRepo.ok) {
    addCheck(
      'Git Repository',
      'warn',
      'Directory is not initialized as a git repository yet.',
      'Run: npm run deploy:github (or bun scripts/deploy-github.mjs) to initialize and push.'
    );
  } else {
    const branch = runCapture('git', ['branch', '--show-current']).stdout || '(detached)';
    const origin = runCapture('git', ['remote', 'get-url', 'origin']);
    const userName = runCapture('git', ['config', 'user.name']).stdout;
    const userEmail = runCapture('git', ['config', 'user.email']).stdout;
    addCheck(
      'Git Repository',
      'pass',
      `branch=${branch}, origin=${origin.ok ? origin.stdout : 'not set'}, author=${userName || 'unset'} <${userEmail || 'unset'}>`
    );
  }
}

// 3. GitHub CLI auth
const gh = resolveGithubAccount();
if (gh.authenticated) {
  addCheck('GitHub CLI (gh)', 'pass', `Authenticated as ${gh.login} (${gh.noreplyEmail})`);
} else {
  addCheck('GitHub CLI (gh)', 'fail', gh.detail, 'Run: gh auth login');
}

// 4. Secret Hygiene Scan
const secrets = scanWorkspaceSecrets(REPO_ROOT);
if (secrets.length === 0) {
  addCheck('Secret Hygiene Scan', 'pass', '0 accidental API keys or private keys detected');
} else {
  addCheck(
    'Secret Hygiene Scan',
    'fail',
    `${secrets.length} potential secret(s): ${secrets.map((s) => `${s.file}:${s.line} (${s.label})`).join(', ')}`,
    'Remove secrets and verify .gitignore before pushing publicly.'
  );
}

// 5. GitHub Large-File Guard (<95 MB)
const oversized = findOversizedFiles(REPO_ROOT);
if (oversized.errors.length > 0) {
  addCheck(
    'GitHub File Size Guard',
    'fail',
    `Files >=95 MB: ${oversized.errors.map((f) => `${f.file} (${formatBytes(f.sizeBytes)})`).join(', ')}`,
    'Add large artifacts to .gitignore or Git LFS.'
  );
} else if (oversized.warnings.length > 0) {
  addCheck(
    'GitHub File Size Guard',
    'warn',
    `Files >=50 MB: ${oversized.warnings.map((f) => `${f.file} (${formatBytes(f.sizeBytes)})`).join(', ')}`
  );
} else {
  addCheck('GitHub File Size Guard', 'pass', 'All trackable source files are safely under GitHub limits');
}

// 6. TTS Manifest & Audio Parity
const manifestPath = path.join(REPO_ROOT, 'src/data/ttsManifest.json');
const ttsDir = path.join(REPO_ROOT, 'public/tts-cache');
if (!fs.existsSync(manifestPath) || !fs.existsSync(ttsDir)) {
  addCheck('Offline TTS Cache', 'warn', 'Missing src/data/ttsManifest.json or public/tts-cache/', 'Run: npm run tts:build');
} else {
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const entries = Object.values(manifest.entries || {});
    const missing = entries.filter((e) => !fs.existsSync(path.join(REPO_ROOT, 'public', e.file)));
    if (missing.length > 0) {
      addCheck('Offline TTS Cache', 'fail', `${missing.length}/${entries.length} manifest audio files missing in public/tts-cache/`, 'Run: npm run tts:build');
    } else {
      addCheck('Offline TTS Cache', 'pass', `${entries.length}/${entries.length} pre-cached MP3 clips verified in public/tts-cache/`);
    }
  } catch (err) {
    addCheck('Offline TTS Cache', 'fail', `Invalid ttsManifest.json: ${err instanceof Error ? err.message : String(err)}`);
  }
}

// 7. Boundary Isolation Audit
const boundary = runJsScript('scripts/verify-boundary.mjs', [], { capture: true });
if (boundary.ok) {
  addCheck('Boundary Isolation', 'pass', boundary.stdout || '0 boundary violations');
} else {
  addCheck('Boundary Isolation', 'fail', boundary.stderr || boundary.stdout || 'Boundary verification failed');
}

// 8. Polished dist/ Readiness
const distDir = path.join(REPO_ROOT, 'dist');
if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  addCheck('GitHub Pages dist/', 'warn', 'dist/index.html not built yet', 'Run: npm run pages:build');
} else {
  const hasNoJekyll = fs.existsSync(path.join(distDir, '.nojekyll'));
  const has404 = fs.existsSync(path.join(distDir, '404.html'));
  const hasSw = fs.existsSync(path.join(distDir, 'sw.js'));
  const hasScratch = fs.existsSync(path.join(distDir, 'assets', 'aistudio'));
  if (hasNoJekyll && has404 && hasSw && !hasScratch) {
    addCheck('GitHub Pages dist/', 'pass', 'Polished dist/ ready (.nojekyll, 404.html, sw.js present; scratch assets excluded)');
  } else {
    const issues = [];
    if (!hasNoJekyll) issues.push('missing .nojekyll');
    if (!has404) issues.push('missing 404.html');
    if (!hasSw) issues.push('missing sw.js');
    if (hasScratch) issues.push('unstripped dist/assets/aistudio/');
    addCheck('GitHub Pages dist/', 'warn', `dist/ needs polish (${issues.join(', ')})`, 'Run: npm run pages:build');
  }
}

const failCount = checks.filter((c) => c.status === 'fail').length;
const warnCount = checks.filter((c) => c.status === 'warn').length;

if (jsonMode) {
  console.log(JSON.stringify({ ok: failCount === 0 && (!strictMode || warnCount === 0), failCount, warnCount, checks }, null, 2));
} else {
  console.log('\n=== DFTP Developer Doctor ===\n');
  for (const c of checks) {
    const tag = c.status === 'pass' ? '[PASS]' : c.status === 'warn' ? '[WARN]' : '[FAIL]';
    console.log(`${tag} ${c.name}: ${c.detail}`);
    if (c.hint) console.log(`       -> ${c.hint}`);
  }
  console.log(`\nSummary: ${checks.length - failCount - warnCount} passed, ${warnCount} warning(s), ${failCount} failed.\n`);
}

if (failCount > 0 || (strictMode && warnCount > 0)) {
  process.exit(1);
}
