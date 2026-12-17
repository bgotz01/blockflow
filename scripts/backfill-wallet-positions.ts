// Rebuilds daily end-of-day perp positions for the wallets that rank in the leaderboard's
// size bands (see main()), from their fills. Every fill records the position size
// *before* it (startPosition), so a day's closing position = the last fill's
// startPosition ± size; days with no fills carry the previous position forward.
//
//   npx tsx scripts/backfill-wallet-positions.ts                 # last 30 days, whole size-band pool (~1,100 wallets)
//   npx tsx scripts/backfill-wallet-positions.ts --days 3        # cheap daily refresh
//   npx tsx scripts/backfill-wallet-positions.ts --only 0xabc... # one wallet
//
// Limits: Hyperliquid only serves a wallet's 10,000 most recent fills, so very active
// wallets get fewer days (days before the oldest reachable fill are skipped). Positions on
// HIP-3 dexes with no fills in the window can't be seen (clearinghouseState is main dex).
import { PrismaClient } from "@prisma/client";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const prisma = new PrismaClient();
const HL = "https://api.hyperliquid.xyz/info";
const DAY = 86_400_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const arg = (name: string, dflt?: string) => {
    const i = process.argv.indexOf(`--${name}`);
    return i > -1 ? process.argv[i + 1] : dflt;
};
const DAYS = parseInt(arg("days", "30")!);
const ONLY = arg("only");
const SKIP_DONE = process.argv.includes("--skip-done");

// Resume state: wallets finished by a previous run (at >= this many days, within the last week).
const STATE_FILE = "node_modules/.cache/blockflow/position-backfill.json";
const state: Record<string, { days: number; at: number }> = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, "utf8")) : {};
const markDone = (address: string) => {
    state[address] = { days: DAYS, at: Date.now() };
    mkdirSync(dirname(STATE_FILE), { recursive: true });
    writeFileSync(STATE_FILE, JSON.stringify(state));
};
const isDone = (address: string) => {
    const s = state[address];
    return !!s && s.days >= DAYS && Date.now() - s.at < 7 * 86_400_000;
};
const COINS = new Set(["BTC", "ETH"]); // only these are tracked for now

// ~1000 weight/min, under the 1200/min limit
async function hl<T>(body: object, weight: number): Promise<T> {
    let netErrors = 0;
    for (;;) {
        let res: Response;
        try {
            res = await fetch(HL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        } catch (e) {
            if (++netErrors > 4) throw e;
            await sleep(10_000);
            continue;
        }
        if (res.status === 429) {
            console.log("rate limited — backing off 30s");
            await sleep(30_000);
            continue;
        }
        if (!res.ok) throw new Error(`HL ${res.status}`);
        await sleep(weight * 60);
        return res.json() as Promise<T>;
    }
}

type RawFill = { coin: string; px: string; sz: string; side: "B" | "A"; time: number; startPosition: string; tid: number };
type Fill = { coin: string; px: number; delta: number; start: number; time: number };

async function fetchFills(address: string, from: number): Promise<{ fills: Fill[]; capped: boolean; firstTime: number | null }> {
    const seen = new Set<number>();
    const out: Fill[] = [];
    let start = from;
    let firstTime: number | null = null;
    for (let page = 0; page < 8; page++) {
        const raw = await hl<RawFill[]>({ type: "userFillsByTime", user: address, startTime: start }, 20 + 100);
        for (const f of raw) {
            if (seen.has(f.tid)) continue;
            seen.add(f.tid);
            if (firstTime === null || f.time < firstTime) firstTime = f.time; // earliest reachable fill, any coin
            if (!COINS.has(f.coin)) continue;
            const sz = parseFloat(f.sz);
            out.push({ coin: f.coin, px: parseFloat(f.px), delta: f.side === "B" ? sz : -sz, start: parseFloat(f.startPosition), time: f.time });
        }
        if (raw.length < 2000) break;
        start = raw[raw.length - 1].time;
    }
    out.sort((a, b) => a.time - b.time);
    return { fills: out, capped: seen.size >= 9990, firstTime };
}

const candleCache = new Map<string, Map<string, number>>();
async function dailyCloses(coin: string, from: number): Promise<Map<string, number>> {
    const hit = candleCache.get(coin);
    if (hit) return hit;
    const m = new Map<string, number>();
    try {
        const c = await hl<{ t: number; c: string }[]>({ type: "candleSnapshot", req: { coin, interval: "1d", startTime: from, endTime: Date.now() } }, 20);
        for (const k of c) m.set(new Date(k.t).toISOString().slice(0, 10), parseFloat(k.c));
    } catch { /* fall back to fill prices */ }
    candleCache.set(coin, m);
    return m;
}

async function currentPositions(address: string): Promise<Map<string, number>> {
    const d = await hl<{ assetPositions: { position: { coin: string; szi: string } }[] }>({ type: "clearinghouseState", user: address }, 2);
    return new Map(d.assetPositions.filter((p) => COINS.has(p.position.coin)).map((p) => [p.position.coin, parseFloat(p.position.szi)]));
}

async function processWallet(address: string) {
    const todayMs = Date.parse(new Date().toISOString().slice(0, 10));
    const from = todayMs - DAYS * DAY;
    const [current, { fills, capped, firstTime }] = await Promise.all([currentPositions(address), fetchFills(address, from)]);

    const byCoin = new Map<string, Fill[]>();
    for (const f of fills) (byCoin.get(f.coin) ?? byCoin.set(f.coin, []).get(f.coin)!).push(f);

    const coins = new Set([...byCoin.keys(), ...[...current].filter(([, s]) => s !== 0).map(([c]) => c)]);
    const coverageStart = capped && firstTime ? firstTime : from;
    const rows: { address: string; date: Date; coin: string; size: number; markPx: number; notional: number }[] = [];

    for (const coin of coins) {
        const cf = byCoin.get(coin) ?? [];
        const initial = cf.length ? cf[0].start : (current.get(coin) ?? 0);
        const closes = await dailyCloses(coin, from - DAY);
        for (let d = 0; d < DAYS; d++) {
            const dayStart = from + d * DAY;
            const endTs = dayStart + DAY;
            if (endTs <= coverageStart) continue;
            let size = initial, lastPx: number | undefined;
            for (const f of cf) {
                if (f.time >= endTs) break;
                size = f.start + f.delta;
                lastPx = f.px;
            }
            if (Math.abs(size) < 1e-9) continue;
            const date = new Date(dayStart);
            const px = closes.get(date.toISOString().slice(0, 10)) ?? lastPx;
            if (!px) continue;
            rows.push({ address, date, coin, size, markPx: px, notional: Math.abs(size) * px });
        }
    }

    await prisma.$transaction([
        prisma.walletPositionDaily.deleteMany({ where: { address, date: { gte: new Date(from), lt: new Date(todayMs) } } }),
        prisma.walletPositionDaily.createMany({ data: rows, skipDuplicates: true }),
    ]);
    return { rows: rows.length, capped };
}

async function main() {
    let pool: string[];
    if (ONLY) pool = [ONLY.toLowerCase()];
    else {
        // Pool = every wallet at $1M+ that traded in the last 30 days, largest band first, ranked by 30-day PnL.
        const latest = await prisma.walletLeaderboard.findFirst({ orderBy: { snapshotDate: "desc" }, select: { snapshotDate: true } });
        if (!latest) throw new Error("No leaderboard snapshot yet — run /api/cron/wallets first.");
        const bands = [
            { min: 10_000_000, max: undefined, take: 300 },
            { min: 5_000_000, max: 10_000_000, take: 300 },
            { min: 1_000_000, max: 5_000_000, take: 5000 },
        ];
        pool = [];
        const seen = new Set<string>();
        for (const b of bands) {
            const rows = await prisma.walletLeaderboard.findMany({
                where: {
                    snapshotDate: latest.snapshotDate,
                    accountValue: { gte: b.min, ...(b.max ? { lt: b.max } : {}) },
                    monthVlm: { gt: 0 },
                },
                orderBy: { monthPnl: "desc" },
                take: b.take,
                select: { address: true },
            });
            for (const r of rows) if (!seen.has(r.address)) { seen.add(r.address); pool.push(r.address); }
        }
    }
    console.log(`${pool.length} wallets, ${DAYS} days`);

    const t0 = Date.now();
    let ok = 0, capped = 0, failed = 0;
    for (let i = 0; i < pool.length; i++) {
        if (SKIP_DONE && isDone(pool[i])) {
            ok++;
            continue;
        }
        try {
            const r = await processWallet(pool[i]);
            markDone(pool[i]);
            ok++;
            if (r.capped) capped++;
        } catch (e) {
            failed++;
            console.log(`failed ${pool[i]}: ${e}`);
        }
        if ((i + 1) % 10 === 0 || i === pool.length - 1) {
            console.log(`${i + 1}/${pool.length} ok=${ok} capped=${capped} failed=${failed} ${((Date.now() - t0) / 60000).toFixed(1)}m`);
        }
    }
    console.log("done");
}

main().finally(() => prisma.$disconnect());
