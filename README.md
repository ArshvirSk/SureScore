![SureScore — Explainable Credit Action Planner](docs/banner.jpg)

A deterministic, explainable credit-coaching MVP that turns raw credit signals into a ranked, cash-safe action plan — with zero black-box scoring.

**Live demo:** https://sure-score.vercel.app/

> **Disclaimer:** Illustrative estimate, not an official CIBIL score or a lending decision. The 30% utilisation target is a product design choice, not a CIBIL rule.

---

## Screenshots

### Landing Page (`/`)
![SureScore Landing Page](docs/screenshots/landing.png)

### Dashboard (`/dashboard`)
![SureScore Dashboard](docs/screenshots/dashboard.png)

### How It Works (`/how-it-works`)
![SureScore How It Works](docs/screenshots/how-it-works.png)

### Action Plan (`/plan`)
![SureScore Action Plan](docs/screenshots/action-plan.png)

### What-if Simulator (`/simulator`)
![SureScore What-if Simulator](docs/screenshots/simulator.png)

---

## Features

- **Interactive landing page (`/`)**: Two-column hero with a live product preview powered directly by the engine (score, Card A utilisation, top action within cash limit, and above-the-fold payment slider), three core problems, visual six-step loop, transparency section, and disclaimer footer.
- **Try with your numbers**: Enter your own card limit, balance, available cash, due date, and autopay on/off directly in the browser to run the same engine. SureScore never invents a score, payment history, or duplicate entry for your own numbers, and includes a **Back to demo profile** button.
- **Dashboard (`/dashboard`)**: Ordered around action first — top recommended step, then Card A utilisation (`72%` today, `30%` target design choice) and score trend (`612` baseline with a separate dashed **Illustrative projection** line capped at `900`), then **Your progress** (collapses to a one-line prompt until an action is marked done).
- **How it works (`/how-it-works`)**: Technical reference and live 6-step connected diagram (**Connect → Diagnose → Guardrails → Prioritize → Act → Learn**) driven from real engine output, clickable Inputs/Rule/Output panels, **Play walkthrough** mode, config version (`v1.0.0`), and **Today vs later** (`Planned, not built`).
- **Action Plan (`/plan`)**: Deterministically ranked recommendations with expandable **“Why this?”** panels, cash-limit filtering (never suggests paying more than the available cash you enter), and idempotent **Mark done** actions.
- **What-if Simulator (`/simulator`)**: Live Card A payment slider plus available-cash limit slider that recalculates utilisation, flags over-cash amounts, and re-ranks actions instantaneously.
- **Decision Log (`/log`)**: Filterable audit trail recording every recommendation, **Mark done** completion (before/after signal diffs), and simulated Account Aggregator consent event with timestamp and config version.
- **Simulated AA Consent Modal**: Mock RBI-style Account Aggregator review and OTP flow (no real bank or bureau API calls).
- **Safe Session State**: Persisted in browser `localStorage`; **Mark done** is strictly idempotent; **Reset demo** restores the exact seeded starting state.

---

## Model Flow

```mermaid
flowchart LR
    A["1. Connect<br/>(Simulated AA &amp; seed data)"] --> B["2. Diagnose<br/>(Utilisation, streak, enquiries)"]
    B --> C["3. Guardrails<br/>(Cash, balance &amp; idempotency)"]
    C --> D["4. Prioritize<br/>(points × P(success) × urgency ÷ effort)"]
    D --> E["5. Act<br/>(Top action + Mark done)"]
    E --> F["6. Learn<br/>(Timestamped decision log)"]
    F -.->|"Feedback loop<br/>(Today: fixed config v1.0.0)"| B
```

---

## Priority Formula

All candidate actions passing safety guardrails are ranked descending using one deterministic formula defined in [`lib/engine/config.ts`](lib/engine/config.ts) (`version: "1.0.0"`):

```text
priority = points × P(success) × urgency ÷ effort
```

### Seeded Examples

| Action | Points | P(success) | Urgency | Effort | Priority |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Pay ₹4,000 on Card A** | 24 | 0.8 | 1.0 | 2 | **9.6** |
| **Set up autopay on Card A** | 12 | 0.9 | 1.0 | 1.5 | **7.2** |
| **Dispute duplicate tradeline** | 30 | 0.5 | 0.8 | 4 | **3.0** |

> `Pay full ₹7,200 on Card A` is automatically removed by the `exceeds_available_cash` guardrail because the seeded user has `₹5,500` available cash.

---

## Stack

- **Framework:** Next.js 15 (App Router) + TypeScript
- **Styling:** Tailwind CSS v4 (mobile-first, WCAG AA contrast, `prefers-reduced-motion` support)
- **Charts:** Recharts
- **Icons:** Lucide React
- **Unit Tests:** Vitest (pure TypeScript engine tests in `lib/engine/`)
- **Persistence:** Client-side `localStorage` (zero backend, auth, database, or external APIs)

---

## Run & Test

```bash
# Install dependencies
npm install

# Run local development server
npm run dev

# Run pure TypeScript engine tests (Vitest)
npm test

# Type-check and build for production
npx tsc --noEmit && npm run build
```

Open [http://localhost:3000](http://localhost:3000). Deploys to Vercel unchanged with zero environment variables.

---

## Limitations

- **Rule-based with no ML:** All weights (`points`, `P(success)`, `urgency`, `effort`) are fixed assumptions stored in a single versioned file (`lib/engine/config.ts`). Outcome-based tuning is shown as *Planned, not built*.
- **Mock data only:** Card A (`₹7,200 / ₹10,000`), available cash (`₹5,500`), payment history, enquiries, duplicate tradeline, and the 612 baseline trend are seeded mock fixtures persisted in browser `localStorage`.
- **Simulated Account Aggregator:** The AA consent screen and OTP step mock an RBI-style consent flow purely in the browser; no real financial institution or bureau API is called.
- **Not a CIBIL score:** All score figures and dashed projections are **illustrative estimates, not an official CIBIL score or a lending decision**. The 30% utilisation target is a product design choice, not a CIBIL rule.
