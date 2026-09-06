"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import CandleChart from "../../components/CandleChart";
import { useTheme } from "../../providers";
import type { Candle, Interval } from "../../lib/hyperliquid";

const INTERVALS: { label: string; value: Interval }[] = [
    { label: "1m", value: "1m" },
    { label: "5m", value: "5m" },
    { label: "15m", value: "15m" },
    { label: "30m", value: "30m" },
    { label: "1h", value: "1h" },
    { label: "4h", value: "4h" },
    { label: "1d", value: "1d" },
];

const now = () => Date.now();
const DAY = 86_400_000;

const RANGES: { label: string; startTime: () => number; interval: Interval }[] = [
    { label: "1W", startTime: () => now() - 7 * DAY, interval: "1h" },
    { label: "1M", startTime: () => now() - 30 * DAY, interval: "4h" },
    { label: "3M", startTime: () => now() - 90 * DAY, interval: "4h" },
    { label: "1Y", startTime: () => now() - 365 * DAY, interval: "1d" },
    { label: "All", startTime: () => new Date("2023-10-01").getTime(), interval: "1d" },
];

export default function ChartPage() {
    const { coin } = useParams<{ coin: string }>();
    const router = useRouter();
    const { theme } = useTheme();

    const [coins, setCoins] = useState<string[]>([]);
    const [candles, setCandles] = useState<Candle[]>([]);
    const [interval, setInterval] = useState<Interval>("1h");
    const [activeRange, setActiveRange] = useState<string | null>(null);
    const [startTime, setStartTime] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetch("/api/db/assets")
            .then((r) => r.json())
            .then((data: string[]) => setCoins(data))
            .catch(() => { });
    }, []);

    const fetchCandles = useCallback(async (ivl: Interval, start: number | null) => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({ coin, interval: ivl });
            if (start) params.set("startTime", String(start));
            const res = await fetch(`/api/hl/candles?${params}`);
            if (!res.ok) throw new Error("Failed to fetch candles");
            const data: Candle[] = await res.json();
            setCandles(data);
        } catch (e) {
            setError(String(e));
        } finally {
            setLoading(false);
        }
    }, [coin]);

    useEffect(() => { fetchCandles(interval, startTime); }, [fetchCandles, interval, startTime]);

    const handleCoinChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const val = e.target.value;
        if (val && val !== coin.toUpperCase()) router.push(`/chart/${val}`);
    };

    const handleInterval = (ivl: Interval) => {
        setActiveRange(null);
        setStartTime(null);
        setInterval(ivl);
    };

    const handleRange = (r: typeof RANGES[number]) => {
        setActiveRange(r.label);
        setInterval(r.interval);
        setStartTime(r.startTime());
    };

    const last = candles[candles.length - 1];
    const prev = candles[candles.length - 2];
    const change = last && prev
        ? ((parseFloat(last.c) - parseFloat(prev.c)) / parseFloat(prev.c)) * 100
        : null;

    return (
        <div className="p-8">
            {/* Back + title */}
            <div className="flex items-center gap-4 mb-6">
                <button
                    onClick={() => router.back()}
                    className="flex items-center gap-1.5 text-sm text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white transition-colors"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6" />
                    </svg>
                    Back
                </button>
                <div className="flex items-center gap-3 flex-wrap">
                    <h1 className="text-xl font-semibold text-black dark:text-white tracking-tight">
                        {coin}-PERP
                    </h1>
                    <select
                        value={coin.toUpperCase()}
                        onChange={handleCoinChange}
                        className="px-2 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-black text-sm font-medium text-black dark:text-white focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-zinc-500"
                    >
                        {coins.length === 0 && (
                            <option value={coin.toUpperCase()}>{coin.toUpperCase()}</option>
                        )}
                        {coins.map((c) => (
                            <option key={c} value={c}>{c}</option>
                        ))}
                    </select>
                    {last && (
                        <span className="text-lg font-mono text-zinc-700 dark:text-zinc-300">
                            ${parseFloat(last.c).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                        </span>
                    )}
                    {change !== null && (
                        <span className={`text-sm font-mono ${change >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                            {change >= 0 ? "+" : ""}{change.toFixed(2)}%
                        </span>
                    )}
                    {last && (
                        <span className="text-xs text-zinc-400 dark:text-zinc-500">
                            as of {new Date().toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC
                        </span>
                    )}
                    <a
                        href={`/tradingview/${coin}`}
                        className="ml-2 text-xs text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white transition-colors border border-zinc-200 dark:border-zinc-700 rounded px-2 py-1"
                    >
                        TradingView ↗
                    </a>
                </div>
            </div>

            {/* Chart card */}
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black overflow-hidden">
                {/* Controls */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 flex-wrap gap-2">
                    {/* Interval */}
                    <div className="flex items-center gap-1">
                        {INTERVALS.map((i) => (
                            <button
                                key={i.value}
                                onClick={() => handleInterval(i.value)}
                                className={`px-3 py-1 rounded text-xs font-medium transition-colors
                  ${interval === i.value && !activeRange
                                        ? "bg-black text-white dark:bg-white dark:text-black"
                                        : "text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"
                                    }`}
                            >
                                {i.label}
                            </button>
                        ))}
                    </div>

                    {/* Range */}
                    <div className="flex items-center gap-1">
                        {RANGES.map((r) => (
                            <button
                                key={r.label}
                                onClick={() => handleRange(r)}
                                className={`px-3 py-1 rounded text-xs font-medium transition-colors
                  ${activeRange === r.label
                                        ? "bg-black text-white dark:bg-white dark:text-black"
                                        : "text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"
                                    }`}
                            >
                                {r.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Chart */}
                <div className="p-4">
                    {loading ? (
                        <div className="w-full h-[420px] flex items-center justify-center">
                            <div className="flex flex-col items-center gap-3">
                                <div className="w-6 h-6 border-2 border-zinc-200 dark:border-zinc-700 border-t-black dark:border-t-white rounded-full animate-spin" />
                                <span className="text-xs text-zinc-400 dark:text-zinc-500">Loading candles...</span>
                            </div>
                        </div>
                    ) : error ? (
                        <div className="w-full h-[420px] flex items-center justify-center">
                            <p className="text-sm text-red-500">{error}</p>
                        </div>
                    ) : (
                        <CandleChart candles={candles} isDark={theme === "dark"} />
                    )}
                </div>
            </div>
        </div>
    );
}
