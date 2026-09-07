"use client";

import { useState, useRef } from "react";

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

// The 12-year cycle starting from 2020 (Rat = index 0)
// Each entry: { animalIndex, calendarYear, dateRange }
const YEAR_CYCLE = [
    { animalIndex: 0, year: 2020, dates: "Jan 25, 2020 – Feb 11, 2021" },
    { animalIndex: 1, year: 2021, dates: "Feb 12, 2021 – Jan 31, 2022" },
    { animalIndex: 2, year: 2022, dates: "Feb 1, 2022 – Jan 21, 2023" },
    { animalIndex: 3, year: 2023, dates: "Jan 22, 2023 – Feb 9, 2024" },
    { animalIndex: 4, year: 2024, dates: "Feb 10, 2024 – Jan 28, 2025" },
    { animalIndex: 5, year: 2025, dates: "Jan 29, 2025 – Feb 16, 2026" },
    { animalIndex: 6, year: 2026, dates: "Feb 17, 2026 – Feb 5, 2027" },
    { animalIndex: 7, year: 2027, dates: "Feb 6, 2027 – Jan 25, 2028" },
    { animalIndex: 8, year: 2028, dates: "Jan 26, 2028 – Feb 12, 2029" },
    { animalIndex: 9, year: 2029, dates: "Feb 13, 2029 – Feb 2, 2030" },
    { animalIndex: 10, year: 2030, dates: "Feb 3, 2030 – Jan 22, 2031" },
    { animalIndex: 11, year: 2031, dates: "Jan 22, 2031 – Feb 10, 2032" },
];

// Traditional compatibility: best = trine partners, good = secondary affinity, conflict = opposite
const COMPATIBILITY: Record<number, { best: number[]; good: number[]; conflict: number[] }> = {
    0: { best: [4, 8], good: [3, 11], conflict: [6] }, // Rat
    1: { best: [5, 9], good: [0, 11], conflict: [7] }, // Ox
    2: { best: [6, 10], good: [0, 3], conflict: [8] }, // Tiger
    3: { best: [7, 11], good: [2, 11], conflict: [9] }, // Rabbit
    4: { best: [0, 8], good: [3, 7], conflict: [10] }, // Dragon
    5: { best: [1, 9], good: [4, 7], conflict: [11] }, // Snake
    6: { best: [2, 10], good: [5, 7], conflict: [0] }, // Horse
    7: { best: [3, 11], good: [3, 6], conflict: [1] }, // Goat
    8: { best: [0, 4], good: [9, 11], conflict: [2] }, // Monkey
    9: { best: [1, 5], good: [8, 11], conflict: [3] }, // Rooster
    10: { best: [2, 6], good: [0, 9], conflict: [4] }, // Dog
    11: { best: [3, 7], good: [0, 8], conflict: [5] }, // Pig
};

type YearRating = "good" | "neutral" | "cautious" | "difficult";

// Rate how a given year (by its animal index) affects a sign
function rateYear(signIndex: number, yearAnimalIndex: number): YearRating {
    if (signIndex === yearAnimalIndex) return "cautious"; // your own year = traditionally challenging
    const c = COMPATIBILITY[signIndex];
    if (c.best.includes(yearAnimalIndex)) return "good";
    if (c.good.includes(yearAnimalIndex)) return "good";
    if (c.conflict.includes(yearAnimalIndex)) return "difficult";
    return "neutral";
}

const YEAR_RATING_STYLES: Record<YearRating, { bar: string; label: string; text: string }> = {
    good: { bar: "bg-[var(--up)]", label: "Good", text: "text-[var(--up)]" },
    neutral: { bar: "bg-[var(--fg-dim)]", label: "Neutral", text: "text-[var(--fg-dim)]" },
    cautious: { bar: "bg-[var(--gold)]", label: "Cautious", text: "text-[var(--gold)]" },
    difficult: { bar: "bg-[var(--down)]", label: "Difficult", text: "text-[var(--down)]" },
};

type MatchLevel = "selected" | "best" | "good" | "conflict" | "neutral" | "none";

function getMatchLevel(selected: number | null, index: number): MatchLevel {
    if (selected === null) return "none";
    if (selected === index) return "selected";
    const c = COMPATIBILITY[selected];
    if (c.best.includes(index)) return "best";
    if (c.good.includes(index)) return "good";
    if (c.conflict.includes(index)) return "conflict";
    return "neutral";
}

/* The wheel is inline SVG, so it can read the theme tokens directly and
   follows light/dark without a second palette. */
const SLICE_COLORS: Record<MatchLevel, { fill: string; stroke: string; text: string }> = {
    selected: { fill: "var(--gold)", stroke: "var(--gold-bright)", text: "var(--bg)" },
    best: { fill: "var(--up)", stroke: "var(--up)", text: "var(--bg)" },
    good: { fill: "var(--blue-bright)", stroke: "var(--blue-bright)", text: "var(--bg)" },
    conflict: { fill: "var(--down)", stroke: "var(--down)", text: "var(--bg)" },
    neutral: { fill: "var(--bg-raised)", stroke: "var(--border)", text: "var(--fg-dim)" },
    none: { fill: "var(--bg-inset)", stroke: "var(--border)", text: "var(--fg-muted)" },
};

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

const SLICE_DEG = 360 / 12;
const CX = 240;
const CY = 240;
const OUTER_R = 210;
const INNER_R = 68;
const EMOJI_R = 155;
const NAME_R = 195;

export type CoinEntry = {
    symbol: string;
    zodiacIndex: number;
};

type Props = {
    coins?: CoinEntry[];
};

type TooltipState = {
    animalIndex: number;
    x: number;
    y: number;
} | null;

// Current year animal index (2026 = Horse = index 6)
const CURRENT_YEAR_ANIMAL = 6;

export default function ZodiacWheel({ coins = [] }: Props) {
    const [selected, setSelected] = useState<number | null>(null);
    const [tooltip, setTooltip] = useState<TooltipState>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const selectedAnimal = selected !== null ? ANIMALS[selected] : null;

    // Map zodiacIndex → coins born under that sign (for wheel dots only)
    const coinsBySign: Record<number, CoinEntry[]> = {};
    for (const coin of coins) {
        if (!coinsBySign[coin.zodiacIndex]) coinsBySign[coin.zodiacIndex] = [];
        coinsBySign[coin.zodiacIndex].push(coin);
    }

    function handleMouseMove(e: React.MouseEvent, animalIndex: number) {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        setTooltip({ animalIndex, x: e.clientX - rect.left, y: e.clientY - rect.top });
    }

    return (
        <div ref={containerRef} className="flex flex-col items-center gap-6 w-full" style={{ position: "relative" }}>
            <svg
                width="480"
                height="480"
                viewBox="0 0 480 480"
                className="select-none"
                onMouseLeave={() => setTooltip(null)}
            >
                <circle cx={CX} cy={CY} r={OUTER_R + 6} fill="none" stroke="var(--gold-dim)" strokeWidth="1" opacity="0.6" />

                {ANIMALS.map((animal) => {
                    const startAngle = animal.index * SLICE_DEG;
                    const endAngle = startAngle + SLICE_DEG;
                    const midAngle = startAngle + SLICE_DEG / 2;
                    const level = getMatchLevel(selected, animal.index);
                    const colors = SLICE_COLORS[level];

                    const outerStart = polarToCartesian(CX, CY, OUTER_R, startAngle);
                    const outerEnd = polarToCartesian(CX, CY, OUTER_R, endAngle);
                    const innerStart = polarToCartesian(CX, CY, INNER_R, startAngle);
                    const innerEnd = polarToCartesian(CX, CY, INNER_R, endAngle);
                    const large = endAngle - startAngle > 180 ? 1 : 0;

                    const arcPath = [
                        `M ${innerStart.x} ${innerStart.y}`,
                        `L ${outerStart.x} ${outerStart.y}`,
                        `A ${OUTER_R} ${OUTER_R} 0 ${large} 1 ${outerEnd.x} ${outerEnd.y}`,
                        `L ${innerEnd.x} ${innerEnd.y}`,
                        `A ${INNER_R} ${INNER_R} 0 ${large} 0 ${innerStart.x} ${innerStart.y}`,
                        "Z",
                    ].join(" ");

                    const emojiPos = polarToCartesian(CX, CY, EMOJI_R, midAngle);
                    const namePos = polarToCartesian(CX, CY, NAME_R, midAngle);

                    const scale = (level === "selected" || level === "best") ? 1.04 : 1;
                    const svgTransform = scale !== 1
                        ? `translate(${CX} ${CY}) scale(${scale}) translate(${-CX} ${-CY})`
                        : undefined;

                    const sliceCoins = coinsBySign[animal.index] ?? [];
                    const DOT_R = INNER_R + 10;

                    return (
                        <g
                            key={animal.name}
                            onClick={() => setSelected(selected === animal.index ? null : animal.index)}
                            onMouseMove={(e) => handleMouseMove(e, animal.index)}
                            className="cursor-pointer"
                            transform={svgTransform}
                        >
                            <path
                                d={arcPath}
                                fill={colors.fill}
                                stroke={colors.stroke}
                                strokeWidth="1.5"
                                style={{ transition: "fill 0.2s, stroke 0.2s" }}
                            />
                            <text
                                x={emojiPos.x}
                                y={emojiPos.y}
                                textAnchor="middle"
                                dominantBaseline="middle"
                                fontSize="22"
                                opacity={level === "neutral" ? 0.4 : 1}
                                style={{ transition: "opacity 0.2s" }}
                            >
                                {animal.emoji}
                            </text>
                            <text
                                x={namePos.x}
                                y={namePos.y}
                                textAnchor="middle"
                                dominantBaseline="middle"
                                fontSize="8"
                                fill={colors.text}
                                fontFamily="sans-serif"
                                letterSpacing="0.5"
                                opacity={level === "neutral" ? 0.35 : 0.85}
                                transform={`rotate(${midAngle}, ${namePos.x}, ${namePos.y})`}
                                style={{ transition: "fill 0.2s, opacity 0.2s" }}
                            >
                                {animal.name.toUpperCase()}
                            </text>
                            {/* Coin ticker dots near the inner ring */}
                            {sliceCoins.map((coin, di) => {
                                const spread = SLICE_DEG / (sliceCoins.length + 1);
                                const dotAngle = startAngle + spread * (di + 1);
                                const dotPos = polarToCartesian(CX, CY, DOT_R, dotAngle);
                                return (
                                    <g key={coin.symbol}>
                                        <circle cx={dotPos.x} cy={dotPos.y} r={7} fill="var(--bg-inset)" stroke={colors.stroke} strokeWidth="1" />
                                        <text
                                            x={dotPos.x} y={dotPos.y}
                                            textAnchor="middle" dominantBaseline="middle"
                                            fontSize="5" fontFamily="sans-serif" fontWeight="bold"
                                            fill={level === "neutral" ? "var(--fg-dim)" : "var(--fg)"}
                                        >
                                            {coin.symbol}
                                        </text>
                                    </g>
                                );
                            })}
                        </g>
                    );
                })}

                {/* Inner hub */}
                <circle cx={CX} cy={CY} r={INNER_R} fill="var(--bg-inset)" stroke="var(--gold-dim)" strokeWidth="1.5" />
                {selectedAnimal ? (
                    <>
                        <text x={CX} y={CY - 12} textAnchor="middle" fontSize="32" dominantBaseline="middle">
                            {selectedAnimal.emoji}
                        </text>
                        <text x={CX} y={CY + 22} textAnchor="middle" dominantBaseline="middle"
                            fontSize="10" fill="var(--gold)" fontFamily="var(--font-display)" letterSpacing="2">
                            {selectedAnimal.name.toUpperCase()}
                        </text>
                    </>
                ) : (
                    <text x={CX} y={CY} textAnchor="middle" dominantBaseline="middle"
                        fontSize="10" fill="var(--fg-dim)" fontFamily="var(--font-mono)" letterSpacing="0.5">
                        SELECT
                    </text>
                )}
            </svg>

            {/* Hover tooltip */}
            {tooltip && (
                <div
                    className="pointer-events-none absolute z-10 panel px-3 py-2 text-xs shadow-xl"
                    style={{ left: tooltip.x + 14, top: tooltip.y - 10, transform: "translateY(-50%)", whiteSpace: "nowrap" }}
                >
                    <p className="font-semibold text-[var(--fg)] mb-0.5">
                        {ANIMALS[tooltip.animalIndex].emoji} Year of the {ANIMALS[tooltip.animalIndex].name}
                    </p>
                    <p className="text-[var(--fg-dim)]">{YEAR_CYCLE[tooltip.animalIndex].dates}</p>
                    {(coinsBySign[tooltip.animalIndex] ?? []).length > 0 && (
                        <p className="text-[var(--fg-dim)] mt-1">
                            Coins: {(coinsBySign[tooltip.animalIndex] ?? []).map((c) => c.symbol).join(", ")}
                        </p>
                    )}
                </div>
            )}

            {/* Legend */}
            <div className="flex flex-wrap justify-center gap-4 text-xs text-[var(--fg-dim)]">
                {([
                    { level: "selected", label: "Selected" },
                    { level: "best", label: "Best match" },
                    { level: "good", label: "Compatible" },
                    { level: "conflict", label: "Conflict" },
                ] as { level: MatchLevel; label: string }[]).map(({ level, label }) => (
                    <div key={level} className="flex items-center gap-1.5">
                        <span className="inline-block w-3 h-3 rounded-sm" style={{ background: SLICE_COLORS[level].fill }} />
                        {label}
                    </div>
                ))}
            </div>

            {/* Year-by-year outlook — shown when a sign is selected */}
            {selectedAnimal && selected !== null && (
                <div className="w-full max-w-2xl rounded-md border border-[var(--border-dim)] bg-[var(--bg)] p-5 text-sm">
                    <p className="text-[var(--fg)] font-medium mb-4">
                        {selectedAnimal.emoji} {selectedAnimal.name} — year outlook 2020–2031
                    </p>

                    <div className="grid grid-cols-2 gap-2" style={{ gridTemplateRows: "repeat(6, auto)" }}>
                        {YEAR_CYCLE.map((yr, idx) => {
                            const rating = rateYear(selected, yr.animalIndex);
                            const styles = YEAR_RATING_STYLES[rating];
                            const isNow = yr.animalIndex === CURRENT_YEAR_ANIMAL;
                            const animal = ANIMALS[yr.animalIndex];
                            const col = idx < 6 ? 1 : 2;
                            const row = idx < 6 ? idx + 1 : idx - 5;

                            return (
                                <div
                                    key={yr.year}
                                    style={{ gridColumn: col, gridRow: row }}
                                    className={`flex items-center gap-3 rounded-md px-3 py-2 ${isNow ? "ring-1 ring-[var(--gold)] bg-[var(--bg-surface)]" : "bg-[var(--bg-surface)]"
                                        }`}
                                >
                                    {/* Color bar */}
                                    <div className={`w-1 self-stretch rounded-full flex-shrink-0 ${styles.bar}`} />

                                    {/* Year + animal */}
                                    <div className="flex items-center gap-2 min-w-[90px]">
                                        <span className="text-base">{animal.emoji}</span>
                                        <div>
                                            <span className="font-medium text-[var(--fg)]">{yr.year}</span>
                                            {isNow && (
                                                <span className="ml-1.5 text-[9px] uppercase tracking-wider text-[var(--fg-dim)] font-medium">now</span>
                                            )}
                                            <p className="text-[10px] text-[var(--fg-dim)]">{animal.name}</p>
                                        </div>
                                    </div>

                                    {/* Date range */}
                                    <p className="text-[10px] text-[var(--fg-muted)] flex-1">{yr.dates}</p>

                                    {/* Rating badge */}
                                    <span className={`text-[10px] font-semibold uppercase tracking-wider ${styles.text}`}>
                                        {styles.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>

                    {/* Rating legend */}
                    <div className="flex flex-wrap gap-4 mt-4 pt-3 border-t border-[var(--border-dim)] text-[11px] text-[var(--fg-dim)]">
                        {(Object.entries(YEAR_RATING_STYLES) as [YearRating, typeof YEAR_RATING_STYLES[YearRating]][]).map(
                            ([key, s]) => (
                                <div key={key} className="flex items-center gap-1.5">
                                    <span className={`inline-block w-2 h-2 rounded-full ${s.bar}`} />
                                    <span>{s.label}</span>
                                </div>
                            )
                        )}
                        <span className="ml-auto">Cautious = your own year (Ben Ming Nian)</span>
                    </div>
                </div>
            )}
        </div>
    );
}
