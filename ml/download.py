"""
Download the UCI 'Default of Credit Card Clients' dataset (id 350, CC BY 4.0).

Source:
  Yeh, I.-C. (2009). Default of Credit Card Clients [Dataset].
  UCI Machine Learning Repository. https://doi.org/10.24432/C55S3H
"""

from __future__ import annotations

import hashlib
import os
import zipfile
from pathlib import Path
import requests

UCI_ZIP_URL = "https://archive.ics.uci.edu/static/public/350/default+of+credit+card+clients.zip"
FALLBACK_XLS_URL = (
    "https://archive.ics.uci.edu/ml/machine-learning-databases/00350/"
    "default%20of%20credit%20card%20clients.xls"
)

DATA_DIR = Path(__file__).resolve().parent / "data"
RAW_XLS_PATH = DATA_DIR / "default_of_credit_card_clients.xls"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def download_dataset(force: bool = False) -> Path:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if RAW_XLS_PATH.exists() and not force:
        print(f"Already downloaded: {RAW_XLS_PATH} ({RAW_XLS_PATH.stat().st_size:,} bytes)")
        print(f"SHA-256: {sha256_file(RAW_XLS_PATH)}")
        return RAW_XLS_PATH

    zip_path = DATA_DIR / "uci_350.zip"
    try:
        print(f"Downloading from {UCI_ZIP_URL} ...")
        resp = requests.get(UCI_ZIP_URL, timeout=60)
        resp.raise_for_status()
        zip_path.write_bytes(resp.content)
        with zipfile.ZipFile(zip_path, "r") as zf:
            names = zf.namelist()
            xls_name = next((n for n in names if n.lower().endswith(".xls")), None)
            if not xls_name:
                raise RuntimeError(f"No .xls file found in zip: {names}")
            RAW_XLS_PATH.write_bytes(zf.read(xls_name))
        zip_path.unlink(missing_ok=True)
    except Exception as exc:
        print(f"Zip download failed ({exc}); trying direct .xls fallback ...")
        resp = requests.get(FALLBACK_XLS_URL, timeout=60)
        resp.raise_for_status()
        RAW_XLS_PATH.write_bytes(resp.content)

    print(f"Saved: {RAW_XLS_PATH} ({RAW_XLS_PATH.stat().st_size:,} bytes)")
    print(f"SHA-256: {sha256_file(RAW_XLS_PATH)}")
    return RAW_XLS_PATH


if __name__ == "__main__":
    force_flag = os.environ.get("FORCE_DOWNLOAD") == "1"
    download_dataset(force=force_flag)
