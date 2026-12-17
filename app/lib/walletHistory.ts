// Pure helpers (no DB) for reconstructing a wallet's daily equity curve from
// Hyperliquid's `portfolio` endpoint. Shared by the backfill script.

const HL_INFO = "https://api.hyperliquid.xyz/info";

export type DailyPoint = { date: string; accountValue: number; cumPnl: number };

type PortfolioResponse = [
    string,
    { accountValueHistory: [number, string][]; pnlHistory: [number, string][] },
][];

/** One call, weight 20. Returns last point of each UTC day from the all-time series. */
export async function fetchDailyEquity(address: string): Promise<DailyPoint[]> {
    const res = await fetch(HL_INFO, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "portfolio", user: address }),
    });
    if (res.status === 429) throw Object.assign(new Error("rate limited"), { rateLimited: true });
    if (!res.ok) throw new Error(`portfolio ${res.status}`);
    const data = (await res.json()) as PortfolioResponse;
    const all = data.find(([k]) => k === "allTime")?.[1];
    if (!all) return [];

    const byDay = new Map<string, DailyPoint>();
    const day = (t: number) => new Date(t).toISOString().slice(0, 10);

    // 1) All-time series: long reach, but downsampled (sparse for old wallets).
    const pnlByTs = new Map(all.pnlHistory.map(([t, v]) => [t, parseFloat(v)]));
    for (const [t, v] of all.accountValueHistory) {
        // points are chronological, so later points in a day overwrite earlier ones
        byDay.set(day(t), { date: day(t), accountValue: parseFloat(v), cumPnl: pnlByTs.get(t) ?? 0 });
    }

    // 2) Month series: ~16h spacing, so dense for the last 30 days. Its pnl is
    //    relative to the month start, so re-base it onto the all-time cumulative
    //    PnL using the final point, where both series share a timestamp.
    const month = data.find(([k]) => k === "month")?.[1];
    const allLast = all.pnlHistory[all.pnlHistory.length - 1];
    const monthLast = month?.pnlHistory[month.pnlHistory.length - 1];
    if (month && allLast && monthLast) {
        const base = parseFloat(allLast[1]) - parseFloat(monthLast[1]);
        const mPnl = new Map(month.pnlHistory.map(([t, v]) => [t, parseFloat(v)]));
        for (const [t, v] of month.accountValueHistory) {
            const p = mPnl.get(t);
            if (p === undefined) continue;
            byDay.set(day(t), { date: day(t), accountValue: parseFloat(v), cumPnl: base + p });
        }
    }
    return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
}
