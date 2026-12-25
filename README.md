# SureScore — Credit Score Improvement MVP (Demo)

SureScore is a mobile-first, deterministic MVP web app that helps users improve their credit health using transparent, explainable rules (no ML, no backend, no external APIs). All seeded demo data is persisted in browser `localStorage`.

> **Disclaimer:** Illustrative estimate, not an official CIBIL score or a lending decision. The **30% utilisation target** is a product design choice, not a CIBIL rule. The Account Aggregator (AA) consent screen is **simulated**.

## Tech Stack

- **Framework:** Next.js 15 (App Router) + TypeScript
- **Styling:** Tailwind CSS v4 (mobile-first, accessible, WCAG AA contrast)
- **Charts:** Recharts (6-month illustrative score trend)
- **Icons:** Lucide React
- **Tests:** Vitest (pure TypeScript engine tests)
- **Persistence:** Client-side `localStorage` (zero DB/auth/APIs; Vercel-ready unchanged)

## Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Verification Commands

```bash
npm test        # Run pure TypeScript engine unit tests
npx tsc --noEmit # Type-check
npm run build   # Production build check (matches Vercel build)
```

### Deploy to Vercel

Push this repository to GitHub and import into Vercel. No environment variables or extra configuration are required—Vercel builds and serves it unchanged.

---

## Pure TypeScript Engine (`lib/engine/`)

The recommendation engine has zero React or browser dependencies and runs a deterministic 4-step pipeline:

1. **Compute signals** (`signals.ts`): credit utilisation, payment streak, recent enquiries, autopay status, duplicate tradelines, and illustrative score endpoint.
2. **Generate candidate actions** (`actions.ts`): builds actionable steps from the snapshot.
3. **Apply guardrails** (`guardrails.ts`): removes unsafe or ineligible actions (e.g., payments exceeding available cash, already completed, already enabled, duplicate already disputed) with plain-language reasons.
4. **Rank by priority** (`ranker.ts`): sorts eligible actions using:

   ```text
   priority = points × P(success) × urgency ÷ effort
   ```

All assumptions live in **one versioned config file**: [`lib/engine/config.ts`](lib/engine/config.ts) (`version: "1.0.0"`).

### Verified Seed Cases (`lib/engine/engine.test.ts`)

| Action | Formula | Priority |
| --- | --- | ---: |
| Pay ₹4,000 on Card A | `24 × 0.8 × 1.0 ÷ 2` | **9.6** |
| Set up autopay on Card A | `12 × 0.9 × 1.0 ÷ 1.5` | **7.2** |
| Dispute duplicate tradeline | `30 × 0.5 × 0.8 ÷ 4` | **3.0** |

In addition, **Pay full ₹7,200 on Card A** is automatically removed by the `exceeds_available_cash` guardrail (seeded available cash is `₹5,500`).

---

## Screens

1. **Dashboard (`/`)** — Score trend ending at **612** (labelled *Illustrative*), `#1` top action with quick *Mark done*, credit utilisation (**72% today, 30% target**), key signals (payment streak, enquiries, autopay, duplicate tradeline), and 12-month payment calendar with **5 January** due date.
2. **Action Plan (`/plan`)** — Full ranked list where every action includes a **“Why this?”** panel showing the formula, all 4 input values, assumptions note, and `config v1.0.0`. Also displays guardrail-blocked actions and completed items.
3. **What-if Simulator (`/simulator`)** — Interactive payment slider (plus optional available-cash guardrail slider) that updates utilisation, triggers guardrails, and re-ranks actions live.
4. **Decision Log (`/log`)** — Filterable audit trail recording every initial recommendation, every *Mark done* (with before/after signal diffs), and every simulated AA consent event—each stamped with timestamp and config version.
5. **Simulated AA Consent Modal** — Accessible from the top bar (`AA Connected (Simulated)`) or Dashboard pill. Supports pausing and stepping through a mock consent + OTP flow with zero real network calls.

---

## 2-Minute Interview Demo Script

1. **Dashboard (0:00–0:25)**
   - Point out the mandatory disclaimer banner at the top of every screen.
   - Highlight the seeded state: **Card A** (`₹7,200 / ₹10,000` = **72% utilisation**, target **30%** design choice), next due **5 January**, **9-month** payment streak, **2** recent enquiries, **1** duplicate tradeline, and illustrative score trend ending at **612**.
   - Click **AA Connected (Simulated)** in the header to show the mock consent screen (pause → re-run simulated OTP → approve).

2. **Action Plan & Explainability (0:25–0:55)**
   - Open **Action Plan**. Walk through the 4-step pipeline strip (`Signals → Candidates → Guardrails → Ranked`).
   - Show the **“Why this?”** panel on `#1 Pay ₹4,000 on Card A`: `24 × 0.8 × 1.0 ÷ 2 = 9.6`, citing `config v1.0.0`.
   - Expand **Set up autopay** (`7.2`) and **Dispute duplicate tradeline** (`3.0`).
   - Scroll to **Removed by safety guardrails** to show `Pay full ₹7,200` blocked because it exceeds `₹5,500` available cash.

3. **What-if Simulator (0:55–1:25)**
   - Open **Simulator**. Click the presets:
     - `₹4,200` → hits **30% utilisation target** (`#1`).
     - `₹2,500` → drops below **Set up autopay** (`7.2`), so autopay moves up live.
     - `₹1,000` → drops below **Dispute duplicate** (`3.0`).
     - `₹6,000` → triggers the **`exceeds_available_cash` guardrail alert**.

4. **Mark Done, Re-rank & Idempotency (1:25–1:50)**
   - Return to **Action Plan** and click **Mark done** on `Pay ₹4,000 on Card A`.
   - Show that utilisation updates (`72% → 32%`), score updates illustratively (`612 → 630`), and **Set up autopay** automatically promotes to `#1`.
   - Click **Done (no-op if clicked again)** on the completed item to show the idempotent toast—no duplicate log, no double debit.

5. **Decision Log & Reset (1:50–2:00)**
   - Open **Decision Log** to show every recommendation, completion (with before/after diffs), and simulated consent event stamped with timestamp and `config v1.0.0`.
   - Click **Reset demo** in the top bar to restore the exact seeded state ready for the next run.

---

## Note on Spec

No slide deck file was attached or present in the workspace; this MVP implements every requirement specified in the project prompt directly. All numeric assumptions are isolated in [`lib/engine/config.ts`](lib/engine/config.ts) for easy tuning.
