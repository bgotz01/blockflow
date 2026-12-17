"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import PageHeader from "../components/PageHeader";
import NetPositions from "../components/NetPositions";
import WalletCounts from "../components/WalletCounts";
import type { Fill, WalletPosition } from "../lib/hlWallets";

type Window = "day" | "week" | "month" | "d60" | "d90" | "ytd" | "allTime";
type SortKey = "pnl" | "roi";

type Wallet = {
    address: string;
    displayName: string | null;
    accountValue: number;
    pnl: number;
    roi: number;
    volume: number;
    positions: WalletPosition[];
    failed: boolean;
};

const WINDOWS: { label: string; value: Window }[] = [
    { label: "24h", value: "day" },
    { label: "7d", value: "week" },
    { label: "30d", value: "month" },
    { label: "60d", value: "d60" },
    { label: "90d", value: "d90" },
    { label: String(new Date().getFullYear()), value: "ytd" },
    { label: "All", value: "allTime" },
];
// Size bands by account value (lower bound inclusive, upper exclusive). Each band lists its top 50
// wallets for the chosen window. Mirrors BANDS in app/lib/hlWallets.ts (that file is server-only).
type BandKey = "10m" | "5m" | "1m";
const BANDS: { key: BandKey; label: string; min: number; max?: number }[] = [
    { key: "10m", label: "$10M+", min: 10_000_000 },
    { key: "5m", label: "$5–10M", min: 5_000_000, max: 10_000_000 },
    { key: "1m", label: "$1–5M", min: 1_000_000, max: 5_000_000 },
];
type BandCount = { key: BandKey; label: string; total: number; active: number };
type BandData = Record<BandKey, { wallets: Wallet[]; total: number }>;
const EMPTY_BANDS: BandData = { "10m": { wallets: [], total: 0 }, "5m": { wallets: [], total: 0 }, "1m": { wallets: [], total: 0 } };
const FILLS_WALLETS = 20; // the fills feed covers the top 20 of the selected band (it's the costliest call)

const POSITIONS_POLL = 45_000;
const FILLS_POLL = 60_000;

// ── formatting ─────────────────────────────────────────────────────────────

function usd(n: number, signed = false) {
    const abs = Math.abs(n);
    const s =
        abs >= 1e9 ? `${(abs / 1e9).toFixed(2)}B`
        : abs >= 1e6 ? `${(abs / 1e6).toFixed(2)}M`
        : abs >= 1e3 ? `${(abs / 1e3).toFixed(1)}k`
        : abs.toFixed(0);
    const sign = n < 0 ? "-" : signed && n > 0 ? "+" : "";
    return `${sign}$${s}`;
}
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const px = (n: number) =>
    n >= 1000 ? n.toLocaleString("en-US", { maximumFractionDigits: 1 })
    : n >= 1 ? n.toFixed(3)
    : n.toPrecision(3);
const tone = (n: number) => (n > 0 ? "text-[var(--up)]" : n < 0 ? "text-[var(--down)]" : "text-[var(--fg-muted)]");

function ago(ms: number) {
    const s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (s < 60) return `${s}s`;
    if (s < 3600) return `${Math.floor(s / 60)}m`;
    if (s < 86400) return `${Math.floor(s / 3600)}h`;
    return `${Math.floor(s / 86400)}d`;
}

type Exposure = {
    coin: string;
    long: number;
    short: number;
    longWallets: number;
    shortWallets: number;
};

type SeriesPoint = { date: string; accountValue: number; cumPnl: number };

function Spark({ pts, label, color, fmt }: { pts: number[]; label: string; color: string; fmt: (n: number) => string }) {
    const W = 320, H = 70, P = 4;
    const min = Math.min(...pts), max = Math.max(...pts);
    const span = max - min || 1;
    const x = (i: number) => P + (i / Math.max(pts.length - 1, 1)) * (W - 2 * P);
    const y = (v: number) => H - P - ((v - min) / span) * (H - 2 * P);
    const d = pts.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
    return (
        <div>
            <div className="flex justify-between text-[0.6rem] tracking-[0.12em] uppercase text-[var(--fg-dim)] mb-1">
                <span>{label}</span>
                <span className="data-mono normal-case tracking-normal text-[var(--fg-muted)]">
                    {fmt(min)} → {fmt(max)} · now {fmt(pts[pts.length - 1])}
                </span>
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[70px] bg-[var(--bg-canvas)] border border-[var(--border-dim)]">
                <path d={d} fill="none" stroke={color} strokeWidth="1.5" />
            </svg>
        </div>
    );
}

function EquityChart({ address }: { address: string }) {
    const [series, setSeries] = useState<SeriesPoint[] | null>(null);
    useEffect(() => {
        let dead = false;
        fetch(`/api/hl/wallets/history?address=${address}`)
            .then((r) => (r.ok ? r.json() : []))
            .then((d) => { if (!dead) setSeries(d); })
            .catch(() => { if (!dead) setSeries([]); });
        return () => { dead = true; };
    }, [address]);

    if (series === null) return <p className="text-[var(--fg-dim)] mb-3">Loading history…</p>;
    if (series.length < 2) return <p className="text-[var(--fg-dim)] mb-3">No saved history for this wallet yet (backfill may still be running).</p>;
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <Spark pts={series.map((p) => p.accountValue)} label={`Account value · ${series[0].date} → ${series[series.length - 1].date}`} color="var(--gold)" fmt={(n) => usd(n)} />
            <Spark pts={series.map((p) => p.cumPnl)} label="Cumulative PnL" color="var(--blue-bright)" fmt={(n) => usd(n, true)} />
        </div>
    );
}

function Segmented<T extends string | number>({
    options,
    value,
    onChange,
}: {
    options: { label: string; value: T }[];
    value: T;
    onChange: (v: T) => void;
}) {
    return (
        <div className="segmented">
            {options.map((o) => (
                <button
                    key={String(o.value)}
                    onClick={() => onChange(o.value)}
                    className={`segmented-item ${value === o.value ? "is-on" : "text-[var(--fg-dim)] hover:text-[var(--fg)]"}`}
                >
                    {o.label}
                </button>
            ))}
        </div>
    );
}

const th = "px-3 py-2 text-left text-[0.6rem] tracking-[0.14em] uppercase font-medium text-[var(--fg-dim)] whitespace-nowrap";
const thR = `${th} !text-right`;
const td = "px-3 py-2 whitespace-nowrap";

export default function WalletsPage() {
    const [win, setWin] = useState<Window>("month");
    const [sort, setSort] = useState<SortKey>("pnl");
    const [band, setBand] = useState<BandKey>("10m");
    const [scope, setScope] = useState<"active" | "all">("active"); // active = traded in the window; all also lists idle wallets
    const [bandData, setBandData] = useState<BandData>(EMPTY_BANDS);
    const [counts, setCounts] = useState<{ snapshotDate: string | null; bands: BandCount[] } | null>(null);
    const [fills, setFills] = useState<Fill[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const hasData = useRef(false);
    const reqId = useRef(0);
    const [error, setError] = useState<string | null>(null);
    const [asOf, setAsOf] = useState<string | null>(null);
    const [range, setRange] = useState<{ min: string; max: string } | null>(null);
    const [source, setSource] = useState<string | null>(null);
    const [updatedAt, setUpdatedAt] = useState<number | null>(null);
    const [expanded, setExpanded] = useState<string | null>(null);
    const [filterAddr, setFilterAddr] = useState<string | null>(null);
    const [coinFilter, setCoinFilter] = useState<string | null>(null);
    const [, setTick] = useState(0);

    // kind: "change" = a toggle moved (keep what's on screen, show it as updating),
    // "poll" = silent background refresh. Only the very first load shows a full spinner.
    const loadWallets = useCallback(async (kind: "change" | "poll") => {
        const id = ++reqId.current;
        if (kind === "change") {
            if (hasData.current) setRefreshing(true);
            else setLoading(true);
        }
        try {
            type Body = {
                source: "db" | "live" | "history" | "recon";
                snapshotDate: string | null;
                total: number;
                range?: { min: string; max: string } | null;
                wallets: Wallet[];
            };
            // All three size bands load together, so switching band afterwards is instant
            const results = await Promise.all(
                BANDS.map(async (b) => {
                    const params = new URLSearchParams({ window: win, sort, limit: "50", minValue: String(b.min) });
                    if (b.max) params.set("maxValue", String(b.max));
                    if (scope === "all") params.set("active", "0");
                    if (asOf) params.set("asOf", asOf);
                    const res = await fetch(`/api/hl/wallets?${params}`);
                    if (!res.ok) throw new Error(`Wallets request failed (${res.status})`);
                    return { key: b.key, body: (await res.json()) as Body };
                }),
            );
            if (id !== reqId.current) return; // a newer request superseded this one
            const next: BandData = { ...EMPTY_BANDS };
            for (const r of results) next[r.key] = { wallets: r.body.wallets, total: r.body.total };
            hasData.current = results.some((r) => r.body.wallets.length > 0);
            setBandData(next);
            const first = results[0].body;
            if (first.range) setRange(first.range);
            setSource(
                first.source === "history" ? `reconstructed from saved equity curves as of ${first.snapshotDate}`
                : first.source === "recon" ? `PnL reconstructed from saved equity curves, through ${first.snapshotDate}`
                : first.source === "db" && first.snapshotDate ? `leaderboard snapshot ${first.snapshotDate}`
                : "leaderboard live (no snapshot saved yet)",
            );
            setUpdatedAt(Date.now());
            setError(null);
        } catch (e) {
            if (id === reqId.current) setError(String(e));
        } finally {
            if (id === reqId.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [win, sort, asOf, scope]);

    // Wallet counts per band (latest snapshot) — loaded once
    useEffect(() => {
        let dead = false;
        fetch("/api/hl/wallets/counts")
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => { if (!dead && d?.bands) setCounts(d); })
            .catch(() => {});
        return () => { dead = true; };
    }, []);

    // Reset + poll positions whenever the selection changes
    useEffect(() => {
        setExpanded(null);
        setFilterAddr(null);
        loadWallets("change");
        if (asOf) return;
        const id = setInterval(() => loadWallets("poll"), POSITIONS_POLL);
        return () => clearInterval(id);
    }, [loadWallets, asOf]);

    const wallets = bandData[band].wallets;
    const groups = useMemo(
        () => BANDS.map((b) => ({ key: b.key, label: b.label, wallets: bandData[b.key].wallets })),
        [bandData],
    );

    // The net-position chart's range follows the window toggle (never shorter than 30 days)
    const chartDays = useMemo(() => {
        switch (win) {
            case "d60": return 60;
            case "d90": return 90;
            case "ytd": return Math.round((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / 86_400_000);
            case "allTime": return 365;
            default: return 30;
        }
    }, [win]);

    // fills feed: only the top few wallets of the selected band, to stay inside the API rate limit
    const addrKey = useMemo(() => wallets.slice(0, FILLS_WALLETS).map((w) => w.address).join(","), [wallets]);

    useEffect(() => {
        if (!addrKey || asOf) return;
        let dead = false;
        const load = async () => {
            try {
                const res = await fetch(`/api/hl/wallets/fills?addresses=${addrKey}&hours=6`);
                if (!res.ok) return;
                const data: Fill[] = await res.json();
                if (!dead) setFills(data);
            } catch { /* keep previous fills */ }
        };
        load();
        const id = setInterval(load, FILLS_POLL);
        return () => { dead = true; clearInterval(id); };
    }, [addrKey, asOf]);

    // keep "x ago" labels fresh
    useEffect(() => {
        const id = setInterval(() => setTick((t) => t + 1), 10_000);
        return () => clearInterval(id);
    }, []);

    const exposure = useMemo<Exposure[]>(() => {
        const m = new Map<string, Exposure>();
        for (const w of wallets) {
            for (const p of w.positions) {
                const e = m.get(p.coin) ?? { coin: p.coin, long: 0, short: 0, longWallets: 0, shortWallets: 0 };
                if (p.size > 0) { e.long += p.notional; e.longWallets++; }
                else { e.short += p.notional; e.shortWallets++; }
                m.set(p.coin, e);
            }
        }
        return [...m.values()].sort((a, b) => b.long + b.short - (a.long + a.short));
    }, [wallets]);

    const totals = useMemo(() => {
        const long = exposure.reduce((s, e) => s + e.long, 0);
        const short = exposure.reduce((s, e) => s + e.short, 0);
        return { long, short, net: long - short };
    }, [exposure]);

    const nameOf = useMemo(() => {
        const m = new Map<string, string>();
        wallets.forEach((w, i) => m.set(w.address.toLowerCase(), w.displayName ?? `#${i + 1} ${short(w.address)}`));
        return m;
    }, [wallets]);

    // fills of wallets that dropped out of the current selection disappear immediately
    const shownFills = fills.filter(
        (f) => nameOf.has(f.address.toLowerCase()) && (!filterAddr || f.address.toLowerCase() === filterAddr) && (!coinFilter || f.coin === coinFilter),
    );

    const maxExposure = Math.max(1, ...exposure.map((e) => e.long + e.short));

    return (
        <div className="p-8">
            <PageHeader
                eyebrow="Hyperliquid · Leaderboard"
                title="Wallet Tracker"
                subtitle="Positions and fills of the top leaderboard wallets. Fills are post-execution, so you see trades after they happen, not intent."
                right={
                    <span className="data-mono text-[0.65rem] text-[var(--fg-dim)] mb-1">
                        {updatedAt ? (asOf ? source : `${source} · positions updated ${ago(updatedAt)} ago`) : "loading…"}
                        {refreshing && <span className="ml-2 text-[var(--gold)]">updating…</span>}
                    </span>
                }
            />

            <div className="flex flex-wrap items-center gap-3 mb-5">
                <Segmented options={WINDOWS} value={win} onChange={setWin} />
                <Segmented
                    options={[{ label: "By PnL", value: "pnl" as SortKey }, { label: "By ROI", value: "roi" as SortKey }]}
                    value={sort}
                    onChange={setSort}
                />
                <Segmented
                    options={BANDS.map((b) => {
                        const c = counts?.bands.find((x) => x.key === b.key);
                        return { label: c ? `${b.label} · ${c.active}` : b.label, value: b.key };
                    })}
                    value={band}
                    onChange={setBand}
                />
                <Segmented
                    options={[{ label: "Active", value: "active" as const }, { label: "All", value: "all" as const }]}
                    value={scope}
                    onChange={setScope}
                />
                <div className="flex items-center gap-2">
                    <input
                        type="date"
                        value={asOf ?? ""}
                        min={range?.min}
                        max={range?.max}
                        disabled={!range}
                        onChange={(e) => setAsOf(e.target.value || null)}
                        title={range ? `History available ${range.min} → ${range.max}` : "No history saved yet"}
                        className="data-mono text-xs px-2 py-1.5 bg-[var(--bg-inset)] border border-[var(--border)] text-[var(--fg)]"
                    />
                    {asOf && (
                        <button
                            onClick={() => setAsOf(null)}
                            className="text-[0.65rem] tracking-[0.12em] uppercase text-[var(--gold)] hover:underline"
                        >
                            Back to live
                        </button>
                    )}
                </div>
            </div>

            {asOf && (
                <p className="mb-4 text-xs text-[var(--fg-muted)] panel px-4 py-3">
                    Viewing the leaderboard as of <span className="data-mono">{asOf}</span>, rebuilt from each wallet&apos;s saved
                    equity curve. Only wallets that are still ≥$1M today are included. Net positions below come from saved
                    position history; the exposure table, fills and volume can&apos;t be reconstructed for a past date.
                </p>
            )}

            {error && <p className="text-sm text-[var(--down)] mb-4">{error}</p>}

            {loading ? (
                <div className="panel h-64 flex items-center justify-center">
                    <div className="flex flex-col items-center gap-3">
                        <div className="w-6 h-6 border-2 border-[var(--border)] border-t-[var(--gold)] rounded-full animate-spin" />
                        <span className="text-xs text-[var(--fg-dim)]">Loading leaderboard …</span>
                    </div>
                </div>
            ) : (
                <div className={`flex flex-col gap-6 transition-opacity duration-150 ${refreshing ? "opacity-50" : ""}`}>
                    {/* ── Wallet counts per size band ── */}
                    <WalletCounts counts={counts} selected={band} />

                    {/* ── Net positions, driven by the toggles above ── */}
                    <NetPositions
                        groups={groups}
                        selected={band}
                        asOf={asOf}
                        days={chartDays}
                    />

                    {/* ── Aggregate exposure ── */}
                    {!asOf && <section className="panel overflow-hidden">
                        <div className="panel-head">
                            <span className="panel-head-title">Net exposure across {wallets.length} wallets</span>
                            <span className="data-mono text-xs text-[var(--fg-muted)]">
                                L {usd(totals.long)} · S {usd(totals.short)} ·{" "}
                                <span className={tone(totals.net)}>net {usd(totals.net, true)}</span>
                            </span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="border-b border-[var(--border-dim)]">
                                        <th className={th}>Coin</th>
                                        <th className={thR}>Long</th>
                                        <th className={thR}>Short</th>
                                        <th className={thR}>Net</th>
                                        <th className={thR}>Wallets L / S</th>
                                        <th className={thR}>% Bias</th>
                                        <th className={`${th} w-48`}>Bias</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {exposure.slice(0, 15).map((e) => {
                                        const net = e.long - e.short;
                                        const total = e.long + e.short;
                                        return (
                                            <tr
                                                key={e.coin}
                                                onClick={() => setCoinFilter(coinFilter === e.coin ? null : e.coin)}
                                                className={`border-b border-[var(--border-dim)] cursor-pointer hover:bg-[var(--bg-subtle)] ${coinFilter === e.coin ? "bg-[var(--gold-wash)]" : ""}`}
                                            >
                                                <td className={`${td} font-medium text-[var(--fg)]`}>{e.coin}</td>
                                                <td className={`${td} text-right data-mono text-[var(--up)]`}>{usd(e.long)}</td>
                                                <td className={`${td} text-right data-mono text-[var(--down)]`}>{usd(e.short)}</td>
                                                <td className={`${td} text-right data-mono ${tone(net)}`}>{usd(net, true)}</td>
                                                <td className={`${td} text-right data-mono text-[var(--fg-muted)]`}>
                                                    {e.longWallets} / {e.shortWallets}
                                                </td>
                                                <td className={`${td} text-right data-mono whitespace-nowrap ${tone(net)}`}>
                                                    {total > 0 ? `${Math.round((Math.max(e.long, e.short) / total) * 100)}% ${net > 0 ? "long" : net < 0 ? "short" : "even"}` : "—"}
                                                </td>
                                                <td className={td}>
                                                    <div
                                                        className="flex h-2 bg-[var(--bg-inset)]"
                                                        style={{ width: `${(total / maxExposure) * 100}%`, minWidth: 8 }}
                                                    >
                                                        <div className="bg-[var(--up)]" style={{ width: `${(e.long / total) * 100}%` }} />
                                                        <div className="bg-[var(--down)]" style={{ width: `${(e.short / total) * 100}%` }} />
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        <p className="px-4 py-2 text-[0.65rem] text-[var(--fg-dim)]">
                            Click a coin to filter the fills feed. Notional is USD position value; wallets may hedge elsewhere, so treat bias as a hint.
                        </p>
                    </section>}

                    {/* ── Wallets ── */}
                    <section className="panel overflow-hidden">
                        <div className="panel-head">
                            <span className="panel-head-title">Wallets</span>
                            <span className="text-[0.65rem] text-[var(--fg-dim)]">
                                Top {wallets.length} by {sort === "pnl" ? "PnL" : "ROI"} of {bandData[band].total.toLocaleString("en-US")} {scope === "all" ? "wallets" : "active wallets"} in this band · click a row for {asOf ? "its equity history" : "positions and equity history"}
                            </span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs">
                                <thead>
                                    <tr className="border-b border-[var(--border-dim)]">
                                        <th className={th}>#</th>
                                        <th className={th}>Wallet</th>
                                        <th className={thR}>Account</th>
                                        <th className={thR}>PnL</th>
                                        <th className={thR}>ROI</th>
                                        <th className={thR}>Open</th>
                                        <th className={thR}>Net notional</th>
                                        <th className={th}>Largest</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {wallets.map((w, i) => {
                                        const net = w.positions.reduce((s, p) => s + (p.size > 0 ? p.notional : -p.notional), 0);
                                        const top = w.positions[0];
                                        const open = expanded === w.address;
                                        return (
                                            <Fragment key={w.address}>
                                                <tr
                                                    onClick={() => setExpanded(open ? null : w.address)}
                                                    className="border-b border-[var(--border-dim)] cursor-pointer hover:bg-[var(--bg-subtle)]"
                                                >
                                                    <td className={`${td} text-[var(--fg-dim)] data-mono`}>{i + 1}</td>
                                                    <td className={td}>
                                                        <a
                                                            href={`https://app.hyperliquid.xyz/explorer/address/${w.address}`}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="data-mono hover:text-[var(--gold)]"
                                                        >
                                                            {w.displayName ?? short(w.address)}
                                                        </a>
                                                    </td>
                                                    <td className={`${td} text-right data-mono`}>{usd(w.accountValue)}</td>
                                                    <td className={`${td} text-right data-mono ${tone(w.pnl)}`}>{usd(w.pnl, true)}</td>
                                                    <td className={`${td} text-right data-mono ${tone(w.roi)}`}>
                                                        {(w.roi * 100).toFixed(1)}%
                                                    </td>
                                                    <td className={`${td} text-right data-mono`}>{asOf || w.failed ? "—" : w.positions.length}</td>
                                                    <td className={`${td} text-right data-mono ${tone(net)}`}>{asOf ? "—" : usd(net, true)}</td>
                                                    <td className={`${td} data-mono`}>
                                                        {asOf ? (
                                                            <span className="text-[var(--fg-dim)]">—</span>
                                                        ) : top ? (
                                                            <span className={top.size > 0 ? "text-[var(--up)]" : "text-[var(--down)]"}>
                                                                {top.size > 0 ? "L" : "S"} {top.coin} {usd(top.notional)}
                                                            </span>
                                                        ) : (
                                                            <span className="text-[var(--fg-dim)]">flat</span>
                                                        )}
                                                    </td>
                                                </tr>
                                                {open && (
                                                    <tr className="border-b border-[var(--border-dim)] bg-[var(--bg-inset)]">
                                                        <td />
                                                        <td colSpan={7} className="px-3 py-3">
                                                            <EquityChart address={w.address} />
                                                            {asOf ? null : w.positions.length === 0 ? (
                                                                <span className="text-[var(--fg-dim)]">No open perp positions.</span>
                                                            ) : (
                                                                <table className="w-full text-xs">
                                                                    <thead>
                                                                        <tr>
                                                                            <th className={th}>Coin</th>
                                                                            <th className={th}>Side</th>
                                                                            <th className={thR}>Notional</th>
                                                                            <th className={thR}>Entry</th>
                                                                            <th className={thR}>Liq</th>
                                                                            <th className={thR}>Lev</th>
                                                                            <th className={thR}>uPnL</th>
                                                                            <th className={thR}>ROE</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody>
                                                                        {w.positions.map((p) => (
                                                                            <tr key={p.coin}>
                                                                                <td className={td}>{p.coin}</td>
                                                                                <td className={`${td} ${p.size > 0 ? "text-[var(--up)]" : "text-[var(--down)]"}`}>
                                                                                    {p.size > 0 ? "Long" : "Short"}
                                                                                </td>
                                                                                <td className={`${td} text-right data-mono`}>{usd(p.notional)}</td>
                                                                                <td className={`${td} text-right data-mono`}>{px(p.entryPx)}</td>
                                                                                <td className={`${td} text-right data-mono`}>{p.liqPx ? px(p.liqPx) : "—"}</td>
                                                                                <td className={`${td} text-right data-mono`}>
                                                                                    {p.leverage}x {p.leverageType === "isolated" ? "iso" : "cross"}
                                                                                </td>
                                                                                <td className={`${td} text-right data-mono ${tone(p.unrealizedPnl)}`}>
                                                                                    {usd(p.unrealizedPnl, true)}
                                                                                </td>
                                                                                <td className={`${td} text-right data-mono ${tone(p.roe)}`}>
                                                                                    {(p.roe * 100).toFixed(0)}%
                                                                                </td>
                                                                            </tr>
                                                                        ))}
                                                                    </tbody>
                                                                </table>
                                                            )}
                                                            {!asOf && <button
                                                                onClick={() => setFilterAddr(filterAddr === w.address.toLowerCase() ? null : w.address.toLowerCase())}
                                                                className="mt-3 text-[0.65rem] tracking-[0.12em] uppercase text-[var(--gold)] hover:underline"
                                                            >
                                                                {filterAddr === w.address.toLowerCase() ? "Show all wallets' fills" : "Show only this wallet's fills"}
                                                            </button>}
                                                        </td>
                                                    </tr>
                                                )}
                                            </Fragment>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    {/* ── Fills feed ── */}
                    {!asOf && <section className="panel overflow-hidden">
                        <div className="panel-head">
                            <span className="panel-head-title">Recent fills · last 6h · top {Math.min(FILLS_WALLETS, wallets.length)} wallets</span>
                            <span className="text-[0.65rem] text-[var(--fg-dim)] flex items-center gap-3">
                                {filterAddr && (
                                    <button className="text-[var(--gold)] hover:underline" onClick={() => setFilterAddr(null)}>
                                        wallet: {short(filterAddr)} ✕
                                    </button>
                                )}
                                {coinFilter && (
                                    <button className="text-[var(--gold)] hover:underline" onClick={() => setCoinFilter(null)}>
                                        coin: {coinFilter} ✕
                                    </button>
                                )}
                                refreshes every {FILLS_POLL / 1000}s
                            </span>
                        </div>
                        <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
                            <table className="w-full text-xs">
                                <thead className="sticky top-0 bg-[var(--bg-surface)]">
                                    <tr className="border-b border-[var(--border-dim)]">
                                        <th className={th}>Age</th>
                                        <th className={th}>Wallet</th>
                                        <th className={th}>Coin</th>
                                        <th className={th}>Action</th>
                                        <th className={thR}>Notional</th>
                                        <th className={thR}>Price</th>
                                        <th className={thR}>Closed PnL</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {shownFills.length === 0 && (
                                        <tr>
                                            <td colSpan={7} className="px-3 py-6 text-center text-[var(--fg-dim)]">
                                                No fills in the window{fills.length === 0 ? " (or still loading)" : " for this filter"}.
                                            </td>
                                        </tr>
                                    )}
                                    {shownFills.map((f) => {
                                        const opening = f.dir.startsWith("Open");
                                        const bullish = f.dir.includes("Long") ? !f.dir.startsWith("Close") : f.dir.startsWith("Close");
                                        return (
                                            <tr key={`${f.address}-${f.hash}-${f.tid}`} className="border-b border-[var(--border-dim)]">
                                                <td className={`${td} data-mono text-[var(--fg-dim)]`}>{ago(f.time)}</td>
                                                <td className={`${td} data-mono`}>{nameOf.get(f.address.toLowerCase()) ?? short(f.address)}</td>
                                                <td className={`${td} font-medium`}>{f.coin}</td>
                                                <td className={`${td} ${opening ? "font-medium" : "text-[var(--fg-muted)]"} ${f.dir.includes("Long") || f.dir.includes("Short") ? (bullish ? "text-[var(--up)]" : "text-[var(--down)]") : ""}`}>
                                                    {f.dir}
                                                </td>
                                                <td className={`${td} text-right data-mono`}>{usd(f.notional)}</td>
                                                <td className={`${td} text-right data-mono`}>{px(f.px)}</td>
                                                <td className={`${td} text-right data-mono ${tone(f.closedPnl)}`}>
                                                    {f.closedPnl !== 0 ? usd(f.closedPnl, true) : "—"}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </section>}
                </div>
            )}
        </div>
    );
}
