"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { chartTheme, UP, DOWN } from "../lib/chartTheme";
import { fetchJsonCached } from "../lib/fetchCached";
import {
    createChart,
    ColorType,
    CrosshairMode,
    HistogramSeries,
    type IChartApi,
    type ISeriesApi,
    type Time,
} from "lightweight-charts";

type FundingRow = { time: string; fundingRate: string };

function buildMA(rows: FundingRow[], period: number): { time: Time; value: number; color: string }[] {
    const result: { time: Time; value: number; color: string }[] = [];
    for (let i = period - 1; i < rows.length; i++) {
        const avg = rows.slice(i - period + 1, i + 1).reduce((s, r) => s + parseFloat(r.fundingRate), 0) / period;
        const v = avg * 100;
        result.push({ time: (new Date(rows[i].time).getTime() / 1000) as Time, value: v, color: v >= 0 ? UP : DOWN });
    }
    return result;
}

function buildHistogram(rows: FundingRow[]): { time: Time; value: number; color: string }[] {
    return rows.map((r) => {
        const v = parseFloat(r.fundingRate) * 100;
        return { time: (new Date(r.time).getTime() / 1000) as Time, value: v, color: v >= 0 ? UP : DOWN };
    });
}

type Props = {
    symbol: string;
    isDark: boolean;
    visibleRange: { from: number; to: number } | null;
    height?: number;
};

export default function FundingChart({ symbol, isDark, visibleRange, height = 200 }: Props) {
    const [rows, setRows] = useState<FundingRow[]>([]);
    const [mode, setMode] = useState<"hourly" | "24ma">("hourly");
    const [open, setOpen] = useState(true);

    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const histRef = useRef<ISeriesApi<"Histogram"> | null>(null);
    const maRef = useRef<ISeriesApi<"Histogram"> | null>(null);

    const fetchData = useCallback(async () => {
        try {
            setRows(await fetchJsonCached<FundingRow[]>(`/api/db/funding/${symbol.toUpperCase()}`));
        } catch { /* noop */ }
    }, [symbol]);

    useEffect(() => { fetchData(); }, [fetchData]);

    // Build chart
    useEffect(() => {
        if (!containerRef.current || rows.length === 0 || !open) return;

        chartRef.current?.remove();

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
            localization: { priceFormatter: (v: number) => `${v.toFixed(4)}%` },
            width: containerRef.current.clientWidth,
            height,
        });
        chartRef.current = chart;

        histRef.current = chart.addSeries(HistogramSeries, {
            priceLineVisible: false, lastValueVisible: true, visible: mode === "hourly",
            priceFormat: { type: "custom", formatter: (v: number) => `${v.toFixed(4)}%`, minMove: 0.0001 },
        });
        histRef.current.setData(buildHistogram(rows));

        maRef.current = chart.addSeries(HistogramSeries, {
            priceLineVisible: false, lastValueVisible: true, visible: mode === "24ma",
            priceFormat: { type: "custom", formatter: (v: number) => `${v.toFixed(4)}%`, minMove: 0.0001 },
        });
        maRef.current.setData(buildMA(rows, 24));

        if (visibleRange) {
            chart.timeScale().setVisibleRange({ from: visibleRange.from as Time, to: visibleRange.to as Time });
        } else {
            chart.timeScale().fitContent();
        }

        const ro = new ResizeObserver(() => {
            if (containerRef.current && chartRef.current)
                chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
        });
        ro.observe(containerRef.current);

        return () => { ro.disconnect(); chart.remove(); chartRef.current = null; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rows, isDark, height, open]);

    // Sync visible range from price chart
    useEffect(() => {
        if (!chartRef.current || !visibleRange) return;
        chartRef.current.timeScale().setVisibleRange({ from: visibleRange.from as Time, to: visibleRange.to as Time });
    }, [visibleRange]);

    // Toggle mode
    useEffect(() => {
        histRef.current?.applyOptions({ visible: mode === "hourly" });
        maRef.current?.applyOptions({ visible: mode === "24ma" });
    }, [mode]);

    const latest = rows.length > 0 ? parseFloat(rows[rows.length - 1].fundingRate) * 100 : null;
    const annualized = latest !== null ? (latest * 24 * 365).toFixed(2) : null;

    if (rows.length === 0) return null;

    return (
        <div className="border-t border-[var(--border-dim)]">
            {/* Header */}
            <div className="flex items-center px-4 py-2 gap-3">
                {/* collapse toggle */}
                <button onClick={() => setOpen((v) => !v)}
                    className="flex items-center gap-1.5 text-xs font-medium text-[var(--fg)]">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                        className={`transition-transform ${open ? "rotate-0" : "-rotate-90"}`}>
                        <polyline points="6 9 12 15 18 9" />
                    </svg>
                    Funding Rate
                    {rows.length > 0 && (
                        <span className="text-[var(--fg-dim)] font-normal">
                            · latest: {new Date(rows[rows.length - 1].time).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}
                        </span>
                    )}
                </button>

                {latest !== null && (
                    <span className={`text-xs font-mono ${latest >= 0 ? "text-[var(--up)]" : "text-[var(--down)]"}`}>
                        {latest >= 0 ? "+" : ""}{latest.toFixed(4)}% / hr · {annualized}% / yr
                    </span>
                )}

                <div className="ml-auto segmented">
                    {(["hourly", "24ma"] as const).map((m) => (
                        <button key={m} onClick={() => setMode(m)}
                            className={`segmented-item
                                ${mode === m ? "is-on" : ""}`}>
                            {m === "hourly" ? "Hourly" : "24h MA"}
                        </button>
                    ))}
                </div>
            </div>

            {/* Chart */}
            {open && (
                <div className="px-4 pb-4">
                    <div ref={containerRef} className="w-full" />
                </div>
            )}
        </div>
    );
}
