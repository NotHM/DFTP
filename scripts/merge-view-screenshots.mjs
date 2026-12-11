import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const VIEWS_DIR = path.resolve(REPO_ROOT, 'screenshots/views');
const MANIFEST_PATH = path.join(VIEWS_DIR, 'manifest.json');
const MERGED_OUT_PATH = path.resolve(REPO_ROOT, 'screenshots/all-views-merged.png');

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildHeaderSvg(width, height, totalViews, viewportText, generatedAtIso) {
  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <defs>
        <linearGradient id="hdrBg" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#0f172a" />
          <stop offset="50%" stop-color="#1e293b" />
          <stop offset="100%" stop-color="#0f172a" />
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#hdrBg)" />
      <rect x="0" y="${height - 2}" width="${width}" height="2" fill="#334155" />
      <text x="36" y="42" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="26" font-weight="800" fill="#f8fafc">
        DFTP · Complete App Views &amp; Encounter Stages Matrix
      </text>
      <text x="36" y="70" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="14" font-weight="600" fill="#94a3b8">
        ${escapeXml(`${totalViews} views merged · Viewport ${viewportText} · Generated ${generatedAtIso}`)}
      </text>
    </svg>
  `);
}

function buildTileChromeSvg(cardWidth, cardHeight, titleBarHeight, title, subtitle) {
  return Buffer.from(`
    <svg xmlns="http://www.w3.org/2000/svg" width="${cardWidth}" height="${cardHeight}">
      <rect x="0" y="0" width="${cardWidth}" height="${cardHeight}" rx="14" ry="14" fill="#1e293b" stroke="#475569" stroke-width="2" />
      <rect x="1" y="1" width="${cardWidth - 2}" height="${titleBarHeight}" rx="13" ry="13" fill="#0f172a" />
      <rect x="1" y="${titleBarHeight - 8}" width="${cardWidth - 2}" height="9" fill="#0f172a" />
      <line x1="1" y1="${titleBarHeight}" x2="${cardWidth - 1}" y2="${titleBarHeight}" stroke="#334155" stroke-width="1" />
      <text x="16" y="24" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="15" font-weight="800" fill="#f8fafc">
        ${escapeXml(title)}
      </text>
      <text x="16" y="43" font-family="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="12" font-weight="500" fill="#94a3b8">
        ${escapeXml(subtitle)}
      </text>
    </svg>
  `);
}

function loadCapturedViews() {
  if (!fs.existsSync(VIEWS_DIR)) {
    throw new Error(
      `Screenshots folder missing (${path.relative(REPO_ROOT, VIEWS_DIR)}). Run npm run screenshots:capture first.`
    );
  }

  if (fs.existsSync(MANIFEST_PATH)) {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    const valid = (manifest.views || []).filter((v) =>
      fs.existsSync(path.join(VIEWS_DIR, v.file))
    );
    if (valid.length > 0) {
      return {
        views: valid,
        viewportText: manifest.viewport
          ? `${manifest.viewport.width}x${manifest.viewport.height}`
          : '1280x860',
        generatedAtIso: manifest.generatedAtIso || new Date().toISOString(),
      };
    }
  }

  const files = fs
    .readdirSync(VIEWS_DIR)
    .filter((f) => f.endsWith('.png'))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  return {
    views: files.map((file, idx) => ({
      index: idx + 1,
      file,
      title: file.replace(/\.png$/i, '').replace(/[-_]+/g, ' '),
      subtitle: file,
    })),
    viewportText: 'unknown',
    generatedAtIso: new Date().toISOString(),
  };
}

async function mergeAllScreenshots() {
  const { views, viewportText, generatedAtIso } = loadCapturedViews();
  if (views.length === 0) {
    throw new Error('No captured PNG screenshots found to merge. Run npm run screenshots:capture first.');
  }

  const colsArg = process.argv.find((a) => a.startsWith('--cols='));
  const cols = colsArg
    ? Math.max(1, Number.parseInt(colsArg.replace('--cols=', ''), 10) || 4)
    : Math.min(4, views.length);
  const rows = Math.ceil(views.length / cols);

  const imgWidth = 580;
  const imgHeight = 390;
  const titleBarHeight = 54;
  const cardPad = 6;
  const cardWidth = imgWidth + cardPad * 2;
  const cardHeight = titleBarHeight + imgHeight + cardPad;
  const outerPad = 32;
  const gutter = 24;
  const headerHeight = 92;

  const canvasWidth = outerPad * 2 + cols * cardWidth + (cols - 1) * gutter;
  const canvasHeight = headerHeight + outerPad + rows * cardHeight + (rows - 1) * gutter + outerPad;

  const compositeLayers = [
    {
      input: buildHeaderSvg(canvasWidth, headerHeight, views.length, viewportText, generatedAtIso),
      left: 0,
      top: 0,
    },
  ];

  for (let idx = 0; idx < views.length; idx++) {
    const view = views[idx];
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const x = outerPad + col * (cardWidth + gutter);
    const y = headerHeight + outerPad + row * (cardHeight + gutter);

    const tileChrome = buildTileChromeSvg(
      cardWidth,
      cardHeight,
      titleBarHeight,
      view.title || view.file,
      view.subtitle || ''
    );

    const shotPath = path.join(VIEWS_DIR, view.file);
    const resizedShot = await sharp(shotPath)
      .resize(imgWidth, imgHeight, {
        fit: 'contain',
        background: { r: 15, g: 23, b: 42, alpha: 1 },
      })
      .png()
      .toBuffer();

    compositeLayers.push(
      { input: tileChrome, left: x, top: y },
      { input: resizedShot, left: x + cardPad, top: y + titleBarHeight }
    );
  }

  fs.mkdirSync(path.dirname(MERGED_OUT_PATH), { recursive: true });
  await sharp({
    create: {
      width: canvasWidth,
      height: canvasHeight,
      channels: 4,
      background: { r: 2, g: 6, b: 23, alpha: 1 },
    },
  })
    .composite(compositeLayers)
    .png({ compressionLevel: 9 })
    .toFile(MERGED_OUT_PATH);

  const bytes = fs.statSync(MERGED_OUT_PATH).size;
  console.log(
    `[screenshots:merge] Merged ${views.length} view screenshots (${cols}x${rows} grid, ${canvasWidth}x${canvasHeight}px, ${(bytes / 1024 / 1024).toFixed(2)} MB) -> ${path.relative(REPO_ROOT, MERGED_OUT_PATH)}`
  );
}

mergeAllScreenshots().catch((err) => {
  console.error('[screenshots:merge] Fatal error:', err);
  process.exit(1);
});
