"use client";

import { useEffect, useState, useCallback } from "react";
import type { MAPoint } from "./CandleChart";

type Period = "50" | "200" | "500";

const PERIODS: Period[] = ["50", "200", "500"];

type MetricConfig = {
    label: string;
    pctKey: (p: Period) => keyof MAPoint;
    color: (val: number) => string;
};

function heatColor(val: number): string {
    // 0 = cold blue, 50 = neutral, 100 = hot red
    if (val <= 50) {
        const t = val / 50;
        // blue -> neutral gray
        const r = Math.round(96 + (161 - 96) * t);
        const g = Math.round(165 + (161 - 165) * t);
        const b = Math.round(250 + (170 - 250) * t);
        return `rgb(${r},${g},${b})`;
    } else {
        const t = (val - 50) / 50;
        // neutral gray -> red/orange
        const r = Math.round(161 + (239 - 161) * t);
        const g = Math.round(161 + (68 - 161) * t);
        const b = Math.round(170 + (68 - 170) * t);
        return `rgb(${r},${g},${b})`;
    }
}

const METRICS: MetricConfig[] = [
    {
        label: "Divergence",
        pctKey: (p) => `pctDiv${p}` as keyof MAPoint,
        color: heatColor,
    },
    {
        label: "Slope",
        pctKey: (p) => `pctSlope${p}` as keyof MAPoint,
        color: heatColor,
    },
    {
        label: "Streak",
        pctKey: (p) => `pctStreak${p}` as keyof MAPoint,
        color: heatColor,
    },
    {
        label: "Volatility",
        pctKey: (p) => `pctVol${p}` as keyof MAPoint,
        color: heatColor,
    },
    {
        label: "Z-Score",
        pctKey: (p) => `pctZScore${p}` as keyof MAPoint,
        color: heatColor,
    },
];

function getTrendScore(point: MAPoint, period: Period): number | null {
    const keys: (keyof MAPoint)[] = [
        `pctDiv${period}` as keyof MAPoint,
        `pctSlope${period}` as keyof MAPoint,
        `pctStreak${period}` as keyof MAPoint,
    ];
    const vals = keys.map((k) => point[k]).filter((v): v is string => v !== null).map(Number);
    if (vals.length === 0) return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
}

type Props = {
    symbol: string;
};

export default function MetricsPanel({ symbol }: Props) {
    const [maData, setMaData] = useState<MAPoint[]>([]);
    const [period, setPeriod] = useState<Period>("200");

    const fetchMAs = useCallback(async () => {
        try {
            const res = await fetch(`/api/db/mas/${symbol.toUpperCase()}`);
            if (!res.ok) return;
            setMaData(await res.json());
        } catch { /* noop */ }
    }, [symbol]);

    useEffect(() => { fetchMAs(); }, [fetchMAs]);

    if (maData.length === 0) return null;

    const latest = maData[maData.length - 1];

    const trendScore = getTrendScore(latest, period);

    return (
        <div className="mb-6 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 overflow-hidden">
            <div className="flex items-center divide-x divide-zinc-100 dark:divide-zinc-800">
                {/* Individual metrics */}
                {METRICS.map((m) => {
                    const raw = latest[m.pctKey(period)];
                    const val = raw !== null ? parseFloat(raw as string) : null;
                    return (
                        <div key={m.label} className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 min-w-0">
                            <span className="text-[10px] text-zinc-400 dark:text-zinc-500 truncate">{m.label}</span>
                            {val !== null ? (
                                <span className="text-xs font-semibold tabular-nums" style={{ color: m.color(val) }}>
                                    {Math.round(val)}%
                                </span>
                            ) : (
                                <span className="text-xs font-semibold text-zinc-300 dark:text-zinc-600">—</span>
                            )}
                        </div>
                    );
                })}

                {/* Trend Score */}
                <div className="flex items-center justify-center gap-1.5 px-2 py-1.5 shrink-0 bg-zinc-50 dark:bg-zinc-800/50">
                    <span className="text-[10px] text-zinc-400 dark:text-zinc-500">Trend Score</span>
                    {trendScore !== null ? (
                        <span className="text-xs font-semibold tabular-nums" style={{ color: heatColor(trendScore) }}>
                            {Math.round(trendScore)}%
                        </span>
                    ) : (
                        <span className="text-xs font-semibold text-zinc-300 dark:text-zinc-600">—</span>
                    )}
                </div>

                {/* Period toggle */}
                <div className="flex items-center gap-0.5 px-2 py-1.5 shrink-0">
                    {PERIODS.map((p) => (
                        <button
                            key={p}
                            onClick={() => setPeriod(p)}
                            className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${period === p
                                ? "bg-black text-white dark:bg-white dark:text-black"
                                : "text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white"
                                }`}
                        >
                            {p}D
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
