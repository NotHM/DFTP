# DFTP — Lean Business Model & Go-To-Market Plan

> **Internal Strategy Document (Backend Only — Do Not Expose in Client UI)**

## 1. Executive Summary
DFTP is an offline-first Progressive Web App (PWA) and mobile communication/evidence platform designed to de-escalate police encounters, preserve 4th/5th/6th Amendment trial records, provide qualified interpreter notices across 10 languages, and generate court-timestamped SHA-256 video evidence.

While the core consumer rights tools remain free or low-friction for public impact, **sustainable recurring B2B revenue comes from licensing the platform and white-labeled editions to criminal defense attorneys, immigration law firms, civil rights practices, and public defender offices**.

---

## 2. Lean Canvas

| Block | Specification |
| :--- | :--- |
| **Customer Segments** | 1. **Private Criminal Defense & DUI Attorneys** (solo & small/mid-size firms)<br>2. **Immigration Defense Clinics & Nonprofits** (rapid response & detention defense)<br>3. **Civil Rights & § 1983 Plaintiff Firms**<br>4. **Public Defender Offices & Legal Aid Societies** (institutional bulk seats) |
| **Problems** | 1. Clients routinely talk themselves into convictions during roadside stops or interrogations before counsel ever sees them.<br>2. Ambiguous *Davis* / *Berghuis* silence invocations get thrown out in suppression hearings.<br>3. Cell phone seizures (*Riley*) or missing custody video leave defense counsel with no authenticated video timestamps.<br>4. Firms lose pre-arrest/post-stop retainers because scared clients do not have their lawyer's direct number handy under stress. |
| **Unique Value Proposition** | **For Defense Counsel:** "Turn every client's phone into an offline pre-arrest trial-shield that preserves suppression-grade 5th Amendment invocations, SHA-256 timestamped video, and instant 1-tap attorney reach."<br>**For Legal Aid / Public Defenders:** Standardized multilingual & ADA accommodation cards that reduce coerced waivers and unrepresented interrogations. |
| **Solution** | • **Four Tactical Views** (`Questioning`, `Detained`, `Laws & Rights`, `Cards`) tailored to preserve suppression motions.<br>• **Centered Court Camera Recorder** burning local + UTC timestamps onto video frames with SHA-256 integrity hashing.<br>• **Urgent Alert Action Bar** with 1-tap direct dial to the retained attorney or fallback to free public defender / legal aid directories.<br>• **White-Label Firm Edition** preloaded with the firm's branding, 24/7 emergency arrest hotline, and state-specific statutes. |
| **Channels** | • State & National Defense Bar Associations (NACDL, AILA, state criminal defense associations)<br>• CLE (Continuing Legal Education) sponsorships on digital evidence & suppression strategy<br>• Direct B2B outbound to DUI / criminal defense firms already investing in local SEO & client retention<br>• Nonprofit legal aid grants & bar foundation partnerships |
| **Revenue Streams** | 1. **Firm Pro Seat (`$79–$149/mo`)**: Unlimited client installs pre-configured with firm emergency hotline, custom local police General Orders, and branded incident log headers.<br>2. **White-Label Firm Edition (`$299–$599/mo` + `$750` setup)**: Custom firm name, icon, color palette, custom domain/PWA manifest, and jurisdiction statute pack.<br>3. **Public Defender / Nonprofit Grant Tier (`$0` or cost-recovery annual license)**: Subsidized institutional deployment for indigent defense.<br>4. **Consumer Pro Optional Upgrade (`$4.99/mo` or `$29/yr`)**: Cloud encrypted backup vault for court clips (opt-in only; core app remains strictly local/offline). |
| **Cost Structure** | • Core engineering & statutory maintenance (quarterly state/local General Order updates)<br>• White-label automated PWA build/provisioning pipeline<br>• Legal compliance review & bar advertising audits<br>• Sales/CLE outreach & customer support |
| **Key Metrics** | • Activated Firm Licenses & Net Dollar Retention (NDR)<br>• Client App Installs per Retained Client (viral referral factor)<br>• Suppression-Motion / Retention Case Studies reported by partner firms<br>• Churn rate across solo vs. multi-attorney practices |
| **Unfair Advantage** | • **Zero-Cloud Privacy Architecture by Default**: No third-party analytics or automatic cloud uploads means zero inadvertent attorney-client privilege waiver or subpoena targets.<br>• **Defense-Trial Copy + Burned-In Timestamps**: Built specifically around *Miranda*, *Edwards*, *Davis*, *Berghuis*, and *Riley* rather than generic panic buttons. |

---

## 3. Unit Economics (Target B2B SaaS)

- **Target ACV (Firm White-Label Average)**: `$350/mo × 12 = $4,200/year` (plus `$750` onboarding)
- **Gross Margin**: `>88%` (client-side PWA processing keeps video rendering & hashing on user hardware—near-zero server compute cost)
- **Estimated CAC (Direct Bar / CLE Outreach)**: `~$650` per signed firm
- **LTV (at 24-month average retention)**: `~$8,400` (`LTV:CAC ≈ 12.9x`, payback `< 2.5 months`)

---

## 4. Phased Execution Roadmap (Lean Validation)

1. **Phase 1 — Discovery & 10-Firm Pilot (Weeks 1–4)**
   - Offer 90-day free Firm Pro pilots to 10 local criminal defense / DUI / immigration attorneys.
   - Measure how many active clients install the PWA onto their home screen during intake.
2. **Phase 2 — Pre-Configured Firm Packs (Months 2–3)**
   - Automate generation of firm-specific QR onboarding links that pre-populate the firm's 24/7 hotline (`activeProfile.attorney`), jurisdiction statutes, and firm notes.
3. **Phase 3 — White-Label Multi-Tenant Provisioning (Months 4–6)**
   - Launch custom-branded PWA manifests (`name`, `icons`, `theme_color`), custom CNAME hosting, and jurisdiction-level General Order packs sold to regional defense networks.
