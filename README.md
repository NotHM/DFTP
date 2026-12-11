# DFTP — Know Your Rights & Device-Safe Communication PWA

Offline-first Know Your Rights web application and installable Progressive Web App (PWA) for calm, device-safe communication, timestamped evidence recording, local encrypted document storage, and state/local statutory reference.

**Live Preview (GitHub Pages):** https://NotHM.github.io/DFTP/

> **Educational Notice:** DFTP provides general constitutional, statutory, and policy education and user-directed visual/audio communication cards. It is **not** a law firm, does not provide individualized legal advice, and does not create an attorney-client relationship.

---

## Key Features

- **10-Language Visual Display Cards + Offline English TTS:** Read cards in 10 languages (`en`, `es`, `zh`, `ar` RTL, `fr`, `vi`, `ko`, `tl`, `ru`, `ht`) while speaking clear English statements via pre-cached offline Kokoro/ONNX neural MP3 audio.
- **Hands-Off Device Safety:** Full-screen display mode with 180° flip, Screen Wake Lock, WCAG AAA High Contrast mode, and **Display-Only Touch Lock** (`Hold 1.2s to Unlock`) so you can show your screen without handing over an unlocked phone (*Riley v. California*).
- **Timestamped Court Camera & Audio Recorder:** Burns local + UTC timestamps onto video frames, computes `SHA-256` digests immediately via Web Crypto, and persists clips locally in IndexedDB with zero cloud telemetry.
- **Stage 4 Arrested Emergency Protocol & Encrypted Vault:** Captures GPS address/city, prepares 1-tap Lawyer & Family alerts, and encrypts evidence clips, stored documents, and location logs using **ECDH P-256 + AES-256-GCM** (auto-triggering on <= 15% battery on supported Chromium devices) before wiping plaintext local copies.
- **Doorstep Warrant Checker & Local Policy Reference:** Educational warrant checklist (*Payton* / *Steagald* / judicial vs. administrative distinctions), bundled offline 56-city policy cache, and bundled 50-state + DC public defender & civil rights directory.

---

## Quick Start

### Prerequisites

- **Node.js 20.19+ / 22+** (or **Bun 1.2+**)
- **GitHub CLI (`gh`)** authenticated (`gh auth login`) for automated GitHub & GitHub Pages deployment

### Local Development

```bash
npm install
cp .env.example .env.local   # Optional: only needed for local backend Gemini features
npm run dev                  # Starts Express + Vite dev server on http://localhost:3000
```

### Verification & Testing

```bash
npm run dev:doctor           # Preflight diagnostics (runtimes, git, gh auth, secrets, file sizes, boundary)
npm run lint                 # TypeScript type-check (tsc --noEmit)
npm test                     # Unit test suite (src/utils/*.test.ts)
npm run verify:boundary      # Static & dist boundary isolation audit
npm run verify:all           # Run lint + unit tests + boundary audit
```

---

## Developer Tools & GitHub Pages Deployment

DFTP includes built-in release scripts in [`scripts/`](./scripts/) and a GitHub Actions workflow in [`.github/workflows/ci-and-pages.yml`](./.github/workflows/ci-and-pages.yml):

| Command | Script | What It Does |
|---|---|---|
| `npm run dev:doctor` | `scripts/dev-doctor.mjs` | Checks Node/Bun runtimes, git identity, `gh` auth, accidental secrets, >50 MB files, TTS cache parity, and boundary checks. |
| `npm run pages:build` | `scripts/build-pages-dist.mjs` | Runs type-check, tests, Vite production build, strips scratch assets (`dist/assets/aistudio/`), writes `.nojekyll` and `404.html`, and audits all subpath assets & `sw.js`. |
| `npm run deploy:github` | `scripts/deploy-github.mjs --repo-only` | Initializes git (if needed), creates/links the public GitHub repo, and pushes `main`. |
| `npm run deploy:pages` | `scripts/deploy-github.mjs --pages-only` | Builds a polished `dist/`, publishes it to an orphan `gh-pages` branch, enables GitHub Pages, and checks build status. |
| `npm run release` | `scripts/deploy-github.mjs` | Runs the full pipeline: preflight -> push public repo (`main`) -> build & audit polished `dist/` -> deploy live preview to GitHub Pages. |

### Useful CLI Flags for `scripts/deploy-github.mjs`

```bash
# Preview every step without mutating git or GitHub
node scripts/deploy-github.mjs --dry-run

# Customize repository name or commit message
node scripts/deploy-github.mjs --repo DFTP --message "chore: release update"

# Publish an already-built dist/ to gh-pages without rebuilding
node scripts/deploy-github.mjs --pages-only --skip-build
```

> **Tip (macOS / Bun fallback):** If your system `node` binary is unavailable, every script in `scripts/` also runs cleanly directly with Bun (`bun scripts/dev-doctor.mjs`, `bun scripts/build-pages-dist.mjs`, `bun scripts/deploy-github.mjs`).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Vite 8, `vite-plugin-pwa` (Workbox)
- **Offline Audio:** Pre-cached 32 kbps MP3 speech corpus + on-device Kokoro / Transformers.js ONNX fallback
- **Local Crypto & Storage:** Web Crypto API (`ECDH P-256`, `PBKDF2`, `AES-256-GCM`, `SHA-256`) + IndexedDB
- **Optional Local Dev Server:** Express (`server.ts`) for live OpenStreetMap legal directory lookup & local TTS synthesis
