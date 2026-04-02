#!/usr/bin/env python3
"""Fetch latest NDX (Nasdaq-100) daily candles via yfinance and upsert into macro_candles."""

import os
import psycopg2
import yfinance as yf
from datetime import datetime, timedelta

DB_URL = os.environ.get("DATABASE_URL", "postgresql://borisgotzev@localhost:5432/blockflow")

SYMBOL = "NDX"
YF_TICKER = "^NDX"

def get_latest_date(cur):
    cur.execute("SELECT MAX(date) FROM macro_candles WHERE symbol = %s", (SYMBOL,))
    row = cur.fetchone()
    return row[0] if row and row[0] else None

def main():
    conn = psycopg2.connect(DB_URL)
    cur = conn.cursor()

    latest = get_latest_date(cur)
    if latest:
        start = (latest + timedelta(days=1)).strftime("%Y-%m-%d")
        print(f"Latest in DB: {latest.strftime('%Y-%m-%d')}, fetching from {start}")
    else:
        start = "2010-01-01"
        print(f"No existing data, fetching from {start}")

    ticker = yf.Ticker(YF_TICKER)
    df = ticker.history(start=start, auto_adjust=True)

    if df.empty:
        print("No new data available")
        conn.close()
        return

    count = 0
    for date, row in df.iterrows():
        dt = date.to_pydatetime().replace(hour=0, minute=0, second=0, microsecond=0, tzinfo=None)
        cur.execute("""
            INSERT INTO macro_candles (symbol, date, open, high, low, close, volume)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (symbol, date) DO UPDATE SET
                open = EXCLUDED.open, high = EXCLUDED.high,
                low = EXCLUDED.low, close = EXCLUDED.close,
                volume = EXCLUDED.volume
        """, (SYMBOL, dt, float(row["Open"]), float(row["High"]),
              float(row["Low"]), float(row["Close"]), float(row["Volume"])))
        count += 1

    conn.commit()
    cur.close()
    conn.close()
    print(f"Done: {count} rows upserted")

if __name__ == "__main__":
    main()
