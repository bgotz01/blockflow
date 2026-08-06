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

// Pair: ratio of two MAs expressed as (maA / maB - 1) * 100
type Pair = "50_200" | "200_500" | "50_500";
const PAIR_LABELS: Record<Pair, string> = {
    "50_200": "50MA / 200MA",
    "200_500": "200MA / 500MA",
    "50_500": "50MA / 500MA",
};
const PAIR_COLORS: Record<Pair, string> = {
    "50_200": "#f59e0b",
    "200_500": "#a855f7",
    "50_500": "#3b82f6",
};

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

const PCT_FORMATTER = (v: number) => `${Math.round(v)}%`;
const ACT_FORMATTER = (v: number) => `${v.toFixed(2)}%`;

function getPairData(maData: MAPoint[], pair: Pair, mode: Mode): LineData[] {
    if (mode === "percentile") {
        const key = pair === "50_200" ? "pctDiv200" : pair === "200_500" ? "pctDiv500" : "pctDiv50";
        return maData
            .filter((p) => p[key] !== null)
            .map((p) => ({ time: (new Date(p.date).getTime() / 1000) as Time, value: parseFloat(p[key] as string) }))
            .filter((p) => isFinite(p.value));
    }

    return maData
        .filter((p) => {
            if (pair === "50_200") return p.ma50 !== null && p.ma200 !== null;
            if (pair === "200_500") return p.ma200 !== null && p.ma500 !== null;
            return p.ma50 !== null && p.ma500 !== null;
        })
        .map((p) => {
            const [a, b] = pair === "50_200"
                ? [parseFloat(p.ma50!), parseFloat(p.ma200!)]
                : pair === "200_500"
                    ? [parseFloat(p.ma200!), parseFloat(p.ma500!)]
                    : [parseFloat(p.ma50!), parseFloat(p.ma500!)];
            return { time: (new Date(p.date).getTime() / 1000) as Time, value: (a / b - 1) * 100 };
        })
        .filter((p) => isFinite(p.value));
}

function PairChart({ maData, mode, isDark, height, preset, activePairs, timeScaleRef }: {
    maData: MAPoint[];
    mode: Mode;
    isDark: boolean;
    height: number;
    preset: Preset;
    activePairs: Record<Pair, boolean>;
    timeScaleRef?: React.RefObject<{ setVisibleRange: (from: number, to: number) => void } | null>;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const maxTimeRef = useRef<number>(0);
    const seriesRefs = useRef<Record<Pair, ISeriesApi<"Line"> | null>>({ "50_200": null, "200_500": null, "50_500": null });
    const baselineRef = useRef<ISeriesApi<"Line"> | null>(null);
    const lo25Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const hi75Ref = useRef<ISeriesApi<"Line"> | null>(null);

    useEffect(() => {
        if (!containerRef.current) return;
        const bg = isDark ? "#1c1c1c" : "#ffffff";
        const text = isDark ? "#9ca3af" : "#64748b";
        const border = isDark ? "#374151" : "#e2e8f0";
        const isPct = mode === "percentile";
        const fmt = isPct ? PCT_FORMATTER : ACT_FORMATTER;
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
        } else {
            baselineRef.current = chart.addSeries(LineSeries, {
                color: "#ef4444", lineWidth: 1, lineStyle: 2,
                priceLineVisible: false, lastValueVisible: false,
                crosshairMarkerVisible: false, autoscaleInfoProvider: () => null,
            });
        }

        const priceFmt = { type: "custom" as const, formatter: fmt, minMove: isPct ? 1 : 0.01 };
        const pairs: Pair[] = ["50_200", "200_500", "50_500"];
        for (const pair of pairs) {
            seriesRefs.current[pair] = chart.addSeries(LineSeries, {
                color: PAIR_COLORS[pair],
                lineWidth: 2,
                priceLineVisible: false,
                lastValueVisible: true,
                visible: activePairs[pair],
                priceFormat: priceFmt,
                ...fixedRange,
            });
        }

        const allData = pairs.map((p) => getPairData(maData, p, mode));
        pairs.forEach((p, i) => seriesRefs.current[p]?.setData(allData[i]));

        const allTimes = allData.flat().map((p) => p.time as number);
        if (allTimes.length > 0) {
            maxTimeRef.current = Math.max(...allTimes);
            const minT = Math.min(...allTimes) as Time;
            const maxT = maxTimeRef.current as Time;
            if (isPct) {
                lo25Ref.current?.setData([{ time: minT, value: 25 }, { time: maxT, value: 25 }]);
                hi75Ref.current?.setData([{ time: minT, value: 75 }, { time: maxT, value: 75 }]);
                baselineRef.current?.setData([{ time: minT, value: 50 }, { time: maxT, value: 50 }]);
            } else {
                baselineRef.current?.setData([{ time: minT, value: 0 }, { time: maxT, value: 0 }]);
            }
            chart.timeScale().fitContent();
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
        if (!chartRef.current) return;
        const isPct = mode === "percentile";
        const fmt = isPct ? PCT_FORMATTER : ACT_FORMATTER;
        const priceFmt = { type: "custom" as const, formatter: fmt, minMove: isPct ? 1 : 0.01 };
        chartRef.current.applyOptions({ localization: { priceFormatter: fmt } });

        const pairs: Pair[] = ["50_200", "200_500", "50_500"];
        const allData = pairs.map((p) => getPairData(maData, p, mode));
        pairs.forEach((p, i) => {
            seriesRefs.current[p]?.applyOptions({ priceFormat: priceFmt });
            seriesRefs.current[p]?.setData(allData[i]);
        });

        const allTimes = allData.flat().map((p) => p.time as number);
        if (allTimes.length > 0) {
            maxTimeRef.current = Math.max(...allTimes);
            const minT = Math.min(...allTimes) as Time;
            const maxT = maxTimeRef.current as Time;
            if (isPct) {
                lo25Ref.current?.setData([{ time: minT, value: 25 }, { time: maxT, value: 25 }]);
                hi75Ref.current?.setData([{ time: minT, value: 75 }, { time: maxT, value: 75 }]);
                baselineRef.current?.setData([{ time: minT, value: 50 }, { time: maxT, value: 50 }]);
            } else {
                baselineRef.current?.setData([{ time: minT, value: 0 }, { time: maxT, value: 0 }]);
            }
        }
        chartRef.current.timeScale().fitContent();
        if (!isPct) chartRef.current.priceScale("right").applyOptions({ autoScale: true });
    }, [maData, mode]);

    useEffect(() => {
        if (!chartRef.current || maxTimeRef.current === 0) return;
        if (preset === "All") { chartRef.current.timeScale().fitContent(); return; }
        const from = presetToFrom(preset, maxTimeRef.current);
        chartRef.current.timeScale().setVisibleRange({ from: from as Time, to: maxTimeRef.current as Time });
    }, [preset]);

    useEffect(() => {
        const pairs: Pair[] = ["50_200", "200_500", "50_500"];
        for (const pair of pairs) {
            seriesRefs.current[pair]?.applyOptions({ visible: activePairs[pair] });
        }
    }, [activePairs]);

    return <div ref={containerRef} className="w-full" />;
}

type Props = {
    symbol: string;
    isDark: boolean;
    timeScaleRef?: React.RefObject<{ setVisibleRange: (from: number, to: number) => void } | null>;
    height?: number;
};

export default function MADivergenceChart({ symbol, isDark, timeScaleRef, height = 320 }: Props) {
    const [maData, setMaData] = useState<MAPoint[]>([]);
    const [mode, setMode] = useState<Mode>("actual");
    const [preset, setPreset] = useState<Preset>("5Y");
    const [activePairs, setActivePairs] = useState<Record<Pair, boolean>>({ "50_200": true, "200_500": true, "50_500": true });

    const togglePair = (pair: Pair) =>
        setActivePairs((prev) => ({ ...prev, [pair]: !prev[pair] }));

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
                    <span className="text-sm font-medium text-black dark:text-white">MA Divergence</span>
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
                <span className="text-xs text-zinc-400 dark:text-zinc-500">Pairs:</span>
                {(["50_200", "200_500", "50_500"] as Pair[]).map((pair) => (
                    <button key={pair} onClick={() => togglePair(pair)}
                        className={`px-2.5 py-1 rounded text-xs font-medium transition-colors border ${activePairs[pair]
                            ? "text-white border-transparent"
                            : "border-zinc-200 dark:border-zinc-700 text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"
                            }`}
                        style={activePairs[pair] ? { backgroundColor: PAIR_COLORS[pair] } : {}}>
                        {PAIR_LABELS[pair]}
                    </button>
                ))}
            </div>
            <div className="p-4">
                <PairChart
                    maData={maData}
                    mode={mode}
                    isDark={isDark}
                    height={height}
                    preset={preset}
                    activePairs={activePairs}
                    timeScaleRef={timeScaleRef}
                />
            </div>
        </div>
    );
}
