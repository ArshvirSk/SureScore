![SureScore — Explainable Credit Action Planner](docs/banner.jpg)

A deterministic, explainable credit-coaching MVP that turns credit card signals into a ranked, cash-safe action plan — with an optional, transparent ML estimate of `P(success)` trained on real public data.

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

### Action Plan (`/plan` — Rules / ML Toggle)
![SureScore Action Plan](docs/screenshots/action-plan.png)

### What-if Simulator (`/simulator`)
![SureScore What-if Simulator](docs/screenshots/simulator.png)

---

## Features

- **Interactive landing page (`/`)**: Two-column hero with a live product preview powered directly by the engine (score, Card A utilisation, top action within cash limit, and above-the-fold payment slider), three core problems, visual six-step loop, transparency section, and disclaimer footer.
- **Try with your numbers**: Enter your own card limit, balance, available cash, due date, and autopay on/off directly in the browser to run the same engine. SureScore never invents a score, payment history, or duplicate entry for your own numbers, and includes a **Back to demo profile** button.
- **Dashboard (`/dashboard`)**: Ordered around action first — top recommended step, then Card A utilisation (`72%` today, `30%` target design choice) and score trend (`612` baseline with a separate dashed **Illustrative projection** line capped at `900`), then **Your progress** (collapses to a one-line prompt until an action is marked done).
- **Action Plan (`/plan`)**: Rule-based mode is the default. Includes a **Rules / ML** toggle to switch `P(success)` for the payment action to a browser-side Logistic Regression estimate (`ml-logreg-1.0.0`), showing plain-words feature contributions, fallback reasons, and any ranking change. Autopay and dispute stay rule-based.
- **How it works (`/how-it-works`)**: Technical reference and live 6-step connected diagram (**Connect → Diagnose → Guardrails → Prioritize → Act → Learn**), config version (`v1.0.0`), ML benchmark summary table, **Play walkthrough** mode, and **Today vs later** (`Planned, not built`).
- **What-if Simulator (`/simulator`)**: Live Card A payment slider plus available-cash limit slider that recalculates utilisation, flags over-cash amounts, and re-ranks actions instantaneously.
- **Decision Log (`/log`)**: Filterable audit trail recording every recommendation, mode switch, **Mark done** completion (before/after signal diffs), and simulated AA consent event with timestamp, `mode` (`Rules` / `ML`), and `modelVersion`.
- **Safe Session State**: Persisted in browser `localStorage`; **Mark done** is strictly idempotent; **Reset demo** restores the exact seeded starting state.

---

## Model Flow

```mermaid
flowchart LR
    A["1. Connect<br/>(Simulated AA &amp; seed data)"] --> B["2. Diagnose<br/>(Utilisation, streak, enquiries)"]
    B --> C["3. Guardrails<br/>(Cash, balance &amp; idempotency)"]
    C --> D["4. Prioritize<br/>(points × P(success) × urgency ÷ effort)"]
    D --> E["5. Act<br/>(Top action + Mark done)"]
    E --> F["6. Learn<br/>(Logged mode, version &amp; outcomes)"]
    F -.->|"Feedback loop<br/>(Today: rules default + optional ML proxy)"| B
```

---

## Priority Formula

All eligible actions are ranked descending using one deterministic formula defined in [`lib/engine/config.ts`](lib/engine/config.ts) (`version: "1.0.0"`):

```text
priority = points × P(success) × urgency ÷ effort
```

### Seeded Examples (Default Rule-Based Mode)

| Action | Points | P(success) | Urgency | Effort | Priority |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Pay ₹4,000 on Card A** | 24 | 0.8 | 1.0 | 2 | **9.6** |
| **Set up autopay on Card A** | 12 | 0.9 | 1.0 | 1.5 | **7.2** |
| **Dispute duplicate tradeline** | 30 | 0.5 | 0.8 | 4 | **3.0** |

> `Pay full ₹7,200 on Card A` is automatically held back because it exceeds the seeded available cash (`₹5,500`).

---

## Optional ML Estimate of `P(success)` (`ml/`)

- **Dataset:** UCI *Default of Credit Card Clients* (ID `350`, **CC BY 4.0**, [doi:10.24432/C55S3H](https://doi.org/10.24432/C55S3H)), fetched via [`ml/download.py`](ml/download.py).
- **Proxy notice:** *Trained on Taiwan card data from 2005 as a proxy. Not validated for Indian users or for response to recommendations.*
- **Label & alignment:** Client-month rows where previous statement utilisation > 30%. Label = `1` if the following payment (`PAY_AMT{k}`) is ≥ 50% of that bill (`BILL_AMT{k+1}`). Alignment verified empirically in [`ml/REPORT.md`](ml/REPORT.md).
- **Features (pre-payment only, no demographics or raw currency):** `utilisation`, `recent_late_months` (last 2), and `prev_pay_to_bill_ratio`. Excluded `SEX`, `AGE`, `MARRIAGE`, `EDUCATION`, and raw currency amounts.
- **Serving:** Exported coefficients and scaler constants live in [`lib/engine/mlModel.json`](lib/engine/mlModel.json) (`ml-logreg-1.0.0`) and execute purely in TypeScript via [`lib/engine/mlInference.ts`](lib/engine/mlInference.ts) — no server required. Verified to match Python `scikit-learn` within `1e-10`.
- **Fallback rules:** Uses ML **only** for the payment action. Falls back to rule-based `P(success)` if payment history is missing (e.g., custom user numbers) or the suggested payment is below half the balance.

### Held-Out Client-Split Metrics (45,546 train / 11,451 test rows, 0 client overlap)

Positive rate: **3.71%** (train) / **3.61%** (test).

| Model | ROC-AUC | Brier score | Role |
| --- | ---: | ---: | --- |
| Base rate baseline (`0.037`) | 0.5000 | 0.0348 | Baseline |
| **Logistic Regression** | **0.7229** | **0.0321** | Served in browser |
| LightGBM | 0.7429 | 0.0316 | Comparison |

On the seeded demo profile (`72%` utilisation, `0` recent late months, `100%` prior pay ratio), Logistic Regression predicts `P(success) = 0.2128`, dropping `Pay ₹4,000 on Card A` from `9.6` (**#1**) to `2.55` (**#3** behind Autopay `7.2` and Dispute `3.0`).

![Calibration curve](ml/calibration.png)

Full methodology, month-alignment proof, and coefficients: [`ml/REPORT.md`](ml/REPORT.md) and [`ml/README.md`](ml/README.md).

---

## Stack

- **Framework:** Next.js 15 (App Router) + TypeScript
- **Styling:** Tailwind CSS v4 (mobile-first, WCAG AA contrast, `prefers-reduced-motion` support)
- **Charts:** Recharts
- **ML Training (offline):** Python, scikit-learn, LightGBM, pandas, matplotlib
- **Unit Tests:** Vitest (pure TypeScript engine + Python/TS parity tests in `lib/engine/`)
- **Persistence:** Client-side `localStorage` (zero backend, auth, database, or runtime APIs)

---

## Run & Test

```bash
# App
npm install
npm run dev
npm test                        # 26 Vitest tests incl. Python/TS ML parity
npx tsc --noEmit && npm run build

# Re-train ML model (optional; exported JSON is already committed)
pip install pandas numpy scikit-learn lightgbm matplotlib xlrd requests scipy
python ml/download.py
python ml/train.py
```

Open [http://localhost:3000](http://localhost:3000). Deploys to Vercel unchanged with zero environment variables.

---

## Limitations

- **Proxy ML dataset:** The optional ML model is *trained on Taiwan card data from 2005 as a proxy. Not validated for Indian users or for response to recommendations.*
- **Observational, not causal:** Historical payments record no intervention or recommendation nudge; the model estimates baseline likelihood, not uplift from coaching.
- **Severe class imbalance:** Only `3.6%–3.7%` of high-utilisation bills in the dataset were paid down by ≥50% the next month, so ML probabilities are much lower than optimistic rule defaults.
- **Rule-based defaults & fixed weights:** `points`, `urgency`, `effort`, and default rule `P(success)` are fixed assumptions in `lib/engine/config.ts`.
- **Mock data & simulated Account Aggregator:** Demo balances, payment history, enquiries, duplicate tradeline, 612 trend, and AA consent screens are mocked in the browser.
- **Not a CIBIL score:** All score numbers and dashed projections are **illustrative estimates, not an official CIBIL score or a lending decision**. The 30% utilisation target is a product design choice, not a CIBIL rule.
