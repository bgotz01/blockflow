"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
    createChart, ColorType, CrosshairMode, LineSeries,
    type IChartApi, type ISeriesApi, type LineData, type Time,
} from "lightweight-charts";
import { useTheme } from "../providers";
import { chartTheme, MA_COLORS as PALETTE } from "../lib/chartTheme";

type Timeframe = "1h" | "1d";

const MA_COLORS = { ma50: PALETTE.ma50, ma200: PALETTE.ma500 };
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
        const t = chartTheme(isDark);
        const bg = t.bg;
        const text = t.text;
        const border = t.border;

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
            color: t.silver, lineWidth: 2,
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
        <div className="rounded-md border border-border bg-card overflow-hidden">
            {/* Row 1: timeframe + range presets */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-dim)] gap-2">
                <div className="segmented">
                    {(["1h", "1d"] as Timeframe[]).map((tf) => (
                        <button key={tf} onClick={() => setTimeframe(tf)}
                            className={`segmented-item ${timeframe === tf
                                ? "is-on"
                                : ""}`}
                        >
                            {tf}
                        </button>
                    ))}
                </div>
                <div className="flex-1 flex flex-col items-center">
                    <span className="text-sm font-medium text-[var(--fg)]">{baseSymbol}/{quoteSymbol} Ratio</span>
                    {latestDate && (
                        <span className="text-xs italic text-[var(--fg-dim)]">
                            latest: {latestDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
                        </span>
                    )}
                </div>
                <div className="segmented flex-wrap justify-end">
                    {RANGES.map((r) => (
                        <button key={r.label} onClick={() => handleRange(r)}
                            className={`segmented-item ${activeRange === r.label
                                ? "is-on"
                                : ""}`}
                        >
                            {r.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Row 2: MA toggles (left) + custom date range (right) */}
            <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-dim)] gap-2">
                <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--fg-dim)]">MA</span>
                    {(["ma50", "ma200"] as MAKey[]).map((key) => (
                        <button key={key} onClick={() => toggleMA(key)}
                            className={`flex items-center gap-1.5 segmented-item border ${maVisibility[key]
                                ? "border-transparent text-[var(--fg)]"
                                : "border-[var(--border)] text-[var(--fg-dim)] hover:text-[var(--fg)]"}`}
                            style={maVisibility[key] ? { backgroundColor: MA_COLORS[key] } : {}}
                        >
                            <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: MA_COLORS[key] }} />
                            {key.replace("ma", "")}D
                        </button>
                    ))}
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--fg-dim)]">Custom</span>
                    <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)}
                        className="px-2 py-1 rounded text-xs border border-[var(--border)] bg-transparent text-[var(--fg-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--gold)]"
                    />
                    <span className="text-xs text-[var(--fg-dim)]">→</span>
                    <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)}
                        className="px-2 py-1 rounded text-xs border border-[var(--border)] bg-transparent text-[var(--fg-muted)] focus:outline-none focus:ring-1 focus:ring-[var(--gold)]"
                    />
                    <button onClick={handleCustomRange} disabled={!customFrom}
                        className="px-2.5 py-1 rounded text-xs font-medium border border-[var(--border)] text-[var(--fg-dim)] hover:text-[var(--fg)] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                    >
                        Go
                    </button>
                </div>
            </div>

            {/* Stats row */}
            {latestRatio !== null && (
                <div className="flex items-center gap-3 px-4 pt-3">
                    <span className="text-lg font-mono text-[var(--fg)]">
                        {latestRatio < 0.01 ? latestRatio.toFixed(6) : latestRatio.toFixed(4)}
                    </span>
                    {periodChange !== null && (
                        <span className={`text-sm font-mono ${periodChange >= 0 ? "text-[var(--up)]" : "text-[var(--down)]"}`}>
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
                            <div className="w-6 h-6 border-2 border-[var(--border)] border-t-[var(--gold)] rounded-full animate-spin" />
                            <span className="text-xs text-[var(--fg-dim)]">Loading...</span>
                        </div>
                    </div>
                )}
                {error && !loading && (
                    <div className="w-full h-[420px] flex items-center justify-center">
                        <p className="text-sm text-[var(--down)]">{error}</p>
                    </div>
                )}
                <div ref={containerRef} className="w-full" style={{ display: loading || error ? "none" : "block" }} />
            </div>
        </div>
    );
}
