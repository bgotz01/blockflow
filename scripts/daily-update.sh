#!/bin/bash
set -e

BASE_URL="${BASE_URL:-http://localhost:3000}"

echo "=== Daily Update (5 steps) ==="

echo "[1/4] Backfill..."
curl -s -f "$BASE_URL/api/cron/backfill"
echo ""

echo "[2/4] Backfill daily..."
curl -s -f "$BASE_URL/api/cron/backfill-daily"
echo ""

echo "[3/4] Backfill funding..."
curl -s -f "$BASE_URL/api/cron/backfill-funding"
echo ""

echo "[4/4] Calculating moving averages..."
npx tsx scripts/calc-mas.ts
echo ""

echo "[5/5] Updating NDX data..."
python3 scripts/update-ndx.py
echo ""

echo "=== Done ==="
