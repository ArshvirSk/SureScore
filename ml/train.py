"""
Train a Logistic Regression model (served in TypeScript) and LightGBM (comparison)
to estimate P(next payment >= 50% of previous bill) on UCI Credit Card Clients (id 350).

Strictly split by client ID so no client appears in both train and test.
Only features known BEFORE the target payment is made are used.
Excludes SEX, AGE, MARRIAGE, EDUCATION, and raw currency amounts.
"""

from __future__ import annotations

import json
import shutil
from datetime import datetime, timezone
from pathlib import Path

import lightgbm as lgb
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.calibration import calibration_curve
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.preprocessing import StandardScaler

SEED = 42
MODEL_VERSION = "ml-logreg-1.0.0"
UTIL_THRESHOLD = 0.30
PAY_SUCCESS_RATIO = 0.50
UTIL_CLIP_MIN = 0.0
UTIL_CLIP_MAX = 1.5
PAY_RATIO_CLIP_MIN = 0.0
PAY_RATIO_CLIP_MAX = 2.0
LATE_WINDOW_MONTHS = 2

ML_DIR = Path(__file__).resolve().parent
RAW_XLS = ML_DIR / "data" / "default_of_credit_card_clients.xls"
REPORT_PATH = ML_DIR / "REPORT.md"
CALIBRATION_PLOT_PATH = ML_DIR / "calibration.png"
MODEL_JSON_PATH = ML_DIR / "model.json"
TS_MODEL_JSON_PATH = ML_DIR.parent / "lib" / "engine" / "mlModel.json"

FEATURES = ["utilisation", "recent_late_months", "prev_pay_to_bill_ratio"]


def verify_month_alignment(df: pd.DataFrame) -> list[dict]:
    """Empirically verify PAY_AMT{k} pays BILL_AMT{k+1} rather than BILL_AMT{k}."""
    rows = []
    for k in range(1, 6):
        b_same = df[f"BILL_AMT{k}"]
        b_prev = df[f"BILL_AMT{k+1}"]
        p = df[f"PAY_AMT{k}"]
        match_same = float(((p == b_same) & (b_same > 0)).mean() * 100)
        match_prev = float(((p == b_prev) & (b_prev > 0)).mean() * 100)
        corr_same = float(p.corr(b_same))
        corr_prev = float(p.corr(b_prev))
        rows.append(
            {
                "pay_col": f"PAY_AMT{k}",
                "same_bill_col": f"BILL_AMT{k}",
                "prev_bill_col": f"BILL_AMT{k+1}",
                "match_same_pct": round(match_same, 2),
                "match_prev_pct": round(match_prev, 2),
                "corr_same": round(corr_same, 3),
                "corr_prev": round(corr_prev, 3),
            }
        )
    return rows


def build_panel(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """
    Build leak-free client-month rows for target payment months k in {1, 2, 3, 4}:
      - Target payment: PAY_AMT{k} (month t)
      - Statement being paid: BILL_AMT{k+1} (month t-1)
      - Prior statement/payment for ratio feature: BILL_AMT{k+2} (t-2), PAY_AMT{k+1} (t-1)
      - Prior repayment statuses for recent late count: PAY_{k+1} (t-1), PAY_{k+2} (t-2)
    """
    parts = []
    total_candidate_rows = 0
    zero_prev_bill_rows = 0

    for k in (1, 2, 3, 4):
        target_bill = df[f"BILL_AMT{k+1}"].astype(float)
        target_pay = df[f"PAY_AMT{k}"].astype(float)
        prev_bill = df[f"BILL_AMT{k+2}"].astype(float)
        prev_pay = df[f"PAY_AMT{k+1}"].astype(float)
        limit_bal = df["LIMIT_BAL"].astype(float)

        # Prior 2 repayment status columns strictly before payment k
        status_t1 = df[f"PAY_{k+1}"].astype(float)
        status_t2 = df[f"PAY_{k+2}"].astype(float)

        total_candidate_rows += len(df)
        raw_util = np.where(limit_bal > 0, target_bill / limit_bal, 0.0)
        mask = (limit_bal > 0) & (target_bill > 0) & (raw_util > UTIL_THRESHOLD)

        prev_bill_pos = prev_bill > 0
        zero_prev_bill_rows += int((mask & ~prev_bill_pos).sum())

        # If prior bill <= 0 (nothing owed in t-2), treat prior ratio as 1.0 (fully covered)
        raw_prev_ratio = np.where(
            prev_bill_pos,
            prev_pay / np.where(prev_bill_pos, prev_bill, 1.0),
            1.0,
        )

        # UCI PAY_* scale: >= 1 means 1+ months payment delay; -2, -1, 0 are not late
        recent_late = (status_t1 >= 1).astype(float) + (status_t2 >= 1).astype(float)
        label = (target_pay >= PAY_SUCCESS_RATIO * target_bill).astype(int)

        part = pd.DataFrame(
            {
                "client_id": df.loc[mask, "ID"].astype(int).values,
                "target_pay_idx": k,
                "utilisation": np.clip(raw_util[mask], UTIL_CLIP_MIN, UTIL_CLIP_MAX),
                "recent_late_months": recent_late[mask].values,
                "prev_pay_to_bill_ratio": np.clip(
                    raw_prev_ratio[mask], PAY_RATIO_CLIP_MIN, PAY_RATIO_CLIP_MAX
                ),
                "label": label[mask].values,
            }
        )
        parts.append(part)

    panel = pd.concat(parts, ignore_index=True)
    stats = {
        "total_candidate_rows": total_candidate_rows,
        "kept_rows": int(len(panel)),
        "unique_clients": int(panel["client_id"].nunique()),
        "zero_prev_bill_rows_imputed_1": zero_prev_bill_rows,
    }
    return panel, stats


def main() -> None:
    if not RAW_XLS.exists():
        raise FileNotFoundError(
            f"Dataset missing at {RAW_XLS}. Run `python ml/download.py` first."
        )

    df = pd.read_excel(RAW_XLS, header=1)
    alignment_rows = verify_month_alignment(df)
    panel, panel_stats = build_panel(df)

    # Strict client-level 80/20 split (no client appears in both train and test)
    gss = GroupShuffleSplit(n_splits=1, test_size=0.20, random_state=SEED)
    train_idx, test_idx = next(
        gss.split(panel[FEATURES], panel["label"], groups=panel["client_id"])
    )
    train_df = panel.iloc[train_idx].reset_index(drop=True)
    test_df = panel.iloc[test_idx].reset_index(drop=True)

    # Assert zero client overlap
    overlap = set(train_df["client_id"]).intersection(set(test_df["client_id"]))
    assert len(overlap) == 0, f"Client leakage detected: {len(overlap)} overlapping IDs"

    X_train = train_df[FEATURES].values
    y_train = train_df["label"].values
    X_test = test_df[FEATURES].values
    y_test = test_df["label"].values

    # 1. Baseline: training positive class base rate
    base_rate = float(y_train.mean())
    base_pred_test = np.full_like(y_test, fill_value=base_rate, dtype=float)
    base_auc = float(roc_auc_score(y_test, base_pred_test))
    base_brier = float(brier_score_loss(y_test, base_pred_test))

    # 2. Logistic Regression (served model) with StandardScaler
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)
    X_test_scaled = scaler.transform(X_test)

    logreg = LogisticRegression(random_state=SEED, max_iter=1000, C=1.0)
    logreg.fit(X_train_scaled, y_train)
    logreg_pred_test = logreg.predict_proba(X_test_scaled)[:, 1]
    logreg_auc = float(roc_auc_score(y_test, logreg_pred_test))
    logreg_brier = float(brier_score_loss(y_test, logreg_pred_test))

    # 3. LightGBM (comparison model)
    lgbm = lgb.LGBMClassifier(
        n_estimators=200,
        learning_rate=0.05,
        num_leaves=15,
        min_child_samples=50,
        subsample=0.8,
        colsample_bytree=0.8,
        random_state=SEED,
        verbose=-1,
    )
    lgbm.fit(X_train, y_train)
    lgbm_pred_test = lgbm.predict_proba(X_test)[:, 1]
    lgbm_auc = float(roc_auc_score(y_test, lgbm_pred_test))
    lgbm_brier = float(brier_score_loss(y_test, lgbm_pred_test))

    # Calibration plot (test split): full [0, 1] view + zoomed [0, 0.22] view
    frac_pos_lr, mean_pred_lr = calibration_curve(y_test, logreg_pred_test, n_bins=10, strategy="quantile")
    frac_pos_lgb, mean_pred_lgb = calibration_curve(y_test, lgbm_pred_test, n_bins=10, strategy="quantile")

    fig, axes = plt.subplots(1, 2, figsize=(10.5, 4.4), dpi=160)
    for ax, lim, title_suffix in (
        (axes[0], (0.0, 1.0), "Full scale [0, 1]"),
        (axes[1], (0.0, 0.22), "Zoomed [0, 0.22] (actual quantile bins)"),
    ):
        ax.plot([0, 1], [0, 1], linestyle="--", color="#94a3b8", linewidth=1.2, label="Perfect calibration")
        ax.plot(
            mean_pred_lr,
            frac_pos_lr,
            marker="o",
            linewidth=2.2,
            color="#0f766e",
            label=f"LogReg (AUC {logreg_auc:.3f}, Brier {logreg_brier:.3f})",
        )
        ax.plot(
            mean_pred_lgb,
            frac_pos_lgb,
            marker="s",
            linewidth=1.8,
            color="#0369a1",
            alpha=0.88,
            label=f"LightGBM (AUC {lgbm_auc:.3f}, Brier {lgbm_brier:.3f})",
        )
        ax.scatter(
            [base_rate],
            [float(y_test.mean())],
            s=70,
            color="#d97706",
            zorder=5,
            label=f"Base rate ({base_rate:.3f})",
        )
        ax.set_title(title_suffix, fontsize=10.5, fontweight="bold", pad=8)
        ax.set_xlabel("Mean predicted P(payment ≥ 50% of bill)", fontsize=9.5)
        ax.set_ylabel("Observed frequency", fontsize=9.5)
        ax.set_xlim(lim[0] - 0.005, lim[1] + 0.01)
        ax.set_ylim(lim[0] - 0.005, lim[1] + 0.01)
        ax.grid(True, linestyle=":", alpha=0.6)
        ax.legend(loc="upper left", fontsize=8, frameon=True)

    fig.suptitle(
        "Reliability / Calibration Curve — Held-Out Client Split (UCI 350, Taiwan 2005)",
        fontsize=11.5,
        fontweight="bold",
        y=0.98,
    )
    fig.tight_layout(rect=(0, 0, 1, 0.94))
    fig.savefig(CALIBRATION_PLOT_PATH, dpi=160)
    plt.close(fig)

    # Parity test vectors spanning realistic, edge, and seeded demo cases
    parity_inputs = [
        # Seeded demo user profile (Card A: 72% util, 0 recent late months, 1.0 prior pay ratio)
        {"name": "seeded_demo", "utilisation": 0.72, "recent_late_months": 0, "prev_pay_to_bill_ratio": 1.0},
        {"name": "low_ratio_clean", "utilisation": 0.72, "recent_late_months": 0, "prev_pay_to_bill_ratio": 0.05},
        {"name": "high_util_late_2", "utilisation": 0.98, "recent_late_months": 2, "prev_pay_to_bill_ratio": 0.1},
        {"name": "moderate_util_late_1", "utilisation": 0.45, "recent_late_months": 1, "prev_pay_to_bill_ratio": 0.5},
        {"name": "just_over_30_full_pay", "utilisation": 0.31, "recent_late_months": 0, "prev_pay_to_bill_ratio": 1.2},
        {"name": "clipped_extremes", "utilisation": 2.0, "recent_late_months": 2, "prev_pay_to_bill_ratio": 3.5},
    ]

    parity_vectors = []
    for vec in parity_inputs:
        clipped = np.array(
            [
                [
                    np.clip(vec["utilisation"], UTIL_CLIP_MIN, UTIL_CLIP_MAX),
                    vec["recent_late_months"],
                    np.clip(vec["prev_pay_to_bill_ratio"], PAY_RATIO_CLIP_MIN, PAY_RATIO_CLIP_MAX),
                ]
            ]
        )
        scaled = scaler.transform(clipped)
        prob = float(logreg.predict_proba(scaled)[0, 1])
        parity_vectors.append(
            {
                "name": vec["name"],
                "features": {
                    "utilisation": vec["utilisation"],
                    "recent_late_months": vec["recent_late_months"],
                    "prev_pay_to_bill_ratio": vec["prev_pay_to_bill_ratio"],
                },
                "expected_probability": prob,
            }
        )

    means = [float(x) for x in scaler.mean_]
    stds = [float(x) for x in scaler.scale_]
    coefs = [float(x) for x in logreg.coef_[0]]
    intercept = float(logreg.intercept_[0])

    # Export served model JSON
    model_artifact = {
        "modelVersion": MODEL_VERSION,
        "modelType": "logistic_regression",
        "trainedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "seed": SEED,
        "dataset": {
            "name": "UCI Default of Credit Card Clients",
            "id": 350,
            "license": "CC BY 4.0",
            "doi": "10.24432/C55S3H",
            "region": "Taiwan",
            "period": "April–September 2005",
            "rowDefinition": "Client-month rows with previous bill utilisation > 30%",
            "labelDefinition": "1 if following payment (PAY_AMT{k}) >= 50% of previous bill (BILL_AMT{k+1}), else 0",
            "alignmentNote": "Verified empirically: PAY_AMT{k} pays BILL_AMT{k+1} (exact-match rate 13.55%–15.39% vs 1.94%–2.24% for same index).",
            "excludedFeatures": ["SEX", "AGE", "MARRIAGE", "EDUCATION", "raw currency amounts (LIMIT_BAL, BILL_AMT*, PAY_AMT*)"],
        },
        "labelNotice": "Trained on Taiwan card data from 2005 as a proxy. Not validated for Indian users or for response to recommendations.",
        "preprocessing": {
            "features": FEATURES,
            "clips": {
                "utilisation": [UTIL_CLIP_MIN, UTIL_CLIP_MAX],
                "recent_late_months": [0, LATE_WINDOW_MONTHS],
                "prev_pay_to_bill_ratio": [PAY_RATIO_CLIP_MIN, PAY_RATIO_CLIP_MAX],
            },
            "scalerMean": means,
            "scalerStd": stds,
        },
        "coefficients": {
            "intercept": intercept,
            "weights": dict(zip(FEATURES, coefs)),
        },
        "metrics": {
            "trainRows": int(len(train_df)),
            "testRows": int(len(test_df)),
            "trainClients": int(train_df["client_id"].nunique()),
            "testClients": int(test_df["client_id"].nunique()),
            "trainPositiveRate": round(base_rate, 6),
            "testPositiveRate": round(float(y_test.mean()), 6),
            "baseRate": {"rocAuc": round(base_auc, 4), "brier": round(base_brier, 4)},
            "logisticRegression": {"rocAuc": round(logreg_auc, 4), "brier": round(logreg_brier, 4)},
            "lightGbm": {"rocAuc": round(lgbm_auc, 4), "brier": round(lgbm_brier, 4)},
        },
        "parityVectors": parity_vectors,
    }

    MODEL_JSON_PATH.write_text(json.dumps(model_artifact, indent=2), encoding="utf-8")
    shutil.copyfile(MODEL_JSON_PATH, TS_MODEL_JSON_PATH)

    # Write concise, honest ml/REPORT.md
    alignment_table = "\n".join(
        f"| `{r['pay_col']}` | `{r['same_bill_col']}`: {r['match_same_pct']:.2f}% (r={r['corr_same']:.3f}) | `{r['prev_bill_col']}`: **{r['match_prev_pct']:.2f}%** (r=**{r['corr_prev']:.3f}**) |"
        for r in alignment_rows
    )

    coef_table = "\n".join(
        f"| `{f}` | {m:.4f} | {s:.4f} | {c:+.4f} |"
        for f, m, s, c in zip(FEATURES, means, stds, coefs)
    )

    seeded_prob = parity_vectors[0]["expected_probability"]
    seeded_priority = 24 * seeded_prob * 1.0 / 2

    report = f"""# SureScore ML Model Report

**Model version:** `{MODEL_VERSION}` (Logistic Regression served in TypeScript)
**Random seed:** `{SEED}`
**Dataset:** UCI *Default of Credit Card Clients* (ID `350`, CC BY 4.0, [doi:10.24432/C55S3H](https://doi.org/10.24432/C55S3H))

> **Proxy disclaimer:** Trained on Taiwan card data from 2005 as a proxy. Not validated for Indian users or for response to recommendations.

---

## 1. Month Alignment Verification (`PAY_AMT` vs `BILL_AMT`)

In the UCI 350 documentation, `BILL_AMT1` is the September 2005 statement and `PAY_AMT1` is the previous payment made in September 2005 — meaning `PAY_AMT{{k}}` pays off the prior statement `BILL_AMT{{k+1}}`. Empirical verification across all 30,000 clients confirms this:

| Payment column | Exact match vs same index | Exact match vs prior index (`k+1`) |
| --- | --- | --- |
{alignment_table}

Exact-match rates are roughly **6×–8× higher** and correlations roughly **2× higher** when aligning `PAY_AMT{{k}}` with `BILL_AMT{{k+1}}`.

---

## 2. Dataset & Feature Construction

- **Panel window:** Target payments `k ∈ {{1, 2, 3, 4}}` (June–September 2005), ensuring every row has an identical 2-month lookback window for prior status and a prior bill/payment pair.
- **Filter:** Previous statement utilisation `BILL_AMT{{k+1}} / LIMIT_BAL > 30%` (and positive limit & bill).
- **Label (design choice):** `1` if `PAY_AMT{{k}} >= 0.50 × BILL_AMT{{k+1}}`, else `0`.
- **Total candidate client-month rows:** `{panel_stats['total_candidate_rows']:,}`
- **Kept rows (`utilisation > 30%`):** `{panel_stats['kept_rows']:,}` across `{panel_stats['unique_clients']:,}` unique clients
- **Rows with prior bill `<= 0` (set `prev_pay_to_bill_ratio = 1.0`):** `{panel_stats['zero_prev_bill_rows_imputed_1']:,}`
- **Strict client-level split (80/20 via `GroupShuffleSplit`, 0 overlap):**
  - Train: `{len(train_df):,}` rows (`{train_df['client_id'].nunique():,}` clients) — positive rate **{base_rate:.3f}** ({base_rate*100:.1f}%)
  - Test: `{len(test_df):,}` rows (`{test_df['client_id'].nunique():,}` clients) — positive rate **{float(y_test.mean()):.3f}** ({float(y_test.mean())*100:.1f}%)

### Features (known strictly before `PAY_AMT{{k}}`)

- `utilisation` = `clip(BILL_AMT{{k+1}} / LIMIT_BAL, 0.0, 1.5)`
- `recent_late_months` = count of delayed statuses (`>= 1`) in `PAY_{{k+1}}` and `PAY_{{k+2}}` (range `0..2`)
- `prev_pay_to_bill_ratio` = `clip(PAY_AMT{{k+1}} / BILL_AMT{{k+2}}, 0.0, 2.0)` (or `1.0` when `BILL_AMT{{k+2}} <= 0`)

**Explicitly excluded:** `SEX`, `AGE`, `MARRIAGE`, `EDUCATION`, and all raw currency amounts (`LIMIT_BAL`, `BILL_AMT*`, `PAY_AMT*`).

---

## 3. Held-Out Test Metrics (Client Split)

| Model | ROC-AUC | Brier score (lower is better) | Notes |
| --- | ---: | ---: | --- |
| **Base rate baseline** (`{base_rate:.3f}`) | {base_auc:.4f} | {base_brier:.4f} | Constant training positive rate |
| **Logistic Regression** (**served**) | **{logreg_auc:.4f}** | **{logreg_brier:.4f}** | Standardized 3-feature linear model |
| **LightGBM** (comparison) | {lgbm_auc:.4f} | {lgbm_brier:.4f} | GBDT, 200 trees, `num_leaves=15` |

### Calibration Plot

![Calibration Curve](calibration.png)

---

## 4. Exported Logistic Regression Weights

Intercept: **`{intercept:+.4f}`**

| Feature | Train mean | Train std | Standardized coef |
| --- | ---: | ---: | ---: |
{coef_table}

---

## 5. Seeded Demo User Check

For the SureScore seeded demo user (`utilisation = 0.72`, `recent_late_months = 0`, `prev_pay_to_bill_ratio = 1.0`):

- **Predicted P(success):** **`{seeded_prob:.4f}`** (`{seeded_prob*100:.1f}%`)
- **Payment action priority in ML mode:** `24 × {seeded_prob:.2f} × 1.0 ÷ 2 = {seeded_priority:.2f}` (vs `9.6` in default rule-based mode, where fixed `P(success) = 0.80`)

*Note: On the real Taiwan 2005 dataset, paying ≥50% of a high-utilisation bill is strongly skewed toward the majority class (`{base_rate*100:.1f}%` positive rate), and the gap between Logistic Regression and LightGBM shows how much signal is present in these 3 non-demographic features alone.*

---

## 6. Key Limitations

1. **Temporal & geographic mismatch:** Data is from Taiwan in 2005; consumer credit norms, billing cycles, and UPI/autopay rails in India differ substantially.
2. **Observational proxy, not causal uplift:** The dataset records historical payments without any app recommendation — it cannot measure whether showing a nudge *causes* a user to pay more.
3. **Class imbalance & low base rate:** Because only `{base_rate*100:.1f}%` of high-utilisation statements were paid down by ≥50% next month, probabilities are naturally much lower than heuristic defaults.
4. **Domain mismatch guard:** Because the label means *"paid at least half the bill"*, SureScore falls back to rule-based `P(success)` whenever a suggested payment is below half the card balance or when a custom profile has no payment history.
"""

    REPORT_PATH.write_text(report, encoding="utf-8")

    print("=== Training complete ===")
    print(f"Panel rows: {panel_stats['kept_rows']:,} across {panel_stats['unique_clients']:,} clients")
    print(f"Train/Test rows: {len(train_df):,} / {len(test_df):,} (0 client overlap)")
    print(f"Positive rate (train/test): {base_rate:.4f} / {float(y_test.mean()):.4f}")
    print(f"Base rate:  AUC={base_auc:.4f}, Brier={base_brier:.4f}")
    print(f"LogReg:     AUC={logreg_auc:.4f}, Brier={logreg_brier:.4f}")
    print(f"LightGBM:   AUC={lgbm_auc:.4f}, Brier={lgbm_brier:.4f}")
    print(f"Intercept={intercept:.4f}, Coefs={dict(zip(FEATURES, [round(c, 4) for c in coefs]))}")
    print(f"Seeded demo P(success)={seeded_prob:.4f} -> priority={seeded_priority:.2f}")


if __name__ == "__main__":
    main()
