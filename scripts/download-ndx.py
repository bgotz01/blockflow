#!/usr/bin/env python3
"""
Download NDX 100 (^NDX) historical daily data via yfinance
and save it to data/NDX.csv in a format compatible with import-macro.ts
"""

import yfinance as yf
import pandas as pd
from pathlib import Path

TICKER = "^NDX"
ASSET_NAME = "NDX"
OUTPUT_DIR = Path(__file__).parent.parent / "data"
OUTPUT_FILE = OUTPUT_DIR / f"{ASSET_NAME}.csv"

START_DATE = "2010-01-01"


def main():
    OUTPUT_DIR.mkdir(exist_ok=True)

    print(f"Downloading {TICKER} from {START_DATE} ...")
    df = yf.download(TICKER, start=START_DATE, auto_adjust=True, progress=False)

    if df.empty:
        print("No data returned. Check ticker or network.")
        return

    # Flatten multi-level columns (yfinance >= 0.2 quirk)
    if isinstance(df.columns, pd.MultiIndex):
        df.columns = df.columns.get_level_values(0)

    df = df.reset_index()
    df = df[["Date", "Open", "High", "Low", "Close", "Volume"]]
    df["Date"] = pd.to_datetime(df["Date"]).dt.strftime("%Y-%m-%d")

    df.to_csv(OUTPUT_FILE, index=False)
    print(f"Saved {len(df)} rows -> {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
