"use client";

import dynamic from "next/dynamic";
import { CoinEntry } from "../components/ZodiacWheel";
import ZodiacYearReturns, { CoinDef } from "../components/ZodiacYearReturns";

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
            <div className="mb-8">
                <h1 className="text-xl font-semibold text-black dark:text-white tracking-tight">
                    Numerology
                </h1>
                <p className="text-sm text-zinc-400 dark:text-zinc-500 mt-1">
                    Inception dates &amp; Chinese zodiac for the top coins
                </p>
            </div>

            {/* Zodiac Wheel */}
            <div className="mb-10 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-8 flex flex-col items-center">
                <h2 className="text-sm font-medium text-zinc-500 dark:text-zinc-400 mb-6 tracking-wide uppercase">
                    Zodiac Wheel — click a sign to see year outlook · hover for dates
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

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-zinc-100 dark:border-zinc-800">
                                {["Coin", "Inception Date", "Event", "Year", "Chinese Zodiac"].map((h) => (
                                    <th
                                        key={h}
                                        className="text-left px-6 py-3 text-xs font-medium text-zinc-400 dark:text-zinc-500 whitespace-nowrap"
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
                                        className="border-b border-zinc-50 dark:border-zinc-900 last:border-0"
                                    >
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                                <span className="font-medium text-black dark:text-white">
                                                    {coin.symbol}
                                                </span>
                                                <span className="text-xs text-zinc-400 dark:text-zinc-500">
                                                    {coin.name}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 font-mono text-zinc-700 dark:text-zinc-300 whitespace-nowrap">
                                            {formatDate(coin.inceptionDate)}
                                        </td>
                                        <td className="px-6 py-4 text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                                            {coin.inceptionNote}
                                        </td>
                                        <td className="px-6 py-4 font-mono text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                                            {year}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="flex items-center gap-2">
                                                <span className="text-xl">{zodiac.emoji}</span>
                                                <span className="text-zinc-700 dark:text-zinc-300">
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
