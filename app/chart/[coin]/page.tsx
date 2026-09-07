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
            {/* ── Header cartouche ── */}
            <div className="mb-6">
                <button
                    onClick={() => router.back()}
                    className="mb-3 flex items-center gap-1.5 text-xs tracking-[0.14em] uppercase
                               text-[var(--fg-dim)] hover:text-[var(--gold)] transition-colors"
                    style={{ fontFamily: "var(--font-display)" }}
                >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6" />
                    </svg>
                    Back
                </button>

                <div className="flex items-end justify-between gap-4 flex-wrap">
                    <div className="flex items-end gap-3 flex-wrap">
                        <div>
                            <p className="eyebrow mb-1">Perpetual</p>
                            <h1 className="text-2xl text-[var(--fg)]">{coin}-PERP</h1>
                        </div>

                        <select
                            value={coin.toUpperCase()}
                            onChange={handleCoinChange}
                            className="mb-1 px-2 py-1 rounded-md border border-[var(--border)]
                                       bg-[var(--bg-inset)] data-mono text-[var(--fg)]
                                       focus:outline-none focus:ring-1 focus:ring-[var(--gold)] cursor-pointer"
                        >
                            {coins.length === 0 && (
                                <option value={coin.toUpperCase()}>{coin.toUpperCase()}</option>
                            )}
                            {coins.map((c) => (
                                <option key={c} value={c}>{c}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex items-end gap-3 flex-wrap">
                        {last && (
                            <span className="stat-value">
                                ${parseFloat(last.c).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                            </span>
                        )}
                        {change !== null && (
                            <span className={`mb-1 data-mono text-sm ${change >= 0 ? "text-[var(--up)]" : "text-[var(--down)]"}`}>
                                {change >= 0 ? "+" : ""}{change.toFixed(2)}%
                            </span>
                        )}
                        {last && (
                            <span className="mb-1 data-mono text-[0.65rem] text-[var(--fg-dim)]">
                                as of {new Date().toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC
                            </span>
                        )}
                    </div>
                </div>

                <div className="rule-gold mt-5" />
            </div>

            {/* Chart card */}
            <div className="panel overflow-hidden">
                {/* Controls */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-dim)] flex-wrap gap-2">
                    {/* Interval */}
                    <div className="segmented">
                        {INTERVALS.map((i) => (
                            <button
                                key={i.value}
                                onClick={() => handleInterval(i.value)}
                                className={`segmented-item
                  ${interval === i.value && !activeRange
                                        ? "is-on"
                                        : "text-[var(--fg-dim)] hover:text-[var(--fg)]"
                                    }`}
                            >
                                {i.label}
                            </button>
                        ))}
                    </div>

                    {/* Range */}
                    <div className="segmented">
                        {RANGES.map((r) => (
                            <button
                                key={r.label}
                                onClick={() => handleRange(r)}
                                className={`segmented-item
                  ${activeRange === r.label
                                        ? "is-on"
                                        : "text-[var(--fg-dim)] hover:text-[var(--fg)]"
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
                                <div className="w-6 h-6 border-2 border-[var(--border)] border-t-[var(--gold)] rounded-full animate-spin" />
                                <span className="text-xs text-[var(--fg-dim)]">Loading candles...</span>
                            </div>
                        </div>
                    ) : error ? (
                        <div className="w-full h-[420px] flex items-center justify-center">
                            <p className="text-sm text-[var(--down)]">{error}</p>
                        </div>
                    ) : (
                        <CandleChart candles={candles} isDark={theme === "dark"} />
                    )}
                </div>
            </div>
        </div>
    );
}
