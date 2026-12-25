# SureScore ML Pipeline (`ml/`)

Trains and evaluates a transparent **Logistic Regression** estimate of `P(success)` for the credit card payment action (with **LightGBM** as a comparison model and the training base rate as the naive baseline), using real public data.

## Dataset Citation

- **Title:** Default of Credit Card Clients
- **Author:** I-Cheng Yeh (2009)
- **Repository:** UCI Machine Learning Repository (ID: **350**)
- **License:** Creative Commons Attribution 4.0 International (**CC BY 4.0**)
- **DOI:** [https://doi.org/10.24432/C55S3H](https://doi.org/10.24432/C55S3H)
- **Source URL:** https://archive.ics.uci.edu/dataset/350/default+of+credit+card+clients
- **Paper:** Yeh, I. C., & Lien, C. H. (2009). *The comparisons of data mining techniques for the predictive accuracy of probability of default of credit card clients.* Expert Systems with Applications, 36(2), 2473–2480.

> **Important disclaimer:** This dataset comes from credit card clients in **Taiwan from April–September 2005**. It is used purely as a **proxy** to demonstrate an end-to-end ML workflow. It is **not validated for Indian users** and **not validated for response to recommendations**.

## Reproduce

```bash
pip install pandas numpy scikit-learn lightgbm matplotlib xlrd requests scipy
python ml/download.py   # Fetches UCI 350 into ml/data/ (gitignored)
python ml/train.py      # Aligns bills/payments, trains models, exports JSON & REPORT.md
```

## Outputs

- [`ml/REPORT.md`](REPORT.md) — Empirical month-alignment verification, class balance, ROC-AUC, Brier score, Logistic Regression coefficients, LightGBM comparison, and calibration plot.
- [`ml/calibration.png`](calibration.png) — Reliability curve comparing Logistic Regression, LightGBM, and base rate on the held-out client split.
- [`ml/model.json`](model.json) — Exported preprocessing parameters, logistic coefficients, and parity test vectors (also copied to [`lib/engine/mlModel.json`](../lib/engine/mlModel.json) for server-free TypeScript inference).
