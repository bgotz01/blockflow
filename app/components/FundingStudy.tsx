"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AssetSelect from "./AssetSelect";
import type { Direction, Episode, SampleMode, Stats, Tier } from "../lib/funding";

type TierResult = { tier: Tier; stats: Record<number, Stats> };

type StudyResponse = {
    assets: string[];
    maDays: number;
    direction: Direction;
    threshold: number;
    mode: SampleMode;
    horizons: number[];
    totalDays: number;
    range: { from: string; to: string } | null;
    tiers: TierResult[];
    event: { stats: Record<number, Stats>; episodes: Episode[]; signalDays: number };
};

const HORIZONS = [1, 3, 5, 10, 20, 30];

function pct(v: number, digits = 2): string {
    return `${v >= 0 ? "+" : ""}${v.toFixed(digits)}%`;
}

function colour(v: number): string {
    return v >= 0 ? "var(--up)" : "var(--down)";
}

export default function FundingStudy() {
    const [symbol, setSymbol] = useState("BTC");
    const [pooled, setPooled] = useState(false);
    const [maDays, setMaDays] = useState(10);
    const [direction, setDirection] = useState<Direction>("below");
    const [threshold, setThreshold] = useState(0);
    const [mode, setMode] = useState<SampleMode>("episode");
    const [tierHorizon, setTierHorizon] = useState(10);

    const [data, setData] = useState<StudyResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const asset = pooled ? "ALL" : symbol;

    // Controls can change faster than requests come back; only the newest one
    // is allowed to write to state.
    const reqId = useRef(0);

    const load = useCallback(async () => {
        const id = ++reqId.current;
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams({
                asset,
                ma: String(maDays),
                dir: direction,
                threshold: String(threshold),
                mode,
                horizons: HORIZONS.join(","),
            });
            const res = await fetch(`/api/db/funding-study?${params}`);
            const json = await res.json();
            if (id !== reqId.current) return;
            if (!res.ok) throw new Error(json.error ?? res.statusText);
            setData(json);
        } catch (e) {
            if (id !== reqId.current) return;
            // Leave the previous results on screen rather than blanking the page.
            setError(String(e));
        } finally {
            if (id === reqId.current) setLoading(false);
        }
    }, [asset, maDays, direction, threshold, mode]);

    useEffect(() => { load(); }, [load]);

    // Read the condition back off the response so headings never describe a
    // query whose numbers aren't on screen yet.
    const conditionLabel = data
        ? `${data.maDays}d funding ${data.direction === "below" ? "≤" : "≥"} ${pct(data.threshold)} APR`
        : "";

    return (
        <div className="space-y-5">
            {/* ── Controls ───────────────────────────────────────── */}
            <div className="panel p-4 flex items-end gap-5 flex-wrap">
                <Field label="Universe">
                    <div className="flex items-center gap-2">
                        {!pooled && <AssetSelect value={symbol} onChange={setSymbol} />}
                        <button
                            onClick={() => setPooled((v) => !v)}
                            className={`segmented-item ${pooled ? "is-on" : "text-[var(--fg-dim)] hover:text-[var(--fg)]"}`}
                        >
                            All assets (pooled)
                        </button>
                    </div>
                </Field>

                <Field label="Smoothing">
                    <NumberInput value={maDays} onChange={setMaDays} min={1} max={200} suffix="d MA" />
                </Field>

                <Field label="Direction">
                    <div className="segmented">
                        {([["below", "Negative"], ["above", "Positive"]] as const).map(([d, label]) => (
                            <button key={d} onClick={() => setDirection(d)}
                                className={`segmented-item ${direction === d ? "is-on" : "text-[var(--fg-dim)] hover:text-[var(--fg)]"}`}>
                                {label}
                            </button>
                        ))}
                    </div>
                </Field>

                <Field label="Threshold (APR)">
                    <NumberInput value={threshold} onChange={setThreshold} min={-500} max={500} step={1} suffix="%" />
                </Field>

                <Field label="Sample">
                    <div className="segmented">
                        {([["episode", "Episodes"], ["all", "All days"]] as const).map(([m, label]) => (
                            <button key={m} onClick={() => setMode(m)}
                                className={`segmented-item ${mode === m ? "is-on" : "text-[var(--fg-dim)] hover:text-[var(--fg)]"}`}>
                                {label}
                            </button>
                        ))}
                    </div>
                </Field>

                <span className="ml-auto text-[0.7rem] data-mono text-[var(--fg-dim)]">
                    {loading ? "Loading…" : data?.range
                        ? `${data.totalDays.toLocaleString()} days · ${data.range.from} → ${data.range.to}`
                        : ""}
                </span>
            </div>

            {error && (
                <div className="panel p-4 text-xs text-[var(--down)] data-mono">{error}</div>
            )}

            {data && (
                <div className={`space-y-5 transition-opacity ${loading ? "opacity-50" : "opacity-100"}`}>
                    {/* ── Event study ────────────────────────────── */}
                    <Panel
                        title="Forward returns after the signal"
                        subtitle={`${conditionLabel} · ${data.event.signalDays.toLocaleString()} matching days in ${data.event.episodes.length} episodes · sampling ${data.mode === "episode" ? "episode entries only" : "every matching day"}`}
                    >
                        <Table
                            head={["Horizon", "n", "Mean", "Median", "Win rate", "Baseline", "Edge", "t"]}
                            align={["left", "right", "right", "right", "right", "right", "right", "right"]}
                        >
                            {HORIZONS.map((h) => {
                                const s = data.event.stats[h];
                                return (
                                    <tr key={h} className="border-b border-[var(--border-dim)] hover:bg-[var(--bg-raised)]">
                                        <Td>{h}d</Td>
                                        <Td right dim>{s.n}</Td>
                                        <Td right style={{ color: colour(s.mean) }}>{pct(s.mean)}</Td>
                                        <Td right style={{ color: colour(s.median) }}>{pct(s.median)}</Td>
                                        <Td right dim>{s.winRate.toFixed(0)}%</Td>
                                        <Td right dim>{pct(s.baseline)}</Td>
                                        <Td right style={{ color: colour(s.edge) }}>{pct(s.edge)}</Td>
                                        <Td right dim={Math.abs(s.tStat) < 2}>{s.tStat.toFixed(2)}</Td>
                                    </tr>
                                );
                            })}
                        </Table>
                        <Note>
                            <strong>Edge</strong> is the mean forward return minus the unconditional mean over the
                            same universe — that is the number that matters, since crypto drifts up regardless.
                            {data.mode === "all" && " Overlapping windows on consecutive days make t inflated; switch to Episodes for an independent sample."}
                        </Note>
                    </Panel>

                    {/* ── Tiers ──────────────────────────────────── */}
                    <Panel
                        title="Forward returns by funding tier"
                        subtitle={`Every day bucketed by its ${data.maDays}d funding MA, annualized`}
                        right={
                            <div className="segmented">
                                {HORIZONS.map((h) => (
                                    <button key={h} onClick={() => setTierHorizon(h)}
                                        className={`segmented-item ${tierHorizon === h ? "is-on" : "text-[var(--fg-dim)] hover:text-[var(--fg)]"}`}>
                                        {h}d
                                    </button>
                                ))}
                            </div>
                        }
                    >
                        <Table
                            head={["Funding tier", "Days", "% of sample", "Mean", "Median", "Win rate", "Edge", "t"]}
                            align={["left", "right", "right", "right", "right", "right", "right", "right"]}
                        >
                            {data.tiers.map((t) => {
                                const s = t.stats[tierHorizon];
                                const share = data.totalDays ? (s.n / data.totalDays) * 100 : 0;
                                return (
                                    <tr key={t.tier.label} className="border-b border-[var(--border-dim)] hover:bg-[var(--bg-raised)]">
                                        <Td>{t.tier.label}</Td>
                                        <Td right dim>{s.n.toLocaleString()}</Td>
                                        <Td right dim>{share.toFixed(1)}%</Td>
                                        <Td right style={{ color: s.n ? colour(s.mean) : "var(--fg-dim)" }}>{s.n ? pct(s.mean) : "—"}</Td>
                                        <Td right style={{ color: s.n ? colour(s.median) : "var(--fg-dim)" }}>{s.n ? pct(s.median) : "—"}</Td>
                                        <Td right dim>{s.n ? `${s.winRate.toFixed(0)}%` : "—"}</Td>
                                        <Td right style={{ color: s.n ? colour(s.edge) : "var(--fg-dim)" }}>{s.n ? pct(s.edge) : "—"}</Td>
                                        <Td right dim={Math.abs(s.tStat) < 2}>{s.n ? s.tStat.toFixed(2) : "—"}</Td>
                                    </tr>
                                );
                            })}
                        </Table>
                    </Panel>

                    {/* ── Episodes ───────────────────────────────── */}
                    <Panel
                        title="Episodes"
                        subtitle={`Each run of consecutive days meeting ${conditionLabel}, newest first`}
                    >
                        <Table
                            head={["Entry", "Asset", "Days", "Peak APR", "Close", ...HORIZONS.map((h) => `${h}d`)]}
                            align={["left", "left", "right", "right", "right", ...HORIZONS.map(() => "right" as const)]}
                        >
                            {data.event.episodes.slice(0, 40).map((e) => (
                                <tr key={`${e.asset}-${e.date}`} className="border-b border-[var(--border-dim)] hover:bg-[var(--bg-raised)]">
                                    <Td>{e.date}</Td>
                                    <Td dim>{e.asset}</Td>
                                    <Td right dim>{e.length}</Td>
                                    <Td right style={{ color: colour(e.peak) }}>{pct(e.peak, 1)}</Td>
                                    <Td right dim>{e.close.toLocaleString(undefined, { maximumFractionDigits: 4 })}</Td>
                                    {HORIZONS.map((h) => {
                                        const v = e.fwd[h];
                                        return (
                                            <Td key={h} right style={{ color: v === null ? "var(--fg-dim)" : colour(v) }}>
                                                {v === null ? "—" : pct(v, 1)}
                                            </Td>
                                        );
                                    })}
                                </tr>
                            ))}
                        </Table>
                        {data.event.episodes.length === 0 && (
                            <Note>No episodes match this condition. Loosen the threshold or shorten the MA.</Note>
                        )}
                        {data.event.episodes.length > 40 && (
                            <Note>Showing the 40 most recent of {data.event.episodes.length} episodes.</Note>
                        )}
                    </Panel>
                </div>
            )}
        </div>
    );
}

// ── Small presentational helpers ───────────────────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-1.5">
            <span className="text-[0.55rem] tracking-[0.2em] uppercase text-[var(--fg-dim)] data-mono">{label}</span>
            {children}
        </div>
    );
}

/**
 * Commits on a quiet pause, blur or Enter rather than on every keystroke —
 * otherwise typing "100" would fire three separate studies ("1", "10", "100")
 * and the results would visibly churn through each one.
 */
function NumberInput({
    value, onChange, min, max, step = 1, suffix,
}: {
    value: number; onChange: (v: number) => void; min: number; max: number; step?: number; suffix?: string;
}) {
    const [draft, setDraft] = useState(String(value));

    const commit = useCallback((raw: string) => {
        const n = Number(raw);
        // An empty or half-typed value ("-", "1e") just waits for more input.
        if (raw.trim() === "" || isNaN(n)) return null;
        const clamped = Math.max(min, Math.min(max, n));
        if (clamped !== value) onChange(clamped);
        return clamped;
    }, [min, max, value, onChange]);

    useEffect(() => {
        if (draft === String(value)) return;
        const id = setTimeout(() => {
            const clamped = commit(draft);
            // Rewrite the field only when clamping actually changed the number,
            // so ordinary typing is never disturbed mid-edit.
            if (clamped !== null && clamped !== Number(draft)) setDraft(String(clamped));
        }, 450);
        return () => clearTimeout(id);
    }, [draft, value, commit]);

    function settle() {
        const clamped = commit(draft);
        setDraft(String(clamped ?? value));
    }

    return (
        <div className="flex items-center gap-1.5">
            <input
                type="number"
                value={draft}
                min={min}
                max={max}
                step={step}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={settle}
                onKeyDown={(e) => { if (e.key === "Enter") settle(); }}
                className="w-20 px-2 py-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-inset)] text-[var(--fg)] focus:outline-none focus:ring-1 focus:ring-[var(--gold)] data-mono"
                style={{ fontSize: "0.8rem" }}
            />
            {suffix && <span className="text-[0.7rem] text-[var(--fg-dim)] data-mono">{suffix}</span>}
        </div>
    );
}

function Panel({
    title, subtitle, right, children,
}: {
    title: string; subtitle?: string; right?: React.ReactNode; children: React.ReactNode;
}) {
    return (
        <div className="panel overflow-hidden">
            <div className="flex items-center gap-4 px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-subtle)] flex-wrap gap-y-2">
                <div className="flex flex-col leading-tight">
                    <span className="text-xs font-medium text-[var(--fg)]">{title}</span>
                    {subtitle && <span className="text-[0.65rem] text-[var(--fg-dim)] data-mono mt-0.5">{subtitle}</span>}
                </div>
                {right && <div className="ml-auto">{right}</div>}
            </div>
            {children}
        </div>
    );
}

function Table({
    head, align, children,
}: {
    head: string[]; align: ("left" | "right")[]; children: React.ReactNode;
}) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
                <thead>
                    <tr className="border-b border-[var(--border)]">
                        {head.map((h, i) => (
                            <th key={h}
                                className={`px-4 py-2.5 font-medium tracking-[0.12em] uppercase text-[var(--fg-dim)] ${align[i] === "right" ? "text-right" : "text-left"}`}
                                style={{ fontFamily: "var(--font-display)", fontSize: "0.6rem" }}>
                                {h}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>{children}</tbody>
            </table>
        </div>
    );
}

function Td({
    children, right, dim, style,
}: {
    children: React.ReactNode; right?: boolean; dim?: boolean; style?: React.CSSProperties;
}) {
    return (
        <td
            className={`px-4 py-2 data-mono ${right ? "text-right" : ""} ${dim ? "text-[var(--fg-dim)]" : "text-[var(--fg)]"}`}
            style={style}
        >
            {children}
        </td>
    );
}

function Note({ children }: { children: React.ReactNode }) {
    return (
        <p className="px-4 py-3 text-[0.68rem] leading-relaxed text-[var(--fg-dim)] border-t border-[var(--border-dim)]">
            {children}
        </p>
    );
}
