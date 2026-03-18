"use client";

import { useEffect, useRef } from "react";
import type React from "react";
import {
    createChart,
    ColorType,
    CrosshairMode,
    CandlestickSeries,
    LineSeries,
    HistogramSeries,
    type IChartApi,
    type ISeriesApi,
    type CandlestickData,
    type LineData,
    type Time,
} from "lightweight-charts";
import type { Candle } from "../lib/hyperliquid";

export type MAPoint = { date: string; ma50: string | null; ma200: string | null; ma500: string | null; div50: string | null; div200: string | null; div500: string | null; slope50: string | null; slope200: string | null; slope500: string | null; streak50: number | null; streak200: number | null; streak500: number | null; pctDiv50: string | null; pctDiv200: string | null; pctDiv500: string | null; pctSlope50: string | null; pctSlope200: string | null; pctSlope500: string | null; pctStreak50: string | null; pctStreak200: string | null; pctStreak500: string | null; vol50: string | null; vol200: string | null; vol500: string | null; pctVol50: string | null; pctVol200: string | null; pctVol500: string | null; zScore50: string | null; zScore200: string | null; zScore500: string | null; pctZScore50: string | null; pctZScore200: string | null; pctZScore500: string | null };
export type MAVisibility = { ma50: boolean; ma200: boolean; ma500: boolean };

export type FundingRow = { time: string; fundingRate: string };

export type ChartTimeScaleRef = {
    setVisibleRange: (from: number, to: number) => void;
    subscribe: (cb: (from: number, to: number) => void) => () => void;
};

type Props = {
    candles: Candle[];
    isDark: boolean;
    maData?: MAPoint[];
    maVisibility?: MAVisibility;
    fundingData?: FundingRow[];
    fundingMode?: "hourly" | "24ma";
    showFunding?: boolean;
    timeScaleRef?: React.RefObject<ChartTimeScaleRef | null>;
    onRangeChange?: (from: number, to: number) => void;
};

const MA_COLORS = { ma50: "#f59e0b", ma200: "#3b82f6", ma500: "#a855f7" };

function buildFundingHistogram(rows: FundingRow[]) {
    return rows.map((r) => {
        const v = parseFloat(r.fundingRate) * 100;
        return { time: (new Date(r.time).getTime() / 1000) as Time, value: v, color: v >= 0 ? "#10b981" : "#ef4444" };
    });
}

function buildFundingMA(rows: FundingRow[], period = 24) {
    const result: { time: Time; value: number; color: string }[] = [];
    for (let i = period - 1; i < rows.length; i++) {
        const avg = rows.slice(i - period + 1, i + 1).reduce((s, r) => s + parseFloat(r.fundingRate), 0) / period;
        const v = avg * 100;
        result.push({ time: (new Date(rows[i].time).getTime() / 1000) as Time, value: v, color: v >= 0 ? "#10b981" : "#ef4444" });
    }
    return result;
}

export default function CandleChart({ candles, isDark, maData, maVisibility, fundingData, fundingMode = "hourly", showFunding = false, timeScaleRef, onRangeChange }: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const chartRef = useRef<IChartApi | null>(null);
    const candleSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
    const ma50Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const ma200Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const ma500Ref = useRef<ISeriesApi<"Line"> | null>(null);
    const fundingHistRef = useRef<ISeriesApi<"Histogram"> | null>(null);
    const fundingMARef = useRef<ISeriesApi<"Histogram"> | null>(null);

    // Keep latest data in refs so chart recreation can repopulate immediately
    const candlesRef = useRef(candles);
    const maDataRef = useRef(maData);
    const maVisibilityRef = useRef(maVisibility);
    const fundingDataRef = useRef(fundingData);
    const fundingModeRef = useRef(fundingMode);
    const showFundingRef = useRef(showFunding);
    useEffect(() => { candlesRef.current = candles; }, [candles]);
    useEffect(() => { maDataRef.current = maData; }, [maData]);
    useEffect(() => { maVisibilityRef.current = maVisibility; }, [maVisibility]);
    useEffect(() => { fundingDataRef.current = fundingData; }, [fundingData]);
    useEffect(() => { fundingModeRef.current = fundingMode; }, [fundingMode]);
    useEffect(() => { showFundingRef.current = showFunding; }, [showFunding]);

    // Create / recreate chart on theme change
    useEffect(() => {
        if (!containerRef.current) return;

        const bg = isDark ? "#1c1c1c" : "#ffffff";
        const text = isDark ? "#9ca3af" : "#64748b";
        const border = isDark ? "#374151" : "#e2e8f0";
        const hasFunding = showFundingRef.current && (fundingDataRef.current?.length ?? 0) > 0;

        const chart = createChart(containerRef.current, {
            layout: { background: { type: ColorType.Solid, color: bg }, textColor: text },
            grid: { vertLines: { visible: false }, horzLines: { visible: false } },
            crosshair: { mode: CrosshairMode.Normal },
            rightPriceScale: { borderColor: border },
            timeScale: { borderColor: border, timeVisible: true, secondsVisible: false },
            width: containerRef.current.clientWidth,
            height: hasFunding ? 580 : 420,
        });
        chartRef.current = chart;

        // — Pane 0: candles + MAs —
        candleSeriesRef.current = chart.addSeries(CandlestickSeries, {
            upColor: "#10b981", downColor: "#ef4444",
            borderUpColor: "#10b981", borderDownColor: "#ef4444",
            wickUpColor: "#10b981", wickDownColor: "#ef4444",
        });

        ma50Ref.current = chart.addSeries(LineSeries, { color: MA_COLORS.ma50, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, visible: false });
        ma200Ref.current = chart.addSeries(LineSeries, { color: MA_COLORS.ma200, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, visible: false });
        ma500Ref.current = chart.addSeries(LineSeries, { color: MA_COLORS.ma500, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, visible: false });

        // Populate candles
        candleSeriesRef.current.setData(candlesRef.current.map((c) => ({
            time: (c.t / 1000) as Time,
            open: parseFloat(c.o), high: parseFloat(c.h),
            low: parseFloat(c.l), close: parseFloat(c.c),
        })));

        // Populate MAs
        const toLine = (key: "ma50" | "ma200" | "ma500"): LineData[] =>
            (maDataRef.current ?? [])
                .filter((p) => p[key] !== null)
                .map((p) => ({ time: (new Date(p.date).getTime() / 1000) as Time, value: parseFloat(p[key]!) }));
        ma50Ref.current.setData(toLine("ma50"));
        ma200Ref.current.setData(toLine("ma200"));
        ma500Ref.current.setData(toLine("ma500"));

        const vis = maVisibilityRef.current;
        if (vis) {
            ma50Ref.current.applyOptions({ visible: vis.ma50 });
            ma200Ref.current.applyOptions({ visible: vis.ma200 });
            ma500Ref.current.applyOptions({ visible: vis.ma500 });
        }

        // — Pane 1: funding —
        if (hasFunding) {
            chart.addPane();
            const fmtFunding = (v: number) => `${v.toFixed(4)}%`;
            const fundingSeriesOpts = {
                priceLineVisible: false,
                lastValueVisible: true,
                priceFormat: { type: "custom" as const, formatter: fmtFunding, minMove: 0.0001 },
            };

            fundingHistRef.current = chart.addSeries(HistogramSeries, {
                ...fundingSeriesOpts,
                visible: fundingModeRef.current === "hourly",
            }, 1);
            fundingHistRef.current.setData(buildFundingHistogram(fundingDataRef.current!));

            fundingMARef.current = chart.addSeries(HistogramSeries, {
                ...fundingSeriesOpts,
                visible: fundingModeRef.current === "24ma",
            }, 1);
            fundingMARef.current.setData(buildFundingMA(fundingDataRef.current!));
        }

        chart.timeScale().fitContent();

        if (timeScaleRef) {
            timeScaleRef.current = {
                setVisibleRange: (from: number, to: number) => {
                    chart.timeScale().setVisibleRange({ from: from as Time, to: to as Time });
                },
                subscribe: (cb: (from: number, to: number) => void) => {
                    const handler = () => {
                        const range = chart.timeScale().getVisibleRange();
                        if (range) cb(range.from as number, range.to as number);
                    };
                    chart.timeScale().subscribeVisibleTimeRangeChange(handler);
                    return () => chart.timeScale().unsubscribeVisibleTimeRangeChange(handler);
                },
            };
        }

        if (onRangeChange) {
            const handler = () => {
                const range = chart.timeScale().getVisibleRange();
                if (range) onRangeChange(range.from as number, range.to as number);
            };
            chart.timeScale().subscribeVisibleTimeRangeChange(handler);
        }

        const ro = new ResizeObserver(() => {
            if (containerRef.current && chartRef.current)
                chartRef.current.applyOptions({ width: containerRef.current.clientWidth });
        });
        ro.observe(containerRef.current);

        return () => { ro.disconnect(); chart.remove(); };
        // Rebuild when theme changes, or when funding pane is toggled on/off
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isDark, showFunding]);

    // Update candles
    useEffect(() => {
        if (!candleSeriesRef.current || !chartRef.current) return;
        candleSeriesRef.current.setData(candles.map((c) => ({
            time: (c.t / 1000) as Time,
            open: parseFloat(c.o), high: parseFloat(c.h),
            low: parseFloat(c.l), close: parseFloat(c.c),
        })));
        chartRef.current.timeScale().fitContent();
    }, [candles]);

    // Update MAs
    useEffect(() => {
        if (!ma50Ref.current || !ma200Ref.current || !ma500Ref.current || !chartRef.current) return;
        const toLine = (key: "ma50" | "ma200" | "ma500"): LineData[] =>
            (maData ?? [])
                .filter((p) => p[key] !== null)
                .map((p) => ({ time: (new Date(p.date).getTime() / 1000) as Time, value: parseFloat(p[key]!) }));
        ma50Ref.current.setData(toLine("ma50"));
        ma200Ref.current.setData(toLine("ma200"));
        ma500Ref.current.setData(toLine("ma500"));
        chartRef.current.timeScale().fitContent();
    }, [maData]);

    // Toggle MA visibility
    useEffect(() => {
        if (!maVisibility) return;
        ma50Ref.current?.applyOptions({ visible: maVisibility.ma50 });
        ma200Ref.current?.applyOptions({ visible: maVisibility.ma200 });
        ma500Ref.current?.applyOptions({ visible: maVisibility.ma500 });
    }, [maVisibility]);

    // Update funding data — if series exist update in place, otherwise the showFunding toggle will rebuild
    useEffect(() => {
        if (!fundingData?.length) return;
        if (fundingHistRef.current) {
            fundingHistRef.current.setData(buildFundingHistogram(fundingData));
        }
        if (fundingMARef.current) {
            fundingMARef.current.setData(buildFundingMA(fundingData));
        }
    }, [fundingData]);

    // Toggle funding mode
    useEffect(() => {
        fundingHistRef.current?.applyOptions({ visible: fundingMode === "hourly" });
        fundingMARef.current?.applyOptions({ visible: fundingMode === "24ma" });
    }, [fundingMode]);

    return <div ref={containerRef} className="w-full" />;
}
