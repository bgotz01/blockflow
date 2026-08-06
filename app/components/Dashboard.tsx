"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { MarketData } from "../lib/hyperliquid";
import type { SupplyData } from "../api/cg/supply/route";

// HL uses a "-USDC" suffix for tokenized stock/ETF perps
function isTradFi(name: string) {
    return name.endsWith("-USDC");
}

// Strip the "-USDC" suffix for display
function ticker(name: string) {
    return name.replace(/-USDC$/, "");
}

function fmt(n: string | number, decimals = 2) {
    const num = typeof n === "string" ? parseFloat(n) : n;
    if (isNaN(num)) return "—";
    if (num >= 1_000_000_000) return `$${(num / 1_000_000_000).toFixed(2)}B`;
    if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(1)}M`;
    if (num >= 1_000) return `$${num.toLocaleString("en-US", { maximumFractionDigits: decimals })}`;
    return `$${num.toFixed(decimals > 4 ? decimals : 4)}`;
}

function fmtSupply(n: number | null | undefined): string {
    if (n == null) return "—";
    if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return String(n);
}

function fmtPrice(n: string | number) {
    const num = typeof n === "string" ? parseFloat(n) : n;
    if (isNaN(num)) return "—";
    if (num >= 1000) return `$${num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (num >= 1) return `$${num.toFixed(2)}`;
    return `$${num.toFixed(4)}`;
}

function fmtFunding(n: string) {
    const num = parseFloat(n) * 100;
    return `${num >= 0 ? "+" : ""}${num.toFixed(4)}%`;
}

type Mode = "crypto" | "tradfi";

export default function Dashboard() {
    const router = useRouter();
    const [mode, setMode] = useState<Mode>("crypto");
    const [markets, setMarkets] = useState<MarketData[]>([]);
    const [loading, setLoading] = useState(true);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    const [latestCandle, setLatestCandle] = useState<string | null>(null);
    const [supplyMap, setSupplyMap] = useState<Record<string, SupplyData>>({});

    useEffect(() => {
        fetch("/api/db/candles-daily/BTC")
            .then((r) => r.json())
            .then((data) => {
                if (Array.isArray(data) && data.length > 0) {
                    const latest = data[data.length - 1];
                    setLatestCandle(
                        new Date(latest.openTime).toLocaleDateString("en-US", {
                            month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
                        })
                    );
                }
            })
            .catch(() => { });
    }, []);

    const fetchMarkets = useCallback(async () => {
        try {
            const res = await fetch("/api/hl/markets");
            const data: MarketData[] = await res.json();
            // sort by 24h volume descending — applies to both modes
            data.sort((a, b) => parseFloat(b.volume24h) - parseFloat(a.volume24h));
            setMarkets(data);
            setLastUpdated(new Date());
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchMarkets();
        const interval = setInterval(fetchMarkets, 10_000);
        return () => clearInterval(interval);
    }, [fetchMarkets]);

    // Supply data for whichever top-10 is visible
    const cryptoTop = markets.filter((m) => !isTradFi(m.name) && !["VVV", "WLD", "XPL", "ASTER"].includes(m.name)).slice(0, 10);
    const tradfiTop = markets.filter((m) => isTradFi(m.name));
    const visibleTop = mode === "crypto" ? cryptoTop : tradfiTop;
    const topSymbolsKey = visibleTop.map((m) => m.name).join(",");

    useEffect(() => {
        if (!topSymbolsKey) return;
        fetch(`/api/cg/supply?symbols=${topSymbolsKey}`)
            .then((r) => r.json())
            .then((data: SupplyData[]) => {
                const map: Record<string, SupplyData> = {};
                for (const d of data) map[d.symbol] = d;
                setSupplyMap((prev) => ({ ...prev, ...map }));
            })
            .catch(() => { });
    }, [topSymbolsKey]);

    // ── Stats ─────────────────────────────────────────────────────
    const cryptoMarkets = markets.filter((m) => !isTradFi(m.name));
    const totalVolume = cryptoMarkets.reduce((s, m) => s + parseFloat(m.volume24h), 0);
    const totalOI = cryptoMarkets.reduce((s, m) => s + parseFloat(m.openInterest) * parseFloat(m.markPx), 0);
    const avgFunding = cryptoMarkets.length
        ? cryptoMarkets.reduce((s, m) => s + parseFloat(m.funding), 0) / cryptoMarkets.length
        : 0;
    const gainers = cryptoMarkets.filter((m) => m.change24h > 0).length;

    const tradfiVolume = tradfiTop.reduce((s, m) => s + parseFloat(m.volume24h), 0);
    const tradfiOI = tradfiTop.reduce((s, m) => s + parseFloat(m.openInterest) * parseFloat(m.markPx), 0);
    const tradfiAvgFunding = tradfiTop.length
        ? tradfiTop.reduce((s, m) => s + parseFloat(m.funding), 0) / tradfiTop.length
        : 0;
    const tradfiGainers = tradfiTop.filter((m) => m.change24h > 0).length;

    const cryptoStats = [
        { label: "Total Volume (24h)", value: loading ? "—" : fmt(totalVolume) },
        { label: "Open Interest", value: loading ? "—" : fmt(totalOI) },
        { label: "Markets", value: loading ? "—" : String(cryptoMarkets.length), sub: `${gainers} gaining` },
        { label: "Avg Funding Rate", value: loading ? "—" : fmtFunding(String(avgFunding)) },
    ];

    const tradfiStats = [
        { label: "Total Volume (24h)", value: loading ? "—" : fmt(tradfiVolume) },
        { label: "Open Interest", value: loading ? "—" : fmt(tradfiOI) },
        { label: "Assets", value: loading ? "—" : String(tradfiTop.length), sub: tradfiTop.length ? `${tradfiGainers} gaining` : undefined },
        { label: "Avg Funding Rate", value: loading ? "—" : fmtFunding(String(tradfiAvgFunding)) },
    ];

    const stats = mode === "crypto" ? cryptoStats : tradfiStats;

    return (
        <div className="p-8">
            {/* ── Header ── */}
            <div className="mb-8 flex items-end justify-between">
                <div>
                    <h1 className="text-xl font-semibold text-black dark:text-white tracking-tight">Dashboard</h1>
                    <p className="text-sm text-zinc-400 dark:text-zinc-500 mt-1">
                        {mode === "crypto" ? "Hyperliquid perpetuals — live" : "Tokenized stock/ETF perps on Hyperliquid — live"}
                    </p>
                </div>
                <div className="flex flex-col items-end gap-2">
                    {/* Toggle */}
                    <div className="flex items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-1">
                        <button
                            onClick={() => setMode("crypto")}
                            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${mode === "crypto"
                                ? "bg-white dark:bg-zinc-800 text-black dark:text-white shadow-sm"
                                : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300"
                                }`}
                        >
                            Crypto
                        </button>
                        <button
                            onClick={() => setMode("tradfi")}
                            className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${mode === "tradfi"
                                ? "bg-white dark:bg-zinc-800 text-black dark:text-white shadow-sm"
                                : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-300"
                                }`}
                        >
                            TradFi
                        </button>
                    </div>
                    {lastUpdated && (
                        <div className="flex flex-col items-end gap-1">
                            <span className="text-xs text-zinc-400 dark:text-zinc-500">
                                Live updated {lastUpdated.toLocaleTimeString()}
                            </span>
                            {mode === "crypto" && latestCandle && (
                                <span className="text-xs text-zinc-400 dark:text-zinc-500">
                                    Latest candle data: {latestCandle}
                                </span>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* ── Stats ── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {stats.map(({ label, value, sub }) => (
                    <div key={label} className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black p-5">
                        <p className="text-xs text-zinc-400 dark:text-zinc-500 mb-2">{label}</p>
                        <p className={`text-xl font-semibold text-black dark:text-white ${loading ? "animate-pulse" : ""}`}>
                            {value}
                        </p>
                        {!loading && sub && (
                            <p className="text-xs mt-1 text-emerald-500">{sub}</p>
                        )}
                    </div>
                ))}
            </div>

            {/* ── Table ── */}
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black overflow-hidden">
                <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                    <h2 className="text-sm font-medium text-black dark:text-white">
                        {mode === "crypto" ? "Top Markets by Volume" : "TradFi Markets by Volume"}
                    </h2>
                    <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-xs text-zinc-400 dark:text-zinc-500">live · refreshes every 10s</span>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-zinc-100 dark:border-zinc-800">
                                {["Pair", "Market Cap", "Mark Price", "24h Change", "Volume", "Open Interest", "Funding", "Circ. Supply"].map((h) => (
                                    <th key={h} className="text-left px-6 py-3 text-xs font-medium text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {loading
                                ? Array.from({ length: 8 }).map((_, i) => (
                                    <tr key={i} className="border-b border-zinc-50 dark:border-zinc-900">
                                        {Array.from({ length: 8 }).map((_, j) => (
                                            <td key={j} className="px-6 py-4">
                                                <div className="h-4 rounded bg-zinc-100 dark:bg-zinc-800 animate-pulse w-20" />
                                            </td>
                                        ))}
                                    </tr>
                                ))
                                : visibleTop.length === 0 && mode === "tradfi"
                                    ? (
                                        <tr>
                                            <td colSpan={8} className="px-6 py-12 text-center text-sm text-zinc-400 dark:text-zinc-500">
                                                No TradFi perps detected yet — assets with a <code className="font-mono text-xs bg-zinc-100 dark:bg-zinc-800 px-1 rounded">-USDC</code> suffix will appear here automatically once listed on Hyperliquid
                                            </td>
                                        </tr>
                                    )
                                    : visibleTop.map((m) => {
                                        const displayName = isTradFi(m.name) ? ticker(m.name) : m.name;
                                        const pair = isTradFi(m.name) ? `${displayName}-PERP` : `${m.name}-PERP`;
                                        return (
                                            <tr
                                                key={m.name}
                                                onClick={() => router.push(`/chart/${m.name}`)}
                                                className="border-b border-zinc-50 dark:border-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
                                            >
                                                <td className="px-6 py-4 font-medium text-black dark:text-white whitespace-nowrap">{pair}</td>
                                                <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400 font-mono whitespace-nowrap">
                                                    {supplyMap[m.name]?.marketCap != null ? fmt(supplyMap[m.name].marketCap!) : "—"}
                                                </td>
                                                <td className="px-6 py-4 text-zinc-700 dark:text-zinc-300 font-mono whitespace-nowrap">
                                                    {fmtPrice(m.markPx)}
                                                </td>
                                                <td className={`px-6 py-4 font-mono whitespace-nowrap ${m.change24h >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                                                    {m.change24h >= 0 ? "+" : ""}{m.change24h.toFixed(2)}%
                                                </td>
                                                <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                                                    {fmt(m.volume24h)}
                                                </td>
                                                <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                                                    {fmt(String(parseFloat(m.openInterest) * parseFloat(m.markPx)))}
                                                </td>
                                                <td className={`px-6 py-4 font-mono whitespace-nowrap ${parseFloat(m.funding) >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                                                    {fmtFunding(m.funding)}
                                                </td>
                                                <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400 font-mono whitespace-nowrap">
                                                    {fmtSupply(supplyMap[m.name]?.circulatingSupply)}
                                                </td>
                                            </tr>
                                        );
                                    })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
