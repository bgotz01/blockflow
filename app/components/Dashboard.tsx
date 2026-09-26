"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { MarketData } from "../lib/hyperliquid";
import type { SupplyData } from "../api/cg/supply/route";

function isTradFi(name: string) { return name.startsWith("xyz:"); }
function ticker(name: string) { return name.replace(/^xyz:/, ""); }

function fmt(n: string | number, decimals = 2) {
    const num = typeof n === "string" ? parseFloat(n) : n;
    if (isNaN(num)) return "—";
    if (num >= 1_000_000_000) return `$${(num / 1_000_000_000).toFixed(2)}B`;
    if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(1)}M`;
    if (num >= 1_000) return `$${num.toLocaleString("en-US", { maximumFractionDigits: decimals })}`;
    return `$${num.toFixed(decimals > 4 ? decimals : 4)}`;
}

function fmtSupply(n: number | null | undefined): string {
    if (n == null) return "—";
    if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(2)}B`;
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return String(n);
}

function fmtPrice(n: string | number) {
    const num = typeof n === "string" ? parseFloat(n) : n;
    if (isNaN(num)) return "—";
    if (num >= 1000) return `$${num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    if (num >= 1) return `$${num.toFixed(2)}`;
    return `$${num.toFixed(4)}`;
}

function fmtFunding(n: string) {
    const num = parseFloat(n) * 100;
    return `${num >= 0 ? "+" : ""}${num.toFixed(4)}%`;
}

type Mode = "crypto" | "tradfi";
type TradFiFilter = "all" | "macro" | "stocks";

// Tickers (without the xyz: prefix) that are macro instruments:
// equity indexes and commodities traded as perps on Hyperliquid xyz dex
const MACRO_TICKERS = new Set([
    // Equity indexes
    "XYZ100",  // NASDAQ 100
    "ES",      // S&P 500 futures
    "SPX",     // S&P 500
    "NDX",     // NASDAQ 100
    "DJI",     // Dow Jones
    "RUT",     // Russell 2000
    "VIX",     // Volatility Index
    "NKY",     // Nikkei 225
    "DAX",     // DAX
    "FTSE",    // FTSE 100
    "CAC",     // CAC 40
    // Commodities
    "GOLD",    // Gold
    "SILVER",  // Silver
    "XAU",     // Gold (alt ticker)
    "XAG",     // Silver (alt ticker)
    "CL",      // Crude oil WTI
    "OIL",     // Oil
    "NG",      // Natural gas
    "HG",      // Copper
    "WHEAT",   // Wheat
    "CORN",    // Corn
    // FX / rates
    "DXY",     // US Dollar Index
    "TNX",     // 10-year Treasury yield
    "TLT",     // Long-dated Treasury ETF
    "GLD",     // Gold ETF
    "SLV",     // Silver ETF
    "USO",     // Oil ETF
    "SPY",     // S&P 500 ETF  — macro ETF
    "QQQ",     // NASDAQ ETF   — macro ETF
    "IWM",     // Russell ETF  — macro ETF
]);

const CRYPTO_HEADERS = ["Pair", "Market Cap", "Mark Price", "24h Change", "Volume", "Open Interest", "Funding", "Circ. Supply"];
const TRADFI_HEADERS = ["Pair", "Mark Price", "24h Change", "Volume", "Open Interest", "Funding"];

/* ── Stat plate ─────────────────────────────────────────────────
   One reading, engraved: gold caption above a monospaced figure.
──────────────────────────────────────────────────────────────── */
function StatCard({ label, value, sub, loading }: {
    label: string;
    value: string;
    sub?: string;
    loading: boolean;
}) {
    return (
        <div className="stat-card animate-fade-in">
            <p className="eyebrow">{label}</p>
            <p className={`stat-value ${loading ? "animate-pulse" : ""}`}>{value}</p>
            {!loading && sub && (
                <p className="data-mono text-xs text-[var(--cyan)]">{sub}</p>
            )}
        </div>
    );
}

/* ── Main ────────────────────────────────────────────────────── */
export default function Dashboard() {
    const router = useRouter();
    const [mode, setMode] = useState<Mode>("crypto");
    const [tradFiFilter, setTradFiFilter] = useState<TradFiFilter>("all");
    const [markets, setMarkets] = useState<MarketData[]>([]);
    const [tradfiMarkets, setTradfiMarkets] = useState<MarketData[]>([]);
    const [loading, setLoading] = useState(true);
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    const [supplyMap, setSupplyMap] = useState<Record<string, SupplyData>>({});

    const fetchMarkets = useCallback(async () => {
        try {
            const [cryptoRes, tradfiRes] = await Promise.all([
                fetch("/api/hl/markets"),
                fetch("/api/hl/markets?dex=xyz"),
            ]);
            const cryptoData: MarketData[] = await cryptoRes.json();
            const tradfiData: MarketData[] = await tradfiRes.json();
            cryptoData.sort((a, b) => parseFloat(b.volume24h) - parseFloat(a.volume24h));
            tradfiData.sort((a, b) => parseFloat(b.volume24h) - parseFloat(a.volume24h));
            setMarkets(cryptoData);
            setTradfiMarkets(tradfiData);
            setLastUpdated(new Date());
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchMarkets();
        const id = setInterval(fetchMarkets, 10_000);
        return () => clearInterval(id);
    }, [fetchMarkets]);

    const cryptoTop = markets.filter(m => !["VVV", "WLD", "XPL", "ASTER"].includes(m.name)).slice(0, 10);

    const filteredTradfi = tradfiMarkets.filter(m => {
        const t = ticker(m.name);
        if (tradFiFilter === "macro") return MACRO_TICKERS.has(t);
        if (tradFiFilter === "stocks") return !MACRO_TICKERS.has(t);
        return true;
    });
    const tradfiTop = filteredTradfi.slice(0, 10);
    const visibleTop = mode === "crypto" ? cryptoTop : tradfiTop;
    const topSymbolsKey = visibleTop.map(m => m.name).join(",");

    useEffect(() => {
        if (!topSymbolsKey) return;
        fetch(`/api/cg/supply?symbols=${topSymbolsKey}`)
            .then(r => r.json())
            .then((data: SupplyData[]) => {
                const map: Record<string, SupplyData> = {};
                for (const d of data) map[d.symbol] = d;
                setSupplyMap(prev => ({ ...prev, ...map }));
            })
            .catch(() => { });
    }, [topSymbolsKey]);

    /* stats */
    const cryptoMarkets = markets;
    const totalVolume = cryptoMarkets.reduce((s, m) => s + parseFloat(m.volume24h), 0);
    const totalOI = cryptoMarkets.reduce((s, m) => s + parseFloat(m.openInterest) * parseFloat(m.markPx), 0);
    const avgFunding = cryptoMarkets.length
        ? cryptoMarkets.reduce((s, m) => s + parseFloat(m.funding), 0) / cryptoMarkets.length : 0;
    const gainers = cryptoMarkets.filter(m => m.change24h > 0).length;

    const tradfiVolume = tradfiTop.reduce((s, m) => s + parseFloat(m.volume24h), 0);
    const tradfiOI = tradfiTop.reduce((s, m) => s + parseFloat(m.openInterest) * parseFloat(m.markPx), 0);
    const tradfiAvgFunding = tradfiTop.length
        ? tradfiTop.reduce((s, m) => s + parseFloat(m.funding), 0) / tradfiTop.length : 0;
    const tradfiGainers = tradfiTop.filter(m => m.change24h > 0).length;

    const cryptoStats = [
        { label: "Total Volume (24h)", value: loading ? "—" : fmt(totalVolume) },
        { label: "Open Interest", value: loading ? "—" : fmt(totalOI) },
        { label: "Markets", value: loading ? "—" : String(cryptoMarkets.length), sub: `${gainers} gaining` },
        { label: "Avg Funding Rate", value: loading ? "—" : fmtFunding(String(avgFunding)) },
    ];
    const tradfiStats = [
        { label: "Total Volume (24h)", value: loading ? "—" : fmt(tradfiVolume) },
        { label: "Open Interest", value: loading ? "—" : fmt(tradfiOI) },
        { label: "Assets", value: loading ? "—" : String(tradfiTop.length), sub: tradfiTop.length ? `${tradfiGainers} gaining` : undefined },
        { label: "Avg Funding Rate", value: loading ? "—" : fmtFunding(String(tradfiAvgFunding)) },
    ];
    const stats = mode === "crypto" ? cryptoStats : tradfiStats;

    return (
        <div className="p-8">

            {/* ── Header cartouche ── */}
            <div className="mb-7 flex items-end justify-between gap-4 flex-wrap">
                <div>
                    <p className="eyebrow mb-1.5">Hyperliquid Perpetuals</p>
                    <h1 className="text-[1.6rem] text-[var(--fg)]">Market Overview</h1>
                    <p className="text-xs mt-1.5 text-[var(--fg-muted)]">
                        {mode === "crypto"
                            ? "Perpetual futures — live market data"
                            : tradFiFilter === "macro"
                                ? "Indexes & commodities perps — live"
                                : tradFiFilter === "stocks"
                                    ? "Tokenised stock perps — live"
                                    : "Tokenised stock & ETF perps — live"}
                    </p>
                </div>

                <div className="flex flex-col items-end gap-2.5">
                    <div className="segmented" role="group" aria-label="Market type">
                        {(["crypto", "tradfi"] as Mode[]).map(m => (
                            <button
                                key={m}
                                type="button"
                                onClick={() => setMode(m)}
                                className="segmented-item"
                                data-active={mode === m}
                                aria-pressed={mode === m}
                            >
                                {m === "crypto" ? "Crypto" : "TradFi"}
                            </button>
                        ))}
                    </div>

                    {mode === "tradfi" && (
                        <div className="segmented" role="group" aria-label="TradFi category">
                            {(["all", "macro", "stocks"] as TradFiFilter[]).map(f => (
                                <button
                                    key={f}
                                    type="button"
                                    onClick={() => setTradFiFilter(f)}
                                    className="segmented-item"
                                    data-active={tradFiFilter === f}
                                    aria-pressed={tradFiFilter === f}
                                >
                                    {f === "all" ? "All" : f === "macro" ? "Macro" : "Stocks"}
                                </button>
                            ))}
                        </div>
                    )}

                    {lastUpdated && (
                        <div className="flex flex-col items-end gap-0.5">
                            <span
                                className="text-[0.65rem] data-mono text-[var(--fg-dim)] cursor-default relative group"
                                title=""
                            >
                                {lastUpdated.toLocaleString("en-US", {
                                    month: "short", day: "numeric", year: "numeric",
                                    hour: "numeric", minute: "2-digit", second: "2-digit",
                                    timeZone: "UTC",
                                })} UTC
                                {/* Tooltip */}
                                <span className="pointer-events-none absolute bottom-full right-0 mb-1.5
                                                 hidden group-hover:flex flex-col gap-0.5
                                                 bg-[var(--bg-raised)] border border-[var(--border)]
                                                 rounded px-2.5 py-1.5 shadow-lg whitespace-nowrap z-50">
                                    <span className="text-[0.6rem] data-mono text-[var(--fg-dim)]">
                                        NYC&nbsp;&nbsp;{lastUpdated.toLocaleString("en-US", {
                                            hour: "numeric", minute: "2-digit", second: "2-digit",
                                            timeZone: "America/New_York",
                                        })}
                                    </span>
                                    <span className="text-[0.6rem] data-mono text-[var(--fg-dim)]">
                                        TYO&nbsp;&nbsp;{lastUpdated.toLocaleString("en-US", {
                                            hour: "numeric", minute: "2-digit", second: "2-digit",
                                            timeZone: "Asia/Tokyo",
                                        })}
                                    </span>
                                </span>
                            </span>
                        </div>
                    )}
                </div>
            </div>

            <div className="rule-gold mb-7" />

            {/* ── Stat plates ── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {stats.map(({ label, value, sub }) => (
                    <StatCard key={label} label={label} value={value}
                        sub={sub} loading={loading} />
                ))}
            </div>

            {/* ── The ledger ── */}
            <div className="panel panel-gilded overflow-hidden">
                <div className="panel-head">
                    <h2 className="panel-head-title">
                        {mode === "crypto"
                            ? "Top Markets by Volume"
                            : tradFiFilter === "macro"
                                ? "Macro Markets by Volume"
                                : tradFiFilter === "stocks"
                                    ? "Stock Markets by Volume"
                                    : "TradFi Markets by Volume"}
                    </h2>
                    <div className="flex items-center gap-2">
                        <span className="live-dot" />
                        <span className="data-mono text-[0.65rem] tracking-[0.1em] text-[var(--fg-dim)]">
                            live · 10s
                        </span>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="ledger">
                        <thead>
                            <tr>
                                {(mode === "crypto" ? CRYPTO_HEADERS : TRADFI_HEADERS).map(h => <th key={h}>{h}</th>)}
                            </tr>
                        </thead>

                        <tbody>
                            {loading
                                ? Array.from({ length: 8 }).map((_, i) => (
                                    <tr key={i}>
                                        {Array.from({ length: mode === "crypto" ? 8 : 6 }).map((_, j) => (
                                            <td key={j}>
                                                <div className="h-3.5 rounded-sm animate-pulse
                                                                bg-[var(--bg-raised)]"
                                                    style={{ width: 60 + (j * 7) % 40 }} />
                                            </td>
                                        ))}
                                    </tr>
                                ))
                                : visibleTop.length === 0 && mode === "tradfi"
                                    ? (
                                        <tr>
                                            <td colSpan={6}
                                                className="!px-6 !py-12 text-center !whitespace-normal
                                                           text-[var(--fg-muted)]">
                                                {tradFiFilter === "macro"
                                                    ? "No macro markets available."
                                                    : tradFiFilter === "stocks"
                                                        ? "No stock markets available."
                                                        : "No TradFi markets available."}
                                            </td>
                                        </tr>
                                    )
                                    : visibleTop.map((m) => {
                                        const displayName = isTradFi(m.name) ? ticker(m.name) : m.name;
                                        const pair = `${displayName}-PERP`;
                                        const isUp = m.change24h >= 0;
                                        const fundingUp = parseFloat(m.funding) >= 0;

                                        return (
                                            <tr
                                                key={m.name}
                                                onClick={() => router.push(`/chart/${m.name}`)}
                                                className="cursor-pointer"
                                            >
                                                <td className="font-semibold !text-[var(--fg)]">
                                                    {pair}
                                                </td>
                                                {mode === "crypto" && (
                                                    <td>
                                                        {supplyMap[m.name]?.marketCap != null
                                                            ? fmt(supplyMap[m.name].marketCap!) : "—"}
                                                    </td>
                                                )}
                                                <td className="!text-[var(--fg)]">{fmtPrice(m.markPx)}</td>
                                                <td className={isUp ? "!text-[var(--up)]" : "!text-[var(--down)]"}>
                                                    {isUp ? "+" : ""}{m.change24h.toFixed(2)}%
                                                </td>
                                                <td>{fmt(m.volume24h)}</td>
                                                <td>
                                                    {fmt(String(parseFloat(m.openInterest) * parseFloat(m.markPx)))}
                                                </td>
                                                <td className={fundingUp ? "!text-[var(--up)]" : "!text-[var(--down)]"}>
                                                    {fmtFunding(m.funding)}
                                                </td>
                                                {mode === "crypto" && (
                                                    <td>{fmtSupply(supplyMap[m.name]?.circulatingSupply)}</td>
                                                )}
                                            </tr>
                                        );
                                    })
                            }
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
