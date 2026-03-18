"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import CandleChart, { type MAPoint, type MAVisibility, type ChartTimeScaleRef } from "./CandleChart";
import { useTheme } from "../providers";
import type { Candle } from "../lib/hyperliquid";
import FundingChart from "./FundingChart";

type Timeframe = "1h" | "1d";
const DAY = 86_400_000;
export const MA_SYMBOLS = ["BTC", "ETH", "SOL", "XRP"];
export const MA_COLORS = { ma50: "#f59e0b", ma200: "#3b82f6", ma500: "#a855f7" };

export const RANGES = [
    { label: "1W", days: 7 },
    { label: "1M", days: 30 },
    { label: "3M", days: 90 },
    { label: "6M", days: 180 },
    { label: "1Y", days: 365 },
    { label: "2Y", days: 730 },
    { label: "5Y", days: 1825 },
    { label: "All", days: null },
] as const;

type DBCandle = { openTime: string; open: string; high: string; low: string; close: string; volume: string; trades: number };

function toCandle(row: DBCandle, intervalMs: number): Candle {
    const t = new Date(row.openTime).getTime();
    return { t, T: t + intervalMs - 1, o: row.open, h: row.high, l: row.low, c: row.close, v: row.volume, n: row.trades };
}

type Props = {
    symbol: string;
    externalTimeScaleRef?: React.RefObject<{ setVisibleRange: (from: number, to: number) => void } | null>;
};

export default function LocalChart({ symbol, externalTimeScaleRef }: Props) {
    const { theme } = useTheme();

    const [candles, setCandles] = useState<Candle[]>([]);
    const [maData, setMaData] = useState<MAPoint[]>([]);
    const [maVisibility, setMaVisibility] = useState<MAVisibility>({ ma50: false, ma200: false, ma500: false });
    const [timeframe, setTimeframe] = useState<Timeframe>("1d");
    const [activeRange, setActiveRange] = useState("5Y");
    const [customFrom, setCustomFrom] = useState("");
    const [customTo, setCustomTo] = useState("");
    const [visibleRange, setVisibleRange] = useState<{ from: number; to: number } | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [count, setCount] = useState(0);

    const chartTimeScaleRef = useRef<ChartTimeScaleRef | null>(null);

    const showMAToggles = timeframe === "1d" && MA_SYMBOLS.includes(symbol.toUpperCase());

    const fetchCandles = useCallback(async (tf: Timeframe) => {
        setLoading(true);
        setError(null);
        try {
            const endpoint = tf === "1d" ? `/api/db/candles-daily/${symbol}` : `/api/db/candles/${symbol}`;
            const res = await fetch(endpoint);
            if (!res.ok) throw new Error("Failed to fetch from DB");
            const rows: DBCandle[] = await res.json();
            if (rows.length === 0) throw new Error(`No ${tf} data for ${symbol.toUpperCase()} — run the backfill first`);
            setCandles(rows.map((r) => toCandle(r, tf === "1d" ? DAY : 60 * 60 * 1000)));
            setCount(rows.length);
        } catch (e) {
            setError(String(e));
        } finally {
            setLoading(false);
        }
    }, [symbol]);

    const fetchMAs = useCallback(async () => {
        try {
            const res = await fetch(`/api/db/mas/${symbol.toUpperCase()}`);
            if (!res.ok) return;
            const data: MAPoint[] = await res.json();
            setMaData(data);
        } catch { /* optional */ }
    }, [symbol]);

    useEffect(() => {
        fetchCandles(timeframe);
        if (timeframe === "1d" && MA_SYMBOLS.includes(symbol.toUpperCase())) fetchMAs();
        else { setMaData([]); }
        setActiveRange("5Y");
    }, [fetchCandles, fetchMAs, timeframe, symbol]);

    const handleRange = (r: typeof RANGES[number]) => {
        setActiveRange(r.label);
        setCustomFrom("");
        setCustomTo("");
        const to = Date.now() / 1000;
        const from = r.days ? to - r.days * 86400 : 0;
        setVisibleRange({ from, to });
        chartTimeScaleRef.current?.setVisibleRange(from, to);
        externalTimeScaleRef?.current?.setVisibleRange(from, to);
    };

    const handleCustomRange = () => {
        if (!customFrom) return;
        const from = new Date(customFrom).getTime() / 1000;
        const to = customTo ? new Date(customTo).getTime() / 1000 : Date.now() / 1000;
        setActiveRange("");
        setVisibleRange({ from, to });
        chartTimeScaleRef.current?.setVisibleRange(from, to);
        externalTimeScaleRef?.current?.setVisibleRange(from, to);
    };

    const toggleMA = (key: keyof MAVisibility) => {
        setMaVisibility((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    // Sync funding chart when price chart range changes (pan/zoom/preset)
    const handleRangeChange = useCallback((from: number, to: number) => {
        setVisibleRange({ from, to });
    }, []);

    const last = candles[candles.length - 1];
    const first = candles[0];
    const visibleCandles = visibleRange
        ? candles.filter((c) => c.t / 1000 >= visibleRange.from && c.t / 1000 <= visibleRange.to)
        : candles;
    const visFirst = visibleCandles[0] ?? first;
    const visLast = visibleCandles[visibleCandles.length - 1] ?? last;
    const totalChange = visLast && visFirst
        ? ((parseFloat(visLast.c) - parseFloat(visFirst.o)) / parseFloat(visFirst.o)) * 100
        : null;

    return (
        <div>
            {/* Header */}
            <div className="flex items-center gap-3 flex-wrap mb-6">
                <h1 className="text-xl font-semibold text-black dark:text-white tracking-tight">
                    {symbol.toUpperCase()}-PERP
                </h1>
                <span className="text-xs text-zinc-400 dark:text-zinc-500 border border-zinc-200 dark:border-zinc-700 rounded px-2 py-0.5">
                    local DB
                </span>
                {last && (
                    <span className="text-xs text-zinc-400 dark:text-zinc-500">
                        latest: {new Date(last.T).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </span>
                )}
                {last && (
                    <span className="text-lg font-mono text-zinc-700 dark:text-zinc-300">
                        ${parseFloat(last.c).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                    </span>
                )}
                {totalChange !== null && (
                    <span className={`text-sm font-mono ${totalChange >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                        {totalChange >= 0 ? "+" : ""}{totalChange.toFixed(2)}% period
                    </span>
                )}
                {MA_SYMBOLS.includes(symbol.toUpperCase()) && (
                    <Link
                        href={`/pressure/${symbol.toUpperCase()}`}
                        className="text-xs text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white border border-zinc-200 dark:border-zinc-700 rounded px-2 py-0.5 transition-colors"
                    >
                        Trend Pressure ↗
                    </Link>
                )}
            </div>

            {/* Chart card */}
            <div className="rounded-xl border border-border bg-card overflow-hidden">
                {/* Row 1: timeframe toggle (left) + range presets (right) */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 gap-2">
                    <div className="flex items-center gap-1 border border-zinc-200 dark:border-zinc-700 rounded-md p-0.5">
                        {(["1h", "1d"] as Timeframe[]).map((tf) => (
                            <button key={tf} onClick={() => setTimeframe(tf)}
                                className={`px-3 py-1 rounded text-xs font-medium transition-colors
                                    ${timeframe === tf
                                        ? "bg-black text-white dark:bg-white dark:text-black"
                                        : "text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"
                                    }`}
                            >
                                {tf}
                            </button>
                        ))}
                    </div>
                    <div className="flex items-center gap-1 flex-wrap justify-end">
                        {RANGES.map((r) => (
                            <button key={r.label} onClick={() => handleRange(r)}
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

                {/* Row 2: MA toggles (left) + custom date range (right) */}
                <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-100 dark:border-zinc-800">
                    <div className="flex items-center gap-2">
                        {showMAToggles && (
                            <>
                                <span className="text-xs text-zinc-400 dark:text-zinc-500">MA</span>
                                {(["ma50", "ma200", "ma500"] as (keyof MAVisibility)[]).map((key) => (
                                    <button
                                        key={key}
                                        onClick={() => toggleMA(key)}
                                        className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors border
                                            ${maVisibility[key]
                                                ? "border-transparent text-white"
                                                : "border-zinc-200 dark:border-zinc-700 text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"
                                            }`}
                                        style={maVisibility[key] ? { backgroundColor: MA_COLORS[key] } : {}}
                                    >
                                        <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: MA_COLORS[key] }} />
                                        {key.replace("ma", "")}D
                                    </button>
                                ))}
                            </>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="text-xs text-zinc-400 dark:text-zinc-500">Custom</span>
                        <input
                            type="date"
                            value={customFrom}
                            onChange={(e) => setCustomFrom(e.target.value)}
                            className="px-2 py-1 rounded text-xs border border-zinc-200 dark:border-zinc-700 bg-transparent text-zinc-600 dark:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-zinc-500"
                        />
                        <span className="text-xs text-zinc-400 dark:text-zinc-500">→</span>
                        <input
                            type="date"
                            value={customTo}
                            onChange={(e) => setCustomTo(e.target.value)}
                            className="px-2 py-1 rounded text-xs border border-zinc-200 dark:border-zinc-700 bg-transparent text-zinc-600 dark:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-zinc-500"
                        />
                        <button
                            onClick={handleCustomRange}
                            disabled={!customFrom}
                            className="px-2.5 py-1 rounded text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                            Go
                        </button>
                    </div>
                </div>

                {/* Chart */}
                <div className="p-4">
                    {loading ? (
                        <div className="w-full h-[420px] flex items-center justify-center">
                            <div className="flex flex-col items-center gap-3">
                                <div className="w-6 h-6 border-2 border-zinc-200 dark:border-zinc-700 border-t-black dark:border-t-white rounded-full animate-spin" />
                                <span className="text-xs text-zinc-400 dark:text-zinc-500">Loading from DB...</span>
                            </div>
                        </div>
                    ) : error ? (
                        <div className="w-full h-[420px] flex items-center justify-center">
                            <p className="text-sm text-red-500">{error}</p>
                        </div>
                    ) : (
                        <CandleChart
                            candles={candles}
                            isDark={theme === "dark"}
                            maData={maData}
                            maVisibility={maVisibility}
                            timeScaleRef={chartTimeScaleRef}
                            onRangeChange={handleRangeChange}
                        />
                    )}
                </div>

                <FundingChart
                    symbol={symbol}
                    isDark={theme === "dark"}
                    visibleRange={visibleRange}
                />
            </div>
        </div>
    );
}
