/**
 * Funding-rate analytics.
 *
 * Hyperliquid funding is paid hourly. Everything here works on *daily* funding
 * (the sum of a UTC day's 24 hourly rates) so it lines up 1:1 with daily candles,
 * and is reported *annualized* (dailyRate * 365) because that is the unit people
 * actually reason about ("this pays 11% a year to be short").
 */

export type DailyFunding = { date: string; rate: number; hours: number };
export type DailyClose = { date: string; close: number };

/** Annualized funding, in percent. 0.0003/day -> 10.95%/yr. */
export function annualize(dailyRate: number): number {
    return dailyRate * 365 * 100;
}

/** Trailing mean over `period` values. Index i is null until a full window exists. */
export function rollingMean(values: number[], period: number): (number | null)[] {
    const out: (number | null)[] = new Array(values.length).fill(null);
    if (period < 1) return out;
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
        sum += values[i];
        if (i >= period) sum -= values[i - period];
        if (i >= period - 1) out[i] = sum / period;
    }
    return out;
}

// ── Series construction ────────────────────────────────────────────────────

export type StudyPoint = {
    asset: string;
    date: string;
    /** Annualized % funding, smoothed over `maDays`. */
    funding: number;
    close: number;
    /** horizon (days) -> forward return in %, null when it runs past the data. */
    fwd: Record<number, number | null>;
};

/**
 * Join daily funding onto daily closes and attach forward returns.
 *
 * Partial days (an incomplete final day, or a gap in the hourly feed) would
 * understate funding, so anything with fewer than 20 of 24 hours is dropped.
 */
export function buildSeries(
    asset: string,
    funding: DailyFunding[],
    closes: DailyClose[],
    maDays: number,
    horizons: number[],
): StudyPoint[] {
    const closeByDate = new Map(closes.map((c) => [c.date, c.close]));

    const usable = funding.filter((f) => f.hours >= 20 && closeByDate.has(f.date));
    usable.sort((a, b) => a.date.localeCompare(b.date));

    const ma = rollingMean(usable.map((f) => f.rate), maDays);

    // Forward returns are measured on the candle series, so a missing funding day
    // never shortens the horizon — index closes separately.
    const closeDates = closes.map((c) => c.date).sort();
    const closeIdx = new Map(closeDates.map((d, i) => [d, i]));
    const closeSeries = closeDates.map((d) => closeByDate.get(d)!);

    const points: StudyPoint[] = [];
    for (let i = 0; i < usable.length; i++) {
        const smoothed = ma[i];
        if (smoothed === null) continue;

        const date = usable[i].date;
        const ci = closeIdx.get(date)!;
        const base = closeSeries[ci];

        const fwd: Record<number, number | null> = {};
        for (const h of horizons) {
            const j = ci + h;
            fwd[h] = j < closeSeries.length && base > 0 ? (closeSeries[j] / base - 1) * 100 : null;
        }

        points.push({ asset, date, funding: annualize(smoothed), close: base, fwd });
    }
    return points;
}

// ── Statistics ─────────────────────────────────────────────────────────────

export type Stats = {
    n: number;
    mean: number;
    median: number;
    /** Share of samples with a positive forward return, in %. */
    winRate: number;
    /** Mean of the same horizon across every day in the universe. */
    baseline: number;
    /** mean - baseline: the part attributable to the condition. */
    edge: number;
    /** (mean - baseline) / standard error. Overlapping windows inflate this. */
    tStat: number;
};

function mean(xs: number[]): number {
    return xs.length === 0 ? 0 : xs.reduce((s, x) => s + x, 0) / xs.length;
}

function median(xs: number[]): number {
    if (xs.length === 0) return 0;
    const s = [...xs].sort((a, b) => a - b);
    const m = s.length >> 1;
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function summarize(sample: number[], baselineSample: number[]): Stats {
    const n = sample.length;
    const m = mean(sample);
    const base = mean(baselineSample);

    let tStat = 0;
    if (n > 1) {
        const variance = sample.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1);
        const se = Math.sqrt(variance / n);
        if (se > 0) tStat = (m - base) / se;
    }

    return {
        n,
        mean: m,
        median: median(sample),
        winRate: n === 0 ? 0 : (sample.filter((x) => x > 0).length / n) * 100,
        baseline: base,
        edge: m - base,
        tStat,
    };
}

// ── Tiers ──────────────────────────────────────────────────────────────────

export type Tier = { label: string; min: number; max: number };

/** Stand-in for an unbounded tier edge; funding APR never comes close. */
const OPEN = 1e9;

/**
 * Default ladder, in annualized %. Cut points come from the observed BTC
 * distribution: the median day pays ~+11%/yr and only ~8% of days are negative,
 * so the negative side needs finer buckets than the positive side.
 */
export const DEFAULT_TIERS: Tier[] = [
    // Open-ended bounds use finite sentinels so they survive JSON (Infinity -> null).
    { label: "≤ −10%", min: -OPEN, max: -10 },
    { label: "−10 → −3%", min: -10, max: -3 },
    { label: "−3 → 0%", min: -3, max: 0 },
    { label: "0 → +11%", min: 0, max: 11 },
    { label: "+11 → +30%", min: 11, max: 30 },
    { label: "> +30%", min: 30, max: OPEN },
];

export function tierIndex(funding: number, tiers: Tier[]): number {
    return tiers.findIndex((t) => funding >= t.min && funding < t.max);
}

export type TierResult = { tier: Tier; stats: Record<number, Stats> };

export function tierStudy(points: StudyPoint[], horizons: number[], tiers: Tier[]): TierResult[] {
    return tiers.map((tier) => {
        const members = points.filter((p) => p.funding >= tier.min && p.funding < tier.max);
        const stats: Record<number, Stats> = {};
        for (const h of horizons) {
            stats[h] = summarize(
                members.map((p) => p.fwd[h]).filter((v): v is number => v !== null),
                points.map((p) => p.fwd[h]).filter((v): v is number => v !== null),
            );
        }
        return { tier, stats };
    });
}

// ── Event study ────────────────────────────────────────────────────────────

export type Direction = "below" | "above";
/** "all" counts every qualifying day; "episode" counts only the day the run starts. */
export type SampleMode = "all" | "episode";

export type Episode = {
    asset: string;
    /** First day of the run. */
    date: string;
    /** Consecutive qualifying days. */
    length: number;
    /** Most extreme funding reading inside the run, annualized %. */
    peak: number;
    close: number;
    fwd: Record<number, number | null>;
};

function qualifies(funding: number, direction: Direction, threshold: number): boolean {
    return direction === "below" ? funding <= threshold : funding >= threshold;
}

/** Maximal runs of qualifying days, per asset, in date order. */
export function findEpisodes(
    points: StudyPoint[],
    direction: Direction,
    threshold: number,
): Episode[] {
    const episodes: Episode[] = [];

    const byAsset = new Map<string, StudyPoint[]>();
    for (const p of points) {
        const list = byAsset.get(p.asset);
        if (list) list.push(p);
        else byAsset.set(p.asset, [p]);
    }

    for (const [asset, series] of byAsset) {
        series.sort((a, b) => a.date.localeCompare(b.date));
        let start: StudyPoint | null = null;
        let length = 0;
        let peak = 0;

        const close = () => {
            if (start) episodes.push({ asset, date: start.date, length, peak, close: start.close, fwd: start.fwd });
            start = null;
            length = 0;
        };

        for (const p of series) {
            if (qualifies(p.funding, direction, threshold)) {
                if (!start) { start = p; peak = p.funding; }
                length++;
                peak = direction === "below" ? Math.min(peak, p.funding) : Math.max(peak, p.funding);
            } else {
                close();
            }
        }
        close();
    }

    episodes.sort((a, b) => b.date.localeCompare(a.date));
    return episodes;
}

export type EventResult = {
    stats: Record<number, Stats>;
    episodes: Episode[];
    /** Days matching the condition, regardless of sample mode. */
    signalDays: number;
};

export function eventStudy(
    points: StudyPoint[],
    horizons: number[],
    direction: Direction,
    threshold: number,
    mode: SampleMode,
): EventResult {
    const episodes = findEpisodes(points, direction, threshold);
    const signalDays = points.filter((p) => qualifies(p.funding, direction, threshold)).length;

    const sample: { fwd: Record<number, number | null> }[] =
        mode === "episode" ? episodes : points.filter((p) => qualifies(p.funding, direction, threshold));

    const stats: Record<number, Stats> = {};
    for (const h of horizons) {
        stats[h] = summarize(
            sample.map((s) => s.fwd[h]).filter((v): v is number => v !== null),
            points.map((p) => p.fwd[h]).filter((v): v is number => v !== null),
        );
    }

    return { stats, episodes, signalDays };
}
