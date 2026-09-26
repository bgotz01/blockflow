import { prisma } from "@/app/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const CRON_SECRET = process.env.CRON_SECRET;
const TOP_10 = ["BTC", "ETH", "SOL", "XRP", "ARB", "DOGE", "AVAX", "BNB", "SUI", "HYPE"];

function sma(closes: number[], period: number, index: number): number | null {
    if (index < period - 1) return null;
    const slice = closes.slice(index - period + 1, index + 1);
    return slice.reduce((a, b) => a + b, 0) / period;
}

function slope(prev: number | null, curr: number | null): number | null {
    if (prev === null || curr === null) return null;
    return (curr - prev) / prev;
}

function calcStreaks(closes: number[], mas: (number | null)[]): (number | null)[] {
    const streaks: (number | null)[] = new Array(closes.length).fill(null);
    for (let i = 0; i < closes.length; i++) {
        if (mas[i] === null) continue;
        const above = closes[i] >= mas[i]!;
        let count = 1;
        let j = i - 1;
        while (j >= 0 && mas[j] !== null) {
            if ((closes[j] >= mas[j]!) === above) { count++; j--; } else break;
        }
        streaks[i] = above ? count : -count;
    }
    return streaks;
}

function calcPercentiles(values: (number | null)[]): (number | null)[] {
    const result: (number | null)[] = new Array(values.length).fill(null);
    const seen: number[] = [];
    for (let i = 0; i < values.length; i++) {
        const v = values[i];
        if (v === null) continue;
        seen.push(v);
        const below = seen.filter((x) => x <= v).length;
        result[i] = (below / seen.length) * 100;
    }
    return result;
}

// Rolling 5-year window percentile (5 * 365 = 1825 days)
const WINDOW_5Y = 5 * 365;
function calcPercentiles5Y(values: (number | null)[]): (number | null)[] {
    const result: (number | null)[] = new Array(values.length).fill(null);
    // track indices of non-null values so we can build a sliding window
    const nonNullIdx: number[] = [];
    for (let i = 0; i < values.length; i++) {
        const v = values[i];
        if (v === null) continue;
        nonNullIdx.push(i);
        // window: all non-null indices within the last WINDOW_5Y positions
        const windowStart = i - WINDOW_5Y + 1;
        const window = nonNullIdx
            .filter((idx) => idx >= windowStart)
            .map((idx) => values[idx] as number);
        const below = window.filter((x) => x <= v).length;
        result[i] = (below / window.length) * 100;
    }
    return result;
}

function calcVolatility(closes: number[], period: number): (number | null)[] {
    const logReturns = closes.map((c, i) => i === 0 ? null : Math.log(c / closes[i - 1]));
    const result: (number | null)[] = new Array(closes.length).fill(null);
    for (let i = period; i < closes.length; i++) {
        const slice = logReturns.slice(i - period + 1, i + 1).filter((v): v is number => v !== null);
        if (slice.length < period) continue;
        const mean = slice.reduce((a, b) => a + b, 0) / slice.length;
        const variance = slice.reduce((a, b) => a + (b - mean) ** 2, 0) / (slice.length - 1);
        result[i] = Math.sqrt(variance) * Math.sqrt(365) * 100;
    }
    return result;
}

async function calcAsset(asset: string): Promise<number> {
    const candles = await prisma.dailyCandle.findMany({
        where: { asset },
        orderBy: { openTime: "asc" },
        select: { openTime: true, close: true },
    });
    if (candles.length === 0) return 0;

    const latest = await prisma.movingAverage.findFirst({
        where: { asset },
        orderBy: { date: "desc" },
        select: { date: true },
    });
    const latestDate = latest?.date ?? new Date(0);

    const closes = candles.map((c) => parseFloat(c.close.toString()));

    const mas50 = closes.map((_, i) => sma(closes, 50, i));
    const mas200 = closes.map((_, i) => sma(closes, 200, i));
    const mas500 = closes.map((_, i) => sma(closes, 500, i));

    const streaks50 = calcStreaks(closes, mas50);
    const streaks200 = calcStreaks(closes, mas200);
    const streaks500 = calcStreaks(closes, mas500);

    const divs50 = closes.map((c, i) => mas50[i] !== null ? c / mas50[i]! : null);
    const divs200 = closes.map((c, i) => mas200[i] !== null ? c / mas200[i]! : null);
    const divs500 = closes.map((c, i) => mas500[i] !== null ? c / mas500[i]! : null);

    const slopes50 = mas50.map((m, i) => slope(mas50[i - 1] ?? null, m));
    const slopes200 = mas200.map((m, i) => slope(mas200[i - 1] ?? null, m));
    const slopes500 = mas500.map((m, i) => slope(mas500[i - 1] ?? null, m));

    const vols50 = calcVolatility(closes, 50);
    const vols200 = calcVolatility(closes, 200);
    const vols500 = calcVolatility(closes, 500);

    const zScores50 = divs50.map((d, i) => { const v = vols50[i]; return d !== null && v !== null && v !== 0 ? ((d - 1) * 100) / v : null; });
    const zScores200 = divs200.map((d, i) => { const v = vols200[i]; return d !== null && v !== null && v !== 0 ? ((d - 1) * 100) / v : null; });
    const zScores500 = divs500.map((d, i) => { const v = vols500[i]; return d !== null && v !== null && v !== 0 ? ((d - 1) * 100) / v : null; });

    const pctDiv50 = calcPercentiles(divs50); const pctDiv200 = calcPercentiles(divs200); const pctDiv500 = calcPercentiles(divs500);
    const pctSlope50 = calcPercentiles(slopes50); const pctSlope200 = calcPercentiles(slopes200); const pctSlope500 = calcPercentiles(slopes500);
    const pctStreak50 = calcPercentiles(streaks50 as (number | null)[]); const pctStreak200 = calcPercentiles(streaks200 as (number | null)[]); const pctStreak500 = calcPercentiles(streaks500 as (number | null)[]);
    const pctVol50 = calcPercentiles(vols50); const pctVol200 = calcPercentiles(vols200); const pctVol500 = calcPercentiles(vols500);
    const pctVol50_5y = calcPercentiles5Y(vols50); const pctVol200_5y = calcPercentiles5Y(vols200); const pctVol500_5y = calcPercentiles5Y(vols500);
    const pctZScore50 = calcPercentiles(zScores50); const pctZScore200 = calcPercentiles(zScores200); const pctZScore500 = calcPercentiles(zScores500);

    let upserted = 0;
    for (let i = 0; i < candles.length; i++) {
        if (mas50[i] === null && mas200[i] === null && mas500[i] === null) continue;
        if (candles[i].openTime <= latestDate) continue;

        await prisma.movingAverage.upsert({
            where: { asset_date: { asset, date: candles[i].openTime } },
            update: {
                ma50: mas50[i] ?? undefined, ma200: mas200[i] ?? undefined, ma500: mas500[i] ?? undefined,
                div50: divs50[i] ?? undefined, div200: divs200[i] ?? undefined, div500: divs500[i] ?? undefined,
                slope50: slopes50[i] ?? undefined, slope200: slopes200[i] ?? undefined, slope500: slopes500[i] ?? undefined,
                streak50: streaks50[i] ?? undefined, streak200: streaks200[i] ?? undefined, streak500: streaks500[i] ?? undefined,
                pctDiv50: pctDiv50[i] ?? undefined, pctDiv200: pctDiv200[i] ?? undefined, pctDiv500: pctDiv500[i] ?? undefined,
                pctSlope50: pctSlope50[i] ?? undefined, pctSlope200: pctSlope200[i] ?? undefined, pctSlope500: pctSlope500[i] ?? undefined,
                pctStreak50: pctStreak50[i] ?? undefined, pctStreak200: pctStreak200[i] ?? undefined, pctStreak500: pctStreak500[i] ?? undefined,
                vol50: vols50[i] ?? undefined, vol200: vols200[i] ?? undefined, vol500: vols500[i] ?? undefined,
                pctVol50: pctVol50[i] ?? undefined, pctVol200: pctVol200[i] ?? undefined, pctVol500: pctVol500[i] ?? undefined,
                pctVol50_5y: pctVol50_5y[i] ?? undefined, pctVol200_5y: pctVol200_5y[i] ?? undefined, pctVol500_5y: pctVol500_5y[i] ?? undefined,
                zScore50: zScores50[i] ?? undefined, zScore200: zScores200[i] ?? undefined, zScore500: zScores500[i] ?? undefined,
                pctZScore50: pctZScore50[i] ?? undefined, pctZScore200: pctZScore200[i] ?? undefined, pctZScore500: pctZScore500[i] ?? undefined,
            },
            create: {
                asset, date: candles[i].openTime,
                ma50: mas50[i], ma200: mas200[i], ma500: mas500[i],
                div50: divs50[i], div200: divs200[i], div500: divs500[i],
                slope50: slopes50[i], slope200: slopes200[i], slope500: slopes500[i],
                streak50: streaks50[i], streak200: streaks200[i], streak500: streaks500[i],
                pctDiv50: pctDiv50[i], pctDiv200: pctDiv200[i], pctDiv500: pctDiv500[i],
                pctSlope50: pctSlope50[i], pctSlope200: pctSlope200[i], pctSlope500: pctSlope500[i],
                pctStreak50: pctStreak50[i], pctStreak200: pctStreak200[i], pctStreak500: pctStreak500[i],
                vol50: vols50[i], vol200: vols200[i], vol500: vols500[i],
                pctVol50: pctVol50[i], pctVol200: pctVol200[i], pctVol500: pctVol500[i],
                pctVol50_5y: pctVol50_5y[i], pctVol200_5y: pctVol200_5y[i], pctVol500_5y: pctVol500_5y[i],
                zScore50: zScores50[i], zScore200: zScores200[i], zScore500: zScores500[i],
                pctZScore50: pctZScore50[i], pctZScore200: pctZScore200[i], pctZScore500: pctZScore500[i],
            },
        });
        upserted++;
    }
    return upserted;
}

export async function GET(req: NextRequest) {
    if (CRON_SECRET) {
        const auth = req.headers.get("authorization");
        if (auth !== `Bearer ${CRON_SECRET}`) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
    }

    const singleAsset = req.nextUrl.searchParams.get("asset");
    const assets = singleAsset ? [singleAsset] : TOP_10;

    const results: Record<string, number> = {};
    for (const asset of assets) {
        try {
            results[asset] = await calcAsset(asset);
        } catch (e) {
            results[asset] = -1;
            console.error(`calc-mas failed for ${asset}:`, e);
        }
    }

    const total = Object.values(results).filter((v) => v >= 0).reduce((a, b) => a + b, 0);
    return NextResponse.json({ ok: true, total, results });
}
