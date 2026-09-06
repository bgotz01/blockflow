"use client";

import React, { useState, useEffect, useMemo } from "react";

// ─── Meeus lunar phase algorithm ─────────────────────────────────────────────

function moonPhaseDate(k: number, phase: 0 | 0.25 | 0.5 | 0.75): string {
    const kp = k + phase;
    const T = kp / 1236.85;
    const T2 = T * T, T3 = T2 * T, T4 = T3 * T;
    let JDE = 2451550.09766 + 29.530588861 * kp + 0.00015437 * T2 - 0.000000150 * T3 + 0.00000000073 * T4;
    const E = 1 - 0.002516 * T - 0.0000074 * T2;
    const M = (2.5534 + 29.10535670 * kp - 0.0000014 * T2 - 0.00000011 * T3) * Math.PI / 180;
    const Mp = (201.5643 + 385.81693528 * kp + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4) * Math.PI / 180;
    const F = (160.7108 + 390.67050284 * kp - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4) * Math.PI / 180;
    const Om = (124.7746 - 1.56375588 * kp + 0.0020672 * T2 + 0.00000215 * T3) * Math.PI / 180;
    if (phase === 0) {
        JDE += -0.40720 * Math.sin(Mp) + 0.17241 * E * Math.sin(M) + 0.01608 * Math.sin(2 * Mp) + 0.01039 * Math.sin(2 * F)
            + 0.00739 * E * Math.sin(Mp - M) - 0.00514 * E * Math.sin(Mp + M) + 0.00208 * E * E * Math.sin(2 * M)
            - 0.00111 * Math.sin(Mp - 2 * F) - 0.00057 * Math.sin(Mp + 2 * F) + 0.00056 * E * Math.sin(2 * Mp + M)
            - 0.00042 * Math.sin(3 * Mp) + 0.00042 * E * Math.sin(M + 2 * F) + 0.00038 * E * Math.sin(M - 2 * F)
            - 0.00024 * E * Math.sin(2 * Mp - M) - 0.00017 * Math.sin(Om) - 0.00007 * Math.sin(Mp + 2 * M)
            + 0.00004 * Math.sin(2 * Mp - 2 * F) + 0.00004 * Math.sin(3 * M) + 0.00003 * Math.sin(Mp + M - 2 * F)
            + 0.00003 * Math.sin(2 * Mp + 2 * F) - 0.00003 * Math.sin(Mp + M + 2 * F) + 0.00003 * Math.sin(Mp - M + 2 * F)
            - 0.00002 * Math.sin(Mp - M - 2 * F) - 0.00002 * Math.sin(3 * Mp + M) + 0.00002 * Math.sin(4 * Mp);
    } else if (phase === 0.5) {
        JDE += -0.40614 * Math.sin(Mp) + 0.17302 * E * Math.sin(M) + 0.01614 * Math.sin(2 * Mp) + 0.01043 * Math.sin(2 * F)
            + 0.00734 * E * Math.sin(Mp - M) - 0.00515 * E * Math.sin(Mp + M) + 0.00209 * E * E * Math.sin(2 * M)
            - 0.00111 * Math.sin(Mp - 2 * F) - 0.00057 * Math.sin(Mp + 2 * F) + 0.00056 * E * Math.sin(2 * Mp + M)
            - 0.00042 * Math.sin(3 * Mp) + 0.00042 * E * Math.sin(M + 2 * F) + 0.00038 * E * Math.sin(M - 2 * F)
            - 0.00024 * E * Math.sin(2 * Mp - M) - 0.00017 * Math.sin(Om) - 0.00007 * Math.sin(Mp + 2 * M)
            + 0.00004 * Math.sin(2 * Mp - 2 * F) + 0.00004 * Math.sin(3 * M) + 0.00003 * Math.sin(Mp + M - 2 * F)
            + 0.00003 * Math.sin(2 * Mp + 2 * F) - 0.00003 * Math.sin(Mp + M + 2 * F) + 0.00003 * Math.sin(Mp - M + 2 * F)
            - 0.00002 * Math.sin(Mp - M - 2 * F) - 0.00002 * Math.sin(3 * Mp + M) + 0.00002 * Math.sin(4 * Mp);
    } else {
        const W = 0.00306 - 0.00038 * E * Math.cos(M) + 0.00026 * Math.cos(Mp) - 0.00002 * Math.cos(Mp - M)
            + 0.00002 * Math.cos(Mp + M) + 0.00002 * Math.cos(2 * F);
        JDE += -0.62801 * Math.sin(Mp) + 0.17172 * E * Math.sin(M) - 0.01183 * E * Math.sin(Mp + M)
            + 0.00862 * Math.sin(2 * Mp) + 0.00804 * Math.sin(2 * F) + 0.00454 * E * Math.sin(Mp - M)
            + 0.00204 * E * E * Math.sin(2 * M) - 0.00180 * Math.sin(Mp - 2 * F) - 0.00070 * Math.sin(Mp + 2 * F)
            - 0.00040 * Math.sin(3 * Mp) - 0.00034 * E * Math.sin(2 * Mp - M) + 0.00032 * E * Math.sin(M + 2 * F)
            + 0.00032 * E * Math.sin(M - 2 * F) - 0.00028 * E * E * Math.sin(Mp + 2 * M) + 0.00027 * E * Math.sin(2 * Mp + M)
            - 0.00017 * Math.sin(Om) - 0.00005 * Math.sin(Mp - M - 2 * F) + 0.00004 * Math.sin(2 * Mp + 2 * F)
            - 0.00004 * Math.sin(Mp + M + 2 * F) + 0.00004 * Math.sin(Mp - 2 * M) + 0.00003 * Math.sin(Mp + M - 2 * F)
            + 0.00003 * Math.sin(3 * M) + 0.00002 * Math.sin(2 * Mp - 2 * F) + 0.00002 * Math.sin(Mp - M + 2 * F)
            - 0.00002 * Math.sin(3 * Mp + M) + (phase === 0.25 ? W : -W);
    }
    const d = new Date((JDE - 2440587.5) * 86400000);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

// ─── Phase data ───────────────────────────────────────────────────────────────

export type PhaseLabel = "New Moon" | "First Quarter" | "Full Moon" | "Last Quarter";
const PHASE_EMOJI: Record<PhaseLabel, string> = {
    "New Moon": "🌑", "First Quarter": "🌓", "Full Moon": "🌕", "Last Quarter": "🌗",
};
const PHASE_LABELS: Record<0 | 0.25 | 0.5 | 0.75, PhaseLabel> = {
    0: "New Moon", 0.25: "First Quarter", 0.5: "Full Moon", 0.75: "Last Quarter",
};
const PHASE_ORDER: (0 | 0.25 | 0.5 | 0.75)[] = [0, 0.25, 0.5, 0.75];

export type LunarEvent = { date: string; phase: PhaseLabel };

function generateLunarEvents(fromYear: number, toYear: number): LunarEvent[] {
    const events: LunarEvent[] = [];
    const kStart = Math.floor((fromYear - 2000) * 12.3683) - 2;
    const kEnd = Math.ceil((toYear - 2000) * 12.3683) + 2;
    for (let k = kStart; k <= kEnd; k++) {
        for (const phase of PHASE_ORDER) {
            const iso = moonPhaseDate(k, phase);
            const year = parseInt(iso.slice(0, 4), 10);
            if (year >= fromYear && year <= toYear)
                events.push({ date: iso, phase: PHASE_LABELS[phase] });
        }
    }
    return events.sort((a, b) => a.date.localeCompare(b.date));
}

const LUNAR_EVENTS = generateLunarEvents(2012, 2026);

// ─── Candle helpers ───────────────────────────────────────────────────────────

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

// ─── Enriched event: quarter = phase date → next phase date ──────────────────

type EnrichedEvent = LunarEvent & {
    nextDate: string | null;   // ISO date of the next phase
    openPrice: number | null;   // BTC close on phase date
    closePrice: number | null;   // BTC close on next phase date
    quarterReturn: number | null;   // (close - open) / open * 100
    quarterDays: number | null;   // calendar days in this quarter
};

function enrichEvents(all: LunarEvent[], candles: DBCandle[]): EnrichedEvent[] {
    return all.map((ev, i) => {
        const next = all[i + 1] ?? null;
        const c0 = closestCandle(candles, ev.date);
        const c1 = next ? closestCandle(candles, next.date) : null;
        const openPrice = c0 ? parseFloat(c0.close) : null;
        const closePrice = c1 ? parseFloat(c1.close) : null;
        const quarterReturn = openPrice && closePrice
            ? ((closePrice - openPrice) / openPrice) * 100 : null;
        const quarterDays = next
            ? Math.round((new Date(next.date).getTime() - new Date(ev.date).getTime()) / 86400000)
            : null;
        return { ...ev, nextDate: next?.date ?? null, openPrice, closePrice, quarterReturn, quarterDays };
    });
}

// ─── Stats ────────────────────────────────────────────────────────────────────

type PhaseStats = {
    phase: PhaseLabel;
    count: number;
    avgReturn: number;
    medianReturn: number;
    winRate: number;
    bestReturn: number;
    worstReturn: number;
    avgDays: number;
};

function median(arr: number[]): number {
    if (!arr.length) return 0;
    const s = [...arr].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function calcStats(events: EnrichedEvent[]): PhaseStats[] {
    const phases: PhaseLabel[] = ["New Moon", "First Quarter", "Full Moon", "Last Quarter"];
    return phases.map((phase) => {
        const ev = events.filter((e) => e.phase === phase && e.quarterReturn !== null);
        const n = ev.length;
        if (!n) return { phase, count: 0, avgReturn: 0, medianReturn: 0, winRate: 0, bestReturn: 0, worstReturn: 0, avgDays: 0 };
        const rets = ev.map((e) => e.quarterReturn as number);
        const days = ev.map((e) => e.quarterDays as number);
        return {
            phase, count: n,
            avgReturn: rets.reduce((a, b) => a + b, 0) / n,
            medianReturn: median(rets),
            winRate: (rets.filter((r) => r > 0).length / n) * 100,
            bestReturn: Math.max(...rets),
            worstReturn: Math.min(...rets),
            avgDays: days.reduce((a, b) => a + b, 0) / n,
        };
    });
}

function fmtPct(n: number | null): string {
    if (n === null) return "—";
    return `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
}
function fmtPrice(n: number | null): string {
    if (n === null) return "—";
    if (n >= 1000) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
    return `$${n.toFixed(2)}`;
}

// ─── Date helpers ─────────────────────────────────────────────────────────────

type RangePreset = "1Y" | "2Y" | "5Y" | "All" | "Custom";
type ViewMode = "stats" | "events";

function isoToday(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function isoYearsAgo(n: number): string {
    const d = new Date();
    d.setFullYear(d.getFullYear() - n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const PILL = (active: boolean) =>
    `px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${active
        ? "border-zinc-400 dark:border-zinc-500 text-zinc-700 dark:text-zinc-200"
        : "border-zinc-200 dark:border-zinc-700 text-zinc-300 dark:text-zinc-600"
    }`;

// ─── Main component ───────────────────────────────────────────────────────────

export default function MoonCycle() {
    const [candles, setCandles] = useState<DBCandle[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [view, setView] = useState<ViewMode>("stats");
    const [filterPhase, setFilterPhase] = useState<PhaseLabel | "All">("All");
    const [rangePreset, setRangePreset] = useState<RangePreset>("5Y");
    const [customFrom, setCustomFrom] = useState("2020-01-01");
    const [customTo, setCustomTo] = useState(isoToday());

    const { fromIso, toIso } = useMemo(() => {
        if (rangePreset === "Custom") return { fromIso: customFrom, toIso: customTo };
        if (rangePreset === "All") return { fromIso: "2012-01-01", toIso: isoToday() };
        const n = rangePreset === "1Y" ? 1 : rangePreset === "2Y" ? 2 : 5;
        return { fromIso: isoYearsAgo(n), toIso: isoToday() };
    }, [rangePreset, customFrom, customTo]);

    useEffect(() => {
        (async () => {
            try {
                const res = await fetch("/api/db/candles-daily/BTC?since=2012-01-01");
                if (!res.ok) throw new Error("Failed to fetch BTC candles");
                setCandles(await res.json());
            } catch (e) { setError(String(e)); }
            finally { setLoading(false); }
        })();
    }, []);

    const allEnriched = useMemo(() =>
        candles.length ? enrichEvents(LUNAR_EVENTS, candles) : [],
        [candles]
    );

    const filtered = useMemo(() =>
        allEnriched.filter((e) => e.date >= fromIso && e.date <= toIso),
        [allEnriched, fromIso, toIso]
    );

    const stats = useMemo(() => calcStats(filtered), [filtered]);

    const displayEvents = useMemo(() =>
        filtered
            .filter((e) => filterPhase === "All" || e.phase === filterPhase)
            .slice().reverse(),
        [filtered, filterPhase]
    );

    return (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 space-y-5">
            {/* ── Header ── */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                <div className="flex-1 min-w-0">
                    <h2 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 tracking-wide uppercase">
                        Moon Cycle · BTC
                    </h2>
                    <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">
                        {filtered.length} lunar quarters · {fromIso} → {toIso}
                    </p>
                    <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mt-1 leading-relaxed">
                        Each quarter = phase date → next phase date (~7 days). Return = BTC % change over that window.
                        Median filters out outlier cycles. Win rate = % of quarters with a positive return.
                    </p>
                </div>
                <div className="flex flex-col gap-2 items-end shrink-0">
                    {/* View toggle */}
                    <div className="flex gap-1.5">
                        {(["stats", "events"] as const).map((v) => (
                            <button key={v} onClick={() => setView(v)} className={PILL(view === v)}>
                                {v.charAt(0).toUpperCase() + v.slice(1)}
                            </button>
                        ))}
                    </div>
                    {/* Range presets */}
                    <div className="flex gap-1.5 flex-wrap justify-end">
                        {(["1Y", "2Y", "5Y", "All", "Custom"] as const).map((p) => (
                            <button key={p} onClick={() => setRangePreset(p)} className={PILL(rangePreset === p)}>
                                {p}
                            </button>
                        ))}
                    </div>
                    {/* Custom inputs */}
                    {rangePreset === "Custom" && (
                        <div className="flex items-center gap-2 text-xs">
                            <input type="date" value={customFrom} min="2012-01-01" max={customTo}
                                onChange={(e) => setCustomFrom(e.target.value)}
                                className="rounded-lg px-2 py-1 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 focus:outline-none" />
                            <span className="text-zinc-400">→</span>
                            <input type="date" value={customTo} min={customFrom} max={isoToday()}
                                onChange={(e) => setCustomTo(e.target.value)}
                                className="rounded-lg px-2 py-1 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 focus:outline-none" />
                        </div>
                    )}
                </div>
            </div>

            {loading && <p className="text-xs text-zinc-400 text-center py-8">Loading BTC data…</p>}
            {error && <p className="text-xs text-red-500 text-center py-8">{error}</p>}
            {!loading && !error && view === "stats" && <StatsView stats={stats} events={filtered} />}
            {!loading && !error && view === "events" && (
                <EventsView events={displayEvents} filterPhase={filterPhase} setFilterPhase={setFilterPhase} />
            )}
        </div>
    );
}

// ─── Stats View ───────────────────────────────────────────────────────────────

// Phase descriptions shown in the expandable section
const PHASE_DESC: Record<PhaseLabel, { cycle: string; energy: string; dates: string }> = {
    "New Moon": {
        cycle: "Quarter 1 of 4 — New Moon → First Quarter",
        energy: "The lunar cycle begins. Traditionally associated with new beginnings, setting intentions, and the start of accumulation phases. The sky is dark; energy is inward.",
        dates: "Starts on the New Moon date. Ends the day before First Quarter (~7.4 days).",
    },
    "First Quarter": {
        cycle: "Quarter 2 of 4 — First Quarter → Full Moon",
        energy: "The moon is half-lit and growing. Associated with momentum, decision-making, and building pressure. Often considered a high-energy period in market lore.",
        dates: "Starts on the First Quarter date. Ends the day before the Full Moon (~7.4 days).",
    },
    "Full Moon": {
        cycle: "Quarter 3 of 4 — Full Moon → Last Quarter",
        energy: "Peak lunar illumination. Traditionally linked to heightened emotions, climax events, and potential reversals. Some traders watch Full Moons as inflection points.",
        dates: "Starts on the Full Moon date. Ends the day before the Last Quarter (~7.4 days).",
    },
    "Last Quarter": {
        cycle: "Quarter 4 of 4 — Last Quarter → Next New Moon",
        energy: "The moon wanes toward darkness. Associated with release, reflection, and winding down. Often seen as a consolidation or cool-down period before the next cycle.",
        dates: "Starts on the Last Quarter date. Ends the day before the next New Moon (~7.4 days).",
    },
};

function StatsView({ stats, events }: { stats: PhaseStats[]; events: EnrichedEvent[] }) {
    const [expanded, setExpanded] = useState<PhaseLabel | null>(null);

    // Build per-phase event lists (sorted oldest→newest)
    const byPhase = useMemo(() => {
        const map: Record<PhaseLabel, EnrichedEvent[]> = {
            "New Moon": [], "First Quarter": [], "Full Moon": [], "Last Quarter": [],
        };
        for (const e of events) {
            if (e.quarterReturn !== null) map[e.phase].push(e);
        }
        return map;
    }, [events]);

    return (
        <div className="space-y-4">
            {/* Summary cards — one per phase, with description + expandable dates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {stats.map((s) => {
                    const desc = PHASE_DESC[s.phase];
                    const isOpen = expanded === s.phase;
                    const phaseEvents = byPhase[s.phase];
                    return (
                        <div key={s.phase} className="rounded-xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 overflow-hidden">
                            {/* Card body */}
                            <div className="p-4 space-y-3">
                                <div className="flex items-start gap-2">
                                    <span className="text-xl mt-0.5">{PHASE_EMOJI[s.phase]}</span>
                                    <div className="min-w-0">
                                        <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200 leading-tight">{s.phase}</p>
                                        <p className="text-[10px] text-zinc-400 mt-0.5">{desc.cycle}</p>
                                        <p className="text-[10px] text-zinc-400">{s.count} quarters · ~{s.avgDays.toFixed(1)}d avg</p>
                                    </div>
                                </div>
                                <p className="text-[10px] text-zinc-400 dark:text-zinc-500 leading-relaxed border-t border-zinc-100 dark:border-zinc-800 pt-2">
                                    {desc.energy}
                                </p>
                                <p className="text-[10px] text-zinc-300 dark:text-zinc-600 italic">{desc.dates}</p>
                                <div className="space-y-1.5 border-t border-zinc-100 dark:border-zinc-800 pt-2">
                                    <div className="flex justify-between text-xs">
                                        <span className="text-zinc-400">Avg return</span>
                                        <span className={`font-semibold font-mono ${s.avgReturn >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>{fmtPct(s.avgReturn)}</span>
                                    </div>
                                    <div className="flex justify-between text-xs">
                                        <span className="text-zinc-400">Median</span>
                                        <span className={`font-mono ${s.medianReturn >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>{fmtPct(s.medianReturn)}</span>
                                    </div>
                                    <div className="flex justify-between text-xs">
                                        <span className="text-zinc-400">Win rate</span>
                                        <span className={`font-semibold ${s.winRate >= 55 ? "text-green-600 dark:text-green-400" : s.winRate <= 45 ? "text-red-600 dark:text-red-400" : "text-zinc-500"}`}>{s.winRate.toFixed(0)}%</span>
                                    </div>
                                    <div className="h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden">
                                        <div className={`h-full rounded-full ${s.winRate >= 55 ? "bg-green-500" : s.winRate <= 45 ? "bg-red-500" : "bg-zinc-400"}`} style={{ width: `${s.winRate}%` }} />
                                    </div>
                                    <div className="flex justify-between text-[10px] text-zinc-400 pt-0.5">
                                        <span>Best</span><span className="text-green-600 dark:text-green-400 font-mono">{fmtPct(s.bestReturn)}</span>
                                    </div>
                                    <div className="flex justify-between text-[10px] text-zinc-400">
                                        <span>Worst</span><span className="text-red-600 dark:text-red-400 font-mono">{fmtPct(s.worstReturn)}</span>
                                    </div>
                                </div>
                            </div>
                            {/* Expand toggle */}
                            <button onClick={() => setExpanded(isOpen ? null : s.phase)}
                                className="w-full flex items-center justify-between px-4 py-2 border-t border-zinc-100 dark:border-zinc-800 text-[10px] text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
                                <span>{isOpen ? "Hide" : "Show"} all {phaseEvents.length} dates</span>
                                <span className="text-zinc-300 dark:text-zinc-600">{isOpen ? "▲" : "▼"}</span>
                            </button>
                            {/* Expandable date list */}
                            {isOpen && (
                                <div className="border-t border-zinc-100 dark:border-zinc-800 max-h-64 overflow-y-auto">
                                    <table className="w-full text-[10px]">
                                        <thead className="sticky top-0 bg-zinc-100 dark:bg-zinc-800">
                                            <tr>
                                                <th className="text-left px-3 py-1.5 text-zinc-400 font-medium">Start</th>
                                                <th className="text-left px-3 py-1.5 text-zinc-400 font-medium">End</th>
                                                <th className="text-right px-3 py-1.5 text-zinc-400 font-medium">Return</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {[...phaseEvents].reverse().map((e) => (
                                                <tr key={e.date} className="border-t border-zinc-50 dark:border-zinc-900">
                                                    <td className="px-3 py-1 font-mono text-zinc-500 dark:text-zinc-400">{e.date}</td>
                                                    <td className="px-3 py-1 font-mono text-zinc-400 dark:text-zinc-500">{e.nextDate ?? "—"}</td>
                                                    <td className={`px-3 py-1 text-right font-mono font-semibold ${e.quarterReturn === null ? "text-zinc-300 dark:text-zinc-700" : e.quarterReturn > 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>
                                                        {fmtPct(e.quarterReturn)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Comparison table */}
            <div className="rounded-xl border border-zinc-100 dark:border-zinc-800 overflow-hidden">
                <table className="w-full text-xs">
                    <thead>
                        <tr className="border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900">
                            <th className="text-left px-4 py-2.5 text-zinc-400 font-medium">Phase</th>
                            <th className="text-right px-4 py-2.5 text-zinc-400 font-medium">N</th>
                            <th className="text-right px-4 py-2.5 text-zinc-400 font-medium">Avg return</th>
                            <th className="text-right px-4 py-2.5 text-zinc-400 font-medium">Median</th>
                            <th className="text-right px-4 py-2.5 text-zinc-400 font-medium">Win %</th>
                            <th className="text-right px-4 py-2.5 text-zinc-400 font-medium">Best</th>
                            <th className="text-right px-4 py-2.5 text-zinc-400 font-medium">Worst</th>
                        </tr>
                    </thead>
                    <tbody>
                        {stats.map((s, i) => (
                            <tr key={s.phase} className={`border-b border-zinc-50 dark:border-zinc-900 last:border-0 ${i % 2 === 1 ? "bg-zinc-50/50 dark:bg-zinc-900/30" : ""}`}>
                                <td className="px-4 py-2.5 whitespace-nowrap">
                                    <span className="flex items-center gap-2">
                                        <span>{PHASE_EMOJI[s.phase]}</span>
                                        <span className="text-zinc-600 dark:text-zinc-300">{s.phase}</span>
                                    </span>
                                </td>
                                <td className="px-4 py-2.5 text-right text-zinc-400">{s.count}</td>
                                <td className={`px-4 py-2.5 text-right font-mono font-semibold ${s.avgReturn >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>{fmtPct(s.avgReturn)}</td>
                                <td className={`px-4 py-2.5 text-right font-mono ${s.medianReturn >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}>{fmtPct(s.medianReturn)}</td>
                                <td className={`px-4 py-2.5 text-right font-semibold ${s.winRate >= 55 ? "text-green-600 dark:text-green-400" : s.winRate <= 45 ? "text-red-600 dark:text-red-400" : "text-zinc-400"}`}>{s.winRate.toFixed(0)}%</td>
                                <td className="px-4 py-2.5 text-right font-mono text-green-600 dark:text-green-400">{fmtPct(s.bestReturn)}</td>
                                <td className="px-4 py-2.5 text-right font-mono text-red-600 dark:text-red-400">{fmtPct(s.worstReturn)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

// ─── Events View ──────────────────────────────────────────────────────────────

function EventsView({
    events, filterPhase, setFilterPhase,
}: {
    events: EnrichedEvent[];
    filterPhase: PhaseLabel | "All";
    setFilterPhase: (p: PhaseLabel | "All") => void;
}) {
    const phases: (PhaseLabel | "All")[] = ["All", "New Moon", "First Quarter", "Full Moon", "Last Quarter"];
    return (
        <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
                {phases.map((p) => (
                    <button key={p} onClick={() => setFilterPhase(p)} className={PILL(filterPhase === p)}>
                        {p !== "All" && <span className="mr-1">{PHASE_EMOJI[p as PhaseLabel]}</span>}{p}
                    </button>
                ))}
            </div>

            <div className="rounded-xl border border-zinc-100 dark:border-zinc-800 overflow-hidden">
                <div className="overflow-y-auto max-h-[560px]">
                    <table className="w-full text-xs">
                        <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-100 dark:border-zinc-800">
                            <tr>
                                <th className="text-left px-4 py-2.5 text-zinc-400 font-medium">Start</th>
                                <th className="text-left px-4 py-2.5 text-zinc-400 font-medium">Phase</th>
                                <th className="text-left px-4 py-2.5 text-zinc-400 font-medium">End</th>
                                <th className="text-right px-4 py-2.5 text-zinc-400 font-medium">Days</th>
                                <th className="text-right px-4 py-2.5 text-zinc-400 font-medium">Open</th>
                                <th className="text-right px-4 py-2.5 text-zinc-400 font-medium">Close</th>
                                <th className="text-right px-4 py-2.5 text-zinc-400 font-medium">Quarter Return</th>
                            </tr>
                        </thead>
                        <tbody>
                            {events.map((ev) => {
                                const r = ev.quarterReturn;
                                return (
                                    <tr key={`${ev.date}-${ev.phase}`}
                                        className="border-b border-zinc-50 dark:border-zinc-900 last:border-0 hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
                                        <td className="px-4 py-2 font-mono text-zinc-500 dark:text-zinc-400 whitespace-nowrap">{ev.date}</td>
                                        <td className="px-4 py-2 whitespace-nowrap">
                                            <span className="flex items-center gap-1.5">
                                                <span>{PHASE_EMOJI[ev.phase]}</span>
                                                <span className="text-zinc-600 dark:text-zinc-300">{ev.phase}</span>
                                            </span>
                                        </td>
                                        <td className="px-4 py-2 font-mono text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
                                            {ev.nextDate ?? "—"}
                                        </td>
                                        <td className="px-4 py-2 text-right text-zinc-400 dark:text-zinc-500">
                                            {ev.quarterDays ?? "—"}
                                        </td>
                                        <td className="px-4 py-2 text-right font-mono text-zinc-500 dark:text-zinc-400">{fmtPrice(ev.openPrice)}</td>
                                        <td className="px-4 py-2 text-right font-mono text-zinc-500 dark:text-zinc-400">{fmtPrice(ev.closePrice)}</td>
                                        <td className={`px-4 py-2 text-right font-mono font-semibold ${r === null ? "text-zinc-300 dark:text-zinc-700"
                                            : r > 0 ? "text-green-600 dark:text-green-400"
                                                : "text-red-600 dark:text-red-400"
                                            }`}>
                                            {fmtPct(r)}
                                        </td>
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
