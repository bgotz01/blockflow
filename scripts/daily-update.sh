#!/bin/bash
set -e

BASE_URL="${BASE_URL:-http://localhost:3000}"

echo "=== Daily Update (8 steps) ==="

echo "[1/8] Backfill..."
curl -s -f "$BASE_URL/api/cron/backfill"
echo ""

echo "[2/8] Backfill daily..."
curl -s -f "$BASE_URL/api/cron/backfill-daily"
echo ""

echo "[3/8] Backfill funding..."
curl -s -f "$BASE_URL/api/cron/backfill-funding"
echo ""

echo "[4/8] Calculating moving averages..."
npx tsx scripts/calc-mas.ts
echo ""

echo "[5/8] Updating NDX data..."
python3 scripts/update-ndx.py
echo ""

echo "[6/8] Snapshot Hyperliquid wallet leaderboard..."
curl -s -f "$BASE_URL/api/cron/wallets"
echo ""

echo "[7/8] Backfill equity history for wallets new to the leaderboard (resumable)..."
npx tsx scripts/backfill-wallet-history.ts
echo ""

echo "[8/8] Refresh daily position history for top wallets (last 3 days)..."
npx tsx scripts/backfill-wallet-positions.ts --days 3
echo ""

echo "=== Done ==="
