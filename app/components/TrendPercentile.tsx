"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type React from "react";
import {
    createChart,
    ColorType,
    CrosshairMode,
    LineSeries,
    type IChartApi,
    type ISeriesApi,
    type LineData,
    type Time,
} from "lightweight-charts";
import type { MAPoint } from "./CandleChart";
import { chartTheme, METRIC_RAMPS, SCORE_COLOR, DOWN } from "../lib/chartTheme";

// 9 distinct colors: metric family × period shade.
// Divergence: gold family, Slope: blue family, Streak: violet family.
const SERIES_COLORS: Record<Metric, Record<Period, string>> = METRIC_RAMPS;
// Period indicator colors for toggles (shared dot color)
const PERIOD_COLORS: Record<Period, string> = {
    "50": METRIC_RAMPS.divergence["50"],
    "200": METRIC_RAMPS.slope["50"],
    "500": METRIC_RAMPS.streak["50"],
};


type Metric = "divergence" | "slope" | "streak";
const METRICS: Metric[] = ["divergence", "slope", "streak"];
const PERIODS = ["50", "200", "500"] as const;
type Period = typeof PERIODS[number];

const METRIC_LABELS: Record<Metric, string> = {
    divergence: "Divergence",
    slope: "Slope",
    streak: "Streak",
};

const PCT_KEYS: Record<Metric, Record<Period, keyof MAPoint>> = {
    divergence: { "50": "pctDiv50", "200": "pctDiv200", "500": "pctDiv500" },
    slope: { "50": "pctSlope50", "200": "pctSlope200", "500": "pctSlope500" },
    streak: { "50": "pctStreak50", "200": "pctStreak200", "500": "pctStreak500" },
};

function getSeriesData(maData: MAPoint[], metric: Metric, period: Period): LineData[] {
    const key = PCT_KEYS[metric][period];
    return maData
        .filter((p) => p[key] !== null)
        .map((p) => ({ time: (new Date(p.date).getTime() / 1000) as Time, value: parseFloat(p[key] as string) }));
}

function calcScore(maData: MAPoint[], scoreMetrics: Set<Metric>, scorePeriod: Period): LineData[] {
    if (scoreMetrics.size === 0) return [];
    return maData
        .map((p) => {
            const vals = [...scoreMetrics].map((m) => {
                const v = p[PCT_KEYS[m][scorePeriod]];
                return v !== null ? parseFloat(v as string) : null;
            }).filter((v): v is number => v !== null);
            if (vals.length === 0) return null;
            return { time: (new Date(p.date).getTime() / 1000) as Time, value: vals.reduce((a, b) => a + b, 0) / vals.length };
        })
        .filter((p): p is LineData => p !== null);
}

const PRESETS = ["2Y", "5Y", "10Y", "All"] as const;
type Preset = typeof PRESETS[number];

function presetToFrom(preset: Preset, maxTime: number): number {
    const now = maxTime * 1000;
    if (preset === "2Y") return (now - 2 * 365.25 * 86400 * 1000) / 1000;
    if (preset === "5Y") return (now - 5 * 365.25 * 86400 * 1000) / 1000;
    if (preset === "10Y") return (now - 10 * 365.25 * 86400 * 1000) / 1000;
    return 0;
}

// ─── Inner chart ─────────────────────────────────────────────────────────────

type InnerProps = {
    maData: MAPoint[];
    activeMetrics: Set<Metric>;
    activePeriods: Set<Period>;
    scoreMetrics: Set<Metric>;
    scorePeriod: Period;
    showScore: boolean;
    isDark: boolean;
    height: number;
    preset: Preset;
    timeScaleRef?: React.RefObject<{ setVisibleRange: (from: number, to: number) => void } | null>;
};

function PercentileChartInner({ maData, activeMetrics, activePeriods, scoreMetrics, scorePeriod, showScore, isDark, height, preset, timeScaleRef }: InnerProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const maxTimeRef = useRef<number>(0);

    type SeriesMap = Record<Metric, Record<Period, ISeriesApi<"Line"> | null>>;
    const seriesRef = useRef<SeriesMap>({
        divergence: { "50": null, "200": null, "500": null },
        slope: { "50": null, "200": null, "500": null },
        streak: { "50": null, "200": null, "500": null },
    });
    const scoreRef = useRef<ISeriesApi<"Line"> | null>(null);
    const lo25Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const hi75Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const mid50Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const lo0Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const hi100Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const floorRef = useRef<ISeriesApi<"Line"> | null>(null);
    const ceilRef = useRef<ISeriesApi<"Line"> | null>(null);

    // Keep latest props in refs so chart recreation can repopulate after theme change
    const maDataRef = useRef(maData);
    const activeMetricsRef = useRef(activeMetrics);
    const activePeriodsRef = useRef(activePeriods);
    const scoreMetricsRef = useRef(scoreMetrics);
    const scorePeriodRef = useRef(scorePeriod);
    const showScoreRef = useRef(showScore);
    useEffect(() => { maDataRef.current = maData; }, [maData]);
    useEffect(() => { activeMetricsRef.current = activeMetrics; }, [activeMetrics]);
    useEffect(() => { activePeriodsRef.current = activePeriods; }, [activePeriods]);
    useEffect(() => { scoreMetricsRef.current = scoreMetrics; }, [scoreMetrics]);
    useEffect(() => { scorePeriodRef.current = scorePeriod; }, [scorePeriod]);
    useEffect(() => { showScoreRef.current = showScore; }, [showScore]);

    // Create chart — repopulate data immediately so theme toggle doesn't blank the chart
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
            timeScale: { borderColor: border, timeVisible: false, secondsVisible: false, minBarSpacing: 0.001 },
            localization: { priceFormatter: (v: number) => `${Math.round(v)}%` },
            width: containerRef.current.clientWidth,
            height,
        });
        chartRef.current = chart;
        chart.priceScale("right").applyOptions({ autoScale: false });

        // autoscaleInfoProvider on every series locks the visible price range to -5..105
        const fixedRange = { autoscaleInfoProvider: () => ({ priceRange: { minValue: -5, maxValue: 105 } }) };

        const boundaryOpts = { lineWidth: 1 as const, color: "transparent", priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, ...fixedRange };
        floorRef.current = chart.addSeries(LineSeries, boundaryOpts);
        ceilRef.current = chart.addSeries(LineSeries, boundaryOpts);
        const refOpts = { lineWidth: 1 as const, lineStyle: 2 as const, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, ...fixedRange };
        lo25Ref.current = chart.addSeries(LineSeries, { ...refOpts, color: t.reference });
        hi75Ref.current = chart.addSeries(LineSeries, { ...refOpts, color: t.reference });
        mid50Ref.current = chart.addSeries(LineSeries, { ...refOpts, color: DOWN });
        lo0Ref.current = chart.addSeries(LineSeries, { ...refOpts, color: t.silverDim });
        hi100Ref.current = chart.addSeries(LineSeries, { ...refOpts, color: t.silverDim });

        const priceFmt = { type: "custom" as const, formatter: (v: number) => `${Math.round(v)}%`, minMove: 1 };
        for (const m of METRICS) {
            for (const p of PERIODS) {
                seriesRef.current[m][p] = chart.addSeries(LineSeries, {
                    color: SERIES_COLORS[m][p], lineWidth: 2,
                    priceLineVisible: false, lastValueVisible: true,
                    visible: false, priceFormat: priceFmt, ...fixedRange,
                });
            }
        }
        scoreRef.current = chart.addSeries(LineSeries, {
            color: SCORE_COLOR, lineWidth: 3,
            priceLineVisible: false, lastValueVisible: true,
            visible: false, priceFormat: priceFmt, ...fixedRange,
        });

        // Repopulate data immediately
        const d = maDataRef.current;
        const allTimes: number[] = [];
        for (const m of METRICS) {
            for (const p of PERIODS) {
                const s = seriesRef.current[m][p];
                if (!s) continue;
                const sd = getSeriesData(d, m, p);
                s.setData(sd);
                s.applyOptions({ visible: activeMetricsRef.current.has(m) && activePeriodsRef.current.has(p) });
                allTimes.push(...sd.map((x) => x.time as number));
            }
        }
        if (allTimes.length > 0 && lo25Ref.current && hi75Ref.current && mid50Ref.current) {
            const minT = Math.min(...allTimes) as Time;
            const maxT = Math.max(...allTimes) as Time;
            maxTimeRef.current = maxT as number;
            lo25Ref.current.setData([{ time: minT, value: 25 }, { time: maxT, value: 25 }]);
            hi75Ref.current.setData([{ time: minT, value: 75 }, { time: maxT, value: 75 }]);
            mid50Ref.current.setData([{ time: minT, value: 50 }, { time: maxT, value: 50 }]);
            lo0Ref.current?.setData([{ time: minT, value: 0 }, { time: maxT, value: 0 }]);
            hi100Ref.current?.setData([{ time: minT, value: 100 }, { time: maxT, value: 100 }]);
            floorRef.current?.setData([{ time: minT, value: -5 }, { time: maxT, value: -5 }]);
            ceilRef.current?.setData([{ time: minT, value: 105 }, { time: maxT, value: 105 }]);
        }
        if (scoreRef.current) {
            const sm = scoreMetricsRef.current;
            const sp = scorePeriodRef.current;
            const ss = showScoreRef.current;
            scoreRef.current.setData(ss && sm.size > 0 ? calcScore(d, sm, sp) : []);
            scoreRef.current.applyOptions({ visible: ss && sm.size > 0 });
        }
        chart.timeScale().fitContent();
        chart.priceScale("right").applyOptions({ autoScale: false });

        const ro = new ResizeObserver(() => {
            if (containerRef.current && chartRef.current)
                chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
        });
        ro.observe(containerRef.current);

        if (timeScaleRef) {
            timeScaleRef.current = {
                setVisibleRange: (from: number, to: number) => {
                    chart.timeScale().setVisibleRange({ from: from as Time, to: to as Time });
                },
            };
        }

        return () => { ro.disconnect(); chart.remove(); };
    }, [isDark, height]);

    // Load data
    useEffect(() => {
        if (!chartRef.current) return;
        const allTimes: number[] = [];
        for (const m of METRICS) {
            for (const p of PERIODS) {
                const s = seriesRef.current[m][p];
                if (!s) continue;
                const d = getSeriesData(maData, m, p);
                s.setData(d);
                allTimes.push(...d.map((x) => x.time as number));
            }
        }
        if (allTimes.length > 0 && lo25Ref.current && hi75Ref.current && mid50Ref.current) {
            const minT = Math.min(...allTimes) as Time;
            const maxT = Math.max(...allTimes) as Time;
            maxTimeRef.current = maxT as number;
            lo25Ref.current.setData([{ time: minT, value: 25 }, { time: maxT, value: 25 }]);
            hi75Ref.current.setData([{ time: minT, value: 75 }, { time: maxT, value: 75 }]);
            mid50Ref.current.setData([{ time: minT, value: 50 }, { time: maxT, value: 50 }]);
            lo0Ref.current?.setData([{ time: minT, value: 0 }, { time: maxT, value: 0 }]);
            hi100Ref.current?.setData([{ time: minT, value: 100 }, { time: maxT, value: 100 }]);
            floorRef.current?.setData([{ time: minT, value: -5 }, { time: maxT, value: -5 }]);
            ceilRef.current?.setData([{ time: minT, value: 105 }, { time: maxT, value: 105 }]);
        }
        chartRef.current.timeScale().fitContent();
        chartRef.current.priceScale("right").applyOptions({ autoScale: false });
    }, [maData]);

    // Apply preset
    useEffect(() => {
        if (!chartRef.current || maxTimeRef.current === 0) return;
        if (preset === "All") {
            chartRef.current.timeScale().fitContent();
        } else {
            const from = presetToFrom(preset, maxTimeRef.current);
            chartRef.current.timeScale().setVisibleRange({ from: from as Time, to: maxTimeRef.current as Time });
        }
    }, [preset]);

    // Sync series visibility: visible = metric active AND period active
    useEffect(() => {
        for (const m of METRICS) {
            for (const p of PERIODS) {
                const visible = activeMetrics.has(m) && activePeriods.has(p);
                seriesRef.current[m][p]?.applyOptions({ visible });
            }
        }
    }, [activeMetrics, activePeriods]);

    // Update score series
    useEffect(() => {
        if (!scoreRef.current) return;
        scoreRef.current.setData(showScore && scoreMetrics.size > 0 ? calcScore(maData, scoreMetrics, scorePeriod) : []);
        scoreRef.current.applyOptions({ visible: showScore && scoreMetrics.size > 0 });
    }, [maData, scoreMetrics, scorePeriod, showScore]);

    return <div ref={containerRef} className="w-full" />;
}

// ─── Outer component ──────────────────────────────────────────────────────────

type Props = {
    symbol: string;
    isDark: boolean;
    timeScaleRef?: React.RefObject<{ setVisibleRange: (from: number, to: number) => void } | null>;
    height?: number;
};

export default function TrendPercentile({ symbol, isDark, timeScaleRef, height = 420 }: Props) {
    const [maData, setMaData] = useState<MAPoint[]>([]);
    const [activeMetrics, setActiveMetrics] = useState<Set<Metric>>(new Set());
    const [activePeriods, setActivePeriods] = useState<Set<Period>>(new Set(["200"] as Period[]));
    const [scoreMetrics, setScoreMetrics] = useState<Set<Metric>>(new Set(METRICS));
    const [scorePeriod, setScorePeriod] = useState<Period>("200");
    const [showScore, setShowScore] = useState(true);
    const [preset, setPreset] = useState<Preset>("5Y");

    const toggleMetric = (m: Metric) =>
        setActiveMetrics((prev) => { const n = new Set(prev); n.has(m) ? n.delete(m) : n.add(m); return n; });

    const togglePeriod = (p: Period) =>
        setActivePeriods((prev) => { const n = new Set(prev); n.has(p) ? n.delete(p) : n.add(p); return n; });

    const toggleScoreMetric = (m: Metric) =>
        setScoreMetrics((prev) => { const n = new Set(prev); n.has(m) ? n.delete(m) : n.add(m); return n; });

    const fetchMAs = useCallback(async () => {
        try {
            const res = await fetch(`/api/db/mas/${symbol.toUpperCase()}`);
            if (!res.ok) return;
            setMaData(await res.json());
        } catch { /* noop */ }
    }, [symbol]);

    useEffect(() => { fetchMAs(); }, [fetchMAs]);


    if (maData.length === 0) return null;

    return (
        <div className="mt-6 rounded-md border border-border bg-card overflow-hidden">

            {/* Row 1: title + date presets */}
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--border-dim)]">
                <div className="flex-1 flex flex-col items-center">
                    <span className="text-sm font-medium text-[var(--fg)]">Trend Percentile</span>
                    <span className="text-xs italic text-[var(--fg-dim)]">
                        latest: {new Date(maData[maData.length - 1].date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
                    </span>
                </div>
                <div className="segmented">
                    {PRESETS.map((pr) => (
                        <button key={pr} onClick={() => setPreset(pr)}
                            className={`segmented-item ${preset === pr
                                ? "is-on"
                                : "text-[var(--fg-dim)] hover:text-[var(--fg)]"
                                }`}
                        >
                            {pr}
                        </button>
                    ))}
                </div>
            </div>

            {/* Row 2: Show Lines — metric toggles (left) + MA period toggles (right) */}
            <div className="flex items-center gap-2 px-4 py-2 border-b border-[var(--border-dim)] flex-wrap gap-y-2">
                <span className="text-xs text-[var(--fg-dim)]">Show Lines</span>

                {METRICS.map((m) => (
                    <button key={m} onClick={() => toggleMetric(m)}
                        className={`segmented-item border ${activeMetrics.has(m)
                            ? "bg-[var(--bg-raised)] border-[var(--gold-dim)] text-[var(--gold)]"
                            : "border-[var(--border)] text-[var(--fg-dim)] hover:text-[var(--fg)]"
                            }`}
                    >
                        {METRIC_LABELS[m]}
                    </button>
                ))}

                <div className="segmented ml-auto">
                    {PERIODS.map((p) => (
                        <button key={p} onClick={() => togglePeriod(p)}
                            className={`segmented-item border ${activePeriods.has(p)
                                ? "bg-[var(--bg-raised)] border-[var(--gold-dim)] text-[var(--gold)]"
                                : "border-[var(--border)] text-[var(--fg-dim)] hover:text-[var(--fg)]"
                                }`}
                        >
                            {p}D
                        </button>
                    ))}
                </div>
            </div>

            {/* Row 3: Trend Score toggle + In Score — metric toggles (left) + MA period selector (right) */}
            <div className="flex items-center gap-2 px-4 py-2 border-b border-[var(--border-dim)] flex-wrap gap-y-2">
                <button onClick={() => setShowScore((v) => !v)}
                    className={`segmented-item border ${showScore ? "" : "border-[var(--border)] text-[var(--fg-dim)] hover:text-[var(--fg)]"
                        }`}
                    style={showScore ? { borderColor: SCORE_COLOR, color: SCORE_COLOR, backgroundColor: `${SCORE_COLOR}18` } : {}}
                >
                    Trend Score
                </button>

                <span className="text-xs text-[var(--fg-dim)]">In Score</span>

                {METRICS.map((m) => (
                    <button key={m} onClick={() => toggleScoreMetric(m)}
                        className={`segmented-item border ${showScore && scoreMetrics.has(m)
                            ? ""
                            : "border-transparent text-[var(--fg-dim)] hover:text-[var(--fg)]"
                            }`}
                        style={showScore && scoreMetrics.has(m) ? { borderColor: SCORE_COLOR, color: SCORE_COLOR } : {}}
                    >
                        {METRIC_LABELS[m]}
                    </button>
                ))}

                <div className="segmented ml-auto">
                    {PERIODS.map((p) => (
                        <button key={p} onClick={() => setScorePeriod(p)}
                            className={`segmented-item border ${showScore && scorePeriod === p
                                ? ""
                                : "border-transparent text-[var(--fg-dim)] hover:text-[var(--fg)]"
                                }`}
                            style={showScore && scorePeriod === p ? { borderColor: SCORE_COLOR, color: SCORE_COLOR } : {}}
                        >
                            {p}D
                        </button>
                    ))}
                </div>
            </div>

            {/* Chart */}
            <div className="p-4">
                <PercentileChartInner
                    maData={maData}
                    activeMetrics={activeMetrics}
                    activePeriods={activePeriods}
                    scoreMetrics={scoreMetrics}
                    scorePeriod={scorePeriod}
                    showScore={showScore}
                    isDark={isDark}
                    height={height}
                    preset={preset}
                    timeScaleRef={timeScaleRef}
                />
            </div>
        </div>
    );
}
