"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import AssetSelect from "../components/AssetSelect";
import { annualize, type DailyFunding } from "../lib/funding";

type DailyRow = {
    openTime: string;
    open: string | number;
    high: string | number;
    low: string | number;
    close: string | number;
    volume: string | number;
    trades: number;
};

/** A candle row with that day's funding joined on, annualized %. */
type Row = DailyRow & { funding: number | null };

type SortKey =
    | "openTime" | "open" | "high" | "low" | "close" | "volume" | "trades" | "funding";
type SortDir = "asc" | "desc";

const PAGE_SIZE = 20;

function fmt(v: string | number, decimals = 4): string {
    const n = Number(v);
    if (isNaN(n)) return "—";
    if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(2) + "B";
    if (n >= 1_000_000) return (n / 1_000_000).toFixed(2) + "M";
    if (n >= 1_000) return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return n.toFixed(decimals);
}

function fmtDate(iso: string): string {
    return iso.slice(0, 10);
}

const COLS: { key: SortKey; label: string; align: "left" | "right" }[] = [
    { key: "openTime", label: "Date", align: "left" },
    { key: "open", label: "Open", align: "right" },
    { key: "high", label: "High", align: "right" },
    { key: "low", label: "Low", align: "right" },
    { key: "close", label: "Close", align: "right" },
    { key: "volume", label: "Volume", align: "right" },
    { key: "trades", label: "Trades", align: "right" },
    { key: "funding", label: "Funding APR", align: "right" },
];

function fmtPct(v: number | null): string {
    if (v === null) return "—";
    return `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;
}

function pctColour(v: number | null): string {
    if (v === null) return "var(--fg-dim)";
    return v >= 0 ? "var(--up)" : "var(--down)";
}

export default function DataPage() {
    const router = useRouter();

    const [symbol, setSymbol] = useState("BTC");
    const [rows, setRows] = useState<DailyRow[]>([]);
    const [funding, setFunding] = useState<DailyFunding[]>([]);
    const [loading, setLoading] = useState(false);

    const [sortKey, setSortKey] = useState<SortKey>("openTime");
    const [sortDir, setSortDir] = useState<SortDir>("desc");
    const [page, setPage] = useState(0);
    const [search, setSearch] = useState("");

    // Load candles + funding when symbol changes
    useEffect(() => {
        if (!symbol) return;
        setLoading(true);
        setPage(0);
        Promise.all([
            fetch(`/api/db/candles-daily/${symbol}`).then((r) => r.json()),
            fetch(`/api/db/funding-daily/${symbol}`).then((r) => (r.ok ? r.json() : [])),
        ])
            .then(([candles, fund]: [DailyRow[], DailyFunding[]]) => {
                setRows(candles);
                setFunding(Array.isArray(fund) ? fund : []);
                setLoading(false);
            })
            .catch(() => setLoading(false));
    }, [symbol]);

    // Join funding onto candles. Funding history only starts Oct 2023, so
    // older candles simply carry null.
    const joined = useMemo<Row[]>(() => {
        const byDate = new Map(
            funding.map((f) => [f.date, f.hours >= 20 ? annualize(f.rate) : null])
        );
        return rows.map((r) => ({
            ...r,
            funding: byDate.get(fmtDate(r.openTime)) ?? null,
        }));
    }, [rows, funding]);

    // Sort + filter
    const processed = useMemo(() => {
        let data = [...joined];

        if (search.trim()) {
            const q = search.trim();
            data = data.filter((r) => fmtDate(r.openTime).includes(q));
        }

        data.sort((a, b) => {
            if (sortKey === "openTime") {
                const av = a.openTime as string;
                const bv = b.openTime as string;
                return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
            }
            // Nulls (pre-funding-history days) always sort last.
            const av = a[sortKey];
            const bv = b[sortKey];
            if (av === null && bv === null) return 0;
            if (av === null) return 1;
            if (bv === null) return -1;
            return sortDir === "asc" ? Number(av) - Number(bv) : Number(bv) - Number(av);
        });

        return data;
    }, [joined, sortKey, sortDir, search]);

    const totalPages = Math.ceil(processed.length / PAGE_SIZE);
    const pageRows = processed.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

    function toggleSort(key: SortKey) {
        if (sortKey === key) {
            setSortDir((d) => (d === "asc" ? "desc" : "asc"));
        } else {
            setSortKey(key);
            setSortDir("desc");
        }
        setPage(0);
    }

    function SortIcon({ k }: { k: SortKey }) {
        if (sortKey !== k) return <span className="opacity-30">↕</span>;
        return <span className="text-[var(--gold)]">{sortDir === "asc" ? "↑" : "↓"}</span>;
    }

    function rowCloseColour(r: Row) {
        const o = Number(r.open);
        const c = Number(r.close);
        if (c > o) return "var(--up)";
        if (c < o) return "var(--down)";
        return "var(--fg)";
    }

    function handleSymbolChange(val: string) {
        setSymbol(val);
        setSearch("");
        setPage(0);
    }

    return (
        <div className="p-8">
            {/* ── Header ─────────────────────────────────────────── */}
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

                <div className="flex flex-col leading-none">
                    <h1
                        className="text-sm font-semibold tracking-[0.2em] uppercase text-[var(--fg)]"
                        style={{ fontFamily: "var(--font-display)" }}
                    >
                        Historical Data
                    </h1>
                    <span className="mt-0.5 text-[0.55rem] tracking-[0.25em] uppercase text-[var(--fg-dim)] data-mono">
                        Daily OHLCV · Funding
                    </span>
                </div>

                {/* Styled grouped asset dropdown */}
                <AssetSelect value={symbol} onChange={handleSymbolChange} />

                {/* Date filter */}
                <input
                    type="text"
                    placeholder="Filter by date…"
                    value={search}
                    onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                    className="px-3 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-inset)] text-sm text-[var(--fg)] placeholder:text-[var(--fg-dim)] focus:outline-none focus:ring-1 focus:ring-[var(--gold)] w-48"
                    style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem" }}
                />

                {/* Row count */}
                <span className="ml-auto text-xs text-[var(--fg-dim)] data-mono tabular-nums">
                    {loading ? "Loading…" : `${processed.length.toLocaleString()} rows`}
                </span>
            </div>

            {/* ── Table ──────────────────────────────────────────── */}
            <div className="panel overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-[var(--border)]">
                                {COLS.map((col) => (
                                    <th
                                        key={col.key}
                                        onClick={() => toggleSort(col.key)}
                                        className={[
                                            "px-4 py-2.5 font-medium tracking-[0.12em] uppercase",
                                            "cursor-pointer select-none transition-colors",
                                            "bg-[var(--bg-subtle)]",
                                            "text-[var(--fg-dim)] hover:text-[var(--fg)]",
                                            col.align === "right" ? "text-right" : "text-left",
                                        ].join(" ")}
                                        style={{ fontFamily: "var(--font-display)", fontSize: "0.6rem" }}
                                    >
                                        <span className="inline-flex items-center gap-1">
                                            {col.label}
                                            <SortIcon k={col.key} />
                                        </span>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {loading && (
                                <tr>
                                    <td colSpan={COLS.length} className="px-4 py-12 text-center text-[var(--fg-dim)]">
                                        Loading…
                                    </td>
                                </tr>
                            )}
                            {!loading && pageRows.length === 0 && (
                                <tr>
                                    <td colSpan={COLS.length} className="px-4 py-12 text-center text-[var(--fg-dim)]">
                                        No data
                                    </td>
                                </tr>
                            )}
                            {!loading && pageRows.map((r, i) => (
                                <tr
                                    key={r.openTime}
                                    className={[
                                        "border-b border-[var(--border-dim)] transition-colors",
                                        i % 2 === 0 ? "bg-transparent" : "bg-[var(--bg-subtle)]",
                                        "hover:bg-[var(--bg-raised)]",
                                    ].join(" ")}
                                >
                                    <td className="px-4 py-2 data-mono text-[var(--fg-muted)]">
                                        {fmtDate(r.openTime)}
                                    </td>
                                    <td className="px-4 py-2 data-mono text-right text-[var(--fg)]">
                                        {fmt(r.open)}
                                    </td>
                                    <td className="px-4 py-2 data-mono text-right text-[var(--up)]">
                                        {fmt(r.high)}
                                    </td>
                                    <td className="px-4 py-2 data-mono text-right text-[var(--down)]">
                                        {fmt(r.low)}
                                    </td>
                                    <td className="px-4 py-2 data-mono text-right font-semibold" style={{ color: rowCloseColour(r) }}>
                                        {fmt(r.close)}
                                    </td>
                                    <td className="px-4 py-2 data-mono text-right text-[var(--fg-muted)]">
                                        {fmt(r.volume, 0)}
                                    </td>
                                    <td className="px-4 py-2 data-mono text-right text-[var(--fg-dim)]">
                                        {r.trades > 0 ? Number(r.trades).toLocaleString() : "—"}
                                    </td>
                                    <td className="px-4 py-2 data-mono text-right" style={{ color: pctColour(r.funding) }}>
                                        {fmtPct(r.funding)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* ── Pagination ─────────────────────────────────── */}
                {totalPages > 1 && (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border)] bg-[var(--bg-subtle)]">
                        <span className="text-[0.7rem] text-[var(--fg-dim)] data-mono tabular-nums">
                            {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, processed.length)}
                            <span className="opacity-50 mx-1">/</span>
                            {processed.length.toLocaleString()}
                        </span>

                        <div className="flex items-center gap-0.5">
                            <PagBtn onClick={() => setPage(0)} disabled={page === 0} title="First">«</PagBtn>
                            <PagBtn onClick={() => setPage((p) => p - 1)} disabled={page === 0} title="Previous">‹</PagBtn>

                            {/* Page number pills */}
                            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                                // Show a window of 5 pages centred on current
                                const half = 2;
                                let start = Math.max(0, page - half);
                                const end = Math.min(totalPages - 1, start + 4);
                                start = Math.max(0, end - 4);
                                return start + i;
                            }).map((p) => (
                                <button
                                    key={p}
                                    onClick={() => setPage(p)}
                                    className={[
                                        "w-7 h-7 rounded text-[0.7rem] transition-colors tabular-nums",
                                        p === page
                                            ? "bg-[var(--gold-wash)] text-[var(--gold)] border border-[var(--gold-dim)]"
                                            : "text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-[var(--bg-raised)]",
                                    ].join(" ")}
                                    style={{ fontFamily: "var(--font-mono)" }}
                                >
                                    {p + 1}
                                </button>
                            ))}

                            <PagBtn onClick={() => setPage((p) => p + 1)} disabled={page >= totalPages - 1} title="Next">›</PagBtn>
                            <PagBtn onClick={() => setPage(totalPages - 1)} disabled={page >= totalPages - 1} title="Last">»</PagBtn>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function PagBtn({
    children,
    onClick,
    disabled,
    title,
}: {
    children: React.ReactNode;
    onClick: () => void;
    disabled: boolean;
    title?: string;
}) {
    return (
        <button
            onClick={onClick}
            disabled={disabled}
            title={title}
            className="w-7 h-7 rounded text-[0.75rem] text-[var(--fg-dim)] hover:text-[var(--fg)] hover:bg-[var(--bg-raised)] disabled:opacity-25 disabled:cursor-not-allowed transition-colors"
        >
            {children}
        </button>
    );
}
