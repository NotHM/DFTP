import fs from 'node:fs';
import path from 'node:path';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const requireDist = process.argv.includes('--require-dist');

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

const FORBIDDEN_PATTERNS = [
  { label: 'backend/agents path', regex: /backend[/\\]agents/i },
  { label: 'backend/business path', regex: /backend[/\\]business/i },
  { label: 'charter 01 filename', regex: /01-constitutional-defense-counsel/i },
  { label: 'charter 02 filename', regex: /02-deescalation-ux-simplifier/i },
  { label: 'charter 03 filename', regex: /03-evidence-integrity-engineer/i },
  { label: 'charter 04 filename', regex: /04-legal-ethics-whitelabel-architect/i },
  { label: 'lean-business-model doc', regex: /lean-business-model/i },
  { label: 'whitelabel guide doc', regex: /legal-ethical-sales-and-whitelabel-guide/i },
  { label: 'charter 01 title', regex: /Constitutional & Civil Rights Trial Strategist/i },
  { label: 'charter 02 title', regex: /De-Escalation & Radical UX Simplifier/i },
  { label: 'charter 03 title', regex: /Court Evidence & Offline PWA Engineer/i },
  { label: 'charter 04 title', regex: /Legal Ethics & White-Label Compliance Architect/i },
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

function collectTextFiles(targetPath, out) {
  if (!fs.existsSync(targetPath)) return;
  const stat = fs.statSync(targetPath);
  if (stat.isFile()) {
    if (TEXT_EXTENSIONS.has(path.extname(targetPath).toLowerCase())) {
      out.push(targetPath);
    }
    return;
  }
  if (!stat.isDirectory()) return;
  for (const entry of fs.readdirSync(targetPath, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    collectTextFiles(path.join(targetPath, entry.name), out);
  }
}

const distDir = path.join(REPO_ROOT, 'dist');
if (requireDist && !fs.existsSync(distDir)) {
  console.error('[verify:boundary] FAIL: --require-dist passed but dist/ does not exist.');
  process.exit(1);
}

const scanRoots = ['src', 'index.html', 'public'];
if (fs.existsSync(distDir)) {
  scanRoots.push('dist');
}

const files = [];
for (const root of scanRoots) {
  collectTextFiles(path.join(REPO_ROOT, root), files);
}

const violations = [];
for (const filePath of files) {
  const content = fs.readFileSync(filePath, 'utf8');
  for (const { label, regex } of FORBIDDEN_PATTERNS) {
    const match = regex.exec(content);
    if (match) {
      const line = content.slice(0, match.index).split(/\r?\n/).length;
      const lineStart = content.lastIndexOf('\n', match.index) + 1;
      const lineEnd = content.indexOf('\n', match.index);
      const excerpt = content
        .slice(lineStart, lineEnd === -1 ? content.length : lineEnd)
        .trim()
        .slice(0, 120);
      violations.push({
        file: path.relative(REPO_ROOT, filePath),
        line,
        label,
        excerpt,
      });
    }
  }
}

if (violations.length > 0) {
  console.error(`[verify:boundary] FAIL: ${violations.length} boundary violation(s) found:`);
  for (const v of violations) {
    console.error(`  - ${v.file}:${v.line} [${v.label}] ${v.excerpt}`);
  }
  process.exit(1);
}

console.log(
  `[verify:boundary] PASS: scanned ${files.length} files across [${scanRoots.join(', ')}] (0 boundary violations)`
);
