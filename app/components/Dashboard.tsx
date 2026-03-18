"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { MarketData } from "../lib/hyperliquid";

function fmt(n: string, decimals = 2) {
    const num = parseFloat(n);
    if (isNaN(num)) return "—";
    if (num >= 1_000_000_000) return `$${(num / 1_000_000_000).toFixed(2)}B`;
    if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(1)}M`;
    if (num >= 1_000) return `$${num.toLocaleString("en-US", { maximumFractionDigits: decimals })}`;
    return `$${num.toFixed(decimals > 4 ? decimals : 4)}`;
}

function fmtPrice(n: string) {
    const num = parseFloat(n);
    if (isNaN(num)) return "—";
    if (num >= 1000) return `$${num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (num >= 1) return `$${num.toFixed(4)}`;
    return `$${num.toFixed(6)}`;
}

function fmtFunding(n: string) {
    const num = parseFloat(n) * 100;
    return `${num >= 0 ? "+" : ""}${num.toFixed(4)}%`;
}

export default function Dashboard() {
    const router = useRouter();
    const [markets, setMarkets] = useState<MarketData[]>([]);
    const [loading, setLoading] = useState(true);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    const [latestCandle, setLatestCandle] = useState<string | null>(null);

    useEffect(() => {
        fetch("/api/db/candles-daily/BTC")
            .then((r) => r.json())
            .then((data) => {
                if (Array.isArray(data) && data.length > 0) {
                    const latest = data[data.length - 1];
                    setLatestCandle(new Date(latest.openTime).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }));
                }
            })
            .catch(() => { });
    }, []);

    const fetchMarkets = useCallback(async () => {
        try {
            const res = await fetch("/api/hl/markets");
            const data: MarketData[] = await res.json();
            // sort by 24h volume descending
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

    // aggregate stats from live data
    const totalVolume = markets.reduce((s, m) => s + parseFloat(m.volume24h), 0);
    const totalOI = markets.reduce((s, m) => s + parseFloat(m.openInterest) * parseFloat(m.markPx), 0);
    const avgFunding = markets.length
        ? markets.reduce((s, m) => s + parseFloat(m.funding), 0) / markets.length
        : 0;
    const gainers = markets.filter((m) => m.change24h > 0).length;

    const stats = [
        { label: "Total Volume (24h)", value: loading ? "—" : fmt(String(totalVolume)) },
        { label: "Open Interest", value: loading ? "—" : fmt(String(totalOI)) },
        { label: "Markets", value: loading ? "—" : String(markets.length) },
        { label: "Avg Funding Rate", value: loading ? "—" : fmtFunding(String(avgFunding)) },
    ];

    const top = markets.slice(0, 10);

    return (
        <div className="p-8">
            <div className="mb-8 flex items-end justify-between">
                <div>
                    <h1 className="text-xl font-semibold text-black dark:text-white tracking-tight">Dashboard</h1>
                    <p className="text-sm text-zinc-400 dark:text-zinc-500 mt-1">Hyperliquid perpetuals — live</p>
                </div>
                {lastUpdated && (
                    <div className="flex flex-col items-end gap-1">
                        <span className="text-xs text-zinc-400 dark:text-zinc-500">
                            Live updated {lastUpdated.toLocaleTimeString()}
                        </span>
                        {latestCandle && (
                            <span className="text-xs text-zinc-400 dark:text-zinc-500">
                                Latest candle data: {latestCandle}
                            </span>
                        )}
                    </div>
                )}
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {stats.map(({ label, value }) => (
                    <div key={label} className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black p-5">
                        <p className="text-xs text-zinc-400 dark:text-zinc-500 mb-2">{label}</p>
                        <p className={`text-xl font-semibold text-black dark:text-white ${loading ? "animate-pulse" : ""}`}>
                            {value}
                        </p>
                        {!loading && label === "Markets" && (
                            <p className="text-xs mt-1 text-emerald-500">{gainers} gaining</p>
                        )}
                    </div>
                ))}
            </div>

            {/* Markets table */}
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black overflow-hidden">
                <div className="px-6 py-4 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                    <h2 className="text-sm font-medium text-black dark:text-white">Top Markets by Volume</h2>
                    <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-xs text-zinc-400 dark:text-zinc-500">live · refreshes every 10s</span>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-zinc-100 dark:border-zinc-800">
                                {["Pair", "Mark Price", "24h Change", "Volume", "Open Interest", "Funding", ""].map((h) => (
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
                                        {Array.from({ length: 7 }).map((_, j) => (
                                            <td key={j} className="px-6 py-4">
                                                <div className="h-4 rounded bg-zinc-100 dark:bg-zinc-800 animate-pulse w-20" />
                                            </td>
                                        ))}
                                    </tr>
                                ))
                                : top.map((m) => (
                                    <tr
                                        key={m.name}
                                        onClick={() => router.push(`/chart/${m.name}`)}
                                        className="border-b border-zinc-50 dark:border-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
                                    >
                                        <td className="px-6 py-4 font-medium text-black dark:text-white whitespace-nowrap">
                                            {m.name}-PERP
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
                                        <td className="px-4 py-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                            <div className="flex items-center gap-2">
                                                <a
                                                    href={`/localchart/${m.name}`}
                                                    className="flex items-center gap-1.5 px-2 py-1 rounded text-xs text-zinc-400 dark:text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-black dark:hover:text-white transition-colors"
                                                >
                                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                                                    </svg>
                                                    LocalData
                                                </a>
                                                <a
                                                    href={`/tradingview/${m.name}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="flex items-center gap-1.5 px-2 py-1 rounded text-xs text-zinc-400 dark:text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-black dark:hover:text-white transition-colors"
                                                >
                                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                                                        <path d="M3 3h7v2H5v14h14v-5h2v7H3V3zm11 0h7v7h-2V6.414l-9.293 9.293-1.414-1.414L17.586 5H14V3z" />
                                                    </svg>
                                                    TradingView
                                                </a>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
