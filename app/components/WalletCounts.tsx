"use client";

type Band = { key: string; label: string; total: number; active: number };

/**
 * Two-row strip: band names on top, "active / total" wallet counts underneath.
 * Active = traded in the last 30 days. Counts come from the latest leaderboard snapshot.
 */
export default function WalletCounts({
    counts,
    selected,
}: {
    counts: { snapshotDate: string | null; bands: Band[] } | null;
    selected: string;
}) {
    if (!counts) return null;
    const fmt = (n: number) => n.toLocaleString("en-US");
    const cells = [
        ...counts.bands.map((b) => ({ key: b.key, label: b.label, active: b.active, total: b.total })),
        {
            key: "all",
            label: "All $1M+",
            active: counts.bands.reduce((n, b) => n + b.active, 0),
            total: counts.bands.reduce((n, b) => n + b.total, 0),
        },
    ];

    return (
        <section
            className="panel grid grid-cols-[auto_repeat(4,minmax(0,1fr))] items-stretch"
            title={`Wallets with $1M+ account value, leaderboard snapshot ${counts.snapshotDate}. Active = traded in the last 30 days.`}
        >
            {/* Title cell spans both rows */}
            <div className="px-4 py-2.5 flex flex-col justify-center border-r border-[var(--border-dim)]">
                <span className="eyebrow !mb-0">Wallets</span>
                <span className="text-[0.6rem] italic text-[var(--fg-dim)] mt-0.5">active / total</span>
            </div>

            {cells.map((c, i) => (
                <div
                    key={c.key}
                    className={`px-4 py-2.5 flex flex-col justify-center ${i < cells.length - 1 ? "border-r border-[var(--border-dim)]" : ""}`}
                >
                    <span
                        className={`text-[0.6rem] tracking-[0.14em] uppercase ${c.key === selected ? "text-[var(--gold)] font-semibold" : "text-[var(--fg-muted)]"}`}
                        style={{ fontFamily: "var(--font-display)" }}
                    >
                        {c.label}
                    </span>
                    <span className="data-mono text-base leading-tight mt-0.5 whitespace-nowrap">
                        <span className="text-[var(--fg)] font-medium">{fmt(c.active)}</span>
                        <span className="text-[var(--fg-dim)] text-xs"> / {fmt(c.total)}</span>
                    </span>
                </div>
            ))}
        </section>
    );
}
