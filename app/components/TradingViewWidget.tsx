"use client";

import { useEffect, useRef } from "react";
import { chartTheme } from "../lib/chartTheme";

type Props = {
    symbol: string; // e.g. "BINANCE:BTCUSDT" or "BYBIT:BTCUSDT.P"
    isDark: boolean;
};

export default function TradingViewWidget({ symbol, isDark }: Props) {
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!containerRef.current) return;
        containerRef.current.innerHTML = "";

        const script = document.createElement("script");
        script.src = "https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";
        script.type = "text/javascript";
        script.async = true;
        script.innerHTML = JSON.stringify({
            symbol,
            interval: "D",
            timezone: "Etc/UTC",
            theme: isDark ? "dark" : "light",
            style: "1",
            locale: "en",
            backgroundColor: chartTheme(isDark).bg,
            gridColor: chartTheme(isDark).grid,
            hide_top_toolbar: false,
            hide_legend: false,
            save_image: false,
            withdateranges: true,
            allow_symbol_change: true,
            autosize: true,
        });

        containerRef.current.appendChild(script);
    }, [symbol, isDark]);

    return (
        <div className="tradingview-widget-container w-full h-[600px]">
            <div ref={containerRef} className="w-full h-full" />
        </div>
    );
}
