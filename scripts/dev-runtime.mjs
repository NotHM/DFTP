import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const REPO_ROOT = path.resolve(import.meta.dirname, '..');

export const SECRET_PATTERNS = [
  { label: 'Google API key', regex: /AIza[0-9A-Za-z_-]{35}/ },
  { label: 'GitHub PAT (classic)', regex: /ghp_[0-9A-Za-z]{36}/ },
  { label: 'GitHub OAuth token', regex: /gho_[0-9A-Za-z]{36}/ },
  { label: 'GitHub fine-grained PAT', regex: /github_pat_[0-9A-Za-z_]{22,}/ },
  { label: 'AWS access key', regex: /AKIA[0-9A-Z]{16}/ },
  { label: 'OpenAI/Anthropic-style secret key', regex: /\bsk-[0-9A-Za-z_-]{24,}\b/ },
  { label: 'Private key block', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
];

const IGNORED_SCAN_DIRS = new Set([
  '.git',
  'node_modules',
  '.cache',
  'dist',
  'dev-dist',
  '.aistudio',
  '.gh-pages-tmp',
]);

const TEXT_SCAN_EXTS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
  '.json',
  '.html',
  '.css',
  '.md',
  '.yml',
  '.yaml',
  '.txt',
  '.sh',
  '.env',
]);

export function runCapture(command, args, opts = {}) {
  const res = spawnSync(command, args, {
    cwd: opts.cwd || REPO_ROOT,
    encoding: 'utf8',
    env: opts.env || process.env,
    maxBuffer: 25 * 1024 * 1024,
  });
  return {
    ok: res.status === 0 && !res.error,
    status: res.status ?? 1,
    stdout: (res.stdout || '').trim(),
    stderr: (res.stderr || '').trim(),
    error: res.error ? res.error.message : '',
  };
}

export function runInherit(command, args, opts = {}) {
  const res = spawnSync(command, args, {
    cwd: opts.cwd || REPO_ROOT,
    stdio: 'inherit',
    env: opts.env || process.env,
  });
  return {
    ok: res.status === 0 && !res.error,
    status: res.status ?? 1,
    error: res.error ? res.error.message : '',
  };
}

let cachedRuntime = null;

export function detectJsRuntime() {
  if (cachedRuntime) return cachedRuntime;

  const nodeCheck = runCapture('node', ['-v']);
  const bunCheck = runCapture('bun', ['--version']);

  const nodeHealthy = nodeCheck.ok && /^v\d+\./.test(nodeCheck.stdout);
  const bunHealthy = bunCheck.ok && /^\d+\./.test(bunCheck.stdout);

  const nodeError = nodeHealthy
    ? null
    : nodeCheck.stderr || nodeCheck.error || `node exited with code ${nodeCheck.status}`;

  cachedRuntime = {
    nodeHealthy,
    nodeVersion: nodeHealthy ? nodeCheck.stdout : null,
    nodeError,
    bunHealthy,
    bunVersion: bunHealthy ? bunCheck.stdout : null,
    preferred: nodeHealthy ? 'node' : bunHealthy ? 'bun' : null,
  };
  return cachedRuntime;
}

export function runJsScript(scriptRelPath, scriptArgs = [], opts = {}) {
  const rt = detectJsRuntime();
  const absScript = path.isAbsolute(scriptRelPath)
    ? scriptRelPath
    : path.join(REPO_ROOT, scriptRelPath);

  if (rt.preferred === 'node') {
    return (opts.capture ? runCapture : runInherit)('node', [absScript, ...scriptArgs], opts);
  }
  if (rt.preferred === 'bun') {
    return (opts.capture ? runCapture : runInherit)('bun', [absScript, ...scriptArgs], opts);
  }
  throw new Error('Neither a working Node.js nor Bun runtime was found on PATH.');
}

export function runLocalBin(binName, binArgs = [], opts = {}) {
  const rt = detectJsRuntime();
  const binPath = path.join(REPO_ROOT, 'node_modules', '.bin', binName);

  if (rt.preferred === 'node') {
    return (opts.capture ? runCapture : runInherit)(binPath, binArgs, opts);
  }
  if (rt.preferred === 'bun') {
    return (opts.capture ? runCapture : runInherit)('bun', ['--bun', binPath, ...binArgs], opts);
  }
  throw new Error(`Unable to execute local binary "${binName}": no working Node or Bun runtime.`);
}

export function resolveGithubAccount() {
  const ghCheck = runCapture('gh', ['auth', 'status']);
  if (!ghCheck.ok) {
    return {
      authenticated: false,
      detail: ghCheck.stderr || ghCheck.stdout || ghCheck.error || 'gh CLI not authenticated',
    };
  }
  const userCheck = runCapture('gh', ['api', 'user', '--jq', '[.login, (.id|tostring), (.name // "")] | join("|")']);
  if (!userCheck.ok || !userCheck.stdout) {
    return {
      authenticated: false,
      detail: userCheck.stderr || 'Unable to query GitHub user profile via gh api.',
    };
  }
  const [login, id, displayName] = userCheck.stdout.split('|');
  const noreplyEmail = id && login ? `${id}+${login}@users.noreply.github.com` : `${login}@users.noreply.github.com`;
  return {
    authenticated: true,
    login,
    id,
    displayName: displayName || login,
    noreplyEmail,
    statusText: ghCheck.stdout || ghCheck.stderr,
  };
}

function walkWorkspaceFiles(dir, out, ignoreDirs = IGNORED_SCAN_DIRS) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignoreDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkWorkspaceFiles(full, out, ignoreDirs);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
}

export function scanWorkspaceSecrets(rootDir = REPO_ROOT) {
  const files = [];
  walkWorkspaceFiles(rootDir, files);
  const findings = [];

  for (const file of files) {
    const rel = path.relative(rootDir, file);
    const ext = path.extname(file).toLowerCase();
    const base = path.basename(file);
    if (!TEXT_SCAN_EXTS.has(ext) && !base.startsWith('.env')) continue;
    if (base === '.env.example') continue;

    let stat;
    try {
      stat = fs.statSync(file);
    } catch {
      continue;
    }
    if (stat.size > 2 * 1024 * 1024) continue;

    const text = fs.readFileSync(file, 'utf8');
    for (const { label, regex } of SECRET_PATTERNS) {
      const m = regex.exec(text);
      if (m) {
        const line = text.slice(0, m.index).split(/\r?\n/).length;
        findings.push({ file: rel, line, label });
      }
    }
  }
  return findings;
}

export function findOversizedFiles(rootDir = REPO_ROOT, opts = {}) {
  const warnBytes = opts.warnBytes ?? 50 * 1024 * 1024;
  const errorBytes = opts.errorBytes ?? 95 * 1024 * 1024;
  const ignoreDirs = opts.ignoreDirs ?? IGNORED_SCAN_DIRS;

  const files = [];
  walkWorkspaceFiles(rootDir, files, ignoreDirs);

  const warnings = [];
  const errors = [];

  for (const file of files) {
    let stat;
    try {
      stat = fs.statSync(file);
    } catch {
      continue;
    }
    const rel = path.relative(rootDir, file);
    if (stat.size >= errorBytes) {
      errors.push({ file: rel, sizeBytes: stat.size });
    } else if (stat.size >= warnBytes) {
      warnings.push({ file: rel, sizeBytes: stat.size });
    }
  }

  return { warnings, errors };
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
