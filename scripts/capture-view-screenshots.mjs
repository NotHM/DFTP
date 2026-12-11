import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isMobileMode = process.argv.includes('--mobile');
const outArg = process.argv.find((a) => a.startsWith('--out='));
const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const ONLY_IDS = onlyArg
  ? new Set(onlyArg.replace('--only=', '').split(',').map((s) => s.trim()).filter(Boolean))
  : null;

const REPO_ROOT = path.resolve(__dirname, '..');
const VIEWS_OUT_DIR = outArg
  ? path.resolve(REPO_ROOT, outArg.replace('--out=', ''))
  : path.resolve(REPO_ROOT, 'screenshots/views');
const MANIFEST_PATH = path.join(VIEWS_OUT_DIR, 'manifest.json');

const VIEWPORT = isMobileMode
  ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }
  : { width: 1280, height: 860, deviceScaleFactor: 1, mobile: false };

function findChromeBinary() {
  const envPath = process.env.CHROME_BIN;
  const candidates = [
    envPath,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  throw new Error('Could not locate Google Chrome/Chromium binary. Set CHROME_BIN to override.');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = addr && typeof addr === 'object' ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

function checkHttpHealth(baseUrl, timeoutMs = 800) {
  return new Promise((resolve) => {
    const url = new URL('/api/health', baseUrl);
    const req = http.get(url, { timeout: timeoutMs }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.on('timeout', () => {
      req.destroy();
      resolve(false);
    });
  });
}

/**
 * Reuse an already-running DFTP server (e.g. localhost:3000) or boot a temporary
 * production Express instance on an ephemeral port cleanly for headless capture.
 */
async function ensureTargetServer() {
  const preferredUrl = process.env.DFTP_SCREENSHOT_URL || 'http://127.0.0.1:3000';
  if (await checkHttpHealth(preferredUrl)) {
    return { baseUrl: preferredUrl, ownedChild: null };
  }

  const distIndex = path.join(REPO_ROOT, 'dist/index.html');
  const port = await getFreePort();
  const tsxCli = path.join(REPO_ROOT, 'node_modules/tsx/dist/cli.mjs');
  const useProd = fs.existsSync(distIndex);

  const child = spawn(process.execPath, [tsxCli, 'server.ts'], {
    cwd: REPO_ROOT,
    env: {
      ...process.env,
      NODE_ENV: useProd ? 'production' : 'development',
      PORT: String(port),
      DFTP_SKIP_BOOT_AUDIT: '1',
      DFTP_TTS_AUTO_HEAL: '0',
      DISABLE_HMR: 'true',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Temporary DFTP server exited prematurely with code ${child.exitCode}`);
    }
    if (await checkHttpHealth(baseUrl, 500)) {
      return { baseUrl, ownedChild: child };
    }
    await sleep(150);
  }
  child.kill('SIGTERM');
  throw new Error('Timed out waiting for temporary DFTP server to become healthy.');
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http
      .get(url, (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
          } catch (err) {
            reject(err);
          }
        });
      })
      .on('error', reject);
  });
}

class CdpSession {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', (err) => reject(err.error || new Error('CDP WS error')), {
        once: true,
      });
    });

    this.ws.addEventListener('message', (msg) => {
      const data = JSON.parse(String(msg.data));
      if (data.id && this.pending.has(data.id)) {
        const { resolve, reject } = this.pending.get(data.id);
        this.pending.delete(data.id);
        if (data.error) {
          reject(new Error(`CDP error (${data.error.code}): ${data.error.message}`));
        } else {
          resolve(data.result || {});
        }
        return;
      }
      if (data.method && this.events.has(data.method)) {
        for (const fn of this.events.get(data.method)) fn(data.params || {});
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  once(method, timeoutMs = 15_000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error(`Timed out waiting for CDP event ${method}`));
      }, timeoutMs);
      const handler = (params) => {
        cleanup();
        resolve(params);
      };
      const cleanup = () => {
        clearTimeout(timer);
        const list = this.events.get(method) || [];
        this.events.set(
          method,
          list.filter((fn) => fn !== handler)
        );
      };
      const existing = this.events.get(method) || [];
      existing.push(handler);
      this.events.set(method, existing);
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        `Page eval exception: ${res.exceptionDetails.text || res.exceptionDetails.exception?.description}`
      );
    }
    return res.result?.value;
  }

  async close() {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.close();
    }
  }
}

async function launchChromeCdp() {
  const chromeBin = findChromeBinary();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dftp-chrome-shots-'));
  const child = spawn(
    chromeBin,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-extensions',
      '--mute-audio',
      '--remote-debugging-port=0',
      `--user-data-dir=${profileDir}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const wsBrowserUrl = await new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error('Chrome DevTools startup timeout')), 12_000);
    let stderrBuf = '';
    child.stderr?.on('data', (chunk) => {
      stderrBuf += String(chunk);
      const m = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(deadline);
        resolve(m[1]);
      }
    });
    child.once('exit', (code) => {
      clearTimeout(deadline);
      reject(new Error(`Chrome exited prematurely with code ${code}: ${stderrBuf}`));
    });
  });

  const debugOrigin = new URL(wsBrowserUrl).origin.replace('ws://', 'http://');
  const targets = await fetchJson(`${debugOrigin}/json/list`);
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  if (!pageTarget?.webSocketDebuggerUrl) {
    throw new Error('No inspectable Chrome page target found.');
  }

  const cdp = new CdpSession(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: VIEWPORT.width,
    height: VIEWPORT.height,
    deviceScaleFactor: VIEWPORT.deviceScaleFactor,
    mobile: VIEWPORT.mobile,
  });

  const shutdown = async () => {
    await cdp.close();
    if (child.exitCode === null) {
      child.kill('SIGTERM');
      await Promise.race([
        new Promise((r) => child.once('exit', r)),
        sleep(2000).then(() => {
          if (child.exitCode === null) child.kill('SIGKILL');
        }),
      ]);
    }
    await sleep(120);
    try {
      fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 });
    } catch {
      // Ignore macOS Chrome lock cleanup lag on OS temp dir
    }
  };

  return { cdp, shutdown };
}

async function navigateTo(cdp, fullUrl) {
  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url: fullUrl });
  await loaded;
  await cdp.evaluate(`new Promise((resolve) => {
    const check = () => {
      const root = document.getElementById('root');
      if (root && root.children.length > 0) {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      } else {
        setTimeout(check, 50);
      }
    };
    check();
  })`);
  await sleep(220);
}

async function capturePng(cdp, filePath) {
  const { data } = await cdp.send('Page.captureScreenshot', {
    format: 'png',
    fromSurface: true,
  });
  fs.writeFileSync(filePath, Buffer.from(data, 'base64'));
}

const VIEW_SPECS = [
  {
    id: '01-april-fools-hub',
    title: '01 · April Fools Parody Hub',
    subtitle: '/?tab=april_fools · Parody Landing View',
    urlPath: '/?tab=april_fools',
  },
  {
    id: '02-documents-vault',
    title: '02 · Documents & Vault',
    subtitle: '/?tab=documents · IDs & Encrypted Vault',
    urlPath: '/?tab=documents',
  },
  {
    id: '03-stage-1-questioning',
    title: '03 · Stage 1: Questioning',
    subtitle: '/?tab=questioning · Consensual Contact Stage',
    urlPath: '/?tab=questioning',
    prepare: async (cdp) => {
      await cdp.evaluate(
        `document.querySelector('[data-testid="stage-pill-questioning"]')?.click()`
      );
      await sleep(160);
    },
  },
  {
    id: '04-stage-2-investigated',
    title: '04 · Stage 2: Investigated',
    subtitle: '/?tab=questioning · Reasonable Suspicion Stage',
    urlPath: '/?tab=questioning',
    prepare: async (cdp) => {
      await cdp.evaluate(
        `document.querySelector('[data-testid="stage-pill-investigated"]')?.click()`
      );
      await sleep(160);
    },
  },
  {
    id: '05-stage-3-detained',
    title: '05 · Stage 3: Detained Guide',
    subtitle: '/?tab=questioning · Terry Stop Custody Threshold',
    urlPath: '/?tab=questioning',
    prepare: async (cdp) => {
      await cdp.evaluate(
        `document.querySelector('[data-testid="stage-pill-detained"]')?.click()`
      );
      await sleep(160);
    },
  },
  {
    id: '06-stage-4-arrested',
    title: '06 · Stage 4: Arrested Guide',
    subtitle: '/?tab=questioning · Custodial Arrest Threshold',
    urlPath: '/?tab=questioning',
    prepare: async (cdp) => {
      await cdp.evaluate(
        `document.querySelector('[data-testid="stage-pill-arrested"]')?.click()`
      );
      await sleep(160);
    },
  },
  {
    id: '07-stage-5-charged',
    title: '07 · Stage 5: Charged Guide',
    subtitle: '/?tab=questioning · Formal Charge & Counsel Threshold',
    urlPath: '/?tab=questioning',
    prepare: async (cdp) => {
      await cdp.evaluate(
        `document.querySelector('[data-testid="stage-pill-charged"]')?.click()`
      );
      await sleep(160);
    },
  },
  {
    id: '08-questioning-flashcards',
    title: '08 · Questioning Quick Phrases & Cards',
    subtitle: '/?tab=questioning · 1-Click Speak & Flashcards',
    urlPath: '/?tab=questioning',
    prepare: async (cdp) => {
      await cdp.evaluate(
        `document.querySelector('[data-testid="quick-phrase-btn-qp-free"]')?.scrollIntoView({ behavior: 'instant', block: 'start' })`
      );
      await cdp.evaluate(`window.scrollBy(0, -80)`);
      await sleep(160);
    },
  },
  {
    id: '09-questioning-checklist',
    title: '09 · Questioning Lawyer Checklist',
    subtitle: '/?tab=questioning · Duress & Reasonable Person Record',
    urlPath: '/?tab=questioning',
    prepare: async (cdp) => {
      await cdp.evaluate(
        `document.querySelector('[data-testid="questioning-checklist"]')?.scrollIntoView({ behavior: 'instant', block: 'start' })`
      );
      await cdp.evaluate(`window.scrollBy(0, -76)`);
      await sleep(160);
    },
  },
  {
    id: '10-detained-custody-arrested',
    title: '10 · Detained & Arrested Protocol',
    subtitle: '/?tab=detained · Lock, GPS/SMS, 15% Battery Vault',
    urlPath: '/?tab=detained',
  },
  {
    id: '11-detained-flashcards',
    title: '11 · Detained & Custody Cards',
    subtitle: '/?tab=detained · Scenario Flashcards & Immunity Traps',
    urlPath: '/?tab=detained',
    prepare: async (cdp) => {
      await cdp.evaluate(
        `document.querySelector('[data-testid="detained-scenario-all"]')?.scrollIntoView({ behavior: 'instant', block: 'start' })`
      );
      await cdp.evaluate(`window.scrollBy(0, -76)`);
      await sleep(160);
    },
  },
  {
    id: '12-detained-checklist-prompts',
    title: '12 · Detention Checklist & Prompts',
    subtitle: '/?tab=detained · Edwards Invocation & Accountability',
    urlPath: '/?tab=detained',
    prepare: async (cdp) => {
      await cdp.evaluate(
        `document.querySelector('[data-testid="detained-checklist"]')?.scrollIntoView({ behavior: 'instant', block: 'start' })`
      );
      await cdp.evaluate(`window.scrollBy(0, -76)`);
      await sleep(160);
    },
  },
  {
    id: '13-doorstep-warrants',
    title: '13 · Doorstep & Warrants Checker',
    subtitle: '/?tab=detained · Judicial vs Administrative ICE Checks',
    urlPath: '/?tab=detained',
    prepare: async (cdp) => {
      await cdp.evaluate(`(() => {
        const tabs = Array.from(document.querySelectorAll('[aria-label="Detention context"] [role="tab"]'));
        tabs[1]?.click();
      })()`);
      await sleep(180);
    },
  },
  {
    id: '14-laws-and-city-policies',
    title: '14 · Laws & City Policy Quotes',
    subtitle: '/?tab=laws_rights · 56 Cities & Quote Builder',
    urlPath: '/?tab=laws_rights',
  },
  {
    id: '15-know-your-rights',
    title: '15 · Know Your Rights Guides',
    subtitle: '/?tab=laws_rights · Plain-Language Rights Breakdown',
    urlPath: '/?tab=laws_rights',
    prepare: async (cdp) => {
      await cdp.evaluate(`(() => {
        const tabs = Array.from(document.querySelectorAll('[aria-label="Laws and Rights sub-views"] [role="tab"]'));
        tabs[1]?.click();
      })()`);
      await sleep(160);
    },
  },
  {
    id: '16-help-legal-aid',
    title: '16 · Help & Legal Aid',
    subtitle: '/?tab=help · 50-State Directory, Defenders & Plans',
    urlPath: '/?tab=help',
  },
  {
    id: '17-settings-observer',
    title: '17 · Settings & Observer Profile',
    subtitle: '/?tab=settings · Legal Observer Default (Deaf Hidden)',
    urlPath: '/?tab=settings',
  },
  {
    id: '18-settings-voice-and-vault',
    title: '18 · Settings: Offline Voice & Vault',
    subtitle: '/?tab=settings · 272 Pre-Cached MP3s & AES-GCM',
    urlPath: '/?tab=settings',
    prepare: async (cdp) => {
      await cdp.evaluate(`(() => {
        const summaries = Array.from(document.querySelectorAll('summary'));
        const voiceSummary = summaries.find((el) => /Offline AI Voice Engine/i.test(el.textContent || ''));
        const details = voiceSummary?.closest('details');
        if (details && !details.open) voiceSummary.click();
        voiceSummary?.scrollIntoView({ behavior: 'instant', block: 'center' });
      })()`);
      await sleep(220);
    },
  },
  {
    id: '19-left-menu-drawer',
    title: '19 · Left Navigation & Cache Drawer',
    subtitle: 'Slide-Out Menu · Offline Readiness & Language',
    urlPath: '/?tab=questioning',
    prepare: async (cdp) => {
      await cdp.evaluate(`document.querySelector('[data-testid="left-menu-toggle"]')?.click()`);
      await sleep(220);
    },
  },
  {
    id: '20-urgent-fullscreen-modal',
    title: '20 · Urgent Fullscreen Display',
    subtitle: 'High-Visibility Constitutional Card Overlay',
    urlPath: '/?tab=detained',
    prepare: async (cdp) => {
      await cdp.evaluate(`(() => {
        const alertBtn = document.querySelector('header button[aria-label*="Alert" i], header button.bg-red-600');
        alertBtn?.click();
      })()`);
      await sleep(220);
    },
  },
];

async function captureAllViews() {
  fs.mkdirSync(VIEWS_OUT_DIR, { recursive: true });
  for (const file of fs.readdirSync(VIEWS_OUT_DIR)) {
    if (file.endsWith('.png') || file === 'manifest.json') {
      fs.unlinkSync(path.join(VIEWS_OUT_DIR, file));
    }
  }

  const { baseUrl, ownedChild } = await ensureTargetServer();
  console.log(`[screenshots:capture] Using target server at ${baseUrl}`);

  let chrome;
  try {
    chrome = await launchChromeCdp();
    const manifestEntries = [];

    const activeSpecs = ONLY_IDS
      ? VIEW_SPECS.filter((s) => ONLY_IDS.has(s.id))
      : VIEW_SPECS;

    for (let i = 0; i < activeSpecs.length; i++) {
      const spec = activeSpecs[i];
      const fullUrl = new URL(spec.urlPath, baseUrl).toString();
      await navigateTo(chrome.cdp, fullUrl);
      if (spec.prepare) {
        await spec.prepare(chrome.cdp);
      }

      const fileName = `${spec.id}.png`;
      const outPath = path.join(VIEWS_OUT_DIR, fileName);
      await capturePng(chrome.cdp, outPath);

      manifestEntries.push({
        index: i + 1,
        id: spec.id,
        file: fileName,
        title: spec.title,
        subtitle: spec.subtitle,
        urlPath: spec.urlPath,
        width: VIEWPORT.width,
        height: VIEWPORT.height,
        capturedAtIso: new Date().toISOString(),
      });
      console.log(
        `[screenshots:capture] (${i + 1}/${activeSpecs.length}) Saved ${path.relative(REPO_ROOT, outPath)}`
      );
    }

    const manifest = {
      generatedAtIso: new Date().toISOString(),
      baseUrl,
      viewport: VIEWPORT,
      totalViews: manifestEntries.length,
      views: manifestEntries,
    };
    fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2), 'utf8');
    console.log(
      `[screenshots:capture] Complete: ${manifestEntries.length} view screenshots saved cleanly to ${path.relative(REPO_ROOT, VIEWS_OUT_DIR)}.`
    );
  } finally {
    if (chrome) {
      await chrome.shutdown();
    }
    if (ownedChild && ownedChild.exitCode === null) {
      ownedChild.kill('SIGTERM');
    }
  }
}

captureAllViews().catch((err) => {
  console.error('[screenshots:capture] Fatal error:', err);
  process.exit(1);
});
