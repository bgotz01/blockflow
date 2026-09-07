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
import MADivergenceChart from "../../components/MADivergenceChart";
import { useTheme } from "../../providers";

type View = "price" | "divergence" | "madivergence" | "trend" | "volatility" | "zscore" | "slope" | "correlation" | "all";
const VIEWS: { id: View; label: string }[] = [
    { id: "all", label: "All" },
    { id: "price", label: "Price" },
    { id: "divergence", label: "Divergence" },
    { id: "madivergence", label: "MA Divergence" },
    { id: "trend", label: "Trend Percentile" },
    { id: "volatility", label: "Volatility" },
    { id: "zscore", label: "Z-Score" },
    { id: "slope", label: "Slope" },
    { id: "correlation", label: "Correlation" },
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
    const [latestCandle, setLatestCandle] = useState<string | null>(null);

    useEffect(() => {
        fetch("/api/db/assets").then((r) => r.json()).then(setAssets).catch(() => { });
    }, []);

    useEffect(() => {
        fetch(`/api/db/candles-daily/${symbol}`)
            .then(r => r.json())
            .then(data => {
                if (Array.isArray(data) && data.length > 0) {
                    const latest = data[data.length - 1];
                    setLatestCandle(
                        new Date(latest.openTime).toLocaleDateString("en-US", {
                            month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
                        })
                    );
                }
            })
            .catch(() => { });
    }, [symbol]);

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
                    className="flex items-center gap-1.5 text-sm text-[var(--fg-dim)] hover:text-[var(--fg)] transition-colors"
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
                    className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-transparent text-sm font-medium text-[var(--fg)] focus:outline-none focus:ring-1 focus:ring-[var(--gold)] cursor-pointer"
                >
                    {assets.length === 0 && (
                        <option value={symbol}>{symbol}</option>
                    )}
                    {assets.map((a) => (
                        <option key={a} value={a}>{a}</option>
                    ))}
                </select>

                {/* View toggles */}
                <div className="ml-auto segmented">
                    {VIEWS.map((v) => (
                        <button
                            key={v.id}
                            onClick={() => setView(v.id)}
                            className={`segmented-item ${view === v.id
                                ? "is-on"
                                : "text-[var(--fg-dim)] hover:text-[var(--fg)]"
                                }`}
                        >
                            {v.label}
                        </button>
                    ))}
                    <button
                        onClick={() => router.push("/localchart/ratio")}
                        className="segmented-item text-[var(--fg-dim)] hover:text-[var(--fg)]"
                    >
                        Ratio ↗
                    </button>
                </div>
            </div>

            {latestCandle && (
                <p className="text-[0.65rem] data-mono text-[var(--fg-dim)] mb-4">
                    candle data: {latestCandle}
                </p>
            )}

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

            {show("madivergence") && (
                <MADivergenceChart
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


        </div>
    );
}
