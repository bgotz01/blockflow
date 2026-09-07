"use client";

import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import DivergenceChart from "../../components/DivergenceChart";
import { useTheme } from "../../providers";
import PageHeader from "../../components/PageHeader";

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
            <PageHeader
                back={{ href: `/localchart/${symbol.toUpperCase()}`, label: `${symbol.toUpperCase()} Chart` }}
                eyebrow="Trend Pressure"
                title={symbol.toUpperCase()}
            />

            {/* Range selector */}
            <div className="segmented mb-2 flex-wrap">
                {RANGES.map((r) => (
                    <button key={r.label} onClick={() => handleRange(r)}
                        className={`segmented-item
                            ${activeRange === r.label
                                ? "is-on"
                                : "text-[var(--fg-dim)] hover:text-[var(--fg)]"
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
