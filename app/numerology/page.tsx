"use client";

import dynamic from "next/dynamic";
import { CoinEntry } from "../components/ZodiacWheel";
import ZodiacYearReturns, { CoinDef } from "../components/ZodiacYearReturns";
import PageHeader from "../components/PageHeader";

const ZodiacWheel = dynamic(() => import("../components/ZodiacWheel"), { ssr: false });

// Chinese zodiac cycles on a 12-year repeating pattern.
// Year % 12 maps to an animal index (offset calibrated to 2008 = Rat).
const ZODIAC_ANIMALS = [
    { name: "Rat", emoji: "🐀" },
    { name: "Ox", emoji: "🐂" },
    { name: "Tiger", emoji: "🐅" },
    { name: "Rabbit", emoji: "🐇" },
    { name: "Dragon", emoji: "🐉" },
    { name: "Snake", emoji: "🐍" },
    { name: "Horse", emoji: "🐎" },
    { name: "Goat", emoji: "🐐" },
    { name: "Monkey", emoji: "🐒" },
    { name: "Rooster", emoji: "🐓" },
    { name: "Dog", emoji: "🐕" },
    { name: "Pig", emoji: "🐖" },
];

// Chinese New Year dates (MM-DD) for relevant years.
// Dates before CNY still belong to the prior zodiac year.
const CNY: Record<number, string> = {
    2009: "01-26", 2010: "02-14", 2011: "02-03", 2012: "01-23",
    2013: "02-10", 2014: "01-31", 2015: "02-19", 2016: "02-08",
    2017: "01-28", 2018: "02-16", 2019: "02-05", 2020: "01-25",
    2021: "02-12", 2022: "02-01", 2023: "01-22", 2024: "02-10",
    2025: "01-29",
};

// 2008 was the Year of the Rat → index 0
function chineseZodiacIndex(isoDate: string): number {
    const calYear = parseInt(isoDate.slice(0, 4), 10);
    const monthDay = isoDate.slice(5); // "MM-DD"
    const cny = CNY[calYear];
    const zodiacYear = (cny && monthDay < cny) ? calYear - 1 : calYear;
    return ((zodiacYear - 2008) % 12 + 12) % 12;
}

function chineseZodiac(isoDate: string) {
    return ZODIAC_ANIMALS[chineseZodiacIndex(isoDate)];
}

type CoinInfo = {
    symbol: string;
    name: string;
    inceptionDate: string; // ISO YYYY-MM-DD
    inceptionNote: string; // e.g. "Genesis block" or "Mainnet launch"
};

const COINS: CoinInfo[] = [
    {
        symbol: "BTC",
        name: "Bitcoin",
        inceptionDate: "2009-01-03",
        inceptionNote: "Genesis block mined",
    },
    {
        symbol: "ETH",
        name: "Ethereum",
        inceptionDate: "2015-07-30",
        inceptionNote: "Frontier mainnet launch",
    },
    {
        symbol: "SOL",
        name: "Solana",
        inceptionDate: "2020-03-16",
        inceptionNote: "Mainnet beta launch",
    },
    {
        symbol: "BNB",
        name: "BNB",
        inceptionDate: "2017-07-25",
        inceptionNote: "ICO / token creation",
    },
    {
        symbol: "XRP",
        name: "XRP",
        inceptionDate: "2012-06-02",
        inceptionNote: "Ripple network launch",
    },
    {
        symbol: "DOGE",
        name: "Dogecoin",
        inceptionDate: "2013-12-08",
        inceptionNote: "Genesis block mined",
    },
    {
        symbol: "ADA",
        name: "Cardano",
        inceptionDate: "2017-09-29",
        inceptionNote: "Byron mainnet launch",
    },
    {
        symbol: "AVAX",
        name: "Avalanche",
        inceptionDate: "2020-09-21",
        inceptionNote: "Mainnet launch",
    },
    {
        symbol: "LINK",
        name: "Chainlink",
        inceptionDate: "2017-09-19",
        inceptionNote: "ICO / token creation",
    },
    {
        symbol: "LTC",
        name: "Litecoin",
        inceptionDate: "2011-10-08",
        inceptionNote: "Genesis block mined",
    },
];

function formatDate(iso: string) {
    const [year, month, day] = iso.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
    });
}

export default function NumerologyPage() {
    return (
        <div className="p-8">
            <PageHeader
                eyebrow="Sexagenary Cycle"
                title="Numerology"
                subtitle="Inception dates & Chinese zodiac for the top coins"
            />

            {/* Zodiac Wheel */}
            <div className="mb-10 panel bg-[var(--bg-subtle)] p-8 flex flex-col items-center">
                <h2 className="ruling-line w-full mb-7">
                    Zodiac Wheel — click a sign · hover for dates
                </h2>
                <ZodiacWheel
                    coins={COINS.map<CoinEntry>((coin) => ({
                        symbol: coin.symbol,
                        zodiacIndex: chineseZodiacIndex(coin.inceptionDate),
                    }))}
                />
            </div>

            {/* Year Returns */}
            <div className="mb-10">
                <ZodiacYearReturns
                    coins={COINS.map<CoinDef>((c) => ({
                        symbol: c.symbol,
                        name: c.name,
                        inceptionDate: c.inceptionDate,
                    }))}
                />
            </div>

            <div className="panel overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-[var(--border-dim)]">
                                {["Coin", "Inception Date", "Event", "Year", "Chinese Zodiac"].map((h) => (
                                    <th
                                        key={h}
                                        className="text-left px-6 py-3 text-xs font-medium text-[var(--fg-dim)] whitespace-nowrap"
                                    >
                                        {h}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {COINS.map((coin) => {
                                const year = parseInt(coin.inceptionDate.split("-")[0], 10);
                                const zodiac = chineseZodiac(coin.inceptionDate);
                                return (
                                    <tr
                                        key={coin.symbol}
                                        className="border-b border-[var(--border-dim)] last:border-0"
                                    >
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                                <span className="font-medium text-[var(--fg)]">
                                                    {coin.symbol}
                                                </span>
                                                <span className="text-xs text-[var(--fg-dim)]">
                                                    {coin.name}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 font-mono text-[var(--fg)] whitespace-nowrap">
                                            {formatDate(coin.inceptionDate)}
                                        </td>
                                        <td className="px-6 py-4 text-[var(--fg-muted)] whitespace-nowrap">
                                            {coin.inceptionNote}
                                        </td>
                                        <td className="px-6 py-4 font-mono text-[var(--fg-muted)] whitespace-nowrap">
                                            {year}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="flex items-center gap-2">
                                                <span className="text-xl">{zodiac.emoji}</span>
                                                <span className="text-[var(--fg)]">
                                                    {zodiac.name}
                                                </span>
                                            </span>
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
