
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
import type { MAPoint } from "./CandleChart";
import { chartTheme, MA_COLORS, DOWN } from "../lib/chartTheme";
const VOL_COLORS = { vol50: MA_COLORS.ma50, vol200: MA_COLORS.ma200, vol500: MA_COLORS.ma500 };
type VolKey = "vol50" | "vol200" | "vol500";
const PRESETS = ["2Y", "5Y", "10Y", "All"] as const;
type Preset = typeof PRESETS[number];
type Mode = "actual" | "percentile";
type PctWindow = "all" | "5y";

function presetToFrom(preset: Preset, maxTime: number): number {
    const now = maxTime * 1000;
    if (preset === "2Y") return (now - 2 * 365.25 * 86400 * 1000) / 1000;
    if (preset === "5Y") return (now - 5 * 365.25 * 86400 * 1000) / 1000;
    if (preset === "10Y") return (now - 10 * 365.25 * 86400 * 1000) / 1000;
    return 0;
}

function getVolData(maData: MAPoint[], key: VolKey, mode: Mode, pctWindow: PctWindow): LineData[] {
    let dataKey: keyof MAPoint;
    if (mode === "actual") {
        dataKey = key;
    } else if (pctWindow === "5y") {
        // key is "vol50" | "vol200" | "vol500" → "pctVol50_5y" | "pctVol200_5y" | "pctVol500_5y"
        dataKey = (`pct${key.charAt(0).toUpperCase()}${key.slice(1)}_5y` as keyof MAPoint);
    } else {
        dataKey = (`pct${key.charAt(0).toUpperCase()}${key.slice(1)}` as keyof MAPoint);
    }
    return maData
        .filter((p) => p[dataKey] !== null)
        .map((p) => ({ time: (new Date(p.date).getTime() / 1000) as Time, value: parseFloat(p[dataKey] as string) }))
        .filter((p) => isFinite(p.value));
}

function VolChart({ maData, visibility, isDark, height, preset, mode, pctWindow, timeScaleRef }: {
    maData: MAPoint[];
    visibility: Record<VolKey, boolean>;
    isDark: boolean;
    height: number;
    preset: Preset;
    mode: Mode;
    pctWindow: PctWindow;
    timeScaleRef?: React.RefObject<{ setVisibleRange: (from: number, to: number) => void } | null>;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const maxTimeRef = useRef<number>(0);
    const s50Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const s200Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const s500Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const lo25Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const hi75Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const baselineRef = useRef<ISeriesApi<"Line"> | null>(null);
    const floorRef = useRef<ISeriesApi<"Line"> | null>(null);
    const ceilRef = useRef<ISeriesApi<"Line"> | null>(null);

    const maDataRef = useRef(maData);
    const visibilityRef = useRef(visibility);
    const modeRef = useRef(mode);
    const pctWindowRef = useRef(pctWindow);
    useEffect(() => { maDataRef.current = maData; }, [maData]);
    useEffect(() => { visibilityRef.current = visibility; }, [visibility]);
    useEffect(() => { modeRef.current = mode; }, [mode]);
    useEffect(() => { pctWindowRef.current = pctWindow; }, [pctWindow]);

    useEffect(() => {
        if (!containerRef.current) return;
        const t = chartTheme(isDark);
        const bg = t.bg;
        const text = t.text;
        const border = t.border;

        const isPct = modeRef.current === "percentile";
        const fmt = isPct ? (v: number) => `${Math.round(v)}%` : (v: number) => `${v.toFixed(1)}%`;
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
        }

        const priceFmt = { type: "custom" as const, formatter: fmt, minMove: isPct ? 1 : 0.1 };
        const vis = visibilityRef.current;
        s50Ref.current = chart.addSeries(LineSeries, { color: VOL_COLORS.vol50, lineWidth: 2, priceLineVisible: false, lastValueVisible: true, visible: vis.vol50, priceFormat: priceFmt, ...fixedRange });
        s200Ref.current = chart.addSeries(LineSeries, { color: VOL_COLORS.vol200, lineWidth: 2, priceLineVisible: false, lastValueVisible: true, visible: vis.vol200, priceFormat: priceFmt, ...fixedRange });
        s500Ref.current = chart.addSeries(LineSeries, { color: VOL_COLORS.vol500, lineWidth: 2, priceLineVisible: false, lastValueVisible: true, visible: vis.vol500, priceFormat: priceFmt, ...fixedRange });

        const d = maDataRef.current;
        const m = modeRef.current;
        const pw = pctWindowRef.current;
        const d50 = getVolData(d, "vol50", m, pw);
        const d200 = getVolData(d, "vol200", m, pw);
        const d500 = getVolData(d, "vol500", m, pw);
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
    }, [isDark, height, mode, pctWindow]);

    useEffect(() => {
        if (!s50Ref.current || !s200Ref.current || !s500Ref.current || !chartRef.current) return;
        const d50 = getVolData(maData, "vol50", mode, pctWindow);
        const d200 = getVolData(maData, "vol200", mode, pctWindow);
        const d500 = getVolData(maData, "vol500", mode, pctWindow);
        s50Ref.current.setData(d50);
        s200Ref.current.setData(d200);
        s500Ref.current.setData(d500);
        const allTimes = [...d50, ...d200, ...d500].map((p) => p.time as number);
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
        s50Ref.current?.applyOptions({ visible: visibility.vol50 });
        s200Ref.current?.applyOptions({ visible: visibility.vol200 });
        s500Ref.current?.applyOptions({ visible: visibility.vol500 });
    }, [visibility]);

    return <div ref={containerRef} className="w-full" />;
}

type Props = {
    symbol: string;
    isDark: boolean;
    timeScaleRef?: React.RefObject<{ setVisibleRange: (from: number, to: number) => void } | null>;
    height?: number;
};

export default function VolatilityChart({ symbol, isDark, timeScaleRef, height = 320 }: Props) {
    const [maData, setMaData] = useState<MAPoint[]>([]);
    const [visibility, setVisibility] = useState<Record<VolKey, boolean>>({ vol50: false, vol200: true, vol500: false });
    const [preset, setPreset] = useState<Preset>("5Y");
    const [mode, setMode] = useState<Mode>("actual");
    const [pctWindow, setPctWindow] = useState<PctWindow>("all");

    const toggle = (key: VolKey) => setVisibility((prev) => ({ ...prev, [key]: !prev[key] }));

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
                <div className="flex items-center gap-2">
                    <div className="segmented">
                        {(["actual", "percentile"] as Mode[]).map((m) => (
                            <button key={m} onClick={() => setMode(m)}
                                className={`segmented-item ${mode === m ? "is-on" : ""}`}>
                                {m}
                            </button>
                        ))}
                    </div>
                    {mode === "percentile" && (
                        <div className="segmented">
                            {(["all", "5y"] as PctWindow[]).map((w) => (
                                <button key={w} onClick={() => setPctWindow(w)}
                                    className={`segmented-item ${pctWindow === w ? "is-on" : ""}`}>
                                    {w.toUpperCase()}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
                <div className="flex-1 flex flex-col items-center">
                    <span className="text-sm font-medium text-[var(--fg)]">Volatility</span>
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
                    {(["vol50", "vol200", "vol500"] as VolKey[]).map((key) => (
                        <button key={key} onClick={() => toggle(key)}
                            className={`segmented-item border ${visibility[key] ? "text-[var(--fg)] border-transparent" : "border-[var(--border)] text-[var(--fg-dim)] hover:text-[var(--fg)]"}`}
                            style={visibility[key] ? { backgroundColor: VOL_COLORS[key] } : {}}>
                            {key.replace("vol", "")}D
                        </button>
                    ))}
                </div>
            </div>
            <div className="p-4">
                <VolChart maData={maData} visibility={visibility} isDark={isDark} height={height} preset={preset} mode={mode} pctWindow={pctWindow} timeScaleRef={timeScaleRef} />
            </div>
        </div>
    );
}
