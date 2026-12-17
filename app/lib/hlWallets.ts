// Server-side helpers for tracking Hyperliquid wallets (leaderboard, positions, fills).
// All data is public — no auth. The leaderboard (~40MB) is downloaded once a day by
// /api/cron/wallets and stored in Postgres; reads come from the latest snapshot.
// If no snapshot exists yet, we fall back to downloading it live (cached in memory).
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

const HL_INFO = "https://api.hyperliquid.xyz/info";
const LEADERBOARD_URL = "https://stats-data.hyperliquid.xyz/Mainnet/leaderboard";

// day/week/month/allTime come straight from Hyperliquid's leaderboard file. d60, d90 and ytd
// aren't in it, so they're reconstructed from the saved equity curves (see getTopWalletsAsOf).
export type Window = "day" | "week" | "month" | "d60" | "d90" | "ytd" | "allTime";
export const RECON_WINDOWS: Window[] = ["d60", "d90", "ytd"];
export type SortKey = "pnl" | "roi";

export type LeaderRow = {
    address: string;
    displayName: string | null;
    accountValue: number;
    pnl: number;
    roi: number;
    volume: number;
};

export type WalletPosition = {
    coin: string;
    /** Signed size: > 0 long, < 0 short */
    size: number;
    notional: number; // absolute USD
    entryPx: number;
    liqPx: number | null;
    leverage: number;
    leverageType: string;
    unrealizedPnl: number;
    roe: number;
};

export type Fill = {
    address: string;
    coin: string;
    side: "B" | "A";
    dir: string;
    px: number;
    sz: number;
    notional: number;
    closedPnl: number;
    time: number;
    hash: string;
    tid: number;
};

// ── Leaderboard ────────────────────────────────────────────────────────────

export type RawRow = {
    ethAddress: string;
    accountValue: string;
    displayName: string | null;
    windowPerformances: [string, { pnl: string; roi: string; vlm: string }][];
};

const LB_TTL = 10 * 60 * 1000;
let lbCache: { at: number; rows: RawRow[] } | null = null;
let lbInflight: Promise<RawRow[]> | null = null;

async function loadLeaderboard(): Promise<RawRow[]> {
    if (lbCache && Date.now() - lbCache.at < LB_TTL) return lbCache.rows;
    if (lbInflight) return lbInflight;
    lbInflight = (async () => {
        try {
            const res = await fetch(LEADERBOARD_URL, { cache: "no-store" });
            if (!res.ok) throw new Error(`Leaderboard error: ${res.status}`);
            const json = (await res.json()) as { leaderboardRows: RawRow[] };
            lbCache = { at: Date.now(), rows: json.leaderboardRows };
            return lbCache.rows;
        } catch (e) {
            // Serve stale data rather than failing if we have any
            if (lbCache) return lbCache.rows;
            throw e;
        } finally {
            lbInflight = null;
        }
    })();
    return lbInflight;
}

/** Fresh download of the full leaderboard file (used by the daily cron). */
export async function downloadLeaderboardRows(): Promise<RawRow[]> {
    const res = await fetch(LEADERBOARD_URL, { cache: "no-store" });
    if (!res.ok) throw new Error(`Leaderboard error: ${res.status}`);
    const json = (await res.json()) as { leaderboardRows: RawRow[] };
    return json.leaderboardRows;
}

// minAccountValue is inclusive, maxAccountValue exclusive (a size band, e.g. $5M <= value < $10M)
// activeOnly (default true): only wallets that traded in the window; false also includes idle holders / vaults
type TopOpts = { window: Window; sort: SortKey; limit: number; minAccountValue: number; maxAccountValue?: number; activeOnly?: boolean };

/** `total` = how many wallets match the filters before the limit is applied. */
export type LeaderboardResult = { rows: LeaderRow[]; total: number; source: "db" | "live" | "recon"; snapshotDate: string | null };

export async function getTopWallets(opts: TopOpts): Promise<LeaderboardResult> {
    if (RECON_WINDOWS.includes(opts.window)) {
        try {
            const range = await getHistoryRange();
            if (range) {
                const { rows, total } = await getTopWalletsAsOf({ ...opts, asOf: range.max });
                return { source: "recon", snapshotDate: range.max, rows, total };
            }
        } catch {
            // fall through to the nearest window the leaderboard file does have
        }
        opts = { ...opts, window: "month" };
    }
    try {
        const latest = await prisma.walletLeaderboard.findFirst({
            orderBy: { snapshotDate: "desc" },
            select: { snapshotDate: true },
        });
        if (latest) {
            const w = opts.window as "day" | "week" | "month" | "allTime"; // recon windows were handled above
            const pnlCol = `${w}Pnl` as const;
            const roiCol = `${w}Roi` as const;
            const vlmCol = `${w}Vlm` as const;
            const where = {
                snapshotDate: latest.snapshotDate,
                accountValue: { gte: opts.minAccountValue, ...(opts.maxAccountValue ? { lt: opts.maxAccountValue } : {}) },
                ...(opts.activeOnly === false ? {} : { [vlmCol]: { gt: 0 } }),
            };
            const [rows, total] = await Promise.all([
                prisma.walletLeaderboard.findMany({
                    where,
                    orderBy: { [opts.sort === "pnl" ? pnlCol : roiCol]: "desc" },
                    take: opts.limit,
                }),
                prisma.walletLeaderboard.count({ where }),
            ]);
            return {
                source: "db",
                total,
                snapshotDate: latest.snapshotDate.toISOString().slice(0, 10),
                rows: rows.map((r) => ({
                    address: r.address,
                    displayName: r.displayName,
                    accountValue: Number(r.accountValue),
                    pnl: Number(r[pnlCol]),
                    roi: Number(r[roiCol]),
                    volume: Number(r[vlmCol]),
                })),
            };
        }
    } catch {
        // DB unavailable or table not migrated yet — fall through to the live file
    }
    return { source: "live", snapshotDate: null, ...(await getTopWalletsLive(opts)) };
}

async function getTopWalletsLive(opts: TopOpts): Promise<{ rows: LeaderRow[]; total: number }> {
    const rows = await loadLeaderboard();
    const out: LeaderRow[] = [];
    for (const r of rows) {
        const accountValue = parseFloat(r.accountValue);
        if (!(accountValue >= opts.minAccountValue)) continue;
        if (opts.maxAccountValue && accountValue >= opts.maxAccountValue) continue;
        const perf = r.windowPerformances.find(([w]) => w === opts.window)?.[1];
        // Zero volume in the window = passive holder / vault (kept only when activeOnly is off)
        if (!perf || (opts.activeOnly !== false && !(parseFloat(perf.vlm) > 0))) continue;
        out.push({
            address: r.ethAddress,
            displayName: r.displayName,
            accountValue,
            pnl: parseFloat(perf.pnl),
            roi: parseFloat(perf.roi),
            volume: parseFloat(perf.vlm),
        });
    }
    out.sort((a, b) => b[opts.sort] - a[opts.sort]);
    return { rows: out.slice(0, opts.limit), total: out.length };
}

// ── Per-wallet reads ───────────────────────────────────────────────────────

async function hlPost<T>(body: object): Promise<T> {
    const res = await fetch(HL_INFO, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
    });
    if (!res.ok) throw new Error(`Hyperliquid API error: ${res.status}`);
    return res.json();
}

type RawClearinghouse = {
    marginSummary: { accountValue: string };
    assetPositions: {
        position: {
            coin: string;
            szi: string;
            entryPx: string;
            positionValue: string;
            unrealizedPnl: string;
            returnOnEquity: string;
            liquidationPx: string | null;
            leverage: { type: string; value: number };
        };
    }[];
};

export async function getWalletPositions(address: string): Promise<WalletPosition[]> {
    const data = await hlPost<RawClearinghouse>({ type: "clearinghouseState", user: address });
    return data.assetPositions
        .map(({ position: p }) => ({
            coin: p.coin,
            size: parseFloat(p.szi),
            notional: Math.abs(parseFloat(p.positionValue)),
            entryPx: parseFloat(p.entryPx),
            liqPx: p.liquidationPx ? parseFloat(p.liquidationPx) : null,
            leverage: p.leverage.value,
            leverageType: p.leverage.type,
            unrealizedPnl: parseFloat(p.unrealizedPnl),
            roe: parseFloat(p.returnOnEquity),
        }))
        .filter((p) => p.size !== 0)
        .sort((a, b) => b.notional - a.notional);
}

type RawFill = {
    coin: string;
    px: string;
    sz: string;
    side: "B" | "A";
    time: number;
    dir: string;
    closedPnl: string;
    hash: string;
    tid: number;
};

export async function getWalletFills(address: string, sinceMs: number): Promise<Fill[]> {
    const raw = await hlPost<RawFill[]>({
        type: "userFillsByTime",
        user: address,
        startTime: sinceMs,
        aggregateByTime: true,
    });
    return raw.map((f) => {
        const px = parseFloat(f.px);
        const sz = parseFloat(f.sz);
        return {
            address,
            coin: f.coin,
            side: f.side,
            dir: f.dir,
            px,
            sz,
            notional: px * sz,
            closedPnl: parseFloat(f.closedPnl),
            time: f.time,
            hash: f.hash,
            tid: f.tid,
        };
    });
}

/** Run `fn` over `items` with bounded concurrency; failures resolve to null. */
export async function mapLimit<T, R>(
    items: T[],
    limit: number,
    fn: (item: T) => Promise<R>,
): Promise<(R | null)[]> {
    const results: (R | null)[] = new Array(items.length).fill(null);
    let next = 0;
    async function worker() {
        while (next < items.length) {
            const i = next++;
            try {
                results[i] = await fn(items[i]);
            } catch {
                results[i] = null;
            }
        }
    }
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
    return results;
}

export const isAddress = (s: string) => /^0x[0-9a-fA-F]{40}$/.test(s);

// ── History (reconstructed from wallet_equity_daily) ───────────────────────

/** Length of a window in days, ending at `end`; null = since inception. */
function windowDays(w: Window, end: Date): number | null {
    switch (w) {
        case "day": return 1;
        case "week": return 7;
        case "month": return 30;
        case "d60": return 60;
        case "d90": return 90;
        case "ytd": return Math.round((end.getTime() - Date.UTC(end.getUTCFullYear(), 0, 0)) / 86_400_000);
        default: return null;
    }
}

export type HistoryRange = { min: string; max: string } | null;

export async function getHistoryRange(): Promise<HistoryRange> {
    const r = await prisma.walletEquityDaily.aggregate({ _min: { date: true }, _max: { date: true } });
    if (!r._min.date || !r._max.date) return null;
    return { min: r._min.date.toISOString().slice(0, 10), max: r._max.date.toISOString().slice(0, 10) };
}

type AsOfRow = { address: string; account_value: number; pnl: number; start_value: number | null; total: number };

/**
 * Leaderboard as it would have looked on `asOf`, rebuilt from the equity curves:
 * pnl = cumPnl(asOf) - cumPnl(asOf - window), using the latest point on or before
 * each date. Volume isn't stored historically, so the vlm > 0 filter doesn't apply.
 */
export async function getTopWalletsAsOf(opts: TopOpts & { asOf: string }): Promise<{ rows: LeaderRow[]; total: number }> {
    const end = new Date(opts.asOf);
    const days = windowDays(opts.window, end);
    // ISO date strings + ::date, so comparisons don't depend on the server's timezone
    const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
    const endD = iso(end.getTime());
    const startD = iso(end.getTime() - (days ?? 36500) * 86_400_000);
    const staleD = iso(end.getTime() - 4 * 86_400_000);

    const rows = await prisma.$queryRaw<AsOfRow[]>`
        WITH at_end AS (
            SELECT DISTINCT ON (address) address, account_value, cum_pnl
            FROM wallet_equity_daily
            WHERE date <= ${endD}::date AND date >= ${staleD}::date
            ORDER BY address, date DESC
        ), at_start AS (
            SELECT DISTINCT ON (address) address, account_value, cum_pnl
            FROM wallet_equity_daily
            WHERE date <= ${startD}::date
            ORDER BY address, date DESC
        )
        SELECT e.address,
               e.account_value::float8 AS account_value,
               (e.cum_pnl - COALESCE(s.cum_pnl, 0))::float8 AS pnl,
               s.account_value::float8 AS start_value,
               COUNT(*) OVER ()::int AS total
        FROM at_end e LEFT JOIN at_start s USING (address)
        WHERE e.account_value >= ${opts.minAccountValue}
          AND e.account_value < ${opts.maxAccountValue ?? 1e15}
          AND e.cum_pnl - COALESCE(s.cum_pnl, 0) <> 0
          ${opts.activeOnly === false ? Prisma.empty : Prisma.sql`
          -- skip passive holders / vaults: must have traded in the latest snapshot's 30-day window
          AND EXISTS (
              SELECT 1 FROM wallet_leaderboard l
              WHERE l.address = e.address AND l.month_vlm > 0
                AND l.snapshot_date = (SELECT MAX(snapshot_date) FROM wallet_leaderboard)
          )`}
        ORDER BY ${opts.sort === "pnl" ? Prisma.sql`pnl` : Prisma.sql`(e.cum_pnl - COALESCE(s.cum_pnl, 0)) / NULLIF(COALESCE(s.account_value, e.account_value), 0)`} DESC
        LIMIT ${opts.limit}`;

    return {
        total: rows[0]?.total ?? 0,
        rows: rows.map((r) => ({
            address: r.address,
            displayName: null,
            accountValue: r.account_value,
            pnl: r.pnl,
            roi: r.pnl / (r.start_value && r.start_value > 0 ? r.start_value : r.account_value),
            volume: 0,
        })),
    };
}

export type SeriesPoint = { date: string; accountValue: number; cumPnl: number };

export async function getWalletSeries(address: string): Promise<SeriesPoint[]> {
    const rows = await prisma.walletEquityDaily.findMany({
        where: { address: address.toLowerCase() },
        orderBy: { date: "asc" },
    });
    return rows.map((r) => ({
        date: r.date.toISOString().slice(0, 10),
        accountValue: Number(r.accountValue),
        cumPnl: Number(r.cumPnl),
    }));
}

export const TRACKED_COINS = ["BTC", "ETH"] as const;

export type NetPoint = { date: string; long: number; short: number; net: number };
export type NetHistory = { points: NetPoint[]; coveredAddresses: string[] };

/**
 * Daily long/short/net notional (BTC and/or ETH) summed over `addresses` for the last 30 days.
 * Raw SQL on purpose: it works even if a long-running dev server holds an older Prisma client.
 */
export async function getNetHistory(addresses: string[], coin: string | null, end?: string | null, days = 30): Promise<NetHistory> {
    const endDate = new Date(Date.parse(end ?? new Date().toISOString().slice(0, 10)));
    const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
    const sinceD = iso(endDate.getTime() - days * 86_400_000);
    const endD = iso(endDate.getTime());
    const coins = coin && (TRACKED_COINS as readonly string[]).includes(coin) ? [coin] : [...TRACKED_COINS];
    const points = await prisma.$queryRaw<{ date: Date; long: number; short: number }[]>`
        SELECT date,
               COALESCE(SUM(notional) FILTER (WHERE size > 0), 0)::float8 AS long,
               COALESCE(SUM(notional) FILTER (WHERE size < 0), 0)::float8 AS short
        FROM wallet_position_daily
        WHERE address = ANY(${addresses}) AND date >= ${sinceD}::date AND date <= ${endD}::date AND coin = ANY(${coins})
        GROUP BY date ORDER BY date`;
    const covered = await prisma.$queryRaw<{ address: string }[]>`
        SELECT DISTINCT address FROM wallet_position_daily
        WHERE address = ANY(${addresses}) AND date >= ${sinceD}::date AND date <= ${endD}::date`;
    return {
        points: points.map((p) => ({ date: p.date.toISOString().slice(0, 10), long: p.long, short: p.short, net: p.long - p.short })),
        coveredAddresses: covered.map((c) => c.address),
    };
}

// ── Size bands ─────────────────────────────────────────────────────────────

export const BANDS = [
    { key: "10m", label: "$10M+", min: 10_000_000, max: undefined },
    { key: "5m", label: "$5–10M", min: 5_000_000, max: 10_000_000 },
    { key: "1m", label: "$1–5M", min: 1_000_000, max: 5_000_000 },
] as const;

export type BandCount = { key: string; label: string; total: number; active: number };

/** Wallet counts per size band in the latest snapshot; `active` = traded in the last 30 days. */
export async function getBandCounts(): Promise<{ snapshotDate: string | null; bands: BandCount[] }> {
    const latest = await prisma.walletLeaderboard.findFirst({ orderBy: { snapshotDate: "desc" }, select: { snapshotDate: true } });
    if (!latest) return { snapshotDate: null, bands: BANDS.map((b) => ({ key: b.key, label: b.label, total: 0, active: 0 })) };
    const rows = await prisma.$queryRaw<{ key: string; total: number; active: number }[]>`
        SELECT CASE WHEN account_value >= 10000000 THEN '10m'
                    WHEN account_value >= 5000000  THEN '5m'
                    ELSE '1m' END AS key,
               COUNT(*)::int AS total,
               (COUNT(*) FILTER (WHERE month_vlm > 0))::int AS active
        FROM wallet_leaderboard
        WHERE snapshot_date = ${latest.snapshotDate.toISOString().slice(0, 10)}::date AND account_value >= 1000000
        GROUP BY 1`;
    return {
        snapshotDate: latest.snapshotDate.toISOString().slice(0, 10),
        bands: BANDS.map((b) => {
            const r = rows.find((x) => x.key === b.key);
            return { key: b.key, label: b.label, total: r?.total ?? 0, active: r?.active ?? 0 };
        }),
    };
}
