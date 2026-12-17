"use client";

import { fetchJsonCached } from "../lib/fetchCached";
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
import type { MAPoint, MAVisibility } from "./CandleChart";
import { chartTheme, MA_COLORS, DOWN } from "../lib/chartTheme";

type Metric = "divergence" | "slope" | "streak";
type Mode = "actual" | "percentile";
const PRESETS = ["2Y", "5Y", "10Y", "All"] as const;
type Preset = typeof PRESETS[number];

function presetToFrom(preset: Preset, maxTime: number): number {
    const now = maxTime * 1000;
    if (preset === "2Y") return (now - 2 * 365.25 * 86400 * 1000) / 1000;
    if (preset === "5Y") return (now - 5 * 365.25 * 86400 * 1000) / 1000;
    if (preset === "10Y") return (now - 10 * 365.25 * 86400 * 1000) / 1000;
    return 0;
}

const METRIC_LABELS: Record<Metric, string> = {
    divergence: "Divergence",
    slope: "Slope",
    streak: "Streak",
};

const METRIC_FORMATTERS: Record<Metric, (v: number) => string> = {
    divergence: (v) => `${Math.round(v)}%`,
    slope: (v) => `${(v * 100).toFixed(2)}%`,
    streak: (v) => `${Math.round(v)}d`,
};

const PCT_FORMATTER = (v: number) => `${Math.round(v)}%`;

function getSeriesData(maData: MAPoint[], metric: Metric, period: "50" | "200" | "500", mode: Mode): LineData[] {
    if (mode === "percentile") {
        const metricShort = metric === "divergence" ? "Div" : metric.charAt(0).toUpperCase() + metric.slice(1);
        const pctKey = `pct${metricShort}${period}` as keyof MAPoint;
        return maData
            .filter((p) => p[pctKey] !== null)
            .map((p) => ({ time: (new Date(p.date).getTime() / 1000) as Time, value: parseFloat(p[pctKey] as string) }))
            .filter((p) => isFinite(p.value));
    }
    return maData
        .filter((p) => {
            const key = `${metric === "divergence" ? "div" : metric}${period}` as keyof MAPoint;
            return p[key] !== null;
        })
        .map((p) => {
            const key = `${metric === "divergence" ? "div" : metric}${period}` as keyof MAPoint;
            const raw = p[key] as string | number;
            let value = typeof raw === "string" ? parseFloat(raw) : raw;
            if (metric === "divergence") value = (value - 1) * 100;
            return { time: (new Date(p.date).getTime() / 1000) as Time, value };
        });
}

function applyPreset(chart: IChartApi, preset: Preset, maxTime: number) {
    if (preset === "All" || maxTime === 0) { chart.timeScale().fitContent(); return; }
    const from = presetToFrom(preset, maxTime);
    chart.timeScale().setVisibleRange({ from: from as Time, to: maxTime as Time });
}

function PressureChart({ maData, metric, mode, visibility, isDark, height, preset, timeScaleRef }: {
    maData: MAPoint[];
    metric: Metric;
    mode: Mode;
    visibility: MAVisibility;
    isDark: boolean;
    height: number;
    preset: Preset;
    timeScaleRef?: React.RefObject<{ setVisibleRange: (from: number, to: number) => void } | null>;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const maxTimeRef = useRef<number>(0);
    const s50Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const s200Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const s500Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const baselineRef = useRef<ISeriesApi<"Line"> | null>(null);
    const lo25Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const hi75Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const floorRef = useRef<ISeriesApi<"Line"> | null>(null);
    const ceilRef = useRef<ISeriesApi<"Line"> | null>(null);

    const maDataRef = useRef(maData);
    const metricRef = useRef(metric);
    const modeRef = useRef(mode);
    const visibilityRef = useRef(visibility);
    const presetRef = useRef(preset);
    useEffect(() => { maDataRef.current = maData; }, [maData]);
    useEffect(() => { metricRef.current = metric; }, [metric]);
    useEffect(() => { modeRef.current = mode; }, [mode]);
    useEffect(() => { visibilityRef.current = visibility; }, [visibility]);
    useEffect(() => { presetRef.current = preset; }, [preset]);

    useEffect(() => {
        if (!containerRef.current) return;
        const t = chartTheme(isDark);
        const bg = t.bg;
        const text = t.text;
        const border = t.border;

        const isPct = modeRef.current === "percentile";
        const m = metricRef.current;
        const fmt = isPct ? PCT_FORMATTER : METRIC_FORMATTERS[m];
        const fixedRange = isPct
            ? { autoscaleInfoProvider: () => ({ priceRange: { minValue: -5, maxValue: 105 } }) }
            : {};

        const chart = createChart(containerRef.current, {
            layout: { background: { type: ColorType.Solid, color: bg }, textColor: text },
            grid: { vertLines: { visible: false }, horzLines: { visible: false } },
            crosshair: { mode: CrosshairMode.Normal },
            rightPriceScale: { borderColor: border },
            timeScale: { borderColor: border, timeVisible: false, secondsVisible: false, minBarSpacing: 0.001 },
            localization: { priceFormatter: fmt },
            width: containerRef.current.clientWidth,
            height,
        });
        chartRef.current = chart;

        const refOpts = { lineWidth: 1 as const, lineStyle: 2 as const, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, ...fixedRange };

        if (isPct) {
            lo25Ref.current = chart.addSeries(LineSeries, { ...refOpts, color: t.reference });
            hi75Ref.current = chart.addSeries(LineSeries, { ...refOpts, color: t.reference });
            baselineRef.current = chart.addSeries(LineSeries, { ...refOpts, color: DOWN });
            floorRef.current = chart.addSeries(LineSeries, { lineWidth: 1, color: "transparent", priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, ...fixedRange });
            ceilRef.current = chart.addSeries(LineSeries, { lineWidth: 1, color: "transparent", priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, ...fixedRange });
        } else {
            baselineRef.current = chart.addSeries(LineSeries, {
                color: DOWN, lineWidth: 1, lineStyle: 2,
                priceLineVisible: false, lastValueVisible: false,
                crosshairMarkerVisible: false, autoscaleInfoProvider: () => null,
            });
        }

        const priceFmt = { type: "custom" as const, formatter: fmt, minMove: isPct ? 1 : 0.001 };
        const vis = visibilityRef.current;
        s50Ref.current = chart.addSeries(LineSeries, { color: MA_COLORS.ma50, lineWidth: 2, priceLineVisible: false, lastValueVisible: true, visible: vis.ma50, priceFormat: priceFmt, ...fixedRange });
        s200Ref.current = chart.addSeries(LineSeries, { color: MA_COLORS.ma200, lineWidth: 2, priceLineVisible: false, lastValueVisible: true, visible: vis.ma200, priceFormat: priceFmt, ...fixedRange });
        s500Ref.current = chart.addSeries(LineSeries, { color: MA_COLORS.ma500, lineWidth: 2, priceLineVisible: false, lastValueVisible: true, visible: vis.ma500, priceFormat: priceFmt, ...fixedRange });

        const d = maDataRef.current;
        const curMode = modeRef.current;
        const d50 = getSeriesData(d, m, "50", curMode);
        const d200 = getSeriesData(d, m, "200", curMode);
        const d500 = getSeriesData(d, m, "500", curMode);
        s50Ref.current.setData(d50);
        s200Ref.current.setData(d200);
        s500Ref.current.setData(d500);
        const allTimes = [...d50, ...d200, ...d500].map((p) => p.time as number);
        if (allTimes.length > 0) {
            maxTimeRef.current = Math.max(...allTimes);
            const minT = Math.min(...allTimes) as Time;
            const maxT = maxTimeRef.current as Time;
            if (isPct) {
                lo25Ref.current?.setData([{ time: minT, value: 25 }, { time: maxT, value: 25 }]);
                hi75Ref.current?.setData([{ time: minT, value: 75 }, { time: maxT, value: 75 }]);
                baselineRef.current?.setData([{ time: minT, value: 50 }, { time: maxT, value: 50 }]);
                floorRef.current?.setData([{ time: minT, value: -5 }, { time: maxT, value: -5 }]);
                ceilRef.current?.setData([{ time: minT, value: 105 }, { time: maxT, value: 105 }]);
            } else {
                baselineRef.current?.setData([{ time: minT, value: 0 }, { time: maxT, value: 0 }]);
            }
            applyPreset(chart, presetRef.current, maxTimeRef.current);
            if (!isPct) chart.priceScale("right").applyOptions({ autoScale: true });
        }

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
    }, [isDark, height, mode]);

    useEffect(() => {
        if (!s50Ref.current || !s200Ref.current || !s500Ref.current || !baselineRef.current || !chartRef.current) return;

        const isPct = mode === "percentile";
        const fmt = isPct ? PCT_FORMATTER : METRIC_FORMATTERS[metric];
        const priceFmt = { type: "custom" as const, formatter: fmt, minMove: isPct ? 1 : 0.001 };

        chartRef.current.applyOptions({ localization: { priceFormatter: fmt } });

        const d50 = getSeriesData(maData, metric, "50", mode);
        const d200 = getSeriesData(maData, metric, "200", mode);
        const d500 = getSeriesData(maData, metric, "500", mode);

        s50Ref.current.applyOptions({ priceFormat: priceFmt });
        s200Ref.current.applyOptions({ priceFormat: priceFmt });
        s500Ref.current.applyOptions({ priceFormat: priceFmt });
        s50Ref.current.setData(d50);
        s200Ref.current.setData(d200);
        s500Ref.current.setData(d500);

        const allTimes = [...d50, ...d200, ...d500].map((p) => p.time as number);
        if (allTimes.length > 0) {
            maxTimeRef.current = Math.max(...allTimes);
            const minT = Math.min(...allTimes) as Time;
            const maxT = maxTimeRef.current as Time;
            if (isPct) {
                lo25Ref.current?.setData([{ time: minT, value: 25 }, { time: maxT, value: 25 }]);
                hi75Ref.current?.setData([{ time: minT, value: 75 }, { time: maxT, value: 75 }]);
                baselineRef.current.setData([{ time: minT, value: 50 }, { time: maxT, value: 50 }]);
                floorRef.current?.setData([{ time: minT, value: -5 }, { time: maxT, value: -5 }]);
                ceilRef.current?.setData([{ time: minT, value: 105 }, { time: maxT, value: 105 }]);
            } else {
                baselineRef.current.setData([{ time: minT, value: 0 }, { time: maxT, value: 0 }]);
            }
        }

        applyPreset(chartRef.current, preset, maxTimeRef.current);
        if (!isPct) chartRef.current.priceScale("right").applyOptions({ autoScale: true });
    }, [maData, metric, mode, preset]);

    useEffect(() => {
        if (!chartRef.current || maxTimeRef.current === 0) return;
        if (preset === "All") { chartRef.current.timeScale().fitContent(); return; }
        const from = presetToFrom(preset, maxTimeRef.current);
        chartRef.current.timeScale().setVisibleRange({ from: from as Time, to: maxTimeRef.current as Time });
    }, [preset]);

    useEffect(() => {
        s50Ref.current?.applyOptions({ visible: visibility.ma50 });
        s200Ref.current?.applyOptions({ visible: visibility.ma200 });
        s500Ref.current?.applyOptions({ visible: visibility.ma500 });
        const anyVisible = visibility.ma50 || visibility.ma200 || visibility.ma500;
        baselineRef.current?.applyOptions({ visible: anyVisible });
        if (anyVisible && mode === "actual") {
            chartRef.current?.timeScale().fitContent();
            chartRef.current?.priceScale("right").applyOptions({ autoScale: true });
        }
    }, [visibility, mode]);

    return <div ref={containerRef} className="w-full" />;
}

type Props = {
    symbol: string;
    isDark: boolean;
    timeScaleRef?: React.RefObject<{ setVisibleRange: (from: number, to: number) => void } | null>;
    height?: number;
};

export default function DivergenceChart({ symbol, isDark, timeScaleRef, height = 420 }: Props) {
    const [maData, setMaData] = useState<MAPoint[]>([]);
    const [metric, setMetric] = useState<Metric>("divergence");
    const [mode, setMode] = useState<Mode>("actual");
    const [visibility, setVisibility] = useState<MAVisibility>({ ma50: false, ma200: true, ma500: false });
    const [preset, setPreset] = useState<Preset>("5Y");

    const toggleMA = (key: keyof MAVisibility) =>
        setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));

    const fetchMAs = useCallback(async () => {
        try {
            setMaData(await fetchJsonCached<MAPoint[]>(`/api/db/mas/${symbol.toUpperCase()}`));
        } catch { /* noop */ }
    }, [symbol]);

    useEffect(() => { fetchMAs(); }, [fetchMAs]);

    if (maData.length === 0) return null;

    return (
        <div className="mt-6 rounded-md border border-border bg-card overflow-hidden">
            <div className="flex items-center px-4 py-3 border-b border-[var(--border-dim)]">
                <div className="segmented">
                    {(["actual", "percentile"] as Mode[]).map((m) => (
                        <button key={m} onClick={() => setMode(m)}
                            className={`segmented-item ${mode === m ? "is-on" : ""}`}>
                            {m}
                        </button>
                    ))}
                </div>
                <div className="flex-1 flex flex-col items-center">
                    <span className="text-sm font-medium text-[var(--fg)]">Divergence Chart</span>
                    <span className="text-xs italic text-[var(--fg-dim)]">
                        latest: {new Date(maData[maData.length - 1].date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
                    </span>
                </div>
                <div className="segmented">
                    {PRESETS.map((pr) => (
                        <button key={pr} onClick={() => setPreset(pr)}
                            className={`segmented-item ${preset === pr ? "is-on" : ""}`}>
                            {pr}
                        </button>
                    ))}
                </div>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 border-b border-[var(--border-dim)] flex-wrap gap-y-2">
                {/* Metric selector */}
                {(["divergence", "slope", "streak"] as Metric[]).map((m) => (
                    <button key={m} onClick={() => setMetric(m)}
                        className={`segmented-item border ${metric === m
                            ? "bg-[var(--bg-raised)] border-[var(--gold-dim)] text-[var(--gold)]"
                            : "border-[var(--border)] text-[var(--fg-dim)] hover:text-[var(--fg)]"
                            }`}>
                        {METRIC_LABELS[m]}
                    </button>
                ))}
                <div className="segmented ml-auto">
                    {(["ma50", "ma200", "ma500"] as (keyof MAVisibility)[]).map((key) => (
                        <button key={key} onClick={() => toggleMA(key)}
                            className={`segmented-item border ${visibility[key]
                                ? "text-[var(--fg)] border-transparent"
                                : "border-[var(--border)] text-[var(--fg-dim)] hover:text-[var(--fg)]"
                                }`}
                            style={visibility[key] ? { backgroundColor: MA_COLORS[key] } : {}}>
                            {key.replace("ma", "")}D
                        </button>
                    ))}
                </div>
            </div>
            <div className="p-4">
                <PressureChart
                    maData={maData}
                    metric={metric}
                    mode={mode}
                    visibility={visibility}
                    isDark={isDark}
                    height={height}
                    preset={preset}
                    timeScaleRef={timeScaleRef}
                />
            </div>
        </div>
    );
}
