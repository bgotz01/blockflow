"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
    createChart, ColorType, CrosshairMode, LineSeries,
    type IChartApi, type ISeriesApi, type LineData, type Time,
} from "lightweight-charts";
import { useTheme } from "../providers";

type Timeframe = "1h" | "1d";

const MA_COLORS = { ma50: "#f59e0b", ma200: "#a855f7" };
type MAKey = keyof typeof MA_COLORS;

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

type DBCandle = { openTime: string; close: string };

type Props = { baseSymbol: string; quoteSymbol: string };

function sma(data: LineData[], period: number): LineData[] {
    const result: LineData[] = [];
    for (let i = period - 1; i < data.length; i++) {
        const avg = data.slice(i - period + 1, i + 1).reduce((s, d) => s + (d.value as number), 0) / period;
        result.push({ time: data[i].time, value: avg });
    }
    return result;
}

export default function RatioChart({ baseSymbol, quoteSymbol }: Props) {
    const { theme } = useTheme();
    const isDark = theme === "dark";

    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const seriesRef = useRef<ISeriesApi<"Line"> | null>(null);
    const ma50Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const ma200Ref = useRef<ISeriesApi<"Line"> | null>(null);

    const [timeframe, setTimeframe] = useState<Timeframe>("1d");
    const [activeRange, setActiveRange] = useState("5Y");
    const [customFrom, setCustomFrom] = useState("");
    const [customTo, setCustomTo] = useState("");
    const [maVisibility, setMaVisibility] = useState<Record<MAKey, boolean>>({ ma50: false, ma200: false });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [latestRatio, setLatestRatio] = useState<number | null>(null);
    const [latestDate, setLatestDate] = useState<Date | null>(null);
    const [periodChange, setPeriodChange] = useState<number | null>(null);
    const visibleRangeRef = useRef<{ from: number; to: number } | null>(null);
    const ratioDataRef = useRef<LineData[]>([]);

    function buildRatio(base: DBCandle[], quote: DBCandle[]): LineData[] {
        const quoteMap = new Map(quote.map((r) => [new Date(r.openTime).getTime(), parseFloat(r.close)]));
        const result: LineData[] = [];
        for (const row of base) {
            const t = new Date(row.openTime).getTime();
            const q = quoteMap.get(t);
            if (q == null || q === 0) continue;
            result.push({ time: (t / 1000) as Time, value: parseFloat(row.close) / q });
        }
        return result;
    }

    function applyRangeToChart(data: LineData[], range: string, from: string, to: string) {
        const chart = chartRef.current;
        if (!chart || !data.length) return;
        if (from) {
            const f = new Date(from).getTime() / 1000;
            const t2 = to ? new Date(to).getTime() / 1000 : Date.now() / 1000;
            chart.timeScale().setVisibleRange({ from: f as Time, to: t2 as Time });
        } else {
            const preset = RANGES.find((r) => r.label === range);
            if (preset?.days) {
                const maxT = data[data.length - 1].time as number;
                chart.timeScale().setVisibleRange({ from: (maxT - preset.days * 86400) as Time, to: maxT as Time });
            } else {
                chart.timeScale().fitContent();
            }
        }
    }

    function calcPeriodChange(data: LineData[], vr: { from: number; to: number } | null) {
        const visible = vr ? data.filter((d) => (d.time as number) >= vr.from && (d.time as number) <= vr.to) : data;
        if (visible.length < 2) return null;
        const first = visible[0].value as number;
        const last = visible[visible.length - 1].value as number;
        return ((last - first) / first) * 100;
    }

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const ep = (s: string) => timeframe === "1d" ? `/api/db/candles-daily/${s}` : `/api/db/candles/${s}`;
            const [br, qr] = await Promise.all([fetch(ep(baseSymbol)), fetch(ep(quoteSymbol))]);
            if (!br.ok || !qr.ok) throw new Error("Failed to fetch candles");
            const [base, quote]: [DBCandle[], DBCandle[]] = await Promise.all([br.json(), qr.json()]);
            if (!base.length || !quote.length) throw new Error("No data available");

            const data = buildRatio(base, quote);
            if (!data.length) throw new Error("No overlapping timestamps");

            ratioDataRef.current = data;
            seriesRef.current?.setData(data);
            ma50Ref.current?.setData(sma(data, 50));
            ma200Ref.current?.setData(sma(data, 200));
            setLatestRatio(data[data.length - 1].value as number);
            setLatestDate(new Date((data[data.length - 1].time as number) * 1000));
            applyRangeToChart(data, activeRange, customFrom, customTo);
            setPeriodChange(calcPeriodChange(data, visibleRangeRef.current));
        } catch (e) {
            setError(String(e));
        } finally {
            setLoading(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [baseSymbol, quoteSymbol, timeframe]);

    // Create chart (recreate on theme change)
    useEffect(() => {
        if (!containerRef.current) return;
        const bg = isDark ? "#1c1c1c" : "#ffffff";
        const text = isDark ? "#9ca3af" : "#64748b";
        const border = isDark ? "#374151" : "#e2e8f0";

        const chart = createChart(containerRef.current, {
            layout: { background: { type: ColorType.Solid, color: bg }, textColor: text },
            grid: { vertLines: { visible: false }, horzLines: { visible: false } },
            crosshair: { mode: CrosshairMode.Normal },
            rightPriceScale: { borderColor: border },
            timeScale: { borderColor: border, timeVisible: false, secondsVisible: false },
            width: containerRef.current.clientWidth,
            height: 420,
        });
        chartRef.current = chart;

        seriesRef.current = chart.addSeries(LineSeries, {
            color: isDark ? "#e4e4e7" : "#18181b", lineWidth: 2,
            priceLineVisible: false, lastValueVisible: true,
            priceFormat: { type: "price", precision: 6, minMove: 0.000001 },
        });
        ma50Ref.current = chart.addSeries(LineSeries, {
            color: MA_COLORS.ma50, lineWidth: 1,
            priceLineVisible: false, lastValueVisible: false, visible: false,
        });
        ma200Ref.current = chart.addSeries(LineSeries, {
            color: MA_COLORS.ma200, lineWidth: 1,
            priceLineVisible: false, lastValueVisible: false, visible: false,
        });

        // Repopulate after theme change
        if (ratioDataRef.current.length) {
            seriesRef.current.setData(ratioDataRef.current);
            ma50Ref.current.setData(sma(ratioDataRef.current, 50));
            ma200Ref.current.setData(sma(ratioDataRef.current, 200));
            ma50Ref.current.applyOptions({ visible: maVisibility.ma50 });
            ma200Ref.current.applyOptions({ visible: maVisibility.ma200 });
            applyRangeToChart(ratioDataRef.current, activeRange, customFrom, customTo);
        }

        chart.timeScale().subscribeVisibleTimeRangeChange(() => {
            const vr = chart.timeScale().getVisibleRange();
            if (!vr) return;
            visibleRangeRef.current = { from: vr.from as number, to: vr.to as number };
            if (ratioDataRef.current.length)
                setPeriodChange(calcPeriodChange(ratioDataRef.current, visibleRangeRef.current));
        });

        const ro = new ResizeObserver(() => {
            if (containerRef.current && chartRef.current)
                chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
        });
        ro.observe(containerRef.current);

        return () => { ro.disconnect(); chart.remove(); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isDark]);

    useEffect(() => { fetchData(); }, [fetchData]);

    // Sync MA visibility
    useEffect(() => {
        ma50Ref.current?.applyOptions({ visible: maVisibility.ma50 });
        ma200Ref.current?.applyOptions({ visible: maVisibility.ma200 });
    }, [maVisibility]);

    const handleRange = (r: typeof RANGES[number]) => {
        setActiveRange(r.label);
        setCustomFrom("");
        setCustomTo("");
        applyRangeToChart(ratioDataRef.current, r.label, "", "");
    };

    const handleCustomRange = () => {
        if (!customFrom) return;
        setActiveRange("");
        applyRangeToChart(ratioDataRef.current, "", customFrom, customTo);
    };

    const toggleMA = (key: MAKey) => setMaVisibility((prev) => ({ ...prev, [key]: !prev[key] }));

    return (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
            {/* Row 1: timeframe + range presets */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-100 dark:border-zinc-800 gap-2">
                <div className="flex items-center gap-1 border border-zinc-200 dark:border-zinc-700 rounded-md p-0.5">
                    {(["1h", "1d"] as Timeframe[]).map((tf) => (
                        <button key={tf} onClick={() => setTimeframe(tf)}
                            className={`px-3 py-1 rounded text-xs font-medium transition-colors ${timeframe === tf
                                ? "bg-black text-white dark:bg-white dark:text-black"
                                : "text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"}`}
                        >
                            {tf}
                        </button>
                    ))}
                </div>
                <div className="flex-1 flex flex-col items-center">
                    <span className="text-sm font-medium text-black dark:text-white">{baseSymbol}/{quoteSymbol} Ratio</span>
                    {latestDate && (
                        <span className="text-xs italic text-zinc-400 dark:text-zinc-500">
                            latest: {latestDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
                        </span>
                    )}
                </div>
                <div className="flex items-center gap-1 flex-wrap justify-end">
                    {RANGES.map((r) => (
                        <button key={r.label} onClick={() => handleRange(r)}
                            className={`px-3 py-1 rounded text-xs font-medium transition-colors ${activeRange === r.label
                                ? "bg-black text-white dark:bg-white dark:text-black"
                                : "text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"}`}
                        >
                            {r.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Row 2: MA toggles (left) + custom date range (right) */}
            <div className="flex items-center justify-between px-4 py-2 border-b border-zinc-100 dark:border-zinc-800 gap-2">
                <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-400 dark:text-zinc-500">MA</span>
                    {(["ma50", "ma200"] as MAKey[]).map((key) => (
                        <button key={key} onClick={() => toggleMA(key)}
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors border ${maVisibility[key]
                                ? "border-transparent text-white"
                                : "border-zinc-200 dark:border-zinc-700 text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"}`}
                            style={maVisibility[key] ? { backgroundColor: MA_COLORS[key] } : {}}
                        >
                            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: MA_COLORS[key] }} />
                            {key.replace("ma", "")}D
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-400 dark:text-zinc-500">Custom</span>
                    <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)}
                        className="px-2 py-1 rounded text-xs border border-zinc-200 dark:border-zinc-700 bg-transparent text-zinc-600 dark:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-zinc-500"
                    />
                    <span className="text-xs text-zinc-400 dark:text-zinc-500">→</span>
                    <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)}
                        className="px-2 py-1 rounded text-xs border border-zinc-200 dark:border-zinc-700 bg-transparent text-zinc-600 dark:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-zinc-500"
                    />
                    <button onClick={handleCustomRange} disabled={!customFrom}
                        className="px-2.5 py-1 rounded text-xs font-medium border border-zinc-200 dark:border-zinc-700 text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                        Go
                    </button>
                </div>
            </div>

            {/* Stats row */}
            {latestRatio !== null && (
                <div className="flex items-center gap-3 px-4 pt-3">
                    <span className="text-lg font-mono text-zinc-700 dark:text-zinc-300">
                        {latestRatio < 0.01 ? latestRatio.toFixed(6) : latestRatio.toFixed(4)}
                    </span>
                    {periodChange !== null && (
                        <span className={`text-sm font-mono ${periodChange >= 0 ? "text-emerald-500" : "text-red-500"}`}>
                            {periodChange >= 0 ? "+" : ""}{periodChange.toFixed(2)}% period
                        </span>
                    )}
                </div>
            )}

            {/* Chart */}
            <div className="p-4">
                {loading && (
                    <div className="w-full h-[420px] flex items-center justify-center">
                        <div className="flex flex-col items-center gap-3">
                            <div className="w-6 h-6 border-2 border-zinc-200 dark:border-zinc-700 border-t-black dark:border-t-white rounded-full animate-spin" />
                            <span className="text-xs text-zinc-400 dark:text-zinc-500">Loading...</span>
                        </div>
                    </div>
                )}
                {error && !loading && (
                    <div className="w-full h-[420px] flex items-center justify-center">
                        <p className="text-sm text-red-500">{error}</p>
                    </div>
                )}
                <div ref={containerRef} className="w-full" style={{ display: loading || error ? "none" : "block" }} />
            </div>
        </div>
    );
}
