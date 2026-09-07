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
import { chartTheme, PERIOD_COLORS, DOWN } from "../lib/chartTheme";

type Period = "50" | "200" | "500";
const PERIODS: Period[] = ["50", "200", "500"];
const PRESETS = ["2Y", "5Y", "10Y", "All"] as const;
type Preset = typeof PRESETS[number];
type Mode = "actual" | "percentile";

function presetToFrom(preset: Preset, maxTime: number): number {
    const now = maxTime * 1000;
    if (preset === "2Y") return (now - 2 * 365.25 * 86400 * 1000) / 1000;
    if (preset === "5Y") return (now - 5 * 365.25 * 86400 * 1000) / 1000;
    if (preset === "10Y") return (now - 10 * 365.25 * 86400 * 1000) / 1000;
    return 0;
}

function getData(maData: MAPoint[], period: Period, mode: Mode): LineData[] {
    const key = mode === "actual"
        ? (`zScore${period}` as keyof MAPoint)
        : (`pctZScore${period}` as keyof MAPoint);
    return maData
        .filter((p) => p[key] !== null)
        .map((p) => ({ time: (new Date(p.date).getTime() / 1000) as Time, value: parseFloat(p[key] as string) }))
        .filter((p) => isFinite(p.value));
}

function ZChart({ maData, visibility, isDark, height, preset, mode, timeScaleRef }: {
    maData: MAPoint[];
    visibility: Record<Period, boolean>;
    isDark: boolean;
    height: number;
    preset: Preset;
    mode: Mode;
    timeScaleRef?: React.RefObject<{ setVisibleRange: (from: number, to: number) => void } | null>;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const maxTimeRef = useRef<number>(0);
    const seriesRef = useRef<Record<Period, ISeriesApi<"Line"> | null>>({ "50": null, "200": null, "500": null });
    const baselineRef = useRef<ISeriesApi<"Line"> | null>(null);
    const lo25Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const hi75Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const floorRef = useRef<ISeriesApi<"Line"> | null>(null);
    const ceilRef = useRef<ISeriesApi<"Line"> | null>(null);

    const maDataRef = useRef(maData);
    const visibilityRef = useRef(visibility);
    const modeRef = useRef(mode);
    useEffect(() => { maDataRef.current = maData; }, [maData]);
    useEffect(() => { visibilityRef.current = visibility; }, [visibility]);
    useEffect(() => { modeRef.current = mode; }, [mode]);

    useEffect(() => {
        if (!containerRef.current) return;
        const t = chartTheme(isDark);
        const bg = t.bg;
        const text = t.text;
        const border = t.border;

        const isPct = modeRef.current === "percentile";
        const fmt = isPct ? (v: number) => `${Math.round(v)}%` : (v: number) => v.toFixed(2);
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

        // Actual mode: red baseline at 0. Percentile mode: 25/50/75 lines + floor/ceil
        if (isPct) {
            lo25Ref.current = chart.addSeries(LineSeries, { ...refOpts, color: t.reference });
            hi75Ref.current = chart.addSeries(LineSeries, { ...refOpts, color: t.reference });
            baselineRef.current = chart.addSeries(LineSeries, { ...refOpts, color: DOWN });
            floorRef.current = chart.addSeries(LineSeries, { lineWidth: 1, color: "transparent", priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, ...fixedRange });
            ceilRef.current = chart.addSeries(LineSeries, { lineWidth: 1, color: "transparent", priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, ...fixedRange });
        } else {
            baselineRef.current = chart.addSeries(LineSeries, {
                color: DOWN, lineWidth: 1, lineStyle: 2,
                priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false,
                autoscaleInfoProvider: () => null,
            });
        }

        const priceFmt = { type: "custom" as const, formatter: fmt, minMove: isPct ? 1 : 0.01 };
        const vis = visibilityRef.current;
        for (const p of PERIODS) {
            seriesRef.current[p] = chart.addSeries(LineSeries, {
                color: PERIOD_COLORS[p], lineWidth: 2, priceLineVisible: false, lastValueVisible: true,
                visible: vis[p], priceFormat: priceFmt, ...fixedRange,
            });
        }

        const d = maDataRef.current;
        const m = modeRef.current;
        const allTimes: number[] = [];
        for (const p of PERIODS) {
            const sd = getData(d, p, m);
            seriesRef.current[p]!.setData(sd);
            allTimes.push(...sd.map((x) => x.time as number));
        }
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
        }
        chart.timeScale().fitContent();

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
        if (!chartRef.current) return;
        const allTimes: number[] = [];
        for (const p of PERIODS) {
            if (!seriesRef.current[p]) continue;
            const sd = getData(maData, p, mode);
            seriesRef.current[p]!.setData(sd);
            allTimes.push(...sd.map((x) => x.time as number));
        }
        if (allTimes.length > 0) {
            maxTimeRef.current = Math.max(...allTimes);
            const minT = Math.min(...allTimes) as Time;
            const maxT = maxTimeRef.current as Time;
            if (mode === "percentile") {
                lo25Ref.current?.setData([{ time: minT, value: 25 }, { time: maxT, value: 25 }]);
                hi75Ref.current?.setData([{ time: minT, value: 75 }, { time: maxT, value: 75 }]);
                baselineRef.current?.setData([{ time: minT, value: 50 }, { time: maxT, value: 50 }]);
                floorRef.current?.setData([{ time: minT, value: -5 }, { time: maxT, value: -5 }]);
                ceilRef.current?.setData([{ time: minT, value: 105 }, { time: maxT, value: 105 }]);
            } else {
                baselineRef.current?.setData([{ time: minT, value: 0 }, { time: maxT, value: 0 }]);
            }
        }
        chartRef.current.timeScale().fitContent();
    }, [maData]);

    useEffect(() => {
        if (!chartRef.current || maxTimeRef.current === 0) return;
        if (preset === "All") { chartRef.current.timeScale().fitContent(); return; }
        const from = presetToFrom(preset, maxTimeRef.current);
        chartRef.current.timeScale().setVisibleRange({ from: from as Time, to: maxTimeRef.current as Time });
    }, [preset]);

    useEffect(() => {
        for (const p of PERIODS) {
            seriesRef.current[p]?.applyOptions({ visible: visibility[p] });
        }
    }, [visibility]);

    return <div ref={containerRef} className="w-full" />;
}

type Props = {
    symbol: string;
    isDark: boolean;
    timeScaleRef?: React.RefObject<{ setVisibleRange: (from: number, to: number) => void } | null>;
    height?: number;
};

export default function ZScoreChart({ symbol, isDark, timeScaleRef, height = 320 }: Props) {
    const [maData, setMaData] = useState<MAPoint[]>([]);
    const [visibility, setVisibility] = useState<Record<Period, boolean>>({ "50": false, "200": true, "500": false });
    const [preset, setPreset] = useState<Preset>("5Y");
    const [mode, setMode] = useState<Mode>("actual");

    const toggle = (p: Period) => setVisibility((prev) => ({ ...prev, [p]: !prev[p] }));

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
                    <span className="text-sm font-medium text-[var(--fg)]">Z-Score</span>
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
            <div className="flex items-center gap-2 px-4 py-2 border-b border-[var(--border-dim)]">
                <div className="segmented ml-auto">
                    {PERIODS.map((p) => (
                        <button key={p} onClick={() => toggle(p)}
                            className={`segmented-item border ${visibility[p] ? "text-[var(--fg)] border-transparent" : "border-[var(--border)] text-[var(--fg-dim)] hover:text-[var(--fg)]"}`}
                            style={visibility[p] ? { backgroundColor: PERIOD_COLORS[p] } : {}}>
                            {p}D
                        </button>
                    ))}
                </div>
            </div>
            <div className="p-4">
                <ZChart maData={maData} visibility={visibility} isDark={isDark} height={height} preset={preset} mode={mode} timeScaleRef={timeScaleRef} />
            </div>
            <div className="px-4 pb-3 text-xs text-[var(--fg-dim)]">
                Z = (price − MA<sub>N</sub>) / σ<sub>N</sub> — deviation of price from its N-day moving average, normalized by the rolling standard deviation over the same window. Percentile mode ranks the current Z-score within its full historical distribution.
            </div>
        </div>
    );
}
