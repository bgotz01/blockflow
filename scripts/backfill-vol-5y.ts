import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const ASSETS = ["BTC", "ETH", "SOL", "XRP", "HYPE"];

const WINDOW_5Y = 5 * 365;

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

function calcPercentiles5Y(values: (number | null)[]): (number | null)[] {
    const result: (number | null)[] = new Array(values.length).fill(null);
    const nonNullIdx: number[] = [];
    for (let i = 0; i < values.length; i++) {
        const v = values[i];
        if (v === null) continue;
        nonNullIdx.push(i);
        const windowStart = i - WINDOW_5Y + 1;
        const window = nonNullIdx
            .filter((idx) => idx >= windowStart)
            .map((idx) => values[idx] as number);
        const below = window.filter((x) => x <= v).length;
        result[i] = (below / window.length) * 100;
    }
    return result;
}

async function backfillAsset(asset: string) {
    const candles = await prisma.dailyCandle.findMany({
        where: { asset },
        orderBy: { openTime: "asc" },
        select: { openTime: true, close: true },
    });

    if (candles.length === 0) {
        console.log(`  No candles for ${asset}, skipping`);
        return 0;
    }

    const closes = candles.map((c) => parseFloat(c.close.toString()));

    const vols50 = calcVolatility(closes, 50);
    const vols200 = calcVolatility(closes, 200);
    const vols500 = calcVolatility(closes, 500);

    const pctVol50_5y = calcPercentiles5Y(vols50);
    const pctVol200_5y = calcPercentiles5Y(vols200);
    const pctVol500_5y = calcPercentiles5Y(vols500);

    let updated = 0;
    for (let i = 0; i < candles.length; i++) {
        if (pctVol50_5y[i] === null && pctVol200_5y[i] === null && pctVol500_5y[i] === null) continue;
        await prisma.movingAverage.updateMany({
            where: { asset, date: candles[i].openTime },
            data: {
                pctVol50_5y: pctVol50_5y[i],
                pctVol200_5y: pctVol200_5y[i],
                pctVol500_5y: pctVol500_5y[i],
            },
        });
        updated++;
    }
    return updated;
}

async function main() {
    for (const asset of ASSETS) {
        console.log(`Backfilling 5Y vol percentiles for ${asset}...`);
        const count = await backfillAsset(asset);
        console.log(`  ✓ ${count} rows updated`);
    }
    await prisma.$disconnect();
}

main().catch((e) => { console.error(e); process.exit(1); });
