"use client";

import Link from "next/link";
import dynamic from "next/dynamic";

const EclipseBacktest = dynamic(() => import("../../components/EclipseBacktest"), { ssr: false });

export default function EclipsesPage() {
    return (
        <div className="p-8">
            <div className="mb-6">
                <Link href="/astro-cycles" className="text-xs text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300 transition-colors">
                    ← Astro Cycles
                </Link>
                <h1 className="text-xl font-semibold text-black dark:text-white tracking-tight mt-2">
                    Eclipses
                </h1>
                <p className="text-sm text-zinc-400 dark:text-zinc-500 mt-1">
                    Solar &amp; lunar eclipse backtests · BTC price returns
                </p>
            </div>
            <EclipseBacktest />
        </div>
    );
}
