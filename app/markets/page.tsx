"use client";

import { useEffect, useState, useCallback } from "react";
import { useTheme } from "../providers";
import CandleChart from "../components/CandleChart";
import type { Candle, Interval } from "../lib/hyperliquid";

const COIN = "xyz:XYZ100";
const LABEL = "NASDAQ 100";

const INTERVALS: { label: string; value: Interval }[] = [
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
    { label: "All", startTime: () => new Date("2025-10-01").getTime(), interval: "1d" },
];

export default function MarketsPage() {
    const { theme } = useTheme();
    const [candles, setCandles] = useState<Candle[]>([]);
    const [interval, setInterval] = useState<Interval>("1d");
    const [activeRange, setActiveRange] = useState<string | null>("All");
    const [startTime, setStartTime] = useState<number | null>(new Date("2025-10-01").getTime());
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchCandles = useCallback(async (ivl: Interval, start: number | null) => {
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({ coin: COIN, interval: ivl });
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
    }, []);

    useEffect(() => { fetchCandles(interval, startTime); }, [fetchCandles, interval, startTime]);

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
            <div className="flex items-center gap-3 mb-6 flex-wrap">
                <h1 className="text-xl font-semibold text-black dark:text-white tracking-tight">
                    {LABEL}
                </h1>
                <span className="text-xs text-zinc-400 dark:text-zinc-500 font-mono">
                    {COIN}
                </span>
                {last && (
                    <span className="text-lg font-mono text-zinc-700 dark:text-zinc-300">
                        ${parseFloat(last.c).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </span>
                )}
                {change !== null && (
                    <span className={`text-sm font-mono ${change >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                        {change >= 0 ? "+" : ""}{change.toFixed(2)}%
                    </span>
                )}
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 flex-wrap gap-2">
                    <div className="flex items-center gap-1">
                        {INTERVALS.map((i) => (
                            <button
                                key={i.value}
                                onClick={() => handleInterval(i.value)}
                                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${interval === i.value && !activeRange
                                        ? "bg-black text-white dark:bg-white dark:text-black"
                                        : "text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"
                                    }`}
                            >
                                {i.label}
                            </button>
                        ))}
                    </div>
                    <div className="flex items-center gap-1">
                        {RANGES.map((r) => (
                            <button
                                key={r.label}
                                onClick={() => handleRange(r)}
                                className={`px-3 py-1 rounded text-xs font-medium transition-colors ${activeRange === r.label
                                        ? "bg-black text-white dark:bg-white dark:text-black"
                                        : "text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"
                                    }`}
                            >
                                {r.label}
                            </button>
                        ))}
                    </div>
                </div>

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
