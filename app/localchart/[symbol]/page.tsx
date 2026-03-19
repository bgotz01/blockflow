"use client";

import { useRef, useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import LocalChart from "../../components/LocalChart";
import DivergenceChart from "../../components/DivergenceChart";
import TrendPercentile from "../../components/TrendPercentile";
import MetricsPanel from "../../components/MetricsPanel";
import VolatilityChart from "../../components/VolatilityChart";
import ZScoreChart from "../../components/ZScoreChart";
import SlopeChart from "../../components/SlopeChart";
import CorrelationChart from "../../components/CorrelationChart";
import RatioChart from "../../components/RatioChart";
import { useTheme } from "../../providers";

type View = "price" | "divergence" | "trend" | "volatility" | "zscore" | "slope" | "correlation" | "ratio" | "all";
const VIEWS: { id: View; label: string }[] = [
    { id: "all", label: "All" },
    { id: "price", label: "Price" },
    { id: "divergence", label: "Divergence" },
    { id: "trend", label: "Trend Percentile" },
    { id: "volatility", label: "Volatility" },
    { id: "zscore", label: "Z-Score" },
    { id: "slope", label: "Slope" },
    { id: "correlation", label: "Correlation" },
    { id: "ratio", label: "Ratio" },
];

export default function LocalChartPage() {
    const params = useParams<{ symbol: string }>();
    const router = useRouter();
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const pressureTimeScaleRef = useRef<{ setVisibleRange: (from: number, to: number) => void } | null>(null);

    const [symbol, setSymbol] = useState(params.symbol.toUpperCase());
    const [assets, setAssets] = useState<string[]>([]);
    const [view, setView] = useState<View>("all");
    const [quoteSymbol, setQuoteSymbol] = useState("BTC");

    useEffect(() => {
        fetch("/api/db/assets").then((r) => r.json()).then(setAssets).catch(() => { });
    }, []);

    function handleSymbolChange(e: React.ChangeEvent<HTMLSelectElement>) {
        const val = e.target.value;
        setSymbol(val);
        router.replace(`/localchart/${val}`);
    }

    const show = (v: View) => view === "all" || view === v;

    return (
        <div className="p-8">
            {/* Header row: back + ticker input + view toggles */}
            <div className="flex items-center gap-4 mb-6 flex-wrap gap-y-3">
                <button
                    onClick={() => router.push("/")}
                    className="flex items-center gap-1.5 text-sm text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white transition-colors"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6" />
                    </svg>
                    Back
                </button>

                {/* Ticker dropdown */}
                <select
                    value={symbol}
                    onChange={handleSymbolChange}
                    className="px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-transparent text-sm font-medium text-black dark:text-white focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-zinc-500 cursor-pointer"
                >
                    {assets.length === 0 && (
                        <option value={symbol}>{symbol}</option>
                    )}
                    {assets.map((a) => (
                        <option key={a} value={a}>{a}</option>
                    ))}
                </select>

                {/* Quote symbol dropdown — only in ratio view */}
                {view === "ratio" && (
                    <>
                        <span className="text-sm text-zinc-400 dark:text-zinc-500">/</span>
                        <select
                            value={quoteSymbol}
                            onChange={(e) => setQuoteSymbol(e.target.value)}
                            className="px-3 py-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-transparent text-sm font-medium text-black dark:text-white focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-zinc-500 cursor-pointer"
                        >
                            {assets.map((a) => <option key={a} value={a}>{a}</option>)}
                        </select>
                        <button
                            onClick={() => {
                                const prev = symbol;
                                setQuoteSymbol(prev);
                                setSymbol(quoteSymbol);
                                router.replace(`/localchart/${quoteSymbol}`);
                            }}
                            className="p-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white transition-colors"
                            title="Flip"
                        >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M7 16V4m0 0L3 8m4-4l4 4" />
                                <path d="M17 8v12m0 0l4-4m-4 4l-4-4" />
                            </svg>
                        </button>
                    </>
                )}

                {/* View toggles */}
                <div className="ml-auto flex items-center gap-1 border border-zinc-200 dark:border-zinc-700 rounded-md p-0.5">
                    {VIEWS.map((v) => (
                        <button
                            key={v.id}
                            onClick={() => setView(v.id)}
                            className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${view === v.id
                                ? "bg-black text-white dark:bg-white dark:text-black"
                                : "text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"
                                }`}
                        >
                            {v.label}
                        </button>
                    ))}
                </div>
            </div>

            <MetricsPanel symbol={symbol} />

            {show("price") && (
                <LocalChart
                    symbol={symbol}
                    externalTimeScaleRef={pressureTimeScaleRef}
                />
            )}


            {show("divergence") && (
                <DivergenceChart
                    symbol={symbol}
                    isDark={isDark}
                    timeScaleRef={pressureTimeScaleRef}
                />
            )}

            {show("trend") && (
                <TrendPercentile
                    symbol={symbol}
                    isDark={isDark}
                />
            )}

            {show("volatility") && (
                <VolatilityChart
                    symbol={symbol}
                    isDark={isDark}
                    timeScaleRef={pressureTimeScaleRef}
                />
            )}

            {show("zscore") && (
                <ZScoreChart
                    symbol={symbol}
                    isDark={isDark}
                    timeScaleRef={pressureTimeScaleRef}
                />
            )}

            {show("slope") && (
                <SlopeChart
                    symbol={symbol}
                    isDark={isDark}
                    timeScaleRef={pressureTimeScaleRef}
                />
            )}

            {show("correlation") && (
                <CorrelationChart
                    asset={symbol}
                    macro="NDX"
                    isDark={isDark}
                />
            )}

            {view === "ratio" && (
                <RatioChart baseSymbol={symbol} quoteSymbol={quoteSymbol} />
            )}


        </div>
    );
}
