"use client";

import { useParams } from "next/navigation";
import { useTheme } from "../../providers";
import TradingViewWidget from "../../components/TradingViewWidget";
import PageHeader from "../../components/PageHeader";

// Map coin names to TradingView symbols (Bybit perps as default, good liquidity)
function toTVSymbol(symbol: string): string {
    const upper = symbol.toUpperCase();
    // Use Bybit perpetuals — closest to Hyperliquid perp pricing
    return `BYBIT:${upper}USDT.P`;
}

export default function TradingViewPage() {
    const { symbol } = useParams<{ symbol: string }>();
    const { theme } = useTheme();

    const tvSymbol = toTVSymbol(symbol);

    return (
        <div className="p-8">
            <PageHeader
                back={{ href: `/chart/${symbol}`, label: "Chart" }}
                eyebrow="via TradingView"
                title={`${symbol.toUpperCase()}-PERP`}
            />

            {/* Chart */}
            <div className="panel overflow-hidden">
                <TradingViewWidget symbol={tvSymbol} isDark={theme === "dark"} />
            </div>

            <p className="mt-3 text-xs text-[var(--fg-dim)]">
                Showing {tvSymbol} — you can change the symbol directly in the chart toolbar.
            </p>
        </div>
    );
}
