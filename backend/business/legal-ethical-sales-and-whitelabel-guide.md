# DFTP — Legal & Ethical Playbook for Selling & White-Labeling to Lawyers

> **Internal Compliance & Sales Guide (Backend Only — Do Not Expose in Client UI)**  
> *Note: This document outlines standard U.S. legal ethics principles (ABA Model Rules of Professional Conduct) for structuring B2B sales and white-label licensing. State bar rules vary (e.g., California, Texas, New York, Florida); always obtain local ethics counsel sign-off before launching firm-wide advertising campaigns.*

---

## 1. Core Regulatory Pillars When Selling Legal Tech to Attorneys

Selling software to law firms—especially tools that firms distribute to their clients or prospective clients—triggers five specific areas of attorney ethics and unauthorized practice law. Structuring the product and contracts properly makes DFTP easy for ethics-conscious attorneys to adopt.

### A. Avoiding Unauthorized Practice of Law (UPL) — ABA Model Rule 5.5
- **The Rule**: A software vendor cannot practice law, give individualized legal advice, or create an attorney-client relationship on behalf of itself.
- **How DFTP Complies**:
  1. **General Education & User-Controlled Display**: All cards quote publicly available federal constitutional doctrines (*Miranda*, *Edwards*, *Riley*, *Graham*), ADA Title II/III regulations, or verbatim public police General Orders.
  2. **Explicit Disclaimer**: DFTP states clearly that it is general legal education and a visual communication utility—not individualized legal advice.
  3. **No Automated Case Merits Scoring**: In a white-label deployment, the *law firm* reviews and approves any custom firm-specific guidance text inside its tenant pack, keeping legal judgment strictly with licensed counsel.

### B. Prohibitions on Fee-Splitting & Non-Lawyer Ownership — ABA Model Rule 5.4
- **The Rule**: Lawyers generally cannot share legal fees with non-lawyers or pay per-client referral/contingency kickbacks to software vendors (with narrow exceptions in jurisdictions like Arizona ABS or Utah sandbox).
- **How to Price Legally**:
  - **DO**: Charge a **flat monthly/annual SaaS subscription**, a **flat white-label setup fee**, or a **per-attorney seat fee** independent of whether a client hires the firm or wins a case.
  - **DO NOT**: Charge "per retained arrest," percentage of retainer fees, or contingency bonuses on suppression outcomes.
  - **DO NOT**: Operate a paid pay-per-lead marketplace disguised as a public defender / legal aid directory. All free public defender / legal aid links in the Urgent Alert modal (`LawHelp.org`, `LSC.gov`, `NLADA`) must remain unmonetized, neutral public resources unless operating under an approved state lawyer referral service (ABA Rule 7.2(b)).

### C. Attorney Advertising & Client Solicitation — ABA Model Rules 7.1, 7.2 & 7.3
When an attorney white-labels DFTP and hands it out to existing clients, workshop attendees, or website visitors, the branded app becomes an **attorney communication / advertising asset** governed by state bar rules:
1. **Truthful, Non-Misleading Claims (Rule 7.1)**:
   - Never market white-label copy claiming the app *"guarantees charges will be dropped"*, *"stops police from arresting you"*, or *"always prevents searches"*.
   - **Approved Framing**: *"Helps clients assert clear constitutional invocations, avoid accidental self-incrimination, and document encounters with timestamped video for counsel review."*
2. **Mandatory "Attorney Advertising" & Office Disclosures (Rule 7.2(c))**:
   - Every white-labeled build must display the **responsible licensed attorney or law firm name, office address/city, and jurisdiction(s) of licensure** in the footer/about drawer.
   - Jurisdictions like **New York, Texas, and Florida** have strict pre-approval or "ATTORNEY ADVERTISING" notice requirements for public promotional materials—include a toggleable `advertisingNotice` field in every white-label config.
3. **No Real-Time Targeted Solicitation (Rule 7.3)**:
   - Do not push unsolicited firm advertisements to unrepresented people at the scene of an arrest.
   - White-labeled apps should be distributed: (a) directly by the firm to **existing/retained clients**, (b) via **client-initiated download** from the firm's website, or (c) as **free educational community materials** clearly labeled as firm-sponsored.

### D. Confidentiality, Privilege & Local-First Data — ABA Model Rule 1.6
- **The Risk**: If a third-party SaaS app automatically uploads client stop videos, location logs, or emergency notes to vendor servers, it can create **confidentiality breaches** or risk **waiving attorney-client privilege** (third-party disclosure).
- **DFTP Architectural Advantage**:
  - **100% Local-First Execution**: Video recording, burned-in timestamps, SHA-256 hashing, incident logs, and user profiles run locally inside the browser/PWA. DFTP servers never touch client encounter data.
  - **Attorney Sales Pitch**: Emphasize that because DFTP has *zero server-side telemetry and zero automated cloud ingestion*, the firm assumes zero third-party data-processor liability for pre-retention recordings. When a client exports a `.webm` file and SHA-256 hash and sends it directly to their retained attorney, chain-of-custody stays clean between client and counsel.

### E. Digital Evidence Integrity & Trial Admissibility (FRE 901 / 902)
- When pitching criminal defense & civil rights attorneys on the **Court Camera Recorder**, explain the evidentiary mechanics honestly:
  - Burned-in local + UTC ISO timestamps visibly show the time of recording on every frame.
  - Automatic `SHA-256` cryptographic hashing generated immediately upon `MediaRecorder` stop lets counsel prove the `.webm` file has not been altered after export.
  - **Honest Caveat in Sales Materials**: Explain that device clock timestamps reflect the device's system clock unless corroborated by witness testimony or metadata; never overclaim "self-authenticating blockchain proof."

---

## 2. How to Structure the White-Label Offering for Law Firms

### Tier 1: Firm Branded Onboarding Pack (`$99–$149/mo`)
- **What the Firm Gets**:
  - Branded QR / onboarding link that pre-fills `activeProfile.attorney` with the firm's 24/7 arrest/intake hotline and preferred jurisdiction (`az_tempe`, `ca`, `ny`, `tx`, etc.).
  - Pre-loaded firm-approved custom General Orders / local municipal codes.
  - Branded Urgent Alert "Call Your Lawyer" button routing directly to the firm's live answering service.
- **Compliance Simplicity**: DFTP remains the publisher; the firm simply distributes an intake-configured link to clients (minimal bar-filing friction).

### Tier 2: Full White-Label Firm Edition (`$299–$599/mo` + `$750` Setup)
- **What the Firm Gets**:
  - Custom PWA App Name, custom SVG/PNG launcher icons (`192x192`, `512x512`, Apple Touch Icon), custom firm domain (`rights.smithdefense.com`), and firm color tokens.
  - Firm-specific legal disclaimers, office address, bar licensure disclosure, and firm bio footer.
  - Custom jurisdiction starter cards & firm-vetted quick phrases.
- **Contractual Guardrails (MSA / License Agreement Clauses)**:
  1. **Licensee Content Responsibility**: The law firm solely owns and approves all firm-branded disclaimers, bar advertising notices, phone numbers, and any custom statutory text entered into its white-label build.
  2. **No Legal Advice Warranty by Licensor**: DFTP (licensor) provides software tooling only and disclaims attorney-client relationships or legal sufficiency warranties for custom firm edits.
  3. **Strict Flat-Fee Compensation**: Express recital that subscription fees represent fair market value for software licensing and hosting/build services, completely independent of legal fees or client referrals (ABA Rule 5.4 compliance).
  4. **Zero Client PII Ingestion**: Recital confirming client encounter recordings and profiles remain on-device unless voluntarily transmitted by the user to counsel.

---

## 3. Ethical B2B Sales Script & Objection Handling

### Positioning Hook (30 Seconds)
> "Every week you probably get a case that was lost on the shoulder of the road before the client ever called you—because they talked without counsel, waived a search, or didn't get clear video of the encounter. DFTP is a zero-cloud PWA you give your clients at intake—or white-label under your own firm name—so when they're stopped, one tap holds up an unambiguous *Edwards/Miranda* silence & interpreter card, starts a SHA-256 timestamped video recording, and puts a 1-tap 'Call Your Lawyer' button right on their Urgent Alert screen."

### Handling Common Attorney Objections
1. **"Does this create bar advertising or UPL headaches for my firm?"**
   - *Answer*: "No. We bill a flat software license—zero fee splitting—and your white-label config includes dedicated fields for your firm's office disclosure, bar jurisdictions, and 'Attorney Advertising' notice if required in your state. Everything runs client-side with zero hidden tracking."
2. **"Could client recordings on your servers get subpoenaed?"**
   - *Answer*: "We don't store client recordings on our servers at all. Recording, timestamp burn-in, and SHA-256 hashing happen 100% locally in the client's device browser. The client hands or sends the `.webm` clip and hash directly to your firm."
3. **"Why wouldn't my client just use their native camera app?"**
   - *Answer*: "The native camera app doesn't put an unambiguous 5th Amendment & counsel/interpreter notice on screen to keep them quiet, doesn't offer a 1-tap 'Call Your Lawyer' button on the urgent screen, and doesn't burn continuous UTC timestamps plus generate a SHA-256 hash immediately upon stopping."
