"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { MAPoint } from "../components/CandleChart";
import type { SupplyData } from "../api/cg/supply/route";

// ── Heat colour — 0 = cold blue, 50 = neutral, 100 = hot red ──────────────
function heatColor(val: number): string {
    if (val <= 50) {
        const t = val / 50;
        const r = Math.round(96 + (161 - 96) * t);
        const g = Math.round(165 + (161 - 165) * t);
        const b = Math.round(250 + (170 - 250) * t);
        return `rgb(${r},${g},${b})`;
    } else {
        const t = (val - 50) / 50;
        const r = Math.round(161 + (239 - 161) * t);
        const g = Math.round(161 + (68 - 161) * t);
        const b = Math.round(170 + (68 - 170) * t);
        return `rgb(${r},${g},${b})`;
    }
}

// ── Market cap formatter ───────────────────────────────────────────────────
function fmtMktCap(n: number | null | undefined): string {
    if (n == null) return "—";
    if (n >= 1_000_000_000_000) return `$${(n / 1_000_000_000_000).toFixed(2)}T`;
    if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
    return `$${n.toLocaleString("en-US")}`;
}

// ── Types ─────────────────────────────────────────────────────────────────
type Period = "50" | "200" | "500";
const PERIODS: Period[] = ["50", "200", "500"];

type SortKey = "symbol" | "mktcap" | "div" | "slope" | "streak" | "vol" | "zscore" | "trend";
type SortDir = "asc" | "desc";

type AssetRow = {
    symbol: string;
    latest: MAPoint | null;
    loading: boolean;
};

// ── Helpers ───────────────────────────────────────────────────────────────
function pctVal(point: MAPoint, key: keyof MAPoint): number | null {
    const raw = point[key];
    if (raw === null || raw === undefined) return null;
    const n = parseFloat(raw as string);
    return isNaN(n) ? null : n;
}

function trendScore(point: MAPoint, period: Period): number | null {
    const vals = [
        pctVal(point, `pctDiv${period}` as keyof MAPoint),
        pctVal(point, `pctSlope${period}` as keyof MAPoint),
        pctVal(point, `pctStreak${period}` as keyof MAPoint),
    ].filter((v): v is number => v !== null);
    if (vals.length === 0) return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function MetricCell({ val }: { val: number | null }) {
    if (val === null)
        return <span className="text-[var(--fg-muted)]">—</span>;
    return (
        <span
            className="font-semibold tabular-nums"
            style={{ color: heatColor(val) }}
        >
            {Math.round(val)}%
        </span>
    );
}

function SortIcon({ active, dir }: { active: boolean; dir: SortDir }) {
    return (
        <svg
            width="10" height="10" viewBox="0 0 24 24" fill="none"
            stroke={active ? "var(--gold)" : "var(--fg-muted)"}
            strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
            className="inline-block ml-1 shrink-0"
        >
            {active && dir === "desc"
                ? <polyline points="6 9 12 15 18 9" />
                : active && dir === "asc"
                    ? <polyline points="6 15 12 9 18 15" />
                    : <><polyline points="6 9 12 15 18 9" opacity="0.4" /><polyline points="6 15 12 9 18 15" opacity="0.4" /></>
            }
        </svg>
    );
}

// ── Page ──────────────────────────────────────────────────────────────────
export default function MetricsPage() {
    const router = useRouter();
    const [period, setPeriod] = useState<Period>("200");
    const [rows, setRows] = useState<AssetRow[]>([]);
    const [sortKey, setSortKey] = useState<SortKey>("trend");
    const [sortDir, setSortDir] = useState<SortDir>("desc");
    const [filter, setFilter] = useState<"all" | "crypto" | "macro">("crypto");
    const [allAssets, setAllAssets] = useState<{ crypto: string[]; macro: string[] }>({ crypto: [], macro: [] });
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    const [supplyMap, setSupplyMap] = useState<Record<string, SupplyData>>({});

    // ── 1. Load asset list ─────────────────────────────────────────────
    useEffect(() => {
        fetch("/api/db/assets?grouped=true")
            .then(r => r.json())
            .then(data => setAllAssets(data))
            .catch(() => { });
    }, []);

    // ── 2. Determine which assets to show ─────────────────────────────
    const visibleAssets: string[] = filter === "crypto"
        ? allAssets.crypto
        : filter === "macro"
            ? allAssets.macro
            : [...allAssets.crypto, ...allAssets.macro];

    // ── 3. Fetch MA data for all visible assets ────────────────────────
    const fetchAll = useCallback(async (assets: string[]) => {
        if (assets.length === 0) return;

        // Seed loading state
        setRows(assets.map(symbol => ({ symbol, latest: null, loading: true })));

        // Fetch in batches of 10 to avoid hammering the server
        const BATCH = 10;
        for (let i = 0; i < assets.length; i += BATCH) {
            const batch = assets.slice(i, i + BATCH);
            const results = await Promise.all(
                batch.map(symbol =>
                    fetch(`/api/db/mas/${symbol}`)
                        .then(r => r.ok ? r.json() : [])
                        .then((rows: MAPoint[]) => ({
                            symbol,
                            latest: rows.length > 0 ? rows[rows.length - 1] : null,
                            loading: false,
                        }))
                        .catch(() => ({ symbol, latest: null, loading: false }))
                )
            );
            setRows(prev => {
                const map = new Map(prev.map(r => [r.symbol, r]));
                for (const r of results) map.set(r.symbol, r);
                return assets.map(s => map.get(s) ?? { symbol: s, latest: null, loading: false });
            });
        }
        setLastUpdated(new Date());
    }, []);

    useEffect(() => {
        fetchAll(visibleAssets);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visibleAssets.join(","), fetchAll]);

    // ── 4. Fetch market caps for crypto assets ─────────────────────────
    useEffect(() => {
        if (allAssets.crypto.length === 0) return;
        const BATCH = 50; // CoinGecko supports up to 250 per request
        const batches: string[][] = [];
        for (let i = 0; i < allAssets.crypto.length; i += BATCH) {
            batches.push(allAssets.crypto.slice(i, i + BATCH));
        }
        Promise.all(
            batches.map(batch =>
                fetch(`/api/cg/supply?symbols=${batch.join(",")}`)
                    .then(r => r.ok ? r.json() as Promise<SupplyData[]> : [])
                    .catch(() => [] as SupplyData[])
            )
        ).then(results => {
            const map: Record<string, SupplyData> = {};
            for (const batch of results) {
                for (const d of batch) map[d.symbol] = d;
            }
            setSupplyMap(map);
        });
    }, [allAssets.crypto]);

    // ── 5. Sort ───────────────────────────────────────────────────────
    const getVal = (row: AssetRow): number | null => {
        if (sortKey === "mktcap") return supplyMap[row.symbol]?.marketCap ?? null;
        if (!row.latest) return null;
        switch (sortKey) {
            case "symbol": return null; // handled separately
            case "div": return pctVal(row.latest, `pctDiv${period}` as keyof MAPoint);
            case "slope": return pctVal(row.latest, `pctSlope${period}` as keyof MAPoint);
            case "streak": return pctVal(row.latest, `pctStreak${period}` as keyof MAPoint);
            case "vol": return pctVal(row.latest, `pctVol${period}` as keyof MAPoint);
            case "zscore": return pctVal(row.latest, `pctZScore${period}` as keyof MAPoint);
            case "trend": return trendScore(row.latest, period);
        }
    };

    const sorted = [...rows].sort((a, b) => {
        if (sortKey === "symbol") {
            const cmp = a.symbol.localeCompare(b.symbol);
            return sortDir === "asc" ? cmp : -cmp;
        }
        const va = getVal(a);
        const vb = getVal(b);
        if (va === null && vb === null) return 0;
        if (va === null) return 1;
        if (vb === null) return -1;
        return sortDir === "desc" ? vb - va : va - vb;
    });

    // ── 6. Sort toggling ──────────────────────────────────────────────
    function handleSort(key: SortKey) {
        if (sortKey === key) {
            setSortDir(d => d === "desc" ? "asc" : "desc");
        } else {
            setSortKey(key);
            setSortDir("desc");
        }
    }

    const loading = rows.some(r => r.loading);
    const readyCount = rows.filter(r => !r.loading && r.latest !== null).length;

    // ── Columns config ────────────────────────────────────────────────
    const COLS: { key: SortKey; label: string }[] = [
        { key: "mktcap", label: "Mkt Cap" },
        { key: "div", label: "Divergence" },
        { key: "slope", label: "Slope" },
        { key: "streak", label: "Streak" },
        { key: "vol", label: "Volatility" },
        { key: "zscore", label: "Z-Score" },
        { key: "trend", label: "Trend Score" },
    ];

    // total col count: symbol + COLS.length
    const totalCols = 1 + COLS.length;

    return (
        <div className="p-8">

            {/* ── Header ──────────────────────────────────────────── */}
            <div className="mb-8">
                <p className="eyebrow mb-1">Instrument Panel</p>
                <h1
                    className="text-2xl font-semibold text-[var(--fg)] mb-1"
                    style={{ fontFamily: "var(--font-display)", letterSpacing: "0.06em" }}
                >
                    METRICS
                </h1>
                <p className="text-xs text-[var(--fg-dim)]">
                    MA percentile scores across all assets — heat-mapped 0 (cold) → 100 (hot).
                </p>
            </div>

            {/* ── Controls ────────────────────────────────────────── */}
            <div className="flex items-center gap-4 mb-6 flex-wrap gap-y-3">

                {/* Asset filter */}
                <div className="segmented">
                    {(["crypto", "macro", "all"] as const).map(f => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            className={`segmented-item ${filter === f ? "is-on" : "text-[var(--fg-dim)] hover:text-[var(--fg)]"}`}
                        >
                            {f.charAt(0).toUpperCase() + f.slice(1)}
                        </button>
                    ))}
                </div>

                {/* Period toggle */}
                <div className="segmented">
                    {PERIODS.map(p => (
                        <button
                            key={p}
                            onClick={() => setPeriod(p)}
                            className={`segmented-item ${period === p ? "is-on" : "text-[var(--fg-dim)] hover:text-[var(--fg)]"}`}
                        >
                            {p}D
                        </button>
                    ))}
                </div>

                {/* Refresh */}
                <button
                    onClick={() => fetchAll(visibleAssets)}
                    disabled={loading}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md
                               border border-[var(--border)] bg-[var(--bg-inset)]
                               text-xs text-[var(--fg-dim)] hover:text-[var(--fg)]
                               hover:border-[var(--border-strong)] transition-colors
                               disabled:opacity-40 disabled:cursor-not-allowed"
                >
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
                        className={loading ? "animate-spin" : ""}
                    >
                        <polyline points="23 4 23 10 17 10" />
                        <path d="M20.5 15a9 9 0 1 1-2.6-6.4L23 10" />
                    </svg>
                    Refresh
                </button>

                {/* Status */}
                <span className="ml-auto text-[0.65rem] data-mono text-[var(--fg-muted)]">
                    {loading
                        ? `Loading… ${readyCount}/${rows.length}`
                        : lastUpdated
                            ? `Updated ${lastUpdated.toLocaleTimeString()}`
                            : null}
                </span>
            </div>

            {/* ── Table ───────────────────────────────────────────── */}
            <div className="panel overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full border-collapse" style={{ fontSize: "0.78rem" }}>
                        <thead>
                            <tr className="border-b border-[var(--border)]">
                                {/* Symbol col */}
                                <th
                                    className="px-4 py-2.5 text-left cursor-pointer select-none
                                               text-[var(--fg-dim)] hover:text-[var(--gold)]
                                               transition-colors whitespace-nowrap"
                                    style={{ fontFamily: "var(--font-display)", fontSize: "0.62rem", letterSpacing: "0.12em" }}
                                    onClick={() => handleSort("symbol")}
                                >
                                    SYMBOL <SortIcon active={sortKey === "symbol"} dir={sortDir} />
                                </th>

                                {/* Metric cols */}
                                {COLS.map(col => (
                                    <th
                                        key={col.key}
                                        className={`px-4 py-2.5 text-right cursor-pointer select-none
                                                   transition-colors whitespace-nowrap
                                                   ${col.key === "trend"
                                                ? "text-[var(--gold)] hover:text-[var(--gold-bright)] bg-[var(--bg-subtle)]"
                                                : "text-[var(--fg-dim)] hover:text-[var(--gold)]"}`}
                                        style={{ fontFamily: "var(--font-display)", fontSize: "0.62rem", letterSpacing: "0.12em" }}
                                        onClick={() => handleSort(col.key)}
                                    >
                                        {col.label.toUpperCase()}{" "}
                                        <SortIcon active={sortKey === col.key} dir={sortDir} />
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {sorted.length === 0 && (
                                <tr>
                                    <td colSpan={totalCols} className="px-4 py-12 text-center text-[var(--fg-muted)] text-xs">
                                        No data available.
                                    </td>
                                </tr>
                            )}
                            {sorted.map((row, i) => {
                                const { symbol, latest, loading: rowLoading } = row;
                                const mktCap = supplyMap[symbol]?.marketCap ?? null;
                                const div = latest ? pctVal(latest, `pctDiv${period}` as keyof MAPoint) : null;
                                const slope = latest ? pctVal(latest, `pctSlope${period}` as keyof MAPoint) : null;
                                const streak = latest ? pctVal(latest, `pctStreak${period}` as keyof MAPoint) : null;
                                const vol = latest ? pctVal(latest, `pctVol${period}` as keyof MAPoint) : null;
                                const zscore = latest ? pctVal(latest, `pctZScore${period}` as keyof MAPoint) : null;
                                const trend = latest ? trendScore(latest, period) : null;

                                return (
                                    <tr
                                        key={symbol}
                                        className={[
                                            "border-b border-[var(--border-dim)]",
                                            "hover:bg-[var(--bg-raised)] transition-colors",
                                            "cursor-pointer group",
                                            i % 2 === 0 ? "" : "bg-[var(--bg-subtle)]",
                                        ].join(" ")}
                                        onClick={() => router.push(`/localchart/${symbol}`)}
                                    >
                                        {/* Symbol */}
                                        <td className="px-4 py-2.5">
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className="font-semibold text-[var(--fg)]
                                                               group-hover:text-[var(--gold)] transition-colors"
                                                    style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem", letterSpacing: "0.08em" }}
                                                >
                                                    {symbol}
                                                </span>
                                                {rowLoading && (
                                                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-[var(--gold)] animate-pulse" />
                                                )}
                                            </div>
                                        </td>

                                        {/* Market Cap */}
                                        <td className="px-4 py-2.5 text-right">
                                            <span className="tabular-nums text-[var(--fg-dim)]">
                                                {fmtMktCap(mktCap)}
                                            </span>
                                        </td>

                                        {/* Metric cells */}
                                        <td className="px-4 py-2.5 text-right">
                                            <MetricCell val={div} />
                                        </td>
                                        <td className="px-4 py-2.5 text-right">
                                            <MetricCell val={slope} />
                                        </td>
                                        <td className="px-4 py-2.5 text-right">
                                            <MetricCell val={streak} />
                                        </td>
                                        <td className="px-4 py-2.5 text-right">
                                            <MetricCell val={vol} />
                                        </td>
                                        <td className="px-4 py-2.5 text-right">
                                            <MetricCell val={zscore} />
                                        </td>

                                        {/* Trend Score — highlighted col */}
                                        <td className="px-4 py-2.5 text-right bg-[var(--bg-subtle)]">
                                            {trend !== null ? (
                                                <span
                                                    className="font-bold tabular-nums"
                                                    style={{ color: heatColor(trend), fontSize: "0.82rem" }}
                                                >
                                                    {Math.round(trend)}%
                                                </span>
                                            ) : (
                                                <span className="text-[var(--fg-muted)]">—</span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── Legend ──────────────────────────────────────────── */}
            <div className="mt-5 flex items-center gap-4 flex-wrap">
                <span className="text-[0.6rem] tracking-[0.12em] uppercase data-mono text-[var(--fg-muted)]">
                    Percentile scale →
                </span>
                <div className="flex items-center gap-1">
                    {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(v => (
                        <div
                            key={v}
                            className="w-6 h-2.5 rounded-sm"
                            style={{ background: heatColor(v) }}
                            title={`${v}%`}
                        />
                    ))}
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-[0.65rem] data-mono" style={{ color: heatColor(5) }}>0 = cold</span>
                    <span className="text-[0.65rem] data-mono" style={{ color: heatColor(50) }}>50 = neutral</span>
                    <span className="text-[0.65rem] data-mono" style={{ color: heatColor(95) }}>100 = hot</span>
                </div>
                <span className="ml-auto text-[0.6rem] tracking-[0.1em] uppercase data-mono text-[var(--fg-muted)]">
                    Trend Score = avg(Div · Slope · Streak) · click row → Local Chart
                </span>
            </div>
        </div>
    );
}
