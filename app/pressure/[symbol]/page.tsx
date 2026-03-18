"use client";

import { useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import DivergenceChart from "../../components/DivergenceChart";
import { useTheme } from "../../providers";

const RANGES = [
    { label: "1W", days: 7 },
    { label: "1M", days: 30 },
    { label: "3M", days: 90 },
    { label: "6M", days: 180 },
    { label: "1Y", days: 365 },
    { label: "2Y", days: 730 },
    { label: "5Y", days: 1825 },
    { label: "All", days: null },
];

export default function PressurePage() {
    const { symbol } = useParams<{ symbol: string }>();
    const router = useRouter();
    const { theme } = useTheme();
    const [activeRange, setActiveRange] = useState("All");
    const timeScaleRef = useRef<{ setVisibleRange: (from: number, to: number) => void } | null>(null);

    const handleRange = (r: typeof RANGES[number]) => {
        setActiveRange(r.label);
        const to = Date.now() / 1000;
        const from = r.days ? to - r.days * 86400 : 0;
        timeScaleRef.current?.setVisibleRange(from, to);
    };

    return (
        <div className="p-8">
            <div className="flex items-center gap-4 mb-6">
                <button
                    onClick={() => router.push(`/localchart/${symbol.toUpperCase()}`)}
                    className="flex items-center gap-1.5 text-sm text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white transition-colors"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6" />
                    </svg>
                    {symbol.toUpperCase()} Chart
                </button>
                <h1 className="text-xl font-semibold text-black dark:text-white tracking-tight">
                    {symbol.toUpperCase()} — Trend Pressure
                </h1>
            </div>

            {/* Range selector */}
            <div className="flex items-center gap-1 mb-2 flex-wrap">
                {RANGES.map((r) => (
                    <button key={r.label} onClick={() => handleRange(r)}
                        className={`px-3 py-1 rounded text-xs font-medium transition-colors
                            ${activeRange === r.label
                                ? "bg-black text-white dark:bg-white dark:text-black"
                                : "text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"
                            }`}
                    >
                        {r.label}
                    </button>
                ))}
            </div>

            <DivergenceChart
                symbol={symbol}
                isDark={theme === "dark"}
                timeScaleRef={timeScaleRef}
                height={420}
            />
        </div>
    );
}
