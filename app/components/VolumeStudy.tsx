"use client";

import { useEffect, useState } from "react";

type Candle = {
    openTime: string;
    volume: number;
};

type VolumeRow = {
    asset: string;
    vol1d: number;
    vol5d: number;
    vol50d: number;
    ratio1d: number;  // 1D / 50D
    ratio5d: number;  // 5D avg / 50D avg
};

type SortKey = "asset" | "ratio1d" | "ratio5d" | "vol1d" | "vol5d" | "vol50d";

function ratioColor(ratio: number): string {
    // < 0.5 cold blue, 1.0 neutral, > 2.0 hot
    if (ratio <= 1) {
        const t = Math.max(0, ratio) / 1;
        const r = Math.round(96 + (161 - 96) * t);
        const g = Math.round(165 + (161 - 165) * t);
        const b = Math.round(250 + (170 - 250) * t);
        return `rgb(${r},${g},${b})`;
    } else {
        const t = Math.min(1, (ratio - 1) / 1.5);
        const r = Math.round(161 + (239 - 161) * t);
        const g = Math.round(161 + (68 - 161) * t);
        const b = Math.round(170 + (68 - 170) * t);
        return `rgb(${r},${g},${b})`;
    }
}

function fmtVol(v: number): string {
    if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2)}B`;
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
    if (v >= 1_000) return `${(v / 1_000).toFixed(0)}K`;
    return v.toFixed(0);
}

function fmtRatio(r: number): string {
    return `${r.toFixed(2)}×`;
}

function ChevronIcon({ dir }: { dir: "up" | "down" | "none" }) {
    if (dir === "none") return <span className="w-2 h-2 inline-block" />;
    return (
        <svg
            width="8" height="8" viewBox="0 0 24 24"
            fill="none" stroke="currentColor" strokeWidth="3"
            strokeLinecap="round" strokeLinejoin="round"
            className="inline-block ml-0.5"
        >
            {dir === "up"
                ? <polyline points="18 15 12 9 6 15" />
                : <polyline points="6 9 12 15 18 9" />}
        </svg>
    );
}

export default function VolumeStudy() {
    const [rows, setRows] = useState<VolumeRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [sortKey, setSortKey] = useState<SortKey>("ratio1d");
    const [sortAsc, setSortAsc] = useState(false);

    useEffect(() => {
        let cancelled = false;

        async function load() {
            setLoading(true);
            setError(null);
            try {
                // Get crypto asset list
                const assetsRes = await fetch("/api/db/assets?grouped=true");
                const { crypto } = await assetsRes.json() as { crypto: string[]; macro: string[] };

                // Fetch daily candles for all assets in parallel
                const results = await Promise.allSettled(
                    crypto.map(async (asset) => {
                        const res = await fetch(`/api/db/candles-daily/${asset}`);
                        if (!res.ok) throw new Error(`${asset}: ${res.status}`);
                        const raw = await res.json();
                        // Prisma returns Decimal fields as strings — coerce to number
                        const candles: Candle[] = (raw as Array<{ openTime: string; volume: unknown }>).map((c) => ({
                            openTime: c.openTime,
                            volume: Number(c.volume),
                        }));
                        return { asset, candles };
                    })
                );

                if (cancelled) return;

                const computed: VolumeRow[] = [];
                for (const result of results) {
                    if (result.status !== "fulfilled") continue;
                    const { asset, candles } = result.value;
                    if (candles.length < 10) continue; // not enough data

                    // Work from the end of the series
                    const recent = candles.slice(-50);
                    if (recent.length < 6) continue;

                    const vol1d = recent[recent.length - 1].volume;
                    const last5 = recent.slice(-5);
                    const vol5d = last5.reduce((s, c) => s + c.volume, 0) / last5.length;
                    const vol50d = recent.reduce((s, c) => s + c.volume, 0) / recent.length;

                    if (vol50d === 0) continue;

                    computed.push({
                        asset,
                        vol1d,
                        vol5d,
                        vol50d,
                        ratio1d: vol1d / vol50d,
                        ratio5d: vol5d / vol50d,
                    });
                }

                if (!cancelled) {
                    setRows(computed);
                    setLoading(false);
                }
            } catch (e) {
                if (!cancelled) {
                    setError(String(e));
                    setLoading(false);
                }
            }
        }

        load();
        return () => { cancelled = true; };
    }, []);

    function toggleSort(key: SortKey) {
        if (sortKey === key) {
            setSortAsc((v) => !v);
        } else {
            setSortKey(key);
            // default: ratios sort desc (high first), asset sorts asc
            setSortAsc(key === "asset");
        }
    }

    const sorted = [...rows].sort((a, b) => {
        const va = a[sortKey];
        const vb = b[sortKey];
        if (typeof va === "string" && typeof vb === "string") {
            return sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
        }
        return sortAsc
            ? (va as number) - (vb as number)
            : (vb as number) - (va as number);
    });

    const cols: { key: SortKey; label: string; align: "left" | "right" }[] = [
        { key: "asset", label: "Asset", align: "left" },
        { key: "vol1d", label: "1D Vol", align: "right" },
        { key: "vol5d", label: "5D Avg", align: "right" },
        { key: "vol50d", label: "50D Avg", align: "right" },
        { key: "ratio1d", label: "1D / 50D", align: "right" },
        { key: "ratio5d", label: "5D / 50D", align: "right" },
    ];

    return (
        <div className="panel overflow-hidden">
            {/* Header */}
            <div className="flex items-center gap-4 px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-subtle)]">
                <div className="flex flex-col leading-tight">
                    <span className="text-xs font-medium text-[var(--fg)]">Volume Ratios</span>
                    <span className="text-[0.65rem] text-[var(--fg-dim)] data-mono mt-0.5">
                        1D and 5D average volume relative to 50D average
                    </span>
                </div>
                {loading && (
                    <span className="ml-auto text-[0.65rem] text-[var(--fg-dim)] data-mono">
                        Loading…
                    </span>
                )}
                {!loading && !error && (
                    <span className="ml-auto text-[0.65rem] text-[var(--fg-dim)] data-mono">
                        {rows.length} assets
                    </span>
                )}
            </div>

            {error && (
                <div className="px-4 py-3 text-xs text-[var(--down)] data-mono">{error}</div>
            )}

            {!error && (
                <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-[var(--border)]">
                                {cols.map((col) => {
                                    const active = sortKey === col.key;
                                    const dir = active ? (sortAsc ? "up" : "down") : "none";
                                    return (
                                        <th
                                            key={col.key}
                                            onClick={() => toggleSort(col.key)}
                                            className={`px-4 py-2.5 font-medium tracking-[0.12em] uppercase cursor-pointer select-none transition-colors
                                                ${col.align === "right" ? "text-right" : "text-left"}
                                                ${active ? "text-[var(--gold)]" : "text-[var(--fg-dim)] hover:text-[var(--fg)]"}`}
                                            style={{ fontFamily: "var(--font-display)", fontSize: "0.6rem" }}
                                        >
                                            {col.label}
                                            <ChevronIcon dir={dir} />
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>
                        <tbody>
                            {loading
                                ? Array.from({ length: 8 }).map((_, i) => (
                                    <tr key={i} className="border-b border-[var(--border-dim)]">
                                        {cols.map((c) => (
                                            <td key={c.key} className="px-4 py-2">
                                                <div className="h-3 rounded bg-[var(--bg-raised)] animate-pulse" style={{ width: c.key === "asset" ? "3rem" : "4rem", marginLeft: c.align === "right" ? "auto" : undefined }} />
                                            </td>
                                        ))}
                                    </tr>
                                ))
                                : sorted.map((row) => (
                                    <tr key={row.asset} className="border-b border-[var(--border-dim)] hover:bg-[var(--bg-raised)]">
                                        <td className="px-4 py-2 data-mono text-[var(--fg)] font-medium">{row.asset}</td>
                                        <td className="px-4 py-2 data-mono text-right text-[var(--fg-dim)]">{fmtVol(row.vol1d)}</td>
                                        <td className="px-4 py-2 data-mono text-right text-[var(--fg-dim)]">{fmtVol(row.vol5d)}</td>
                                        <td className="px-4 py-2 data-mono text-right text-[var(--fg-dim)]">{fmtVol(row.vol50d)}</td>
                                        <td className="px-4 py-2 data-mono text-right font-medium" style={{ color: ratioColor(row.ratio1d) }}>
                                            {fmtRatio(row.ratio1d)}
                                        </td>
                                        <td className="px-4 py-2 data-mono text-right font-medium" style={{ color: ratioColor(row.ratio5d) }}>
                                            {fmtRatio(row.ratio5d)}
                                        </td>
                                    </tr>
                                ))
                            }
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
