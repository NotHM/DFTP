#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  findOversizedFiles,
  formatBytes,
  REPO_ROOT,
  resolveGithubAccount,
  runCapture,
  runInherit,
  runJsScript,
  scanWorkspaceSecrets,
} from './dev-runtime.mjs';

function parseArgs(argv) {
  const opts = {
    repo: 'DFTP',
    owner: '',
    visibility: 'public',
    branch: 'main',
    pagesBranch: 'gh-pages',
    description:
      'DFTP — Offline-first Know Your Rights communication PWA, timestamped court recorder, and local use-of-force law reference',
    message: '',
    repoOnly: false,
    pagesOnly: false,
    skipBuild: false,
    skipTests: false,
    dryRun: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--repo' && argv[i + 1]) opts.repo = argv[++i];
    else if (a === '--owner' && argv[i + 1]) opts.owner = argv[++i];
    else if (a === '--visibility' && argv[i + 1]) opts.visibility = argv[++i];
    else if (a === '--branch' && argv[i + 1]) opts.branch = argv[++i];
    else if (a === '--pages-branch' && argv[i + 1]) opts.pagesBranch = argv[++i];
    else if (a === '--description' && argv[i + 1]) opts.description = argv[++i];
    else if (a === '--message' && argv[i + 1]) opts.message = argv[++i];
    else if (a === '--repo-only') opts.repoOnly = true;
    else if (a === '--pages-only') opts.pagesOnly = true;
    else if (a === '--skip-build') opts.skipBuild = true;
    else if (a === '--skip-tests') opts.skipTests = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else {
      console.error(`[deploy] Unknown argument: ${a}`);
      process.exit(1);
    }
  }
  return opts;
}

function printHelp() {
  console.log(`
DFTP GitHub & GitHub Pages Publisher

Usage:
  node scripts/deploy-github.mjs [options]

Options:
  --repo <name>          GitHub repository name (default: DFTP)
  --owner <login>        GitHub username/org (default: active gh auth user)
  --visibility <mode>    public | private (default: public)
  --branch <name>        Primary source branch (default: main)
  --pages-branch <name>  GitHub Pages branch (default: gh-pages)
  --message <msg>        Custom git commit message
  --repo-only            Push source repository only (skip GitHub Pages deploy)
  --pages-only           Build & push dist/ to GitHub Pages only
  --skip-build           Publish existing dist/ without running pages:build
  --skip-tests           Skip unit tests during pages:build
  --dry-run              Run preflight checks and print steps without pushing
  -h, --help             Show this help message
`);
}

function step(msg) {
  console.log(`\n==> ${msg}`);
}

function fail(msg) {
  console.error(`\n[deploy] ERROR: ${msg}`);
  process.exit(1);
}

function sleepMs(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function ensureGitRepoAndIdentity(opts, gh) {
  const inRepo = runCapture('git', ['rev-parse', '--is-inside-work-tree']);
  if (!inRepo.ok) {
    step(`Initializing git repository on branch "${opts.branch}"`);
    if (!opts.dryRun) {
      const initRes = runInherit('git', ['init', '-b', opts.branch]);
      if (!initRes.ok) fail('git init failed.');
    }
  }

  const userName = runCapture('git', ['config', 'user.name']).stdout;
  const userEmail = runCapture('git', ['config', 'user.email']).stdout;
  if (!userName || !userEmail) {
    step(`Setting repo-local git author: ${gh.displayName} <${gh.noreplyEmail}>`);
    if (!opts.dryRun) {
      if (!userName) runInherit('git', ['config', 'user.name', gh.displayName]);
      if (!userEmail) runInherit('git', ['config', 'user.email', gh.noreplyEmail]);
    }
  }
}

function ensureRemoteAndGithubRepo(opts, fullSlug, repoUrl, pagesUrl) {
  const viewRes = runCapture('gh', ['repo', 'view', fullSlug, '--json', 'name,visibility,url']);
  const remoteRes = runCapture('git', ['remote', 'get-url', 'origin']);

  if (!viewRes.ok) {
    step(`Creating ${opts.visibility} GitHub repository: ${fullSlug}`);
    if (opts.dryRun) {
      console.log(`  [dry-run] Would run: gh repo create ${fullSlug} --${opts.visibility} --description "${opts.description}"`);
      return;
    }
    const visFlag = opts.visibility === 'private' ? '--private' : '--public';
    const createRes = runInherit('gh', [
      'repo',
      'create',
      fullSlug,
      visFlag,
      '--description',
      opts.description,
      '--homepage',
      pagesUrl,
    ]);
    if (!createRes.ok) fail(`Failed to create GitHub repository ${fullSlug}.`);
  } else {
    console.log(`  Repository already exists: ${repoUrl}`);
    if (!opts.dryRun) {
      runCapture('gh', ['repo', 'edit', fullSlug, '--homepage', pagesUrl, '--description', opts.description]);
    }
  }

  if (!opts.dryRun) {
    if (!remoteRes.ok) {
      const addRes = runInherit('git', ['remote', 'add', 'origin', `${repoUrl}.git`]);
      if (!addRes.ok) fail('Failed to add origin remote.');
    } else if (!remoteRes.stdout.includes(fullSlug)) {
      console.log(`  Updating origin remote -> ${repoUrl}.git`);
      runInherit('git', ['remote', 'set-url', 'origin', `${repoUrl}.git`]);
    }

    // Add helpful GitHub repository topics
    const topics = [
      'know-your-rights',
      'pwa',
      'offline-first',
      'accessibility',
      'react',
      'typescript',
      'vite',
    ];
    const topicArgs = ['api', '--method', 'PUT', `repos/${fullSlug}/topics`, '-H', 'Accept: application/vnd.github+json'];
    for (const t of topics) topicArgs.push('-f', `names[]=${t}`);
    runCapture('gh', topicArgs);
  }
}

function pushSourceBranch(opts) {
  step(`Staging & pushing source code to origin/${opts.branch}`);
  if (opts.dryRun) {
    console.log(`  [dry-run] Would stage files, commit if dirty, and push to origin/${opts.branch}`);
    return;
  }

  const currentBranch = runCapture('git', ['branch', '--show-current']).stdout;
  if (currentBranch && currentBranch !== opts.branch) {
    runInherit('git', ['branch', '-M', opts.branch]);
  }

  const addRes = runInherit('git', ['add', '-A']);
  if (!addRes.ok) fail('git add -A failed.');

  const statusRes = runCapture('git', ['status', '--porcelain']);
  const hasHead = runCapture('git', ['rev-parse', '--verify', 'HEAD']).ok;

  if (statusRes.stdout.length > 0 || !hasHead) {
    const commitMsg =
      opts.message ||
      (hasHead
        ? `chore: update DFTP source and developer tooling (${new Date().toISOString().slice(0, 10)})`
        : 'feat: initial public release of DFTP Know Your Rights PWA & developer tooling');
    const commitRes = runInherit('git', ['commit', '-m', commitMsg]);
    if (!commitRes.ok) fail('git commit failed.');
  } else {
    console.log('  Working tree clean — nothing new to commit.');
  }

  const pushRes = runInherit('git', ['push', '-u', 'origin', opts.branch]);
  if (!pushRes.ok) fail(`Failed to push ${opts.branch} to origin.`);
}

function publishDistToGhPages(opts, repoUrl, gh) {
  const distDir = path.join(REPO_ROOT, 'dist');
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    fail('dist/index.html does not exist. Run pages:build first.');
  }

  step(`Publishing polished dist/ to orphan branch "${opts.pagesBranch}"`);
  if (opts.dryRun) {
    console.log(`  [dry-run] Would copy dist/ to isolated temp repo and force-push ${opts.pagesBranch} to ${repoUrl}.git`);
    return;
  }

  const sourceSha = runCapture('git', ['rev-parse', '--short', 'HEAD']).stdout || 'local';
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dftp-gh-pages-'));

  try {
    fs.cpSync(distDir, tempDir, { recursive: true });

    const runTmp = (cmd, args) => {
      const r = runCapture(cmd, args, { cwd: tempDir });
      if (!r.ok) {
        fail(`${cmd} ${args.join(' ')} failed in Pages staging dir:\n${r.stderr || r.stdout}`);
      }
      return r;
    };

    runTmp('git', ['init', '-b', opts.pagesBranch]);
    runTmp('git', ['config', 'user.name', gh.displayName]);
    runTmp('git', ['config', 'user.email', gh.noreplyEmail]);
    runTmp('git', ['remote', 'add', 'origin', `${repoUrl}.git`]);
    runTmp('git', ['add', '-A']);
    runTmp('git', [
      'commit',
      '-m',
      `deploy(pages): publish polished dist from ${sourceSha} (${new Date().toISOString()})`,
    ]);

    const pushRes = runInherit('git', ['push', '--force', 'origin', opts.pagesBranch], { cwd: tempDir });
    if (!pushRes.ok) fail(`Failed to push ${opts.pagesBranch} to origin.`);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function configureAndVerifyGithubPages(opts, fullSlug, expectedPagesUrl) {
  step(`Enabling & verifying GitHub Pages on ${fullSlug} (${opts.pagesBranch} / root)`);
  if (opts.dryRun) {
    console.log(`  [dry-run] Would configure GitHub Pages for ${fullSlug} -> ${expectedPagesUrl}`);
    return expectedPagesUrl;
  }

  const getPages = runCapture('gh', ['api', `repos/${fullSlug}/pages`]);
  if (!getPages.ok) {
    const createPages = runCapture('gh', [
      'api',
      '--method',
      'POST',
      `repos/${fullSlug}/pages`,
      '-H',
      'Accept: application/vnd.github+json',
      '-f',
      `source[branch]=${opts.pagesBranch}`,
      '-f',
      'source[path]=/',
    ]);
    if (!createPages.ok) {
      fail(`Unable to enable GitHub Pages: ${createPages.stderr || createPages.stdout}`);
    }
    console.log('  Enabled GitHub Pages from gh-pages branch.');
  } else {
    const current = JSON.parse(getPages.stdout);
    const curBranch = current?.source?.branch;
    const curPath = current?.source?.path;
    if (curBranch !== opts.pagesBranch || curPath !== '/') {
      const updatePages = runCapture('gh', [
        'api',
        '--method',
        'PUT',
        `repos/${fullSlug}/pages`,
        '-H',
        'Accept: application/vnd.github+json',
        '-f',
        'build_type=legacy',
        '-f',
        `source[branch]=${opts.pagesBranch}`,
        '-f',
        'source[path]=/',
      ]);
      if (!updatePages.ok) {
        console.warn(`  [WARN] Could not update Pages source: ${updatePages.stderr || updatePages.stdout}`);
      } else {
        console.log(`  Updated GitHub Pages source -> ${opts.pagesBranch} (/).`);
      }
    } else {
      console.log(`  GitHub Pages already configured for ${opts.pagesBranch} (/).`);
    }
  }

  // Poll Pages status up to 45s to report live readiness
  let liveUrl = expectedPagesUrl;
  let finalStatus = 'building';
  for (let attempt = 1; attempt <= 9; attempt++) {
    const check = runCapture('gh', ['api', `repos/${fullSlug}/pages`]);
    if (check.ok && check.stdout) {
      const info = JSON.parse(check.stdout);
      if (info.html_url) liveUrl = info.html_url;
      finalStatus = info.status || 'unknown';
      if (finalStatus === 'built') {
        // Attempt to enforce HTTPS once built (best-effort; certificate may still provision)
        runCapture('gh', [
          'api',
          '--method',
          'PUT',
          `repos/${fullSlug}/pages`,
          '-H',
          'Accept: application/vnd.github+json',
          '-F',
          'https_enforced=true',
          '-f',
          `source[branch]=${opts.pagesBranch}`,
          '-f',
          'source[path]=/',
        ]);
        break;
      }
      if (finalStatus === 'errored') {
        fail('GitHub Pages reported build status: errored.');
      }
    }
    if (attempt < 9) {
      console.log(`  Pages build status: ${finalStatus} (waiting 5s, attempt ${attempt}/9)...`);
      sleepMs(5000);
    }
  }

  console.log(`  GitHub Pages status: ${finalStatus} -> ${liveUrl}`);
  return liveUrl;
}

// === Main Execution ===
const opts = parseArgs(process.argv.slice(2));
if (opts.help) {
  printHelp();
  process.exit(0);
}

step('Running preflight checks (GitHub auth, secret scan, file size guard, boundary)');
const gh = resolveGithubAccount();
if (!gh.authenticated) {
  fail(`GitHub CLI is not authenticated: ${gh.detail}. Run "gh auth login".`);
}

const owner = opts.owner || gh.login;
const fullSlug = `${owner}/${opts.repo}`;
const repoUrl = `https://github.com/${fullSlug}`;
const expectedPagesUrl = `https://${owner}.github.io/${opts.repo}/`;

console.log(`  Target repo : ${repoUrl} (${opts.visibility})`);
console.log(`  Pages URL   : ${expectedPagesUrl}`);
if (opts.dryRun) console.log('  Mode        : DRY RUN (no git/GitHub mutations)');

const secrets = scanWorkspaceSecrets(REPO_ROOT);
if (secrets.length > 0) {
  fail(
    `Secret scan blocked push! Found ${secrets.length} potential secret(s): ${secrets
      .map((s) => `${s.file}:${s.line} (${s.label})`)
      .join(', ')}`
  );
}

const oversized = findOversizedFiles(REPO_ROOT);
if (oversized.errors.length > 0) {
  fail(
    `Large file guard blocked push! Files >=95 MB: ${oversized.errors
      .map((f) => `${f.file} (${formatBytes(f.sizeBytes)})`)
      .join(', ')}`
  );
}

const boundary = runJsScript('scripts/verify-boundary.mjs');
if (!boundary.ok) fail('Boundary isolation check failed.');

if (!opts.pagesOnly) {
  ensureGitRepoAndIdentity(opts, gh);
  ensureRemoteAndGithubRepo(opts, fullSlug, repoUrl, expectedPagesUrl);
  pushSourceBranch(opts);
}

let livePagesUrl = expectedPagesUrl;
if (!opts.repoOnly) {
  if (!opts.skipBuild) {
    const buildArgs = opts.skipTests ? ['--skip-tests'] : [];
    const buildRes = runJsScript('scripts/build-pages-dist.mjs', buildArgs);
    if (!buildRes.ok) fail('Polished Pages dist build failed.');
  }
  publishDistToGhPages(opts, repoUrl, gh);
  livePagesUrl = configureAndVerifyGithubPages(opts, fullSlug, expectedPagesUrl);
}

console.log('\n========================================');
console.log('DFTP Release Summary');
console.log(`  Repository : ${repoUrl}`);
if (!opts.repoOnly) {
  console.log(`  Live Pages : ${livePagesUrl}`);
}
console.log('========================================\n');
