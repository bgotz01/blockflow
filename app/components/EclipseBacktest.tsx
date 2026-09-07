"use client";

import React, { useState, useEffect, useMemo } from "react";

// ─── Eclipse data (NASA ephemeris, 2010–2026) ─────────────────────────────────
// Solar: Total (T), Annular (A), Hybrid (H), Partial (P)
// Lunar: Total (T), Partial (P), Penumbral (N)

type EclipseType = "Solar Total" | "Solar Annular" | "Solar Hybrid" | "Solar Partial"
    | "Lunar Total" | "Lunar Partial" | "Lunar Penumbral";

type EclipseKind = "Solar" | "Lunar";

type EclipseEvent = {
    date: string;       // ISO YYYY-MM-DD
    type: EclipseType;
    kind: EclipseKind;
    note?: string;
};

const ECLIPSES: EclipseEvent[] = [
    // 2010
    { date: "2010-01-15", type: "Solar Annular", kind: "Solar", note: "Longest annular of millennium" },
    { date: "2010-06-26", type: "Lunar Partial", kind: "Lunar" },
    { date: "2010-07-11", type: "Solar Total", kind: "Solar" },
    { date: "2010-12-21", type: "Lunar Total", kind: "Lunar", note: "Winter solstice eclipse" },
    // 2011
    { date: "2011-01-04", type: "Solar Partial", kind: "Solar" },
    { date: "2011-06-01", type: "Solar Partial", kind: "Solar" },
    { date: "2011-06-15", type: "Lunar Total", kind: "Lunar" },
    { date: "2011-07-01", type: "Solar Partial", kind: "Solar" },
    { date: "2011-11-25", type: "Solar Partial", kind: "Solar" },
    { date: "2011-12-10", type: "Lunar Total", kind: "Lunar" },
    // 2012
    { date: "2012-05-20", type: "Solar Annular", kind: "Solar" },
    { date: "2012-06-04", type: "Lunar Partial", kind: "Lunar" },
    { date: "2012-11-13", type: "Solar Total", kind: "Solar" },
    { date: "2012-11-28", type: "Lunar Penumbral", kind: "Lunar" },
    // 2013
    { date: "2013-04-25", type: "Lunar Partial", kind: "Lunar" },
    { date: "2013-05-10", type: "Solar Annular", kind: "Solar" },
    { date: "2013-05-25", type: "Lunar Penumbral", kind: "Lunar" },
    { date: "2013-10-18", type: "Lunar Penumbral", kind: "Lunar" },
    { date: "2013-11-03", type: "Solar Hybrid", kind: "Solar" },
    // 2014
    { date: "2014-04-15", type: "Lunar Total", kind: "Lunar", note: "Blood Moon #1" },
    { date: "2014-04-29", type: "Solar Annular", kind: "Solar" },
    { date: "2014-10-08", type: "Lunar Total", kind: "Lunar", note: "Blood Moon #2" },
    { date: "2014-10-23", type: "Solar Partial", kind: "Solar" },
    // 2015
    { date: "2015-03-20", type: "Solar Total", kind: "Solar", note: "Spring equinox eclipse" },
    { date: "2015-04-04", type: "Lunar Total", kind: "Lunar", note: "Blood Moon #3 — shortest total of century" },
    { date: "2015-09-13", type: "Solar Partial", kind: "Solar" },
    { date: "2015-09-28", type: "Lunar Total", kind: "Lunar", note: "Blood Moon #4 — Supermoon" },
    // 2016
    { date: "2016-03-09", type: "Solar Total", kind: "Solar" },
    { date: "2016-03-23", type: "Lunar Penumbral", kind: "Lunar" },
    { date: "2016-09-01", type: "Solar Annular", kind: "Solar" },
    { date: "2016-09-16", type: "Lunar Penumbral", kind: "Lunar" },
    // 2017
    { date: "2017-02-11", type: "Lunar Penumbral", kind: "Lunar" },
    { date: "2017-02-26", type: "Solar Annular", kind: "Solar" },
    { date: "2017-08-07", type: "Lunar Partial", kind: "Lunar" },
    { date: "2017-08-21", type: "Solar Total", kind: "Solar", note: "Great American Eclipse" },
    // 2018
    { date: "2018-01-31", type: "Lunar Total", kind: "Lunar", note: "Super Blue Blood Moon" },
    { date: "2018-02-15", type: "Solar Partial", kind: "Solar" },
    { date: "2018-07-13", type: "Solar Partial", kind: "Solar" },
    { date: "2018-07-27", type: "Lunar Total", kind: "Lunar", note: "Longest total lunar of century" },
    { date: "2018-08-11", type: "Solar Partial", kind: "Solar" },
    // 2019
    { date: "2019-01-06", type: "Solar Partial", kind: "Solar" },
    { date: "2019-01-21", type: "Lunar Total", kind: "Lunar", note: "Super Blood Wolf Moon" },
    { date: "2019-07-02", type: "Solar Total", kind: "Solar" },
    { date: "2019-07-16", type: "Lunar Partial", kind: "Lunar" },
    { date: "2019-12-26", type: "Solar Annular", kind: "Solar" },
    // 2020
    { date: "2020-01-10", type: "Lunar Penumbral", kind: "Lunar" },
    { date: "2020-06-05", type: "Lunar Penumbral", kind: "Lunar" },
    { date: "2020-06-21", type: "Solar Annular", kind: "Solar", note: "Solstice eclipse" },
    { date: "2020-07-05", type: "Lunar Penumbral", kind: "Lunar" },
    { date: "2020-11-30", type: "Lunar Penumbral", kind: "Lunar" },
    { date: "2020-12-14", type: "Solar Total", kind: "Solar" },
    // 2021
    { date: "2021-05-26", type: "Lunar Total", kind: "Lunar", note: "Super Blood Moon" },
    { date: "2021-06-10", type: "Solar Annular", kind: "Solar" },
    { date: "2021-11-19", type: "Lunar Partial", kind: "Lunar", note: "Longest partial since 1440" },
    { date: "2021-12-04", type: "Solar Total", kind: "Solar" },
    // 2022
    { date: "2022-04-30", type: "Solar Partial", kind: "Solar" },
    { date: "2022-05-16", type: "Lunar Total", kind: "Lunar", note: "Blood Moon" },
    { date: "2022-10-25", type: "Solar Partial", kind: "Solar" },
    { date: "2022-11-08", type: "Lunar Total", kind: "Lunar", note: "Blood Moon — election day US" },
    // 2023
    { date: "2023-04-20", type: "Solar Hybrid", kind: "Solar" },
    { date: "2023-05-05", type: "Lunar Penumbral", kind: "Lunar" },
    { date: "2023-10-14", type: "Solar Annular", kind: "Solar", note: "Ring of Fire" },
    { date: "2023-10-28", type: "Lunar Partial", kind: "Lunar" },
    // 2024
    { date: "2024-03-25", type: "Lunar Penumbral", kind: "Lunar" },
    { date: "2024-04-08", type: "Solar Total", kind: "Solar", note: "Great North American Eclipse" },
    { date: "2024-09-18", type: "Lunar Partial", kind: "Lunar" },
    { date: "2024-10-02", type: "Solar Annular", kind: "Solar" },
    // 2025
    { date: "2025-03-14", type: "Lunar Total", kind: "Lunar" },
    { date: "2025-03-29", type: "Solar Partial", kind: "Solar" },
    { date: "2025-09-07", type: "Lunar Total", kind: "Lunar" },
    { date: "2025-09-21", type: "Solar Partial", kind: "Solar" },
    // 2026
    { date: "2026-02-17", type: "Solar Annular", kind: "Solar" },
    { date: "2026-03-03", type: "Lunar Total", kind: "Lunar" },
    { date: "2026-08-12", type: "Solar Total", kind: "Solar", note: "Greenland/Iceland/Spain" },
    { date: "2026-08-28", type: "Lunar Partial", kind: "Lunar" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

type DBCandle = { openTime: string; open: string; close: string };

function closestCandle(candles: DBCandle[], iso: string): DBCandle | null {
    const target = new Date(iso).getTime();
    let best: DBCandle | null = null, bestDiff = Infinity;
    for (const c of candles) {
        const diff = Math.abs(new Date(c.openTime).getTime() - target);
        if (diff < bestDiff) { bestDiff = diff; best = c; }
    }
    return best;
}

function candleAfterDays(candles: DBCandle[], iso: string, days: number): DBCandle | null {
    const target = new Date(iso).getTime() + days * 86_400_000;
    let best: DBCandle | null = null, bestDiff = Infinity;
    for (const c of candles) {
        const t = new Date(c.openTime).getTime();
        if (t < target - 3 * 86_400_000) continue;
        const diff = Math.abs(t - target);
        if (diff < bestDiff) { bestDiff = diff; best = c; }
    }
    return best;
}

type EnrichedEclipse = EclipseEvent & {
    price: number | null;
    ret1m: number | null;
    ret3m: number | null;
    ret6m: number | null;
};

type GroupStats = {
    label: string;
    count: number;
    avg1m: number; avg3m: number; avg6m: number;
    win1m: number; win3m: number; win6m: number;
    med3m: number;
    best3m: number; worst3m: number;
};

function median(arr: number[]): number {
    if (!arr.length) return 0;
    const s = [...arr].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function buildStats(events: EnrichedEclipse[], label: string): GroupStats {
    const valid = events.filter(e => e.ret3m !== null);
    const n = valid.length;
    if (!n) return { label, count: 0, avg1m: 0, avg3m: 0, avg6m: 0, win1m: 0, win3m: 0, win6m: 0, med3m: 0, best3m: 0, worst3m: 0 };
    const avg = (k: keyof EnrichedEclipse) => {
        const vals = valid.map(e => e[k] as number | null).filter((v): v is number => v !== null);
        return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    };
    const win = (k: keyof EnrichedEclipse) => {
        const vals = valid.map(e => e[k] as number | null).filter((v): v is number => v !== null);
        return vals.length ? (vals.filter(v => v > 0).length / vals.length) * 100 : 0;
    };
    const r3m = valid.map(e => e.ret3m as number);
    return {
        label, count: n,
        avg1m: avg("ret1m"), avg3m: avg("ret3m"), avg6m: avg("ret6m"),
        win1m: win("ret1m"), win3m: win("ret3m"), win6m: win("ret6m"),
        med3m: median(r3m),
        best3m: Math.max(...r3m), worst3m: Math.min(...r3m),
    };
}

function fmtPct(n: number | null): string {
    if (n === null) return "—";
    return `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
}
function fmtPrice(n: number | null): string {
    if (n === null) return "—";
    return n >= 1000 ? `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}` : `$${n.toFixed(2)}`;
}

// ─── Date range helpers ───────────────────────────────────────────────────────

type RangePreset = "1Y" | "2Y" | "5Y" | "2010s" | "2020s" | "All" | "Custom";

function isoToday() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function isoYearsAgo(n: number) {
    const d = new Date(); d.setFullYear(d.getFullYear() - n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const PILL = (active: boolean) =>
    `px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${active ? "border-[var(--border-strong)] text-[var(--fg)]"
        : "border-[var(--border)] text-[var(--fg-dim)]"
    }`;

const TYPE_EMOJI: Record<EclipseType, string> = {
    "Solar Total": "🌑",
    "Solar Annular": "💍",
    "Solar Hybrid": "🌘",
    "Solar Partial": "🌒",
    "Lunar Total": "🔴",
    "Lunar Partial": "🌔",
    "Lunar Penumbral": "⬜",
};

const TYPE_DESC: Record<EclipseType, string> = {
    "Solar Total":
        "The Moon fully covers the Sun. Totality can last up to ~7 min. Only visible along a narrow path. Considered the most dramatic eclipse type.",
    "Solar Annular":
        "The Moon is too far from Earth to fully cover the Sun, leaving a bright 'ring of fire' around the edges. No totality — the sky stays bright.",
    "Solar Hybrid":
        "A rare eclipse that shifts between total and annular along its path, depending on the curvature of Earth's surface.",
    "Solar Partial":
        "The Moon covers only part of the Sun's disk. Visible across a wide region but the sky does not noticeably darken.",
    "Lunar Total":
        "Earth's shadow fully covers the Moon, turning it deep red — the 'Blood Moon'. Visible from the entire night-side of Earth. Can last over an hour.",
    "Lunar Partial":
        "Only part of the Moon enters Earth's umbral shadow. The darkened portion is clearly visible to the naked eye.",
    "Lunar Penumbral":
        "The Moon passes through Earth's faint outer shadow (penumbra). The dimming is subtle and often barely noticeable without a telescope.",
};

const KIND_COLOR: Record<EclipseKind, { card: string; dot: string }> = {
    Solar: { card: "bg-[var(--gold-wash)] border-[var(--gold-dim)]", dot: "bg-[var(--gold)]" },
    Lunar: { card: "bg-[var(--blue-wash)] border-[var(--blue)]", dot: "bg-[var(--cyan)]" },
};

// ─── Component ────────────────────────────────────────────────────────────────

type ViewMode = "stats" | "events";
type KindFilter = "All" | "Solar" | "Lunar";

export default function EclipseBacktest() {
    const [candles, setCandles] = useState<DBCandle[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [view, setView] = useState<ViewMode>("stats");
    const [kindFilter, setKindFilter] = useState<KindFilter>("All");
    const [retWindow, setRetWindow] = useState<"1m" | "3m" | "6m">("3m");
    const [rangePreset, setRangePreset] = useState<RangePreset>("All");
    const [customFrom, setCustomFrom] = useState("2012-01-01");
    const [customTo, setCustomTo] = useState(isoToday());

    const { fromIso, toIso } = useMemo(() => {
        if (rangePreset === "Custom") return { fromIso: customFrom, toIso: customTo };
        if (rangePreset === "All") return { fromIso: "2010-01-01", toIso: isoToday() };
        if (rangePreset === "2010s") return { fromIso: "2010-01-01", toIso: "2019-12-31" };
        if (rangePreset === "2020s") return { fromIso: "2020-01-01", toIso: isoToday() };
        const n = rangePreset === "1Y" ? 1 : rangePreset === "2Y" ? 2 : 5;
        return { fromIso: isoYearsAgo(n), toIso: isoToday() };
    }, [rangePreset, customFrom, customTo]);

    useEffect(() => {
        (async () => {
            try {
                const res = await fetch("/api/db/candles-daily/BTC?since=2010-01-01");
                if (!res.ok) throw new Error("Failed to fetch BTC candles");
                setCandles(await res.json());
            } catch (e) { setError(String(e)); }
            finally { setLoading(false); }
        })();
    }, []);

    const allEnriched: EnrichedEclipse[] = useMemo(() => {
        if (!candles.length) return [];
        return ECLIPSES.map(ev => {
            const c0 = closestCandle(candles, ev.date);
            const c1m = candleAfterDays(candles, ev.date, 30);
            const c3m = candleAfterDays(candles, ev.date, 90);
            const c6m = candleAfterDays(candles, ev.date, 180);
            const price = c0 ? parseFloat(c0.close) : null;
            const ret = (c: DBCandle | null) =>
                price && c ? ((parseFloat(c.close) - price) / price) * 100 : null;
            return { ...ev, price, ret1m: ret(c1m), ret3m: ret(c3m), ret6m: ret(c6m) };
        });
    }, [candles]);

    const filtered = useMemo(() =>
        allEnriched.filter(e => e.date >= fromIso && e.date <= toIso),
        [allEnriched, fromIso, toIso]
    );

    const displayEvents = useMemo(() =>
        filtered
            .filter(e => kindFilter === "All" || e.kind === kindFilter)
            .slice().reverse(),
        [filtered, kindFilter]
    );

    // Stats groupings
    const statGroups = useMemo(() => {
        const solar = filtered.filter(e => e.kind === "Solar");
        const lunar = filtered.filter(e => e.kind === "Lunar");
        const sTotal = filtered.filter(e => e.type === "Solar Total");
        const sAnnul = filtered.filter(e => e.type === "Solar Annular");
        const sHybrid = filtered.filter(e => e.type === "Solar Hybrid");
        const sPart = filtered.filter(e => e.type === "Solar Partial");
        const lTotal = filtered.filter(e => e.type === "Lunar Total");
        const lPart = filtered.filter(e => e.type === "Lunar Partial");
        const lPen = filtered.filter(e => e.type === "Lunar Penumbral");
        return [
            buildStats(solar, "All Solar"),
            buildStats(sTotal, "🌑 Solar Total"),
            buildStats(sAnnul, "💍 Solar Annular"),
            buildStats(sHybrid, "🌘 Solar Hybrid"),
            buildStats(sPart, "🌒 Solar Partial"),
            buildStats(lunar, "All Lunar"),
            buildStats(lTotal, "🔴 Lunar Total"),
            buildStats(lPart, "🌔 Lunar Partial"),
            buildStats(lPen, "⬜ Lunar Penumbral"),
        ];
    }, [filtered]);

    const retKey = retWindow === "1m" ? "ret1m" : retWindow === "3m" ? "ret3m" : "ret6m";
    const avgKey = retWindow === "1m" ? "avg1m" : retWindow === "3m" ? "avg3m" : "avg6m";
    const winKey = retWindow === "1m" ? "win1m" : retWindow === "3m" ? "win3m" : "win6m";

    return (
        <div className="panel p-6 space-y-5">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                <div className="flex-1">
                    <h2 className="text-sm font-semibold text-[var(--fg)] tracking-wide uppercase">
                        Eclipse Backtest · BTC
                    </h2>
                    <p className="text-xs text-[var(--fg-dim)] mt-0.5">
                        {filtered.length} eclipses · {fromIso} → {toIso}
                    </p>
                    <p className="text-[10px] text-[var(--fg-dim)] mt-1 leading-relaxed max-w-xl">
                        Solar eclipses occur at New Moon; lunar eclipses at Full Moon.
                        Returns are measured from the eclipse date close price forward.
                        Total eclipses are the rarest and most dramatic — watch for elevated volatility windows.
                    </p>
                </div>
                <div className="flex flex-col gap-2 items-end shrink-0">
                    <div className="flex gap-1.5 flex-wrap justify-end">
                        {(["1m", "3m", "6m"] as const).map(w => (
                            <button key={w} onClick={() => setRetWindow(w)} className={PILL(retWindow === w)}>{w}</button>
                        ))}
                        <span className="w-px h-4 bg-[var(--bg-raised)] self-center" />
                        {(["stats", "events"] as const).map(v => (
                            <button key={v} onClick={() => setView(v)} className={`${PILL(view === v)} capitalize`}>{v}</button>
                        ))}
                    </div>
                    <div className="flex gap-1.5 flex-wrap justify-end">
                        {(["1Y", "2Y", "5Y", "2010s", "2020s", "All", "Custom"] as const).map(p => (
                            <button key={p} onClick={() => setRangePreset(p)} className={PILL(rangePreset === p)}>{p}</button>
                        ))}
                    </div>
                    {rangePreset === "Custom" && (
                        <div className="flex items-center gap-2 text-xs">
                            <input type="date" value={customFrom} min="2010-01-01" max={customTo}
                                onChange={e => setCustomFrom(e.target.value)}
                                className="rounded-md px-2 py-1 border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--fg)] focus:outline-none" />
                            <span className="text-[var(--fg-dim)]">→</span>
                            <input type="date" value={customTo} min={customFrom} max={isoToday()}
                                onChange={e => setCustomTo(e.target.value)}
                                className="rounded-md px-2 py-1 border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--fg)] focus:outline-none" />
                        </div>
                    )}
                </div>
            </div>

            {loading && <p className="text-xs text-[var(--fg-dim)] text-center py-8">Loading BTC data…</p>}
            {error && <p className="text-xs text-[var(--down)] text-center py-8">{error}</p>}
            {!loading && !error && view === "stats" && <StatsView groups={statGroups} avgKey={avgKey} winKey={winKey} retWindow={retWindow} filtered={filtered} />}
            {!loading && !error && view === "events" && (
                <EventsView events={displayEvents} kindFilter={kindFilter} setKindFilter={setKindFilter} retKey={retKey} retWindow={retWindow} />
            )}
        </div>
    );
}

// ─── StatsRow helper ──────────────────────────────────────────────────────────

function StatsRow({ g, isOpen, indent, onToggle }: {
    g: GroupStats;
    isOpen: boolean;
    indent: number;
    onToggle: () => void;
}) {
    const isParent = indent === 0;
    const indentPx = indent === 0 ? "1rem" : "2.5rem";
    return (
        <tr
            onClick={onToggle}
            className={`border-b border-[var(--border-dim)] cursor-pointer hover:bg-[var(--bg-subtle)] ${isParent ? "font-semibold bg-[var(--bg-subtle)]" : ""}`}>
            <td className="py-2.5 text-[var(--fg-muted)] whitespace-nowrap pr-4" style={{ paddingLeft: indentPx }}>
                <span className="flex items-center gap-2">
                    <span className="text-[var(--fg-dim)] text-[10px] w-3 shrink-0">
                        {isOpen ? "▼" : "▶"}
                    </span>
                    {(() => {
                        const typeKey = g.label.replace(/^[\p{Emoji}\s]+/u, "") as EclipseType;
                        const desc = TYPE_DESC[typeKey];
                        if (!desc) return <span>{g.label}</span>;
                        return (
                            <span className="group/statlabel relative cursor-default inline-block">
                                {g.label}
                                <span className="pointer-events-none absolute left-0 bottom-full mb-2 z-20 hidden group-hover/statlabel:block w-64">
                                    <span className="block panel px-3 py-2 text-[11px] text-[var(--fg-muted)] shadow-xl leading-relaxed whitespace-normal">
                                        <span className="font-semibold text-[var(--fg)] block mb-1">{typeKey}</span>
                                        {desc}
                                    </span>
                                </span>
                            </span>
                        );
                    })()}
                </span>
            </td>
            <td className="px-4 py-2.5 text-right text-[var(--fg-dim)]">{g.count}</td>
            {(["avg1m", "avg3m", "avg6m"] as const).map(k => (
                <td key={k} className={`px-4 py-2.5 text-right font-mono ${(g[k] ?? 0) >= 0 ? "text-[var(--up)]" : "text-[var(--down)]"}`}>
                    {fmtPct(g[k] ?? null)}
                </td>
            ))}
        </tr>
    );
}

// ─── Stats View ───────────────────────────────────────────────────────────────

function StatsView({ groups, avgKey, winKey, retWindow, filtered }: {
    groups: GroupStats[];
    avgKey: string;
    winKey: string;
    retWindow: string;
    filtered: EnrichedEclipse[];
}) {
    // Two-level expansion: top-level "All Solar"/"All Lunar" expand to show subtypes;
    // subtype rows expand to show individual events.
    const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
    const [expandedSubtype, setExpandedSubtype] = useState<string | null>(null);

    const toggleGroup = (label: string) =>
        setExpandedGroups(prev => {
            const next = new Set(prev);
            next.has(label) ? next.delete(label) : next.add(label);
            return next;
        });

    // Map from EclipseType label → events
    const eventsByType = useMemo(() => {
        const map: Partial<Record<string, EnrichedEclipse[]>> = {};
        for (const ev of filtered) {
            if (!map[ev.type]) map[ev.type] = [];
            map[ev.type]!.push(ev);
        }
        return map;
    }, [filtered]);

    // The subtype groups nested under each parent
    const solarSubgroups = groups.slice(1, 5); // Solar Total, Annular, Hybrid, Partial
    const lunarSubgroups = groups.slice(6, 9); // Lunar Total, Partial, Penumbral
    return (
        <div className="space-y-4">
            {/* Top-level Solar vs Lunar cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[groups[0], groups[5]].map((g) => {
                    const isSolar = g.label.includes("Solar");
                    const avg = g[avgKey as keyof GroupStats] as number;
                    const win = g[winKey as keyof GroupStats] as number;
                    const colors = isSolar ? KIND_COLOR.Solar : KIND_COLOR.Lunar;
                    return (
                        <div key={g.label} className={`rounded-md border p-4 space-y-3 ${colors.card}`}>
                            <div className="flex items-center gap-2">
                                <span className="text-2xl">{isSolar ? "☀️" : "🌙"}</span>
                                <div>
                                    <p className="text-sm font-semibold text-[var(--fg)]">{g.label}</p>
                                    <p className="text-[10px] text-[var(--fg-dim)]">{g.count} events</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
                                <div className="flex justify-between col-span-2">
                                    <span className="text-[var(--fg-dim)]">Avg {retWindow}</span>
                                    <span className={`font-semibold font-mono ${avg >= 0 ? "text-[var(--up)]" : "text-[var(--down)]"}`}>{fmtPct(avg)}</span>
                                </div>
                                <div className="flex justify-between col-span-2">
                                    <span className="text-[var(--fg-dim)]">Median 3m</span>
                                    <span className={`font-mono ${g.med3m >= 0 ? "text-[var(--up)]" : "text-[var(--down)]"}`}>{fmtPct(g.med3m)}</span>
                                </div>
                                <div className="flex justify-between col-span-2">
                                    <span className="text-[var(--fg-dim)]">Win rate</span>
                                    <span className={`font-semibold ${win >= 55 ? "text-[var(--up)]" : win <= 45 ? "text-[var(--down)]" : "text-[var(--fg-dim)]"}`}>{win.toFixed(0)}%</span>
                                </div>
                                <div className="h-1.5 rounded-full bg-[var(--bg-raised)] col-span-2 overflow-hidden">
                                    <div className={`h-full rounded-full ${win >= 55 ? "bg-[var(--up)]" : win <= 45 ? "bg-[var(--down)]" : "bg-[var(--fg-dim)]"}`} style={{ width: `${win}%` }} />
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-[var(--fg-dim)]">Best 3m</span>
                                    <span className="text-[var(--up)] font-mono">{fmtPct(g.best3m)}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-[var(--fg-dim)]">Worst 3m</span>
                                    <span className="text-[var(--down)] font-mono">{fmtPct(g.worst3m)}</span>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Breakdown table — two-level: group → subtypes → events */}
            <div className="rounded-md border border-[var(--border-dim)] overflow-hidden">
                <table className="w-full text-xs">
                    <thead>
                        <tr className="border-b border-[var(--border-dim)] bg-[var(--bg-subtle)]">
                            <th className="text-left px-4 py-2.5 text-[var(--fg-dim)] font-medium">Eclipse type</th>
                            <th className="text-right px-4 py-2.5 text-[var(--fg-dim)] font-medium">N</th>
                            <th className="text-right px-4 py-2.5 text-[var(--fg-dim)] font-medium">Avg 1m</th>
                            <th className="text-right px-4 py-2.5 text-[var(--fg-dim)] font-medium">Avg 3m</th>
                            <th className="text-right px-4 py-2.5 text-[var(--fg-dim)] font-medium">Avg 6m</th>
                        </tr>
                    </thead>
                    <tbody>
                        {([
                            { parent: groups[0], subs: solarSubgroups, sectionLabel: "Solar eclipses" },
                            { parent: groups[5], subs: lunarSubgroups, sectionLabel: "Lunar eclipses" },
                        ] as const).map(({ parent, subs, sectionLabel }) => {
                            const isGroupOpen = expandedGroups.has(parent.label);
                            return (
                                <React.Fragment key={parent.label}>
                                    {/* Section header */}
                                    <tr>
                                        <td colSpan={5} className="px-4 py-1 bg-[var(--bg-subtle)] border-b border-[var(--border-dim)]">
                                            <span className="text-[10px] text-[var(--fg-dim)] uppercase tracking-wider font-medium">{sectionLabel}</span>
                                        </td>
                                    </tr>
                                    {/* Parent "All Solar / All Lunar" row — expands to show subtypes */}
                                    <StatsRow
                                        g={parent}
                                        isOpen={isGroupOpen}
                                        indent={0}
                                        onToggle={() => toggleGroup(parent.label)}
                                    />
                                    {/* Subtype rows — only visible when parent is open */}
                                    {isGroupOpen && subs.map(sub => {
                                        const isSubOpen = expandedSubtype === sub.label;
                                        const typeKey = sub.label.replace(/^[\p{Emoji}\s]+/u, "");
                                        const events = (eventsByType[typeKey] ?? []).slice().reverse();
                                        return (
                                            <React.Fragment key={sub.label}>
                                                <StatsRow
                                                    g={sub}
                                                    isOpen={isSubOpen}
                                                    indent={1}
                                                    onToggle={() => setExpandedSubtype(isSubOpen ? null : sub.label)}
                                                />
                                                {/* Individual event rows — visible when subtype is open */}
                                                {isSubOpen && events.map(ev => (
                                                    <tr key={`${ev.date}-${ev.type}-sub`}
                                                        className="border-b border-[var(--border-dim)] last:border-0 bg-[var(--bg-subtle)]">
                                                        <td className="py-1.5 text-[var(--fg-muted)] font-mono whitespace-nowrap" style={{ paddingLeft: "3.5rem" }}>{ev.date}</td>
                                                        <td className="px-4 py-1.5 text-[var(--fg-dim)] text-[10px]" colSpan={2}>{ev.note ?? "—"}</td>
                                                        <td className="px-4 py-1.5 text-right font-mono text-[var(--fg-muted)]">{fmtPrice(ev.price)}</td>
                                                        {(["ret1m", "ret3m", "ret6m"] as const).map(k => {
                                                            const r = ev[k];
                                                            return (
                                                                <td key={k} className={`px-4 py-1.5 text-right font-mono font-semibold text-[11px] ${r === null ? "text-[var(--fg-dim)]" : r > 0 ? "text-[var(--up)]" : "text-[var(--down)]"}`}>
                                                                    {fmtPct(r)}
                                                                </td>
                                                            );
                                                        })}
                                                    </tr>
                                                ))}
                                            </React.Fragment>
                                        );
                                    })}
                                </React.Fragment>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

// ─── Events View ──────────────────────────────────────────────────────────────

function EventsView({ events, kindFilter, setKindFilter, retKey, retWindow }: {
    events: EnrichedEclipse[];
    kindFilter: KindFilter;
    setKindFilter: (k: KindFilter) => void;
    retKey: string;
    retWindow: string;
}) {
    return (
        <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
                {(["All", "Solar", "Lunar"] as const).map(k => (
                    <button key={k} onClick={() => setKindFilter(k)} className={PILL(kindFilter === k)}>
                        {k === "Solar" ? "☀️ " : k === "Lunar" ? "🌙 " : ""}{k}
                    </button>
                ))}
            </div>
            <div className="rounded-md border border-[var(--border-dim)] overflow-hidden">
                <div className="overflow-y-auto max-h-[560px]">
                    <table className="w-full text-xs">
                        <thead className="sticky top-0 z-10 bg-[var(--bg-subtle)] border-b border-[var(--border-dim)]">
                            <tr>
                                <th className="text-left px-4 py-2.5 text-[var(--fg-dim)] font-medium">Date</th>
                                <th className="text-left px-4 py-2.5 text-[var(--fg-dim)] font-medium">Type</th>
                                <th className="text-left px-4 py-2.5 text-[var(--fg-dim)] font-medium">Note</th>
                                <th className="text-right px-4 py-2.5 text-[var(--fg-dim)] font-medium">BTC</th>
                                <th className="text-right px-4 py-2.5 text-[var(--fg-dim)] font-medium">+1m</th>
                                <th className="text-right px-4 py-2.5 text-[var(--fg-dim)] font-medium">+3m</th>
                                <th className="text-right px-4 py-2.5 text-[var(--fg-dim)] font-medium">+6m</th>
                            </tr>
                        </thead>
                        <tbody>
                            {events.map(ev => {
                                const hilite = ev.ret3m !== null && Math.abs(ev.ret3m) > 30;
                                return (
                                    <tr key={`${ev.date}-${ev.type}`}
                                        className={`border-b border-[var(--border-dim)] last:border-0 hover:bg-[var(--bg-subtle)] ${hilite ? "bg-[var(--bg-subtle)]" : ""}`}>
                                        <td className="px-4 py-2 font-mono text-[var(--fg-muted)] whitespace-nowrap">{ev.date}</td>
                                        <td className="px-4 py-2 whitespace-nowrap">
                                            <span className="group/type relative flex items-center gap-1.5 cursor-default">
                                                <span>{TYPE_EMOJI[ev.type]}</span>
                                                <span className={ev.kind === "Solar" ? "text-[var(--gold)]" : "text-[var(--cyan)]"}>{ev.type}</span>
                                                {/* Tooltip */}
                                                <span className="pointer-events-none absolute left-0 bottom-full mb-2 z-20 hidden group-hover/type:block w-64">
                                                    <span className="block panel px-3 py-2 text-[11px] text-[var(--fg-muted)] shadow-xl leading-relaxed whitespace-normal">
                                                        <span className="font-semibold text-[var(--fg)] block mb-1">{ev.type}</span>
                                                        {TYPE_DESC[ev.type]}
                                                    </span>
                                                </span>
                                            </span>
                                        </td>
                                        <td className="px-4 py-2 text-[var(--fg-dim)] text-[10px] max-w-[160px] truncate">{ev.note ?? ""}</td>
                                        <td className="px-4 py-2 text-right font-mono text-[var(--fg-muted)]">{fmtPrice(ev.price)}</td>
                                        {(["ret1m", "ret3m", "ret6m"] as const).map(k => {
                                            const r = ev[k];
                                            return (
                                                <td key={k} className={`px-4 py-2 text-right font-mono font-semibold ${r === null ? "text-[var(--fg-dim)]" : r > 0 ? "text-[var(--up)]" : "text-[var(--down)]"}`}>
                                                    {fmtPct(r)}
                                                </td>
                                            );
                                        })}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
