![SureScore — Explainable Credit Action Planner](docs/banner.jpg)

A deterministic, explainable credit-coaching MVP that turns credit card signals into a ranked, cash-safe action plan — with an optional, server-free Logistic Regression estimate of `P(success)` trained on real public data.

**Live demo:** https://sure-score.vercel.app/ · **Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS v4 · Recharts · Vitest · Python (`scikit-learn`, `LightGBM`)

> **Disclaimer:** Illustrative estimate, not an official CIBIL score or a lending decision. The 30% utilisation target is a product design choice, not a CIBIL rule.

---

## Screenshots

| Landing (`/`) | Dashboard (`/dashboard`) |
| --- | --- |
| ![SureScore Landing Page](docs/screenshots/landing.png) | ![SureScore Dashboard](docs/screenshots/dashboard.png) |

| Action Plan (`/plan` — ML shadow estimate) | How It Works (`/how-it-works`) | What-if Simulator (`/simulator`) |
| --- | --- | --- |
| ![SureScore Action Plan](docs/screenshots/action-plan.png) | ![SureScore How It Works](docs/screenshots/how-it-works.png) | ![SureScore What-if Simulator](docs/screenshots/simulator.png) |

---

## System Architecture

Zero backend, zero database, zero auth, zero runtime API calls. Both the rule engine and the exported ML model execute deterministically in pure TypeScript inside the browser.

```mermaid
flowchart TB
    subgraph Offline["Offline Training Pipeline (ml/)"]
        UCI["UCI #350 (.xls)<br/>30,000 clients · Taiwan 2005"] --> DL["ml/download.py<br/>SHA-256 verified"]
        DL --> TR["ml/train.py<br/>GroupShuffleSplit (seed=42)"]
        TR --> LG["Logistic Regression<br/>(served)"]
        TR --> LGB["LightGBM<br/>(comparison)"]
        TR --> CAL["ml/calibration.png<br/>ml/REPORT.md"]
        LG --> JSON["lib/engine/mlModel.json<br/>ml-logreg-1.0.0"]
    end

    subgraph Runtime["Client-Side Runtime (Next.js App Router)"]
        CFG["lib/engine/config.ts<br/>version: 1.0.0"] --> ENG["Pure TS Engine (lib/engine/)"]
        JSON --> MLTS["lib/engine/mlInference.ts<br/>zero-server sigmoid inference"]
        MLTS --> ENG
        STORE["SureScoreProvider<br/>React Context + localStorage"] <--> ENG
        STORE --> UI["Routes: / · /dashboard · /how-it-works<br/>/plan · /simulator · /log"]
    end
```

### Decision Loop

```mermaid
flowchart LR
    A["1. Connect<br/>(Simulated AA / User Input)"] --> B["2. Diagnose<br/>(signals.ts)"]
    B --> C["3. Guardrails<br/>(guardrails.ts)"]
    C --> D["4. Prioritize<br/>(ranker.ts + optional ML)"]
    D --> E["5. Act<br/>(applyAction.ts — idempotent)"]
    E --> F["6. Learn<br/>(DecisionLogEntry[])"]
    F -.->|"State update triggers re-rank"| B
```

---

## Pure TypeScript Decision Engine (`lib/engine/`)

Every module under `lib/engine/` is framework-agnostic (zero React, DOM, or `window` imports) and unit-tested directly with Vitest.

| Module | Responsibility |
| --- | --- |
| `types.ts` | Canonical TypeScript interfaces (`UserSnapshot`, `EngineSignals`, `CandidateAction`, `GuardrailRejection`, `RankedAction`, `MLPredictionExplanation`, `DecisionLogEntry`, `AppState`). |
| `config.ts` | Single versioned assumptions file (`ENGINE_CONFIG`, `version: "1.0.0"`), score bounds `[300, 900]`, 30% coaching target, and mandatory disclaimer constant. |
| `seed.ts` | Deterministic seeded demo profile: Card A (`₹10,000` limit, `₹7,200` balance, `5 January` due date), `₹5,500` available cash, 12 months labelled payment history (`9`-month streak), 2 recent enquiries, 1 active duplicate tradeline, and illustrative score trend ending at `612`. |
| `customProfile.ts` | `validateCustomProfile()` (handles zero/negative limits, negative balances/cash, invalid dates, over-limit & zero-cash warnings) and `createCustomSnapshot()` — never fabricates a score, payment history, enquiries, or duplicate tradeline. |
| `signals.ts` | Computes `utilisationPct`, `utilisationGapPct`, `amountToReachTarget`, consecutive `paymentStreakMonths`, `onTimeRatePct`, `enquiriesLast6Months`, `duplicateTradelineCount`, `accountsMissingAutopay`, and `currentScoreEstimate`. Guards `totalLimit === 0` to prevent `NaN`/`Infinity`. |
| `actions.ts` | Generates candidate actions: `pay-card-a`, `pay-full-card-a` (when `balance > ₹4,000` or `balance > availableCash`), `setup-autopay`, and `dispute-duplicate` (when an active duplicate tradeline exists). |
| `guardrails.ts` | Enforces deterministic safety/eligibility filtering before ranking (see rules below). |
| `mlInference.ts` | Executes exported Logistic Regression inference (`mlModel.json`), computes per-feature log-odds contributions, and applies explicit rule-based fallbacks. |
| `explain.ts` | Pure explainability helpers: pairwise ranking comparison (`explainRankComparison`), sequential percentage-point probability waterfall (`computeProbabilityWaterfall`), and live simulator flip thresholds (`computeSimulatorThresholds`). |
| `ranker.ts` | Scores eligible actions via `priority = points × P(success) × urgency ÷ effort`, attaches full `FormulaBreakdown`, and sorts deterministically. Also powers live what-if simulation (`evaluatePlan` with `simulatedCardAPayment` / `simulatedAvailableCash`). |
| `applyAction.ts` | Pure, strictly **idempotent** state reducer (`applyActionCompletion`). Re-applying an already-completed `ActionId` returns the exact input reference (`state === nextState`) with zero mutation or duplicate log entry. |
| `pipeline.ts` | Derives the 6-stage `ModelFlowSnapshot` (`Connect → Diagnose → Guardrails → Prioritize → Act → Learn`) directly from live `AppState` and `EngineResult` for `/how-it-works`. |
| `progress.ts` | Computes `ProgressSummary` (`before` vs `now`, completion %, deduplicated timeline, and a separate dashed chart branch that keeps the `612` baseline immutable and caps projections at `900`). |

### Guardrail Rules (`guardrails.ts`)

| `ruleId` | Condition | Behavior |
| --- | --- | --- |
| `already_completed` | `completedActionIds.includes(action.id)` | Removed; guarantees idempotency |
| `non_positive_payment` | `paymentAmount <= 0` | Removed |
| `exceeds_balance` | `paymentAmount > card.balance` | Removed |
| `exceeds_available_cash` | `paymentAmount > availableCash` | Removed; **engine never suggests paying more than the available cash you enter** |
| `already_enabled` | `action.id === "setup-autopay" && card.autopayEnabled` | Removed |
| `no_duplicate_found` | No tradeline with `isDuplicateOf && status === "active"` | Removed |

### Priority Formula & Seeded Config (`config.ts` v1.0.0)

```text
priority = points × P(success) × urgency ÷ effort
```

**Tie-breaking order (`rankActions`):** `rawScore` descending → `points` descending → `effort` ascending → `id` lexicographical.

For Card A repayments, `points = min(36, round1((amount / 1000) × 6))`.

| Action ID | Title | Points | Rule P(success) | Urgency | Effort | Priority | Applied Score Delta |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `pay-card-a` | Pay ₹4,000 on Card A | 24 | 0.8 | 1.0 | 2 | **9.6** | **`+24`** (1-to-1 with points) |
| `setup-autopay` | Set up autopay on Card A | 12 | 0.9 | 1.0 | 1.5 | **7.2** | **`+12`** (1-to-1 with points) |
| `dispute-duplicate` | Dispute duplicate tradeline | 30 | 0.5 | 0.8 | 4 | **3.0** | **`+30`** (1-to-1 with points; counted as *filed*) |
| `pay-full-card-a` | Pay full ₹7,200 on Card A | 36 | 0.85 | 1.0 | 3 | *Blocked* | Rejected by `exceeds_available_cash` (`₹7,200 > ₹5,500`) |

### Unified Points-to-Score Rule (`config.ts`, `applyAction.ts`, `progress.ts`)

One rule is used everywhere — ranking explanation, completed score delta, and the dashed projection line:

```text
modeledScoreChange = action.points     (1-to-1; appliedScoreFactor = 1.0)
projected_t        = min(900, 612 + Σ_{i=1..t} points_i)
```

`P(success)` is used **only** to rank actions by likelihood — it is never multiplied into the completed score change. Completing payment and autopay produces `612 → 636 → 648` consistently in both `snapshot.scoreTrend` and `ProgressSummary.chartData`. Filing the duplicate dispute leaves its **30 points pending** (excluded from the projection until resolved). Duplicate `action_done` entries for the same `actionId` are deduplicated before summation, and custom user profiles (`scoreTrend.length === 0`) invent neither a baseline nor a projection.

---

## Optional ML Shadow Estimate (`ml/` → `lib/engine/mlInference.ts`)

Rule-based mode is the **default**. Toggling **ML** on `/plan` displays **`P(paying at least half)`** and its per-feature contributions **strictly as a shadow estimate** on the payment action. **It never changes the ranking** because autopay and dispute have no data-based probability — mixing an empirical payment probability with heuristic guesses for other actions would distort comparisons.

### Dataset & Citation

- **Dataset:** UCI *Default of Credit Card Clients* (ID `350`, **CC BY 4.0**, [doi:10.24432/C55S3H](https://doi.org/10.24432/C55S3H))
- **Source:** https://archive.ics.uci.edu/dataset/350/default+of+credit+card+clients
- **Paper:** Yeh, I. C., & Lien, C. H. (2009). *Expert Systems with Applications*, 36(2), 2473–2480.
- **Download script:** [`ml/download.py`](ml/download.py) saves raw `.xls` into gitignored `ml/data/` and prints its SHA-256 (`30c6be3abd8dcfd3e6096c828bad8c2f011238620f5369220bd60cfc82700933`).
- **Proxy notice:** *Trained on Taiwan card data from 2005 as a proxy. Not validated for Indian users or for response to recommendations.*

### Empirical Month-Alignment Verification

Per the UCI 350 schema, `BILL_AMT1` is the September 2005 statement and `PAY_AMT1` is the previous payment made in September 2005 — meaning `PAY_AMT{k}` settles the **prior** statement `BILL_AMT{k+1}`. Verified empirically across all 30,000 clients:

| Payment column | Exact match vs same index (`k`) | Exact match vs prior index (`k+1`) |
| --- | --- | --- |
| `PAY_AMT1` | `BILL_AMT1`: 2.24% (`r = 0.140`) | `BILL_AMT2`: **13.55%** (`r = 0.280`) |
| `PAY_AMT2` | `BILL_AMT2`: 2.12% (`r = 0.101`) | `BILL_AMT3`: **13.62%** (`r = 0.317`) |
| `PAY_AMT3` | `BILL_AMT3`: 2.15% (`r = 0.130`) | `BILL_AMT4`: **13.61%** (`r = 0.300`) |
| `PAY_AMT4` | `BILL_AMT4`: 2.16% (`r = 0.130`) | `BILL_AMT5`: **14.54%** (`r = 0.293`) |
| `PAY_AMT5` | `BILL_AMT5`: 1.94% (`r = 0.142`) | `BILL_AMT6`: **15.39%** (`r = 0.308`) |

### Panel Construction, Leakage Prevention & Split

- **Target payment indices:** `k ∈ {1, 2, 3, 4}` (June–September 2005), guaranteeing every row has the same 2-month lookback window (`PAY_{k+1}`, `PAY_{k+2}`) and prior bill/payment pair (`BILL_AMT{k+2}`, `PAY_AMT{k+1}`).
- **Row filter:** `LIMIT_BAL > 0`, `BILL_AMT{k+1} > 0`, and `BILL_AMT{k+1} / LIMIT_BAL > 0.30`.
- **Label (design choice):** `y = 1` if `PAY_AMT{k} >= 0.50 × BILL_AMT{k+1}`, else `0`.
- **Rows:** `120,000` candidate → **`56,997` kept** across **`16,207` unique clients** (`873` rows with prior bill `<= 0` set `prev_pay_to_bill_ratio = 1.0`).
- **Client-level split (`GroupShuffleSplit`, `test_size = 0.20`, `random_state = 42`):**
  - Train: `45,546` rows (`12,965` clients) — positive rate **`0.0371`** (`3.71%`)
  - Test: `11,451` rows (`3,242` clients) — positive rate **`0.0361`** (`3.61%`)
  - Client overlap: **`0`** (asserted in `ml/train.py`).
- **Excluded columns:** `SEX`, `AGE`, `MARRIAGE`, `EDUCATION`, and all raw currency amounts (`LIMIT_BAL`, `BILL_AMT*`, `PAY_AMT*`).

### Features, Scaling & Exported Coefficients (`ml-logreg-1.0.0`)

Intercept: **`b = -3.628654`**

| Feature | Definition (strictly pre-payment) | Clip range | Train mean (`μ`) | Train std (`σ`) | Standardized coef (`w`) |
| --- | --- | --- | ---: | ---: | ---: |
| `utilisation` | `BILL_AMT{k+1} / LIMIT_BAL` | `[0.0, 1.5]` | `0.7171` | `0.2422` | **`-0.2432`** |
| `recent_late_months` | count of `PAY_{k+1}, PAY_{k+2} >= 1` | `[0, 2]` | `0.3692` | `0.7092` | **`-0.7012`** |
| `prev_pay_to_bill_ratio` | `PAY_AMT{k+1} / BILL_AMT{k+2}` (else `1.0`) | `[0.0, 2.0]` | `0.0938` | `0.1961` | **`+0.4238`** |

### TypeScript Inference & Exact Parity Contract

`lib/engine/mlInference.ts` computes the exact log-odds sum and numerically stable sigmoid from [`lib/engine/mlModel.json`](lib/engine/mlModel.json):

```text
z = b + Σ w_i · ((clip(x_i, min_i, max_i) - μ_i) / σ_i)
P(success) = σ(z) = 1 / (1 + e^(-z))
```

Each term `c_i = w_i · ((clip(x_i) - μ_i) / σ_i)` is surfaced directly in the **“Why this?”** panel as its plain-language contribution (threshold `|c_i| > 0.05` for up/down direction). Six exported `parityVectors` (including the seeded demo profile and clipped extremes) are verified in `mlInference.test.ts` to match `scikit-learn` within **`1e-10`** for both `probability` and `intercept + Σ c_i === logit`.

### Held-Out Test Metrics (Client Split)

| Model | ROC-AUC | Brier score (lower is better) | Hyperparameters / Role |
| --- | ---: | ---: | --- |
| Base rate baseline | `0.5000` | `0.0348` | Constant `p = 0.0371` |
| **Logistic Regression** | **`0.7229`** | **`0.0321`** | `C=1.0`, `max_iter=1000`, `StandardScaler` (**served**) |
| LightGBM | `0.7429` | `0.0316` | `n_estimators=200`, `lr=0.05`, `num_leaves=15`, `min_child_samples=50` (comparison) |

![Calibration curve](ml/calibration.png)

### Seeded Demo Shadow Estimate & Past-Payment Sensitivity

For the seeded demo user (`utilisation = 0.72`, `recent_late_months = 0`, `prev_pay_to_bill_ratio = 1.0`):

- Ranking stays **unchanged**: `Pay ₹4,000` (`#1`, `9.6`) → `Set up autopay` (`#2`, `7.2`) → `Dispute duplicate` (`#3`, `3.0`).
- Shadow estimate contributions: `utilisation` (`-0.00`), `recent_late_months` (`+0.37`), `prev_pay_to_bill_ratio` (`+1.96`) → `logit = -1.3079` → **`P(paying at least half) = 21.3%` (`0.2128`)**.
- Because the dataset mean for `prev_pay_to_bill_ratio` is **`9.4%`** while the demo profile assumes **`100%`**, `computePastPaymentSensitivity()` displays the live model prediction at other values right beside the estimate:

| Previous bill paid (`prev_pay_to_bill_ratio`) | Shadow `P(paying at least half)` |
| --- | ---: |
| `5% (min-only)` | **`3.4%`** (`3.35%`) |
| `25%` | **`5.1%`** (`5.07%`) |
| `50%` | **`8.4%`** (`8.40%`) |
| `100% (full — current demo assumption)` | **`21.3%`** (`21.28%`) |

### Fallback Rules Matrix (`evaluatePaymentActionML`)

| Condition | `fallbackReason` | Behavior |
| --- | --- | --- |
| Non-payment action (`setup-autopay`, `dispute-duplicate`) | `non_payment_action` | Stays strictly rule-based |
| Fewer than 2 payment history records (e.g., custom user numbers) | `missing_payment_history` | Falls back to rules with inline explanation |
| `paymentAmount < 0.5 × card.balance` (e.g., `< ₹3,600` on `₹7,200`) | `payment_below_half_balance` | Falls back to rules (label means ≥50% of bill) |

Full ML methodology and report: [`ml/REPORT.md`](ml/REPORT.md) · [`ml/README.md`](ml/README.md).

---

## State Management, Persistence & Audit Log

State lives in React Context (`lib/store/SureScoreProvider.tsx`) and persists to `window.localStorage` under key **`surescore_demo_state_v1`**.

```ts
interface AppState {
  snapshot: UserSnapshot;
  completedActionIds: ActionId[];
  decisionLog: DecisionLogEntry[];
  aaConsent: {
    connected: boolean;
    consentId: string;
    grantedAt: string | null;
    purpose: string;
    fipNames: string[];
  };
  configVersion: string;                 // "1.0.0"
  profileMode?: "demo" | "custom";       // defaults to "demo"
  customBaselineSnapshot?: UserSnapshot; // immutable baseline for custom mode
  estimationMode?: "rules" | "ml";       // defaults to "rules"
}
```

- Every `DecisionLogEntry` records `id`, `type` (`recommendation | action_done | aa_consent_granted | aa_consent_revoked | demo_reset`), ISO `timestamp`, `configVersion`, `estimationMode`, `modelVersion` (when in ML mode), `formula`, and `beforeSignals` / `afterSignals`.
- Initial SSR state stamps logs with `snapshot.lastSyncedAt` (fixed string) and `formatTimestamp()` in `lib/format.ts` pins `timeZone: "Asia/Kolkata"` so server (UTC) and client (IST) render identically with zero React hydration warnings.
- `Reset demo` restores the exact seeded state, clears `localStorage`, resets `estimationMode` to `"rules"`, and logs a `demo_reset` event.

---

## Routes & Key Components

| Route | File | Purpose |
| --- | --- | --- |
| `/` | `app/page.tsx` | Marketing landing page with dedicated header (logo, **How it works**, **Try the demo**), two-column hero with live `LandingHeroPreview` slider, 3 problems, 6-step loop, transparency section, and disclaimer footer. |
| `/dashboard` | `app/dashboard/page.tsx` | Action-first dashboard: `#1` top action, Card A utilisation (`UtilisationBar`) & dual-line chart (`ScoreTrendChart`), `ProgressSection` (collapsed to 1 line until an action is done), signals grid, and 12-month payment calendar. |
| `/how-it-works` | `app/how-it-works/page.tsx` | Interactive 6-step model-flow diagram (`Connect → Diagnose → Guardrails → Prioritize → Act → Learn`), **Play walkthrough**, Inputs/Rule/Output panels, **Today vs later** (`Planned, not built`), and UCI 350 ML benchmark table. |
| `/plan` | `app/plan/page.tsx` | Simplified **Your next steps** view: one large **Do this first** card + compact rows, zero scores/formulas/badges in the default view, a side drawer (`WhyDrawer`, full-screen on mobile) with up to 3 plain reasons and collapsed **Show the maths**, one collapsed held-back payment line, and secondary links below. |
| `/simulator` | `app/simulator/page.tsx` | Live payment slider + available-cash slider with instant guardrail alerts and rank deltas. |
| `/log` | `app/log/page.tsx` | Filterable audit log (`All`, `Marked done`, `Recommendations`, `Consent & system`) displaying `Mode: Rules/ML` and `modelVersion`. |
| `/lower-rate` | `app/lower-rate/page.tsx` | Home loan repricing estimator (`lib/loanRate.ts`): compares current vs user-entered target rate (no invented market rates), same-tenure EMI/interest savings, same-EMI months saved, optional switching fee & net savings, plus an editable **Draft my request** email with copy-only button (mentions on-time payments only when confirmed). |

**Modals:** `AAConsentModal.tsx` (simulated RBI-style Account Aggregator review + pre-filled demo OTP `123456`) and `YourNumbersModal.tsx` (**Try with your numbers** form with inline validation and **Back to demo profile**).

---

## Testing Suite (`npm test`)

All tests run via Vitest (`vitest.config.ts`, Node environment, `@` path alias):

| Test file | Tests | Coverage |
| --- | ---: | --- |
| `lib/engine/engine.test.ts` | 9 | Seeded signals, exact formula cases (`9.6`, `7.2`, `3.0`), `exceeds_available_cash` / `non_positive_payment` / `exceeds_balance` guardrails, simulator re-ranking thresholds, completion signal updates, and strict idempotency. |
| `lib/engine/pipeline.test.ts` | 3 | `buildModelFlow()` accuracy on seeded state, live updates after completion, and empty `Act` state after all actions complete. |
| `lib/engine/progress.test.ts` | 4 | Zero-progress baseline, immutable `612` baseline + separate dashed projection, strict `900` cap, dispute counted as *filed (not resolved)*, and log deduplication. |
| `lib/engine/edgeCases.test.ts` | 4 | Zero card limit (no `NaN`/`Infinity`), over-limit balance (`125%` utilisation), zero available cash (no payments suggested, autopay retained), and custom-profile validation with zero invented data. |
| `lib/engine/mlInference.test.ts` | 7 | Python↔TS parity within `1e-10` on all 6 vectors, default `rules` mode, shadow-only ML never changing ranking, live past-payment sensitivity (`5%`–`100%`), unified 1-to-1 points-to-score rule (`612 → 636 → 648`, dispute `+30` pending), `< 50%` balance fallback, missing-history fallback, and `estimationMode`/`modelVersion` logging. |
| `lib/engine/explain.test.ts` | 3 | Pairwise `#1 vs #2` / `#2 vs #3` explanations, exact sequential probability waterfall matching `scikit-learn`, and simulator flip thresholds (`₹3,000` Autopay, `₹1,300` Dispute, `₹3,600` ML cutoff). |
| `lib/loanRate.test.ts` | 7 | Reducing-balance EMI math (`0%` edge case included), same-tenure interest savings, same-EMI months saved, switching fee exceeding savings, target rate higher than/equal to current, unpayable fixed EMI (`null`), invalid input validation, and on-time payment draft gating. |
| **Total** | **37** | **All passing** |

---

## Repository Structure

```text
app/
  dashboard/page.tsx       # Action-first dashboard + Your progress
  how-it-works/page.tsx    # 6-step live diagram + ML metrics table
  log/page.tsx             # Filterable decision & mode audit trail
  lower-rate/page.tsx      # Home loan rate estimator & request email draft
  plan/page.tsx            # Simplified "Your next steps" + WhyDrawer
  simulator/page.tsx       # Live payment & cash-limit simulator
  globals.css              # Design tokens, slider styles, reduced-motion animations
  icon.png                 # Brand favicon (192×192)
  layout.tsx               # Root layout + SureScoreProvider + AppShell
  page.tsx                 # Landing page with live hero preview
components/
  AAConsentModal.tsx       # Simulated Account Aggregator consent flow
  ModelLabSection.tsx      # ML shadow estimate, what-if controls & benchmark table
  WhyDrawer.tsx            # Side drawer (full-screen mobile) with "Show the maths"
  AppShell.tsx             # Landing-specific & app-wide responsive navigation
  DisclaimerBanner.tsx     # Mandatory disclaimer shown on every screen
  LandingHeroPreview.tsx   # Above-the-fold interactive preview using real engine
  ProgressSection.tsx      # Collapsible progress bar, before/now & timeline
  ScoreTrendChart.tsx      # Recharts solid baseline + dashed projection (cap 900)
  UtilisationBar.tsx       # Reserved-row target marker + true >100% display
  YourNumbersModal.tsx     # Custom card inputs (browser only, no invented data)
lib/
  engine/                  # Pure TS engine, ML artifact, inference & 6 test suites
  store/SureScoreProvider.tsx
  format.ts                # INR & timestamp formatting helpers
  loanRate.ts              # Pure home loan EMI, savings & request-draft helpers
  loanRate.test.ts         # 7 unit tests for EMI math & draft gating
ml/
  download.py              # Fetches UCI 350 into gitignored ml/data/
  train.py                 # Alignment check, training, calibration plot & export
  model.json               # Trained artifact (mirrored to lib/engine/mlModel.json)
  calibration.png          # Full [0,1] + zoomed [0,0.22] reliability curves
  REPORT.md                # Detailed experiment & alignment report
  README.md                # Dataset citation & license
docs/
  banner.jpg               # README banner
  screenshots/             # 5 Playwright captures (1440×900 @2x)
public/
  logo.png, logo-mark.png  # Brand assets
```

---

## Local Setup & Deployment

```bash
# 1. App development
npm install
npm run dev                  # http://localhost:3000

# 2. Verify tests, types, and production build
npm test                     # 37 Vitest unit & parity tests
npx tsc --noEmit
npm run build                # Stop `npm run dev` first so .next/ stays clean

# 3. Reproduce ML training & artifact export (optional; JSON is committed)
pip install pandas numpy scikit-learn lightgbm matplotlib xlrd requests scipy
python ml/download.py        # Downloads UCI 350 into ml/data/ (gitignored)
python ml/train.py           # Regenerates model.json, mlModel.json, calibration.png, REPORT.md
```

**Vercel deployment:** Import the GitHub repository with default Next.js settings and zero environment variables. All routes prerender statically.

---

## Limitations & Known Issues

- **Proxy ML dataset:** The optional ML model is *trained on Taiwan card data from 2005 as a proxy. Not validated for Indian users or for response to recommendations.*
- **Observational, not causal:** Historical payments contain no recommendation intervention; predicted probabilities estimate baseline payment likelihood, not causal uplift from coaching.
- **Severe class imbalance:** Only `3.6%–3.7%` of high-utilisation statements in UCI 350 were paid down by ≥50% the following month, producing much lower probabilities than optimistic rule defaults.
- **Rule-based assumptions:** `points`, `urgency`, `effort`, and default rule `P(success)` are fixed assumptions in `lib/engine/config.ts`.
- **Mock data & simulated Account Aggregator:** Seeded balances, payment history, enquiries, duplicate tradeline, `612` baseline trend, and AA consent screens are mocked client-side in `localStorage`.
- **Not a CIBIL score:** All score figures and dashed projections are **illustrative estimates, not an official CIBIL score or a lending decision**. The 30% utilisation target is a product design choice, not a CIBIL rule.
- **Home loan estimates are not rate offers:** `/lower-rate` uses standard reducing-balance EMI math with a target rate the user enters (no market rates invented). A better credit score does not guarantee a lower interest rate, and the **Draft my request** email is copy-only (nothing is sent).
