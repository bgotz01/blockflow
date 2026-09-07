"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import RatioChart from "../../components/RatioChart";
import { useTheme } from "../../providers";

const DEFAULT_BASE = "BTC";
const DEFAULT_QUOTE = "NDX";

export default function LocalRatioPage() {
    const router = useRouter();
    const { theme } = useTheme();
    const [assets, setAssets] = useState<string[]>([]);
    const [base, setBase] = useState(DEFAULT_BASE);
    const [quote, setQuote] = useState(DEFAULT_QUOTE);
    const [latestCandle, setLatestCandle] = useState<string | null>(null);

    useEffect(() => {
        fetch("/api/db/assets").then((r) => r.json()).then(setAssets).catch(() => { });
    }, []);

    useEffect(() => {
        fetch(`/api/db/candles-daily/${base}`)
            .then(r => r.json())
            .then(data => {
                if (Array.isArray(data) && data.length > 0) {
                    const latest = data[data.length - 1];
                    setLatestCandle(
                        new Date(latest.openTime).toLocaleDateString("en-US", {
                            month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
                        })
                    );
                }
            })
            .catch(() => { });
    }, [base]);

    return (
        <div className="p-8">
            <div className="flex items-center gap-4 mb-6 flex-wrap gap-y-3">
                <button
                    onClick={() => router.push("/localchart/BTC")}
                    className="flex items-center gap-1.5 text-sm text-[var(--fg-dim)] hover:text-[var(--fg)] transition-colors"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6" />
                    </svg>
                    Back
                </button>

                <select
                    value={base}
                    onChange={(e) => setBase(e.target.value)}
                    className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-transparent text-sm font-medium text-[var(--fg)] focus:outline-none focus:ring-1 focus:ring-[var(--gold)] cursor-pointer"
                >
                    {assets.length === 0 && <option value={base}>{base}</option>}
                    {assets.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>

                <span className="text-sm text-[var(--fg-dim)]">/</span>

                <select
                    value={quote}
                    onChange={(e) => setQuote(e.target.value)}
                    className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-transparent text-sm font-medium text-[var(--fg)] focus:outline-none focus:ring-1 focus:ring-[var(--gold)] cursor-pointer"
                >
                    {assets.length === 0 && <option value={quote}>{quote}</option>}
                    {assets.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>

                <button
                    onClick={() => { const prev = base; setBase(quote); setQuote(prev); }}
                    className="p-1.5 rounded-md border border-[var(--border)] text-[var(--fg-dim)] hover:text-[var(--fg)] transition-colors"
                    title="Flip"
                >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M7 16V4m0 0L3 8m4-4l4 4" />
                        <path d="M17 8v12m0 0l4-4m-4 4l-4-4" />
                    </svg>
                </button>
            </div>

            {latestCandle && (
                <p className="text-[0.65rem] data-mono text-[var(--fg-dim)] mb-4">
                    candle data ({base}): {latestCandle}
                </p>
            )}

            <RatioChart baseSymbol={base} quoteSymbol={quote} />
        </div>
    );
}
