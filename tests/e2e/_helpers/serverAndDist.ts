import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import { spawn, type ChildProcess } from 'node:child_process';

export const REPO_ROOT = path.resolve(import.meta.dirname, '../../..');

const TEXT_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
  '.json',
  '.html',
  '.css',
  '.svg',
  '.webmanifest',
  '.txt',
  '.md',
]);

export interface BoundaryViolation {
  file: string;
  pattern: string;
  excerpt: string;
}

export const PROHIBITED_BOUNDARY_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'backend/agents path', regex: /backend[/\\]agents/i },
  { label: 'backend/business path', regex: /backend[/\\]business/i },
  { label: 'charter 01 file', regex: /01-constitutional-defense-counsel/i },
  { label: 'charter 02 file', regex: /02-deescalation-ux-simplifier/i },
  { label: 'charter 03 file', regex: /03-evidence-integrity-engineer/i },
  { label: 'charter 04 file', regex: /04-legal-ethics-whitelabel-architect/i },
  { label: 'lean-business-model file', regex: /lean-business-model/i },
  { label: 'whitelabel guide file', regex: /legal-ethical-sales-and-whitelabel-guide/i },
  {
    label: 'Agent 01 charter title',
    regex: /Constitutional & Civil Rights Trial Strategist/i,
  },
  {
    label: 'Agent 02 charter title',
    regex: /De-Escalation & Radical UX Simplifier/i,
  },
  {
    label: 'Agent 03 charter title',
    regex: /Court Evidence & Offline PWA Engineer/i,
  },
  {
    label: 'Agent 04 charter title',
    regex: /Legal Ethics & White-Label Compliance Architect/i,
  },
  { label: 'Firm Pro SKU', regex: /\bFirm Pro\b/ },
  { label: 'White-Label Firm Edition', regex: /\bWhite-Label Firm Edition\b/i },
  { label: 'Lean Canvas', regex: /\bLean Canvas\b/i },
  { label: 'Target ACV', regex: /\bTarget ACV\b/ },
  { label: 'Estimated CAC', regex: /\bEstimated CAC\b/ },
  { label: 'LTV:CAC', regex: /\bLTV:CAC\b/ },
  { label: 'advertisingNotice', regex: /\badvertisingNotice\b/ },
  { label: 'white-label term', regex: /\bwhite-?label\b/i },
  { label: 'pay-per-lead term', regex: /\bpay-per-lead\b/i },
  { label: 'B2B SaaS term', regex: /\bB2B SaaS\b/i },
  { label: 'Business pricing $79-$149/mo', regex: /\$79[–-]\$149\/mo/ },
  { label: 'Business pricing $299-$599/mo', regex: /\$299[–-]\$599\/mo/ },
  { label: 'Business setup $750', regex: /\$750 setup/i },
];

function collectTextFiles(targetPath: string, results: string[]): void {
  if (!fs.existsSync(targetPath)) return;
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    const ext = path.extname(targetPath).toLowerCase();
    if (TEXT_EXTENSIONS.has(ext)) {
      results.push(targetPath);
    }
    return;
  }
  if (!stat.isDirectory()) return;
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    collectTextFiles(path.join(targetPath, entry.name), results);
  }
}

export function scanBoundaryTargets(
  relTargets: string[] = ['src', 'index.html', 'public', 'dist']
): { filesScanned: number; violations: BoundaryViolation[] } {
  const files: string[] = [];
  for (const rel of relTargets) {
    collectTextFiles(path.join(REPO_ROOT, rel), files);
  }
  const violations: BoundaryViolation[] = [];
  for (const filePath of files) {
    const content = fs.readFileSync(filePath, 'utf8');
    for (const { label, regex } of PROHIBITED_BOUNDARY_PATTERNS) {
      const match = regex.exec(content);
      if (match) {
        const idx = match.index;
        const excerpt = content
          .slice(Math.max(0, idx - 30), Math.min(content.length, idx + match[0].length + 30))
          .replace(/\s+/g, ' ');
        violations.push({
          file: path.relative(REPO_ROOT, filePath),
          pattern: label,
          excerpt,
        });
      }
    }
  }
  return { filesScanned: files.length, violations };
}

const AUDIO_CACHE_EXT_RE = /\.(wav|ogg|webm|mp3|m4a|opus)$/i;
const PRECACHE_AUDIO_RE = /\.(wav|ogg|webm|mp3|m4a|opus)/i;

export interface DistInspection {
  distExists: boolean;
  swExists: boolean;
  swContent: string;
  swPrecachesAudio: boolean;
  swPrecachesWav: boolean;
  swHasWasmOfflineSupport: boolean;
  manifestExists: boolean;
  manifest: Record<string, unknown> | null;
  ttsCacheFiles: string[];
  audioCount: number;
  wavCount: number;
  assetsFiles: string[];
}

export function inspectDist(): DistInspection {
  const distDir = path.join(REPO_ROOT, 'dist');
  const swPath = path.join(distDir, 'sw.js');
  const manifestPath = path.join(distDir, 'manifest.webmanifest');
  const ttsCacheDir = path.join(distDir, 'tts-cache');
  const assetsDir = path.join(distDir, 'assets');

  const distExists = fs.existsSync(distDir);
  const swExists = fs.existsSync(swPath);
  const swContent = swExists ? fs.readFileSync(swPath, 'utf8') : '';

  // Workbox precacheAndRoute array contains url entries; check if cached audio files are in precacheAndRoute
  const precacheMatch = swContent.match(/precacheAndRoute\(\[([\s\S]*?)\]\s*(?:,|\))/);
  const precacheSection = precacheMatch ? precacheMatch[1] : '';
  const swPrecachesAudio = PRECACHE_AUDIO_RE.test(precacheSection);
  const swPrecachesWav = /\.wav/i.test(precacheSection);
  const swHasWasmOfflineSupport =
    /\.wasm/i.test(precacheSection) ||
    (/\.wasm/i.test(swContent) && /CacheFirst|StaleWhileRevalidate/i.test(swContent));

  const manifestExists = fs.existsSync(manifestPath);
  let manifest: Record<string, unknown> | null = null;
  if (manifestExists) {
    try {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as Record<string, unknown>;
    } catch {
      manifest = null;
    }
  }

  const ttsCacheFiles = fs.existsSync(ttsCacheDir) ? fs.readdirSync(ttsCacheDir) : [];
  const audioCount = ttsCacheFiles.filter((f) => AUDIO_CACHE_EXT_RE.test(f)).length;
  const wavCount = ttsCacheFiles.filter((f) => f.endsWith('.wav')).length;
  const assetsFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];

  return {
    distExists,
    swExists,
    swContent,
    swPrecachesAudio,
    swPrecachesWav,
    swHasWasmOfflineSupport,
    manifestExists,
    manifest,
    ttsCacheFiles,
    audioCount,
    wavCount,
    assetsFiles,
  };
}

export async function getFreePort(): Promise<number> {
  return await new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

export interface HttpResponseResult {
  status: number;
  headers: http.IncomingHttpHeaders;
  bodyText: string;
  json<T = unknown>(): T;
}

export async function httpRequest(
  urlStr: string,
  opts: { method?: string; headers?: Record<string, string>; body?: string } = {}
): Promise<HttpResponseResult> {
  const parsed = new URL(urlStr);
  return await new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: parsed.hostname,
        port: parsed.port,
        path: `${parsed.pathname}${parsed.search}`,
        method: opts.method || 'GET',
        headers: opts.headers,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          const bodyText = Buffer.concat(chunks).toString('utf8');
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            bodyText,
            json<T = unknown>() {
              return JSON.parse(bodyText) as T;
            },
          });
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(5000, () => {
      req.destroy(new Error(`HTTP timeout for ${urlStr}`));
    });
    if (opts.body) {
      req.write(opts.body);
    }
    req.end();
  });
}

export interface ExpressServerHandle {
  port: number;
  baseUrl: string;
  request: (
    relPath: string,
    opts?: { method?: string; headers?: Record<string, string>; body?: string }
  ) => Promise<HttpResponseResult>;
  stop: () => Promise<void>;
}

export async function startEphemeralExpressServer(): Promise<ExpressServerHandle> {
  const port = await getFreePort();
  const tsxCli = path.join(REPO_ROOT, 'node_modules/tsx/dist/cli.mjs');
  const child: ChildProcess = spawn(process.execPath, [tsxCli, 'server.ts'], {
    cwd: REPO_ROOT,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  let exited = false;
  let exitInfo = '';
  child.once('exit', (code, signal) => {
    exited = true;
    exitInfo = `code=${code}, signal=${signal}`;
  });

  const stop = async () => {
    if (exited) return;
    await new Promise<void>((resolve) => {
      const forceTimer = setTimeout(() => {
        if (!exited) {
          child.kill('SIGKILL');
        }
        resolve();
      }, 2500);
      child.once('exit', () => {
        clearTimeout(forceTimer);
        resolve();
      });
      child.kill('SIGTERM');
    });
  };

  // Poll /api/health until ready (max ~8s)
  const deadline = Date.now() + 8000;
  let ready = false;
  while (Date.now() < deadline) {
    if (exited) {
      throw new Error(`Express child exited prematurely (${exitInfo})`);
    }
    try {
      const res = await httpRequest(`${baseUrl}/api/health`);
      if (res.status === 200) {
        ready = true;
        break;
      }
    } catch {
      // Not listening yet
    }
    await new Promise((r) => setTimeout(r, 120));
  }

  if (!ready) {
    await stop();
    throw new Error(`Timed out waiting for Express /api/health on port ${port}`);
  }

  return {
    port,
    baseUrl,
    request: (relPath, opts) => httpRequest(`${baseUrl}${relPath}`, opts),
    stop,
  };
}
