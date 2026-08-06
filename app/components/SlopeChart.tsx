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

const MA_COLORS = { ma50: "#f59e0b", ma200: "#3b82f6", ma500: "#a855f7" };
type Period = "50" | "200" | "500";
type Smooth = "none" | "10" | "20";
type Mode = "actual" | "percentile";
const PERIODS: Period[] = ["50", "200", "500"];
const PRESETS = ["2Y", "5Y", "10Y", "All"] as const;
type Preset = typeof PRESETS[number];

function presetToFrom(preset: Preset, maxTime: number): number {
    const now = maxTime * 1000;
    if (preset === "2Y") return (now - 2 * 365.25 * 86400 * 1000) / 1000;
    if (preset === "5Y") return (now - 5 * 365.25 * 86400 * 1000) / 1000;
    if (preset === "10Y") return (now - 10 * 365.25 * 86400 * 1000) / 1000;
    return 0;
}

function sma(data: LineData[], window: number): LineData[] {
    const out: LineData[] = [];
    for (let i = 0; i < data.length; i++) {
        if (i < window - 1) continue;
        let sum = 0;
        for (let j = i - window + 1; j <= i; j++) sum += data[j].value;
        out.push({ time: data[i].time, value: sum / window });
    }
    return out;
}

function getRawData(maData: MAPoint[], period: Period, mode: Mode): LineData[] {
    const key = mode === "percentile"
        ? (`pctSlope${period}` as keyof MAPoint)
        : (`slope${period}` as keyof MAPoint);
    return maData
        .filter((p) => p[key] !== null)
        .map((p) => ({ time: (new Date(p.date).getTime() / 1000) as Time, value: parseFloat(p[key] as string) }))
        .filter((p) => isFinite(p.value));
}

function getData(maData: MAPoint[], period: Period, mode: Mode, smooth: Smooth): LineData[] {
    const raw = getRawData(maData, period, mode);
    if (smooth === "none") return raw;
    return sma(raw, parseInt(smooth));
}

function Chart({ maData, visibility, isDark, height, preset, mode, smooth, timeScaleRef }: {
    maData: MAPoint[];
    visibility: Record<Period, boolean>;
    isDark: boolean;
    height: number;
    preset: Preset;
    mode: Mode;
    smooth: Smooth;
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
    const smoothRef = useRef(smooth);
    useEffect(() => { maDataRef.current = maData; }, [maData]);
    useEffect(() => { visibilityRef.current = visibility; }, [visibility]);
    useEffect(() => { modeRef.current = mode; }, [mode]);
    useEffect(() => { smoothRef.current = smooth; }, [smooth]);

    useEffect(() => {
        if (!containerRef.current) return;
        const bg = isDark ? "#1c1c1c" : "#ffffff";
        const text = isDark ? "#9ca3af" : "#64748b";
        const border = isDark ? "#374151" : "#e2e8f0";

        const isPct = modeRef.current === "percentile";
        const fmt = isPct
            ? (v: number) => `${Math.round(v)}%`
            : (v: number) => `${(v * 100).toFixed(2)}%`;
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
            lo25Ref.current = chart.addSeries(LineSeries, { ...refOpts, color: isDark ? "#3f3f46" : "#d4d4d8" });
            hi75Ref.current = chart.addSeries(LineSeries, { ...refOpts, color: isDark ? "#3f3f46" : "#d4d4d8" });
            baselineRef.current = chart.addSeries(LineSeries, { ...refOpts, color: "#ef4444" });
            floorRef.current = chart.addSeries(LineSeries, { lineWidth: 1, color: "transparent", priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, ...fixedRange });
            ceilRef.current = chart.addSeries(LineSeries, { lineWidth: 1, color: "transparent", priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, ...fixedRange });
        } else {
            baselineRef.current = chart.addSeries(LineSeries, {
                color: "#ef4444", lineWidth: 1, lineStyle: 2,
                priceLineVisible: false, lastValueVisible: false,
                crosshairMarkerVisible: false, autoscaleInfoProvider: () => null,
            });
        }

        const priceFmt = { type: "custom" as const, formatter: fmt, minMove: isPct ? 1 : 0.0001 };
        const vis = visibilityRef.current;
        const sm = smoothRef.current;
        const m = modeRef.current;
        const d = maDataRef.current;

        for (const p of PERIODS) {
            seriesRef.current[p] = chart.addSeries(LineSeries, {
                color: MA_COLORS[`ma${p}` as keyof typeof MA_COLORS],
                lineWidth: 2, priceLineVisible: false, lastValueVisible: true,
                visible: vis[p], priceFormat: priceFmt, ...fixedRange,
            });
            seriesRef.current[p]!.setData(getData(d, p, m, sm));
        }

        const allTimes = PERIODS.flatMap((p) => getData(d, p, m, sm).map((x) => x.time as number));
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

    // Update data when maData, mode, or smooth changes
    useEffect(() => {
        if (!chartRef.current) return;
        const isPct = mode === "percentile";
        const fmt = isPct
            ? (v: number) => `${Math.round(v)}%`
            : (v: number) => `${(v * 100).toFixed(2)}%`;
        const priceFmt = { type: "custom" as const, formatter: fmt, minMove: isPct ? 1 : 0.0001 };
        chartRef.current.applyOptions({ localization: { priceFormatter: fmt } });

        const allTimes: number[] = [];
        for (const p of PERIODS) {
            if (!seriesRef.current[p]) continue;
            const sd = getData(maData, p, mode, smooth);
            seriesRef.current[p]!.applyOptions({ priceFormat: priceFmt });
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
        chartRef.current.timeScale().fitContent();
        if (!isPct) chartRef.current.priceScale("right").applyOptions({ autoScale: true });
    }, [maData, mode, smooth]);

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

export default function SlopeChart({ symbol, isDark, timeScaleRef, height = 320 }: Props) {
    const [maData, setMaData] = useState<MAPoint[]>([]);
    const [visibility, setVisibility] = useState<Record<Period, boolean>>({ "50": false, "200": true, "500": false });
    const [preset, setPreset] = useState<Preset>("5Y");
    const [mode, setMode] = useState<Mode>("actual");
    const [smooth, setSmooth] = useState<Smooth>("none");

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
        <div className="mt-6 rounded-xl border border-border bg-card overflow-hidden">
            <div className="flex items-center px-4 py-3 border-b border-zinc-100 dark:border-zinc-800">
                <div className="flex items-center gap-1 border border-zinc-200 dark:border-zinc-700 rounded-md p-0.5">
                    {(["actual", "percentile"] as Mode[]).map((m) => (
                        <button key={m} onClick={() => setMode(m)}
                            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors capitalize ${mode === m ? "bg-black text-white dark:bg-white dark:text-black" : "text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"}`}>
                            {m}
                        </button>
                    ))}
                </div>
                <div className="flex-1 flex flex-col items-center">
                    <span className="text-sm font-medium text-black dark:text-white">Slope</span>
                    <span className="text-xs italic text-zinc-400 dark:text-zinc-500">
                        latest: {new Date(maData[maData.length - 1].date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
                    </span>
                </div>
                <div className="flex items-center gap-1 border border-zinc-200 dark:border-zinc-700 rounded-md p-0.5">
                    {PRESETS.map((pr) => (
                        <button key={pr} onClick={() => setPreset(pr)}
                            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${preset === pr ? "bg-black text-white dark:bg-white dark:text-black" : "text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"}`}>
                            {pr}
                        </button>
                    ))}
                </div>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 border-b border-zinc-100 dark:border-zinc-800">
                {/* Smoothing */}
                <span className="text-xs text-zinc-400 dark:text-zinc-500">Smooth</span>
                <div className="flex items-center gap-1 border border-zinc-200 dark:border-zinc-700 rounded-md p-0.5">
                    {(["none", "10", "20"] as Smooth[]).map((s) => (
                        <button key={s} onClick={() => setSmooth(s)}
                            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${smooth === s ? "bg-black text-white dark:bg-white dark:text-black" : "text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"}`}>
                            {s === "none" ? "None" : `${s}D`}
                        </button>
                    ))}
                </div>
                {/* Period toggles */}
                <div className="ml-auto flex items-center gap-1">
                    {PERIODS.map((p) => (
                        <button key={p} onClick={() => toggle(p)}
                            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors border ${visibility[p] ? "text-white border-transparent" : "border-zinc-200 dark:border-zinc-700 text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"}`}
                            style={visibility[p] ? { backgroundColor: MA_COLORS[`ma${p}` as keyof typeof MA_COLORS] } : {}}>
                            {p}D
                        </button>
                    ))}
                </div>
            </div>
            <div className="p-4">
                <Chart maData={maData} visibility={visibility} isDark={isDark} height={height} preset={preset} mode={mode} smooth={smooth} timeScaleRef={timeScaleRef} />
            </div>
        </div>
    );
}
