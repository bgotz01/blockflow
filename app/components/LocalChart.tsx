"use client";

import Link from "next/link";
import { useEffect, useState, useCallback, useRef } from "react";
import CandleChart, { type MAPoint, type MAVisibility, type ChartTimeScaleRef } from "./CandleChart";
import { useTheme } from "../providers";
import type { Candle } from "../lib/hyperliquid";
import FundingChart from "./FundingChart";
import { MA_COLORS } from "../lib/chartTheme";

type Timeframe = "1h" | "1d";
const DAY = 86_400_000;
export const MA_SYMBOLS = ["BTC", "ETH", "SOL", "XRP"];
export { MA_COLORS };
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
            {/* Chart card */}
            <div className="rounded-md border border-border bg-card overflow-hidden">
                {/* Row 1: timeframe toggle (left) + title center + range presets (right) */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-dim)] gap-2">
                    <div className="segmented">
                        {(["1h", "1d"] as Timeframe[]).map((tf) => (
                            <button key={tf} onClick={() => setTimeframe(tf)}
                                className={`segmented-item
                                    ${timeframe === tf
                                        ? "is-on"
                                        : "text-[var(--fg-dim)] hover:text-[var(--fg)]"
                                    }`}
                            >
                                {tf}
                            </button>
                        ))}
                    </div>
                    <div className="flex-1 flex flex-col items-center">
                        <span className="text-sm font-medium text-[var(--fg)]">
                            {symbol.toUpperCase()}-PERP
                        </span>
                        {last && (
                            <span className="text-xs italic text-[var(--fg-dim)]">
                                latest: {new Date(last.t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
                            </span>
                        )}
                    </div>
                    <div className="segmented flex-wrap justify-end">
                        {RANGES.map((r) => (
                            <button key={r.label} onClick={() => handleRange(r)}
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

                {/* Row 2: MA toggles (left) + custom date range (right) */}
                <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-dim)]">
                    <div className="flex items-center gap-2">
                        {showMAToggles && (
                            <>
                                <span className="text-xs text-[var(--fg-dim)]">MA</span>
                                {(["ma50", "ma200", "ma500"] as (keyof MAVisibility)[]).map((key) => (
                                    <button
                                        key={key}
                                        onClick={() => toggleMA(key)}
                                        className={`flex items-center gap-1.5 segmented-item border
                                            ${maVisibility[key]
                                                ? "border-transparent text-[var(--fg)]"
                                                : "border-[var(--border)] text-[var(--fg-dim)] hover:text-[var(--fg)]"
                                            }`}
                                        style={maVisibility[key] ? { backgroundColor: MA_COLORS[key] } : {}}
                                    >
                                        <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: MA_COLORS[key] }} />
                                        {key.replace("ma", "")}D
                                    </button>
                                ))}
                            </>
                        )}
                        {MA_SYMBOLS.includes(symbol.toUpperCase()) && (
                            <Link
                                href={`/pressure/${symbol.toUpperCase()}`}
                                className="text-xs text-[var(--fg-dim)] hover:text-[var(--fg)] border border-[var(--border)] rounded px-2 py-0.5 transition-colors"
                            >
                                Trend Pressure ↗
                            </Link>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="text-xs text-[var(--fg-dim)]">Custom</span>
                        <input
                            type="date"
                            value={customFrom}
                            onChange={(e) => setCustomFrom(e.target.value)}
                            className="px-2 py-1 rounded text-xs border border-[var(--border)] bg-transparent text-[var(--fg-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--gold)]"
                        />
                        <span className="text-xs text-[var(--fg-dim)]">→</span>
                        <input
                            type="date"
                            value={customTo}
                            onChange={(e) => setCustomTo(e.target.value)}
                            className="px-2 py-1 rounded text-xs border border-[var(--border)] bg-transparent text-[var(--fg-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--gold)]"
                        />
                        <button
                            onClick={handleCustomRange}
                            disabled={!customFrom}
                            className="px-2.5 py-1 rounded text-xs font-medium border border-[var(--border)] text-[var(--fg-dim)] hover:text-[var(--fg)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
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
                                <div className="w-6 h-6 border-2 border-[var(--border)] border-t-[var(--gold)] rounded-full animate-spin" />
                                <span className="text-xs text-[var(--fg-dim)]">Loading from DB...</span>
                            </div>
                        </div>
                    ) : error ? (
                        <div className="w-full h-[420px] flex items-center justify-center">
                            <p className="text-sm text-[var(--down)]">{error}</p>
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
