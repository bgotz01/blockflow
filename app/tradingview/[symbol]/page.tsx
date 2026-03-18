"use client";

import { useParams, useRouter } from "next/navigation";
import { useTheme } from "../../providers";
import TradingViewWidget from "../../components/TradingViewWidget";

// Map coin names to TradingView symbols (Bybit perps as default, good liquidity)
function toTVSymbol(symbol: string): string {
    const upper = symbol.toUpperCase();
    // Use Bybit perpetuals — closest to Hyperliquid perp pricing
    return `BYBIT:${upper}USDT.P`;
}

export default function TradingViewPage() {
    const { symbol } = useParams<{ symbol: string }>();
    const router = useRouter();
    const { theme } = useTheme();

    const tvSymbol = toTVSymbol(symbol);

    return (
        <div className="p-8">
            {/* Header */}
            <div className="flex items-center gap-4 mb-6">
                <button
                    onClick={() => router.back()}
                    className="flex items-center gap-1.5 text-sm text-zinc-400 dark:text-zinc-500 hover:text-black dark:hover:text-white transition-colors"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6" />
                    </svg>
                    Back
                </button>
                <div className="flex items-baseline gap-3">
                    <h1 className="text-xl font-semibold text-black dark:text-white tracking-tight">
                        {symbol.toUpperCase()}-PERP
                    </h1>
                    <span className="text-xs text-zinc-400 dark:text-zinc-500">via TradingView</span>
                </div>
            </div>

            {/* Chart */}
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <TradingViewWidget symbol={tvSymbol} isDark={theme === "dark"} />
            </div>

            <p className="mt-3 text-xs text-zinc-400 dark:text-zinc-500">
                Showing {tvSymbol} — you can change the symbol directly in the chart toolbar.
            </p>
        </div>
    );
}
