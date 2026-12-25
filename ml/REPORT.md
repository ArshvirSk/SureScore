# SureScore ML Model Report

**Model version:** `ml-logreg-1.0.0` (Logistic Regression served in TypeScript)
**Random seed:** `42`
**Dataset:** UCI *Default of Credit Card Clients* (ID `350`, CC BY 4.0, [doi:10.24432/C55S3H](https://doi.org/10.24432/C55S3H))

> **Proxy disclaimer:** Trained on Taiwan card data from 2005 as a proxy. Not validated for Indian users or for response to recommendations.

---

## 1. Month Alignment Verification (`PAY_AMT` vs `BILL_AMT`)

In the UCI 350 documentation, `BILL_AMT1` is the September 2005 statement and `PAY_AMT1` is the previous payment made in September 2005 — meaning `PAY_AMT{k}` pays off the prior statement `BILL_AMT{k+1}`. Empirical verification across all 30,000 clients confirms this:

| Payment column | Exact match vs same index | Exact match vs prior index (`k+1`) |
| --- | --- | --- |
| `PAY_AMT1` | `BILL_AMT1`: 2.24% (r=0.140) | `BILL_AMT2`: **13.55%** (r=**0.280**) |
| `PAY_AMT2` | `BILL_AMT2`: 2.12% (r=0.101) | `BILL_AMT3`: **13.62%** (r=**0.317**) |
| `PAY_AMT3` | `BILL_AMT3`: 2.15% (r=0.130) | `BILL_AMT4`: **13.61%** (r=**0.300**) |
| `PAY_AMT4` | `BILL_AMT4`: 2.16% (r=0.130) | `BILL_AMT5`: **14.54%** (r=**0.293**) |
| `PAY_AMT5` | `BILL_AMT5`: 1.94% (r=0.142) | `BILL_AMT6`: **15.39%** (r=**0.308**) |

Exact-match rates are roughly **6×–8× higher** and correlations roughly **2× higher** when aligning `PAY_AMT{k}` with `BILL_AMT{k+1}`.

---

## 2. Dataset & Feature Construction

- **Panel window:** Target payments `k ∈ {1, 2, 3, 4}` (June–September 2005), ensuring every row has an identical 2-month lookback window for prior status and a prior bill/payment pair.
- **Filter:** Previous statement utilisation `BILL_AMT{k+1} / LIMIT_BAL > 30%` (and positive limit & bill).
- **Label (design choice):** `1` if `PAY_AMT{k} >= 0.50 × BILL_AMT{k+1}`, else `0`.
- **Total candidate client-month rows:** `120,000`
- **Kept rows (`utilisation > 30%`):** `56,997` across `16,207` unique clients
- **Rows with prior bill `<= 0` (set `prev_pay_to_bill_ratio = 1.0`):** `873`
- **Strict client-level split (80/20 via `GroupShuffleSplit`, 0 overlap):**
  - Train: `45,546` rows (`12,965` clients) — positive rate **0.037** (3.7%)
  - Test: `11,451` rows (`3,242` clients) — positive rate **0.036** (3.6%)

### Features (known strictly before `PAY_AMT{k}`)

- `utilisation` = `clip(BILL_AMT{k+1} / LIMIT_BAL, 0.0, 1.5)`
- `recent_late_months` = count of delayed statuses (`>= 1`) in `PAY_{k+1}` and `PAY_{k+2}` (range `0..2`)
- `prev_pay_to_bill_ratio` = `clip(PAY_AMT{k+1} / BILL_AMT{k+2}, 0.0, 2.0)` (or `1.0` when `BILL_AMT{k+2} <= 0`)

**Explicitly excluded:** `SEX`, `AGE`, `MARRIAGE`, `EDUCATION`, and all raw currency amounts (`LIMIT_BAL`, `BILL_AMT*`, `PAY_AMT*`).

---

## 3. Held-Out Test Metrics (Client Split)

| Model | ROC-AUC | Brier score (lower is better) | Notes |
| --- | ---: | ---: | --- |
| **Base rate baseline** (`0.037`) | 0.5000 | 0.0348 | Constant training positive rate |
| **Logistic Regression** (**served**) | **0.7229** | **0.0321** | Standardized 3-feature linear model |
| **LightGBM** (comparison) | 0.7429 | 0.0316 | GBDT, 200 trees, `num_leaves=15` |

### Calibration Plot

![Calibration Curve](calibration.png)

---

## 4. Exported Logistic Regression Weights

Intercept: **`-3.6287`**

| Feature | Train mean | Train std | Standardized coef |
| --- | ---: | ---: | ---: |
| `utilisation` | 0.7171 | 0.2422 | -0.2432 |
| `recent_late_months` | 0.3692 | 0.7092 | -0.7012 |
| `prev_pay_to_bill_ratio` | 0.0938 | 0.1961 | +0.4238 |

---

## 5. Seeded Demo User Check

For the SureScore seeded demo user (`utilisation = 0.72`, `recent_late_months = 0`, `prev_pay_to_bill_ratio = 1.0`):

- **Predicted P(success):** **`0.2128`** (`21.3%`)
- **Payment action priority in ML mode:** `24 × 0.21 × 1.0 ÷ 2 = 2.55` (vs `9.6` in default rule-based mode, where fixed `P(success) = 0.80`)

*Note: On the real Taiwan 2005 dataset, paying ≥50% of a high-utilisation bill is strongly skewed toward the majority class (`3.7%` positive rate), and the gap between Logistic Regression and LightGBM shows how much signal is present in these 3 non-demographic features alone.*

---

## 6. Key Limitations

1. **Temporal & geographic mismatch:** Data is from Taiwan in 2005; consumer credit norms, billing cycles, and UPI/autopay rails in India differ substantially.
2. **Observational proxy, not causal uplift:** The dataset records historical payments without any app recommendation — it cannot measure whether showing a nudge *causes* a user to pay more.
3. **Class imbalance & low base rate:** Because only `3.7%` of high-utilisation statements were paid down by ≥50% next month, probabilities are naturally much lower than heuristic defaults.
4. **Domain mismatch guard:** Because the label means *"paid at least half the bill"*, SureScore falls back to rule-based `P(success)` whenever a suggested payment is below half the card balance or when a custom profile has no payment history.
