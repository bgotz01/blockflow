# Daily Update

```bash
curl http://localhost:3000/api/cron/backfill
curl http://localhost:3000/api/cron/backfill-daily
curl http://localhost:3000/api/cron/backfill-funding
npx tsx scripts/calc-mas.ts
python3 scripts/update-ndx.py
curl http://localhost:3000/api/cron/wallets                       # Hyperliquid leaderboard snapshot (~40MB download)
npx tsx scripts/backfill-wallet-history.ts                        # equity history for wallets new to the leaderboard (resumable)
npx tsx scripts/backfill-wallet-positions.ts --days 3             # BTC/ETH daily positions of the size-band pool (~1,100 wallets), last 3 days
```

run all:
chmod +x scripts/daily-update.sh
./scripts/daily-update.sh

Run it every day. The dev server must be up (the curl steps hit it) and the DB is local, so a Vercel cron
can't do this for you. Don't skip many days: Hyperliquid only serves a wallet's 10,000 most recent fills,
so for very active wallets the position history can't be recovered later.

## Wallet tracker data

What gets saved (all in Postgres):

| Table | Filled by | Notes |
|---|---|---|
| `wallet_leaderboard` | `/api/cron/wallets` | One snapshot a day, wallets with >= $1M |
| `wallet_equity_daily` | `/api/cron/wallets` (today) + `backfill-wallet-history.ts` (past) | Account value + cumulative PnL per day; powers the date picker and the 60d / 90d / 2026 rankings |
| `wallet_position_daily` | `backfill-wallet-positions.ts` | End-of-day BTC and ETH positions, rebuilt from fills, for the size-band pool: every wallet at $1M+ that was active in the last 30 days (~1,100 wallets) |

### One-off / occasional

```bash
# Give wallets that newly entered the pool their full history (finished wallets are skipped).
# Slow: ~3 min per very active wallet, much less for quiet ones. Safe to stop and rerun.
npx tsx scripts/backfill-wallet-positions.ts --days 365 --skip-done

# First-time equity backfill (~1.2s per wallet, a couple of thousand wallets). Resumable.
npx tsx scripts/backfill-wallet-history.ts

# One wallet only
npx tsx scripts/backfill-wallet-positions.ts --days 365 --only 0xADDRESS
```

Notes:
- The positions script's progress marker is `node_modules/.cache/blockflow/position-backfill.json` (not in the DB).
  Deleting it only means a `--skip-done` rerun redoes wallets.
- Both backfills throttle themselves and back off for 30s on a Hyperliquid rate limit. Keep the `/wallets`
  page closed while they run: it polls the same API and competes for the limit.
- Only BTC and ETH positions are stored. To track more coins, edit `COINS` in
  `scripts/backfill-wallet-positions.ts` and `TRACKED_COINS` in `app/lib/hlWallets.ts`, then rerun the backfill.
