"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import PageHeader from "../components/PageHeader";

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
            <PageHeader
                eyebrow="Celestial Mechanics"
                title="Astro Cycles"
                subtitle="Astronomical event backtests against BTC price data"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
                {PAGES.map((p) => (
                    <Link
                        key={p.href}
                        href={p.href}
                        className="group panel panel-cornered p-7 hover:border-[var(--gold-dim)] transition-colors"
                    >
                        <div className="flex items-center gap-3 mb-3">
                            <span className="text-2xl">{p.emoji}</span>
                            <h2 className="text-sm tracking-[0.1em] uppercase text-[var(--fg)]
                                           group-hover:text-[var(--gold)] transition-colors">
                                {p.label}
                            </h2>
                        </div>
                        <p className="text-xs text-[var(--fg-dim)] leading-relaxed">
                            {p.desc}
                        </p>
                    </Link>
                ))}
            </div>
        </div>
    );
}
