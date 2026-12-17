"use client";

import { useEffect, useMemo, useState } from "react";
import type { WalletPosition } from "../lib/hlWallets";

type W = { address: string; positions: WalletPosition[] };
type NetPoint = { date: string; long: number; short: number; net: number; live?: boolean };

const TRACKED = ["BTC", "ETH"];

function usd(n: number, signed = false) {
    const abs = Math.abs(n);
    const s =
        abs >= 1e9 ? `${(abs / 1e9).toFixed(2)}B`
        : abs >= 1e6 ? `${(abs / 1e6).toFixed(1)}M`
        : abs >= 1e3 ? `${(abs / 1e3).toFixed(0)}k`
        : abs.toFixed(0);
    return `${n < 0 ? "-" : signed && n > 0 ? "+" : ""}$${s}`;
}
const tone = (n: number) => (n > 0 ? "text-[var(--up)]" : n < 0 ? "text-[var(--down)]" : "text-[var(--fg-muted)]");

function totals(wallets: W[], coin: string | null) {
    let long = 0, short = 0;
    for (const w of wallets)
        for (const p of w.positions) {
            if (coin ? p.coin !== coin : !TRACKED.includes(p.coin)) continue;
            if (p.size > 0) long += p.notional; else short += p.notional;
        }
    return { long, short, net: long - short };
}

type Split = ({ key: string; label: string; long: number; short: number; net: number } | { key: string; label: string; missing: true });
type Group = { key: string; label: string; wallets: W[] };

/** Long/short split for the top 10 / 20 / 50 wallets, each drawn as one thick bar. */
/** Band name. */
function BandLabel({ r, selected }: { r: Split; selected: string }) {
    return (
        <div className="leading-tight">
            <div
                className={`text-[0.65rem] tracking-[0.14em] uppercase ${r.key === selected ? "text-[var(--gold)] font-semibold" : "text-[var(--fg-muted)]"}`}
                style={{ fontFamily: "var(--font-display)" }}
            >
                {r.label}
            </div>
        </div>
    );
}

function Bars({ rows, selected }: { rows: Split[]; selected: string }) {
    return (
        <div className="flex flex-col gap-3">
            {rows.map((r) => {
                if ("missing" in r) {
                    return (
                        <div key={r.key} className="grid grid-cols-[5.5rem_1fr_15rem] items-center gap-4">
                            <BandLabel r={r} selected={selected} />
                            <div className="h-5 bg-[var(--bg-inset)]" />
                            <span className="data-mono text-xs text-right text-[var(--fg-dim)]">no saved data</span>
                        </div>
                    );
                }
                const total = r.long + r.short;
                const longPct = total ? (r.long / total) * 100 : 50;
                return (
                    <div key={r.key} className="grid grid-cols-[5.5rem_1fr_15rem] items-center gap-4">
                        <BandLabel r={r} selected={selected} />
                        <div className="relative h-5 flex bg-[var(--bg-inset)] overflow-hidden" title={`Long ${usd(r.long)} · Short ${usd(r.short)}`}>
                            <div className="bg-[var(--up)] h-full" style={{ width: `${longPct}%` }} />
                            <div className="bg-[var(--down)] h-full" style={{ width: `${100 - longPct}%` }} />
                            <div className="absolute inset-y-0 w-px bg-[var(--bg-surface)]" style={{ left: "50%" }} />
                        </div>
                        <div className="data-mono text-xs text-right whitespace-nowrap">
                            <span className={`font-medium ${tone(r.net)}`}>net {usd(r.net, true)}</span>
                            <span className="text-[var(--fg-dim)]"> · L {usd(r.long)} / S {usd(r.short)}</span>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

type Price = { date: string; close: number };
type Hist = { key: string; points: NetPoint[]; covered: Set<string>; prices: Price[] };

async function fetchNet(
    addresses: string[], coin: string, end: string | null, days: number, priceCoin?: string,
): Promise<{ points: NetPoint[]; covered: Set<string>; prices: Price[] }> {
    try {
        const params = new URLSearchParams({ addresses: addresses.join(","), coin, days: String(days) });
        if (end) params.set("end", end);
        if (priceCoin) params.set("prices", priceCoin);
        const r = await fetch(`/api/hl/wallets/net-history?${params}`);
        if (!r.ok) return { points: [], covered: new Set(), prices: [] };
        const d: { points: NetPoint[]; coveredAddresses: string[]; prices?: Price[] } = await r.json();
        return { points: d.points, covered: new Set(d.coveredAddresses), prices: d.prices ?? [] };
    } catch {
        return { points: [], covered: new Set(), prices: [] };
    }
}

/** Daily long (up) / short (down) bars with a net line, and an optional price line on a right axis. */
function NetChart({ points, prices, priceLabel }: { points: NetPoint[]; prices: Price[] | null; priceLabel: string }) {
    const [hover, setHover] = useState<number | null>(null);
    const W = 900, H = 230, PL = 52, PR = prices ? 56 : 8, PT = 10, PB = 22;
    const max = Math.max(1, ...points.map((p) => Math.max(p.long, p.short)));
    const mid = PT + (H - PT - PB) / 2;
    const half = (H - PT - PB) / 2;
    const slot = (W - PL - PR) / Math.max(points.length, 1);
    const bw = Math.max(slot * 0.7, 1.2);
    const x = (i: number) => PL + slot * i + slot / 2;
    const y = (v: number) => mid - (v / max) * half;
    const netPath = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.net).toFixed(1)}`).join(" ");
    const labelEvery = Math.max(1, Math.ceil(points.length / 7));

    // price line aligned to the bars' days; days without a price are skipped
    const priceByDate = new Map((prices ?? []).map((p) => [p.date, p.close]));
    const priced = points.map((p, i) => ({ i, v: priceByDate.get(p.date) })).filter((p): p is { i: number; v: number } => p.v !== undefined);
    const pMin = priced.length ? Math.min(...priced.map((p) => p.v)) : 0;
    const pMax = priced.length ? Math.max(...priced.map((p) => p.v)) : 1;
    const pPad = (pMax - pMin) * 0.06 || 1;
    const py = (v: number) => PT + (1 - (v - (pMin - pPad)) / (pMax - pMin + 2 * pPad)) * (H - PT - PB);
    const pricePath = priced.map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)},${py(p.v).toFixed(1)}`).join(" ");

    const h = hover !== null ? points[hover] : null;
    const hPrice = h ? priceByDate.get(h.date) : undefined;
    const flip = hover !== null && hover > points.length * 0.55; // tooltip sits left of the bar near the right edge
    const niceDate = h ? new Date(`${h.date}T00:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "";

    return (
        <div>
            <div className="relative">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto bg-[var(--bg-canvas)] border border-[var(--border-dim)]" onMouseLeave={() => setHover(null)}>
                {[1, 0.5, 0, -0.5, -1].map((f) => (
                    <g key={f}>
                        <line x1={PL} x2={W - PR} y1={mid - f * half} y2={mid - f * half} stroke="var(--border-dim)" strokeWidth={f === 0 ? 1 : 0.5} />
                        <text x={PL - 6} y={mid - f * half + 3} textAnchor="end" fontSize="9" fill="var(--fg-dim)">{usd(f * max)}</text>
                    </g>
                ))}
                {prices && priced.length > 0 && [0, 0.5, 1].map((f) => {
                    const v = pMin - pPad + f * (pMax - pMin + 2 * pPad);
                    return <text key={f} x={W - PR + 6} y={py(v) + 3} fontSize="9" fill="var(--blue-bright)">${Math.round(v).toLocaleString("en-US")}</text>;
                })}
                {points.map((p, i) => (
                    <g key={p.date}>
                        <rect x={x(i) - bw / 2} y={y(p.long)} width={bw} height={Math.max(mid - y(p.long), 0)} fill="var(--up)" opacity={hover === i ? 1 : 0.55} />
                        <rect x={x(i) - bw / 2} y={mid} width={bw} height={Math.max(y(-p.short) - mid, 0)} fill="var(--down)" opacity={hover === i ? 1 : 0.55} />
                        <rect x={x(i) - slot / 2} y={PT} width={slot} height={H - PT - PB} fill="transparent" onMouseEnter={() => setHover(i)} />
                        {(i % labelEvery === 0 || i === points.length - 1) && (
                            <text x={x(i)} y={H - 7} textAnchor="middle" fontSize="9" fill="var(--fg-dim)">{p.date.slice(5)}</text>
                        )}
                    </g>
                ))}
                {hover !== null && (
                    <line x1={x(hover)} x2={x(hover)} y1={PT} y2={H - PB} stroke="var(--fg-dim)" strokeWidth="0.75" strokeDasharray="2 2" pointerEvents="none" />
                )}
                <path d={netPath} fill="none" stroke="var(--gold-bright)" strokeWidth="2" pointerEvents="none" />
                {prices && pricePath && <path d={pricePath} fill="none" stroke="var(--blue-bright)" strokeWidth="1.5" strokeDasharray="4 3" pointerEvents="none" />}
                {h && hover !== null && <circle cx={x(hover)} cy={y(h.net)} r="3.5" fill="var(--gold-bright)" stroke="var(--bg-surface)" strokeWidth="1.5" pointerEvents="none" />}
                {h && hover !== null && prices && hPrice !== undefined && (
                    <circle cx={x(hover)} cy={py(hPrice)} r="3" fill="var(--blue-bright)" stroke="var(--bg-surface)" strokeWidth="1.5" pointerEvents="none" />
                )}
            </svg>

            {/* Tooltip follows the hovered day */}
            {h && hover !== null && (
                <div
                    className="pointer-events-none absolute z-10 min-w-[11.5rem] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2.5"
                    style={{
                        top: 8,
                        left: `calc(${(x(hover) / W) * 100}% ${flip ? "- 14px" : "+ 14px"})`,
                        transform: flip ? "translateX(-100%)" : undefined,
                        boxShadow: "var(--shadow-panel)",
                    }}
                >
                    <div className="flex items-baseline justify-between gap-3 pb-1.5 mb-1.5 border-b border-[var(--border-dim)]">
                        <span className="text-[0.62rem] tracking-[0.12em] uppercase text-[var(--fg)]" style={{ fontFamily: "var(--font-display)" }}>{niceDate}</span>
                        {h.live && <span className="text-[0.55rem] tracking-[0.12em] uppercase text-[var(--gold)]">live</span>}
                    </div>
                    <div className="data-mono text-xs flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-[var(--fg-muted)]"><span className="inline-block w-2 h-2 bg-[var(--up)] opacity-70" />Long</span>
                            <span className="text-[var(--up)]">{usd(h.long)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                            <span className="flex items-center gap-1.5 text-[var(--fg-muted)]"><span className="inline-block w-2 h-2 bg-[var(--down)] opacity-70" />Short</span>
                            <span className="text-[var(--down)]">{usd(h.short)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4 pt-1 mt-0.5 border-t border-[var(--border-dim)]">
                            <span className="flex items-center gap-1.5 text-[var(--fg-muted)]"><span className="inline-block w-2.5 h-0.5 bg-[var(--gold-bright)]" />Net</span>
                            <span className={`font-medium ${tone(h.net)}`}>{usd(h.net, true)}</span>
                        </div>
                        {prices && hPrice !== undefined && (
                            <div className="flex items-center justify-between gap-4">
                                <span className="flex items-center gap-1.5 text-[var(--fg-muted)]"><span className="inline-block w-2.5 border-t border-dashed border-[var(--blue-bright)]" />{priceLabel}</span>
                                <span className="text-[var(--blue-bright)]">${hPrice.toLocaleString("en-US", { maximumFractionDigits: 0 })}</span>
                            </div>
                        )}
                    </div>
                </div>
            )}
            </div>
            <div className="flex gap-4 mt-1.5 text-[0.62rem] text-[var(--fg-dim)]">
                <span><span className="inline-block w-2.5 h-2.5 bg-[var(--up)] opacity-60 mr-1 align-middle" />long notional</span>
                <span><span className="inline-block w-2.5 h-2.5 bg-[var(--down)] opacity-60 mr-1 align-middle" />short notional</span>
                <span><span className="inline-block w-3 h-0.5 bg-[var(--gold-bright)] mr-1 align-middle" />net</span>
                {prices && <span><span className="inline-block w-3 border-t border-dashed border-[var(--blue-bright)] mr-1 align-middle" />{priceLabel} price (right axis)</span>}
            </div>
        </div>
    );
}

export default function NetPositions({ groups, selected, asOf, days }: { groups: Group[]; selected: string; asOf: string | null; days: number }) {
    const group = groups.find((g) => g.key === selected) ?? groups[0];
    const wallets = group.wallets; // the selected size band (its top wallets by PnL)
    const [coin, setCoin] = useState<string>("BTC");
    const [histState, setHistState] = useState<Hist | null>(null);
    const [showPrice, setShowPrice] = useState(false);
    const [asOfBars, setAsOfBars] = useState<{ key: string; rows: Split[] } | null>(null);

    const addrKey = useMemo(() => wallets.map((w) => w.address).join(","), [wallets]);
    const allKey = useMemo(() => groups.map((g) => `${g.key}:${g.wallets.map((w) => w.address).join(",")}`).join("|"), [groups]);

    const priceCoin = coin === "ETH" ? "ETH" : "BTC"; // the price overlay follows the selected coin (BTC for BTC + ETH)
    const reqKey = `${addrKey}|${coin}|${asOf ?? ""}|${days}|${showPrice ? priceCoin : ""}`;
    // Results are tagged with the request that produced them. While a new one loads we keep
    // showing the previous result (dimmed) rather than blanking the chart.
    const hist = histState;
    const histStale = histState !== null && histState.key !== reqKey;

    useEffect(() => {
        if (!addrKey) return;
        let dead = false;
        fetchNet(addrKey.split(","), coin, asOf, days, showPrice ? priceCoin : undefined).then((d) => { if (!dead) setHistState({ key: reqKey, ...d }); });
        return () => { dead = true; };
    }, [addrKey, coin, asOf, days, showPrice, priceCoin, reqKey]);

    // Past-date bars: one history lookup per size, taking the value on (or just before) the chosen day
    const barsKey = `${allKey}|${coin}|${asOf ?? ""}`;
    useEffect(() => {
        if (!asOf || !allKey) return;
        let dead = false;
        Promise.all(groups.map((g) => fetchNet(g.wallets.map((w) => w.address), coin, asOf, 7))).then((res) => {
            if (dead) return;
            const rows: Split[] = res.map((d, i) => {
                const p = d.points.filter((x) => x.date <= asOf).pop();
                return p && asOf.slice(0, 10) >= p.date && Date.parse(asOf) - Date.parse(p.date) <= 3 * 86_400_000
                    ? { key: groups[i].key, label: groups[i].label, long: p.long, short: p.short, net: p.net }
                    : { key: groups[i].key, label: groups[i].label, missing: true as const };
            });
            setAsOfBars({ key: barsKey, rows });
        });
        return () => { dead = true; };
    }, [asOf, allKey, coin, barsKey, groups]);

    const liveRows: Split[] = groups.map((g) => ({ key: g.key, label: g.label, ...totals(g.wallets, coin === "ALL" ? null : coin) }));
    const bars = asOf ? (asOfBars?.rows ?? null) : liveRows;
    const barsStale = !!asOf && asOfBars !== null && asOfBars.key !== barsKey;

    // Live mode appends today's point from live positions, over the wallets the history covers
    const series = useMemo<NetPoint[]>(() => {
        if (!hist) return [];
        if (asOf) return hist.points;
        const live = totals(wallets.filter((w) => hist.covered.has(w.address.toLowerCase())), coin === "ALL" ? null : coin);
        return [...hist.points, { date: new Date().toISOString().slice(0, 10), ...live, live: true }];
    }, [hist, wallets, coin, asOf]);

    return (
        <section className="panel overflow-hidden">
            <div className="panel-head">
                <span className="panel-head-title">Net positions · top wallets</span>
                <select
                    value={coin}
                    onChange={(e) => setCoin(e.target.value)}
                    className="data-mono text-xs px-2 py-1 bg-[var(--bg-inset)] border border-[var(--border)] text-[var(--fg)]"
                >
                    {TRACKED.map((c) => <option key={c} value={c}>{c}</option>)}
                    <option value="ALL">BTC + ETH</option>
                </select>
            </div>

            <div className="p-4 flex flex-col gap-6">
                <div>
                    <p className="eyebrow mb-3">{asOf ? `As of ${asOf}` : "Now"}</p>
                    {bars ? <div className={barsStale ? "opacity-50 transition-opacity" : "transition-opacity"}><Bars rows={bars} selected={selected} /></div> : <div className="h-24 flex items-center justify-center text-xs text-[var(--fg-dim)]">Loading…</div>}
                </div>

                <div>
                    <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                        <p className="eyebrow">{asOf ? `${days} days to ${asOf}` : `Last ${days} days`} · daily close</p>
                        <div className="flex items-center gap-4">
                            <label className="flex items-center gap-1.5 text-[0.65rem] tracking-[0.12em] uppercase text-[var(--fg-muted)] cursor-pointer select-none">
                                <input type="checkbox" checked={showPrice} onChange={(e) => setShowPrice(e.target.checked)} className="accent-[var(--gold)]" />
                                {priceCoin} price
                            </label>
                        </div>
                    </div>
                    {hist === null ? (
                        <div className="h-48 flex items-center justify-center text-xs text-[var(--fg-dim)]">Loading history…</div>
                    ) : hist.points.length === 0 ? (
                        <div className="h-48 flex items-center justify-center text-xs text-[var(--fg-dim)] text-center px-6">
                            {asOf
                                ? "No saved position history for these wallets around that date (history starts 2026-11-15, and only covers the saved top-50 pool)."
                                : <>No saved position history for these wallets yet. Run <code className="mx-1">npx tsx scripts/backfill-wallet-positions.ts</code> to build it.</>}
                        </div>
                    ) : (
                        <div className={histStale ? "opacity-50 transition-opacity" : "transition-opacity"}>
                            <NetChart points={series} prices={showPrice && hist.prices.length ? hist.prices : null} priceLabel={priceCoin} />
                            {hist.points[0] && Date.parse(hist.points[0].date) - (Date.parse(asOf ?? new Date().toISOString().slice(0, 10)) - days * 86_400_000) > 3 * 86_400_000 && (
                                <p className="mt-2 text-[0.65rem] text-[var(--gold)]">
                                    Saved position history starts {hist.points[0].date}; earlier days appear as the backfill finishes.
                                </p>
                            )}
                            <p className="mt-2 text-[0.65rem] text-[var(--fg-dim)]">
                                History covers {hist.covered.size} of {wallets.length} wallets (only wallets already in the saved position pool).{" "}
                                {asOf ? "Wallets are the top ranked on the chosen date" : "Wallets are today's leaderboard picks, so this shows how they were positioned, not who led back then"}.
                                {" "}Reconstructed from fills.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}
