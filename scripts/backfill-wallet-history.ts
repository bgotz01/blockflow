// Backfills daily equity history for every tracked wallet (>= $1M in the latest
// leaderboard snapshot) that has none yet. Resumable: re-running only does the
// wallets still missing. Throttled to stay under Hyperliquid's rate limit
// (portfolio = weight 20, limit 1200/min  ->  ~1 call / 1.2s).
//
//   npx tsx scripts/backfill-wallet-history.ts            # all missing
//   npx tsx scripts/backfill-wallet-history.ts --limit 50 # first 50 only
import { PrismaClient } from "@prisma/client";
import { fetchDailyEquity } from "../app/lib/walletHistory";

const prisma = new PrismaClient();
const GAP_MS = 1200;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
    const limitArg = process.argv.indexOf("--limit");
    const limit = limitArg > -1 ? parseInt(process.argv[limitArg + 1]) : Infinity;

    const latest = await prisma.walletLeaderboard.findFirst({
        orderBy: { snapshotDate: "desc" },
        select: { snapshotDate: true },
    });
    if (!latest) throw new Error("No leaderboard snapshot yet — run /api/cron/wallets first.");

    const tracked = await prisma.walletLeaderboard.findMany({
        where: { snapshotDate: latest.snapshotDate },
        orderBy: { accountValue: "desc" },
        select: { address: true },
    });
    // Rows written by the daily cron don't count as a backfill: a wallet is only
    // "done" if it has history older than today's snapshot.
    const backfilled = new Set(
        (
            await prisma.walletEquityDaily.findMany({
                where: { date: { lt: latest.snapshotDate } },
                distinct: ["address"],
                select: { address: true },
            })
        ).map((r) => r.address),
    );
    const todo = tracked.map((t) => t.address).filter((a) => !backfilled.has(a)).slice(0, limit);
    console.log(`${tracked.length} tracked, ${backfilled.size} already backfilled, ${todo.length} to do`);

    let ok = 0, empty = 0, failed = 0;
    const started = Date.now();
    for (let i = 0; i < todo.length; i++) {
        const address = todo[i];
        try {
            const pts = await fetchDailyEquity(address);
            if (pts.length === 0) empty++;
            else {
                await prisma.walletEquityDaily.createMany({
                    data: pts.map((p) => ({
                        address,
                        date: new Date(p.date),
                        accountValue: p.accountValue,
                        cumPnl: p.cumPnl,
                    })),
                    skipDuplicates: true,
                });
                ok++;
            }
        } catch (e) {
            failed++;
            if ((e as { rateLimited?: boolean }).rateLimited) {
                console.log("rate limited — backing off 30s");
                await sleep(30_000);
                i--; // retry this wallet
                failed--;
                continue;
            }
        }
        if ((i + 1) % 25 === 0 || i === todo.length - 1) {
            const mins = ((Date.now() - started) / 60000).toFixed(1);
            console.log(`${i + 1}/${todo.length}  ok=${ok} empty=${empty} failed=${failed}  ${mins}m`);
        }
        await sleep(GAP_MS);
    }
    console.log("done");
}

main().finally(() => prisma.$disconnect());
