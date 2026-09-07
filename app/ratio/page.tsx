"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import RatioChart from "../components/RatioChart";
import { useTheme } from "../providers";
const DEFAULT_BASE = "BTC";
const DEFAULT_QUOTE = "NDX";

export default function RatioPage() {
    const router = useRouter();
    const { theme } = useTheme();
    const [assets, setAssets] = useState<string[]>([]);
    const [base, setBase] = useState(DEFAULT_BASE);
    const [quote, setQuote] = useState(DEFAULT_QUOTE);

    useEffect(() => {
        fetch("/api/db/assets").then((r) => r.json()).then(setAssets).catch(() => { });
    }, []);

    return (
        <div className="p-8">
            {/* Header */}
            <div className="flex items-center gap-4 mb-6 flex-wrap gap-y-3">
                <button
                    onClick={() => router.push("/")}
                    className="flex items-center gap-1.5 text-sm text-[var(--fg-dim)] hover:text-[var(--fg)] transition-colors"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6" />
                    </svg>
                    Back
                </button>

                {/* Base dropdown */}
                <select
                    value={base}
                    onChange={(e) => setBase(e.target.value)}
                    className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-transparent text-sm font-medium text-[var(--fg)] focus:outline-none focus:ring-1 focus:ring-[var(--gold)] cursor-pointer"
                >
                    {assets.length === 0 && <option value={base}>{base}</option>}
                    {assets.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>

                <span className="text-sm text-[var(--fg-dim)]">/</span>

                {/* Quote dropdown */}
                <select
                    value={quote}
                    onChange={(e) => setQuote(e.target.value)}
                    className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-transparent text-sm font-medium text-[var(--fg)] focus:outline-none focus:ring-1 focus:ring-[var(--gold)] cursor-pointer"
                >
                    {assets.length === 0 && <option value={quote}>{quote}</option>}
                    {assets.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>

                <span className="text-sm font-medium text-[var(--fg)]">
                    {base}/{quote} Ratio
                </span>
            </div>

            <RatioChart baseSymbol={base} quoteSymbol={quote} />
        </div>
    );
}
