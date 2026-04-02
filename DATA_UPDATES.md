# Daily Update

```bash
curl http://localhost:3000/api/cron/backfill
curl http://localhost:3000/api/cron/backfill-daily
curl http://localhost:3000/api/cron/backfill-funding
npx tsx scripts/calc-mas.ts
python3 scripts/update-ndx.py
```

run all:
chmod +x scripts/daily-update.sh
./scripts/daily-update.sh
