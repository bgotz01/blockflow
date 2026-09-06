"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PAGES = [
    {
        href: "/astro-cycles/moon",
        label: "Moon Cycles",
        emoji: "🌕",
        desc: "BTC returns across the four lunar quarters — New Moon, First Quarter, Full Moon, Last Quarter.",
    },
    {
        href: "/astro-cycles/eclipses",
        label: "Eclipses",
        emoji: "🌑",
        desc: "Solar and lunar eclipse dates backtested against BTC price performance over multiple windows.",
    },
];

export default function AstroCyclesIndex() {
    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-xl font-semibold text-black dark:text-white tracking-tight">
                    Astro Cycles
                </h1>
                <p className="text-sm text-zinc-400 dark:text-zinc-500 mt-1">
                    Astronomical event backtests against BTC price data
                </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
                {PAGES.map((p) => (
                    <Link
                        key={p.href}
                        href={p.href}
                        className="group rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors"
                    >
                        <div className="flex items-center gap-3 mb-3">
                            <span className="text-2xl">{p.emoji}</span>
                            <h2 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 group-hover:text-black dark:group-hover:text-white transition-colors">
                                {p.label}
                            </h2>
                        </div>
                        <p className="text-xs text-zinc-400 dark:text-zinc-500 leading-relaxed">
                            {p.desc}
                        </p>
                    </Link>
                ))}
            </div>
        </div>
    );
}
