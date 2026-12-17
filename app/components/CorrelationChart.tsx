"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { chartTheme, correlationColor } from "../lib/chartTheme";
import { fetchJsonCached } from "../lib/fetchCached";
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

const WINDOWS = [14, 30, 60, 90, 180, 365] as const;
type Window = typeof WINDOWS[number];

const PRESETS = ["2Y", "5Y", "10Y", "All"] as const;
type Preset = typeof PRESETS[number];

function presetToFrom(preset: Preset, maxTime: number): number {
    const now = maxTime * 1000;
    if (preset === "2Y") return (now - 2 * 365.25 * 86400 * 1000) / 1000;
    if (preset === "5Y") return (now - 5 * 365.25 * 86400 * 1000) / 1000;
    if (preset === "10Y") return (now - 10 * 365.25 * 86400 * 1000) / 1000;
    return 0;
}

const corrColor = correlationColor;

type Props = {
    asset?: string;
    macro?: string;
    isDark: boolean;
    height?: number;
};

export default function CorrelationChart({ asset = "BTC", macro = "NDX", isDark, height = 320 }: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const seriesRef = useRef<ISeriesApi<"Line"> | null>(null);
    const baselineRef = useRef<ISeriesApi<"Line"> | null>(null);
    const maxTimeRef = useRef<number>(0);

    const [window, setWindow] = useState<Window>(30);
    const [preset, setPreset] = useState<Preset>("5Y");
    const [latest, setLatest] = useState<number | null>(null);

    const fetchData = useCallback(async () => {
        try {
            const json = await fetchJsonCached<{ correlation: { date: string; value: number }[] }>(`/api/db/correlation?asset=${asset}&macro=${macro}&window=${window}`);
            const data: LineData[] = json.correlation.map((p: { date: string; value: number }) => ({
                time: (new Date(p.date).getTime() / 1000) as Time,
                value: parseFloat(p.value.toFixed(4)),
            }));
            if (data.length === 0) return;

            setLatest(data[data.length - 1].value as number);
            maxTimeRef.current = data[data.length - 1].time as number;

            if (seriesRef.current) {
                seriesRef.current.setData(data);
                const minT = data[0].time;
                const maxT = data[data.length - 1].time;
                baselineRef.current?.setData([{ time: minT, value: 0 }, { time: maxT, value: 0 }]);
                applyPreset(preset);
            }
        } catch { /* noop */ }
    }, [asset, macro, window]);

    function applyPreset(p: Preset) {
        if (!chartRef.current || maxTimeRef.current === 0) return;
        if (p === "All") { chartRef.current.timeScale().fitContent(); return; }
        const from = presetToFrom(p, maxTimeRef.current);
        chartRef.current.timeScale().setVisibleRange({ from: from as Time, to: maxTimeRef.current as Time });
    }

    // Build chart once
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
            localization: { priceFormatter: (v: number) => v.toFixed(2) },
            width: containerRef.current.clientWidth,
            height,
        });
        chartRef.current = chart;

        baselineRef.current = chart.addSeries(LineSeries, {
            color: t.border,
            lineWidth: 1,
            lineStyle: 2,
            priceLineVisible: false,
            lastValueVisible: false,
            crosshairMarkerVisible: false,
        });

        seriesRef.current = chart.addSeries(LineSeries, {
            color: chartTheme(isDark).blue,
            lineWidth: 2,
            priceLineVisible: false,
            lastValueVisible: true,
            autoscaleInfoProvider: () => ({ priceRange: { minValue: -1.05, maxValue: 1.05 } }),
        });

        const ro = new ResizeObserver(() => {
            if (containerRef.current && chartRef.current)
                chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
        });
        ro.observe(containerRef.current);

        return () => { ro.disconnect(); chart.remove(); };
    }, [isDark, height]);

    useEffect(() => { fetchData(); }, [fetchData]);

    useEffect(() => { applyPreset(preset); }, [preset]);

    // Update series color based on latest value
    useEffect(() => {
        if (latest !== null && seriesRef.current) {
            seriesRef.current.applyOptions({ color: corrColor(latest) });
        }
    }, [latest]);

    return (
        <div className="mt-6 rounded-md border border-border bg-card overflow-hidden">
            <div className="flex items-center px-4 py-3 border-b border-[var(--border-dim)]">
                <div className="segmented">
                    {WINDOWS.map((w) => (
                        <button key={w} onClick={() => setWindow(w)}
                            className={`segmented-item ${window === w ? "is-on" : ""}`}>
                            {w}D
                        </button>
                    ))}
                </div>
                <div className="flex-1 flex flex-col items-center">
                    <span className="text-sm font-medium text-[var(--fg)]">
                        {asset} / {macro} Correlation
                    </span>
                    {latest !== null && (
                        <span className="text-xs font-medium" style={{ color: corrColor(latest) }}>
                            {latest >= 0 ? "+" : ""}{latest.toFixed(2)}
                        </span>
                    )}
                </div>
                <div className="segmented">
                    {PRESETS.map((p) => (
                        <button key={p} onClick={() => setPreset(p)}
                            className={`segmented-item ${preset === p ? "is-on" : ""}`}>
                            {p}
                        </button>
                    ))}
                </div>
            </div>
            <div className="p-4">
                <div ref={containerRef} className="w-full" />
            </div>
        </div>
    );
}
