"use client";

import { useState, useEffect, useCallback } from "react";

// ─── Shared zodiac data ───────────────────────────────────────────────────────

const ANIMALS = [
    { name: "Rat", emoji: "🐀", index: 0 },
    { name: "Ox", emoji: "🐂", index: 1 },
    { name: "Tiger", emoji: "🐅", index: 2 },
    { name: "Rabbit", emoji: "🐇", index: 3 },
    { name: "Dragon", emoji: "🐉", index: 4 },
    { name: "Snake", emoji: "🐍", index: 5 },
    { name: "Horse", emoji: "🐎", index: 6 },
    { name: "Goat", emoji: "🐐", index: 7 },
    { name: "Monkey", emoji: "🐒", index: 8 },
    { name: "Rooster", emoji: "🐓", index: 9 },
    { name: "Dog", emoji: "🐕", index: 10 },
    { name: "Pig", emoji: "🐖", index: 11 },
];

// Formats "2025-01-29" → "Jan 29, 2025"
function fmtIso(iso: string): string {
    const [y, m, d] = iso.split("-").map(Number);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[m - 1]} ${d}, ${y}`;
}

// Chinese New Year start dates (ISO) for each zodiac year in the 2020 cycle.
// The end date of one year is one day before the start of the next.
const YEAR_CYCLE = [
    { animalIndex: 0, label: "2020", start: "2020-01-25", end: "2021-02-11" },
    { animalIndex: 1, label: "2021", start: "2021-02-12", end: "2022-01-31" },
    { animalIndex: 2, label: "2022", start: "2022-02-01", end: "2023-01-21" },
    { animalIndex: 3, label: "2023", start: "2023-01-22", end: "2024-02-09" },
    { animalIndex: 4, label: "2024", start: "2024-02-10", end: "2025-01-28" },
    { animalIndex: 5, label: "2025", start: "2025-01-29", end: "2026-02-16" },
    { animalIndex: 6, label: "2026", start: "2026-02-17", end: "2027-02-05" },
    { animalIndex: 7, label: "2027", start: "2027-02-06", end: "2028-01-25" },
    { animalIndex: 8, label: "2028", start: "2028-01-26", end: "2029-02-12" },
    { animalIndex: 9, label: "2029", start: "2029-02-13", end: "2030-02-02" },
    { animalIndex: 10, label: "2030", start: "2030-02-03", end: "2031-01-22" },
    { animalIndex: 11, label: "2031", start: "2031-01-23", end: "2032-02-10" },
];

// Western year boundaries for the same calendar years (Jan 1 → Dec 31)
const WESTERN_YEARS: Record<string, { start: string; end: string }> = {
    "2020": { start: "2020-01-01", end: "2020-12-31" },
    "2021": { start: "2021-01-01", end: "2021-12-31" },
    "2022": { start: "2022-01-01", end: "2022-12-31" },
    "2023": { start: "2023-01-01", end: "2023-12-31" },
    "2024": { start: "2024-01-01", end: "2024-12-31" },
    "2025": { start: "2025-01-01", end: "2025-12-31" },
    "2026": { start: "2026-01-01", end: "2026-12-31" },
    "2027": { start: "2027-01-01", end: "2027-12-31" },
    "2028": { start: "2028-01-01", end: "2028-12-31" },
    "2029": { start: "2029-01-01", end: "2029-12-31" },
    "2030": { start: "2030-01-01", end: "2030-12-31" },
    "2031": { start: "2031-01-01", end: "2031-12-31" },
};

const CURRENT_YEAR_ANIMAL = 6; // 2026 = Horse

const COMPATIBILITY: Record<number, { best: number[]; good: number[]; conflict: number[] }> = {
    0: { best: [4, 8], good: [3, 11], conflict: [6] },
    1: { best: [5, 9], good: [0, 11], conflict: [7] },
    2: { best: [6, 10], good: [0, 3], conflict: [8] },
    3: { best: [7, 11], good: [2, 11], conflict: [9] },
    4: { best: [0, 8], good: [3, 7], conflict: [10] },
    5: { best: [1, 9], good: [4, 7], conflict: [11] },
    6: { best: [2, 10], good: [5, 7], conflict: [0] },
    7: { best: [3, 11], good: [3, 6], conflict: [1] },
    8: { best: [0, 4], good: [9, 11], conflict: [2] },
    9: { best: [1, 5], good: [8, 11], conflict: [3] },
    10: { best: [2, 6], good: [0, 9], conflict: [4] },
    11: { best: [3, 7], good: [0, 8], conflict: [5] },
};

type YearRating = "good" | "neutral" | "cautious" | "difficult";

function rateYear(signIndex: number, yearAnimalIndex: number): YearRating {
    if (signIndex === yearAnimalIndex) return "cautious";
    const c = COMPATIBILITY[signIndex];
    if (c.best.includes(yearAnimalIndex) || c.good.includes(yearAnimalIndex)) return "good";
    if (c.conflict.includes(yearAnimalIndex)) return "difficult";
    return "neutral";
}

const RATING_STYLE: Record<YearRating, { dot: string; text: string; label: string }> = {
    good: { dot: "bg-green-500", text: "text-green-700 dark:text-green-400", label: "Good" },
    neutral: { dot: "bg-zinc-400 dark:bg-zinc-600", text: "text-zinc-500 dark:text-zinc-400", label: "Neutral" },
    cautious: { dot: "bg-amber-500", text: "text-amber-700 dark:text-amber-400", label: "Cautious" },
    difficult: { dot: "bg-red-500", text: "text-red-700 dark:text-red-400", label: "Difficult" },
};

// ─── CNY zodiac index helper ──────────────────────────────────────────────────

const CNY_DATES: Record<number, string> = {
    2009: "01-26", 2010: "02-14", 2011: "02-03", 2012: "01-23",
    2013: "02-10", 2014: "01-31", 2015: "02-19", 2016: "02-08",
    2017: "01-28", 2018: "02-16", 2019: "02-05", 2020: "01-25",
    2021: "02-12", 2022: "02-01", 2023: "01-22", 2024: "02-10",
    2025: "01-29",
};

function zodiacIndexForDate(isoDate: string): number {
    const calYear = parseInt(isoDate.slice(0, 4), 10);
    const monthDay = isoDate.slice(5);
    const cny = CNY_DATES[calYear];
    const zodiacYear = cny && monthDay < cny ? calYear - 1 : calYear;
    return ((zodiacYear - 2008) % 12 + 12) % 12;
}

// ─── Candle helpers ───────────────────────────────────────────────────────────

type DBCandle = {
    openTime: string;
    open: string;
    close: string;
};

// Find the candle whose openTime is closest to (and on-or-after) a target ISO date
function closestCandle(candles: DBCandle[], isoDate: string): DBCandle | null {
    const target = new Date(isoDate).getTime();
    let best: DBCandle | null = null;
    let bestDiff = Infinity;
    for (const c of candles) {
        const t = new Date(c.openTime).getTime();
        const diff = Math.abs(t - target);
        if (diff < bestDiff) { bestDiff = diff; best = c; }
    }
    return best;
}

// ─── Props ────────────────────────────────────────────────────────────────────

export type CoinDef = {
    symbol: string;
    name: string;
    inceptionDate: string; // ISO YYYY-MM-DD
};

type Props = {
    coins: CoinDef[];
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function ZodiacYearReturns({ coins }: Props) {
    const [selectedSymbol, setSelectedSymbol] = useState<string>(coins[0]?.symbol ?? "");
    const [candles, setCandles] = useState<DBCandle[]>([]);
    const [showCNY, setShowCNY] = useState(true);
    const [showWest, setShowWest] = useState(true);
    const [showDates, setShowDates] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const selectedCoin = coins.find((c) => c.symbol === selectedSymbol);
    const zodiacIndex = selectedCoin ? zodiacIndexForDate(selectedCoin.inceptionDate) : null;
    const zodiacAnimal = zodiacIndex !== null ? ANIMALS[zodiacIndex] : null;

    const fetchCandles = useCallback(async (symbol: string) => {
        setLoading(true);
        setError(null);
        setCandles([]);
        try {
            const res = await fetch(`/api/db/candles-daily/${symbol}?since=2020-01-01`);
            if (!res.ok) throw new Error(`No data for ${symbol}`);
            const rows: DBCandle[] = await res.json();
            setCandles(rows);
        } catch (e) {
            setError(String(e));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (selectedSymbol) fetchCandles(selectedSymbol);
    }, [selectedSymbol, fetchCandles]);

    // For each zodiac year, find the open price at start and close price at end
    type YearRow = {
        year: typeof YEAR_CYCLE[number];
        rating: YearRating;
        openPrice: number | null;
        closePrice: number | null;
        returnPct: number | null;
        westernReturnPct: number | null;
        westernOpenPrice: number | null;
        westernClosePrice: number | null;
        available: boolean;
    };

    const rows: YearRow[] = YEAR_CYCLE.map((yr) => {
        const rating = zodiacIndex !== null ? rateYear(zodiacIndex, yr.animalIndex) : "neutral";

        const inceptionTs = selectedCoin ? new Date(selectedCoin.inceptionDate).getTime() : 0;
        const yearStartTs = new Date(yr.start).getTime();
        if (inceptionTs > yearStartTs) {
            return { year: yr, rating, openPrice: null, closePrice: null, returnPct: null, westernReturnPct: null, westernOpenPrice: null, westernClosePrice: null, available: false };
        }

        if (candles.length === 0) {
            return { year: yr, rating, openPrice: null, closePrice: null, returnPct: null, westernReturnPct: null, westernOpenPrice: null, westernClosePrice: null, available: true };
        }

        // CNY return
        const startCandle = closestCandle(candles, yr.start);
        const endCandle = closestCandle(candles, yr.end);
        const openPrice = startCandle ? parseFloat(startCandle.open) : null;
        const closePrice = endCandle ? parseFloat(endCandle.close) : null;
        const returnPct = openPrice && closePrice
            ? ((closePrice - openPrice) / openPrice) * 100 : null;

        // Western return (Jan 1 → Dec 31 of the same calendar year label)
        const wy = WESTERN_YEARS[yr.label];
        const wStartCandle = wy ? closestCandle(candles, wy.start) : null;
        const wEndCandle = wy ? closestCandle(candles, wy.end) : null;
        const westernOpenPrice = wStartCandle ? parseFloat(wStartCandle.open) : null;
        const westernClosePrice = wEndCandle ? parseFloat(wEndCandle.close) : null;
        const westernReturnPct = westernOpenPrice && westernClosePrice
            ? ((westernClosePrice - westernOpenPrice) / westernOpenPrice) * 100 : null;

        return { year: yr, rating, openPrice, closePrice, returnPct, westernReturnPct, westernOpenPrice, westernClosePrice, available: true };
    });

    function fmtPrice(n: number | null) {
        if (n === null) return "—";
        if (n >= 1000) return `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
        if (n >= 1) return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        return `$${n.toFixed(4)}`;
    }

    function fmtReturn(n: number | null) {
        if (n === null) return "—";
        const sign = n >= 0 ? "+" : "";
        return `${sign}${n.toFixed(1)}%`;
    }

    const leftRows = rows.slice(0, 6);
    const rightRows = rows.slice(6, 12);

    return (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 space-y-6">
            {/* Header + coin selector */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1">
                    <h2 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 tracking-wide uppercase">
                        Coin Year Returns
                    </h2>
                    <p className="text-xs text-zinc-500 dark:text-zinc-500 mt-0.5">
                        Price return per Chinese zodiac year (CNY start → CNY end)
                    </p>
                </div>

                {/* Column toggles + coin dropdown */}
                <div className="flex items-center gap-2 flex-wrap">
                    {/* Toggles */}
                    {[
                        { label: "CNY", active: showCNY, set: setShowCNY },
                        { label: "West", active: showWest, set: setShowWest },
                        { label: "Dates", active: showDates, set: setShowDates },
                    ].map(({ label, active, set }) => (
                        <button
                            key={label}
                            onClick={() => set((v) => !v)}
                            className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors ${active
                                ? "border-zinc-400 dark:border-zinc-500 text-zinc-700 dark:text-zinc-200"
                                : "border-zinc-200 dark:border-zinc-700 text-zinc-300 dark:text-zinc-600"
                                }`}
                        >
                            {label}
                        </button>
                    ))}

                    {/* Divider */}
                    <span className="w-px h-4 bg-zinc-200 dark:bg-zinc-700 mx-1" />

                    {/* Coin dropdown */}
                    <select
                        value={selectedSymbol}
                        onChange={(e) => setSelectedSymbol(e.target.value)}
                        className="text-xs rounded-lg px-3 py-1.5 border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 focus:outline-none cursor-pointer"
                    >
                        {coins.map((c) => (
                            <option key={c.symbol} value={c.symbol}>
                                {c.symbol} — {c.name}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Selected coin zodiac */}
            {zodiacAnimal && selectedCoin && (
                <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    <span className="text-3xl">{zodiacAnimal.emoji}</span>
                    <div>
                        <p className="text-zinc-800 dark:text-zinc-200 font-medium text-sm">
                            {selectedCoin.name} ({selectedCoin.symbol}) — Year of the {zodiacAnimal.name}
                        </p>
                        <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5">
                            Inception {selectedCoin.inceptionDate} · zodiac index {zodiacIndex}
                        </p>
                    </div>
                </div>
            )}

            {/* Table */}
            {loading && (
                <p className="text-xs text-zinc-400 dark:text-zinc-500 text-center py-4">Loading price data…</p>
            )}
            {error && (
                <p className="text-xs text-red-500 dark:text-red-400 text-center py-4">{error}</p>
            )}
            {!loading && !error && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2" style={{ gridTemplateRows: "repeat(6, auto)" }}>
                    {rows.map((row, idx) => {
                        const col = idx < 6 ? 1 : 2;
                        const gridRow = idx < 6 ? idx + 1 : idx - 5;
                        const animal = ANIMALS[row.year.animalIndex];
                        const rs = RATING_STYLE[row.rating];
                        const isNow = row.year.animalIndex === CURRENT_YEAR_ANIMAL;
                        const isFuture = new Date(row.year.start) > new Date();
                        const returnPositive = row.returnPct !== null && row.returnPct >= 0;
                        const returnNegative = row.returnPct !== null && row.returnPct < 0;

                        return (
                            <div
                                key={row.year.label}
                                style={{ gridColumn: col, gridRow }}
                                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${isNow
                                    ? "ring-1 ring-zinc-300 dark:ring-zinc-500 bg-zinc-100 dark:bg-zinc-900"
                                    : "bg-zinc-50 dark:bg-zinc-900/50"
                                    }`}
                            >
                                {/* Rating bar */}
                                <div className={`w-1 self-stretch rounded-full flex-shrink-0 ${rs.dot}`} />

                                {/* Animal + year */}
                                <div className="flex items-center gap-2 w-28 flex-shrink-0">
                                    <span className="text-base">{animal.emoji}</span>
                                    <div>
                                        <div className="flex items-center gap-1">
                                            <span className="font-medium text-zinc-700 dark:text-zinc-200 text-xs">{row.year.label}</span>
                                            {isNow && (
                                                <span className="text-[9px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-medium">now</span>
                                            )}
                                        </div>
                                        <p className="text-[10px] text-zinc-400 dark:text-zinc-500">{animal.name}</p>
                                    </div>
                                </div>

                                {/* Rating */}
                                <span className={`text-[10px] font-semibold uppercase tracking-wider w-16 flex-shrink-0 ${rs.text}`}>
                                    {rs.label}
                                </span>

                                {/* Date range */}
                                {showDates && (
                                    <div className="hidden lg:block flex-shrink-0 w-44">
                                        <p className="text-[10px] text-zinc-400 dark:text-zinc-400 font-mono">
                                            {fmtIso(row.year.start)}
                                        </p>
                                        <p className="text-[10px] text-zinc-300 dark:text-zinc-500 font-mono">
                                            → {fmtIso(row.year.end)}
                                        </p>
                                    </div>
                                )}

                                {/* CNY + Western returns */}
                                {row.available ? (
                                    <div className="flex items-center gap-3 flex-1 justify-end">
                                        {/* CNY return */}
                                        {showCNY && (
                                            <div className="relative group text-right min-w-[56px] cursor-default">
                                                <p className="text-[10px] text-zinc-400 dark:text-zinc-500">CNY Return</p>
                                                <p className={`text-xs font-semibold font-mono ${isFuture ? "text-zinc-400 dark:text-zinc-500"
                                                    : returnPositive ? "text-green-600 dark:text-green-400"
                                                        : returnNegative ? "text-red-600 dark:text-red-400"
                                                            : "text-zinc-400 dark:text-zinc-500"
                                                    }`}>
                                                    {loading ? "…" : fmtReturn(row.returnPct)}
                                                </p>
                                                {(row.openPrice || row.closePrice) && (
                                                    <div className="pointer-events-none absolute bottom-full right-0 mb-2 z-20 hidden group-hover:block">
                                                        <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs shadow-xl whitespace-nowrap">
                                                            <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mb-1">CNY dates</p>
                                                            <p className="text-zinc-600 dark:text-zinc-400">
                                                                <span className="text-zinc-400 dark:text-zinc-600">Open </span>{fmtPrice(row.openPrice)}
                                                            </p>
                                                            <p className="text-zinc-600 dark:text-zinc-400 mt-0.5">
                                                                <span className="text-zinc-400 dark:text-zinc-600">{isFuture ? "Last " : "Close "}</span>{fmtPrice(row.closePrice)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* Western return — subtle comparison */}
                                        {showWest && (
                                            <div className="relative group text-right min-w-[56px] cursor-default">
                                                <p className="text-[10px] text-zinc-400 dark:text-zinc-400">Jan–Dec</p>
                                                <p className={`text-xs font-mono ${isFuture ? "text-zinc-300 dark:text-zinc-500"
                                                    : row.westernReturnPct !== null && row.westernReturnPct >= 0 ? "text-zinc-400 dark:text-zinc-400"
                                                        : row.westernReturnPct !== null && row.westernReturnPct < 0 ? "text-zinc-400 dark:text-zinc-400"
                                                            : "text-zinc-300 dark:text-zinc-500"
                                                    }`}>
                                                    {loading ? "…" : fmtReturn(row.westernReturnPct)}
                                                </p>
                                                {(row.westernOpenPrice || row.westernClosePrice) && (
                                                    <div className="pointer-events-none absolute bottom-full right-0 mb-2 z-20 hidden group-hover:block">
                                                        <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-xs shadow-xl whitespace-nowrap">
                                                            <p className="text-[10px] text-zinc-400 dark:text-zinc-500 mb-1">Jan 1 – Dec 31</p>
                                                            <p className="text-zinc-600 dark:text-zinc-400">
                                                                <span className="text-zinc-400 dark:text-zinc-600">Open </span>{fmtPrice(row.westernOpenPrice)}
                                                            </p>
                                                            <p className="text-zinc-600 dark:text-zinc-400 mt-0.5">
                                                                <span className="text-zinc-400 dark:text-zinc-600">{isFuture ? "Last " : "Close "}</span>{fmtPrice(row.westernClosePrice)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <p className="flex-1 text-right text-[10px] text-zinc-300 dark:text-zinc-600 italic">
                                        not yet launched
                                    </p>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Legend */}
            <div className="flex flex-wrap gap-4 pt-3 border-t border-zinc-100 dark:border-zinc-800 text-[11px] text-zinc-400 dark:text-zinc-500">
                {(Object.entries(RATING_STYLE) as [YearRating, typeof RATING_STYLE[YearRating]][]).map(([key, s]) => (
                    <div key={key} className="flex items-center gap-1.5">
                        <span className={`inline-block w-2 h-2 rounded-full ${s.dot}`} />
                        {s.label}
                    </div>
                ))}
                <span className="ml-auto">Cautious = coin's own zodiac year (Ben Ming Nian)</span>
            </div>
        </div>
    );
}
