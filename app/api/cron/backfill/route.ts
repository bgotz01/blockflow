import { getCandles } from "@/app/lib/hyperliquid";
import { prisma } from "@/app/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const CRON_SECRET = process.env.CRON_SECRET;

// HL genesis + cap of 5000 candles per request (~208 days at 1h)
const HL_GENESIS = 1696118400000; // Oct 1 2023
const PAGE_MS = 5000 * 60 * 60 * 1000; // 5000 hours in ms

async function upsertCandles(asset: string, candles: Awaited<ReturnType<typeof getCandles>>): Promise<number> {
    let saved = 0;
    for (const c of candles) {
        await prisma.hourlyCandle.upsert({
            where: { asset_openTime: { asset, openTime: new Date(c.t) } },
            update: {
                open: parseFloat(c.o), high: parseFloat(c.h),
                low: parseFloat(c.l), close: parseFloat(c.c),
                volume: parseFloat(c.v), trades: c.n,
            },
            create: {
                asset, openTime: new Date(c.t),
                open: parseFloat(c.o), high: parseFloat(c.h),
                low: parseFloat(c.l), close: parseFloat(c.c),
                volume: parseFloat(c.v), trades: c.n,
            },
        });
        saved++;
    }
    return saved;
}

async function backfillAsset(asset: string): Promise<number> {
    const now = Date.now();
    let saved = 0;

    const [earliest, latest] = await Promise.all([
        prisma.hourlyCandle.findFirst({ where: { asset }, orderBy: { openTime: "asc" }, select: { openTime: true } }),
        prisma.hourlyCandle.findFirst({ where: { asset }, orderBy: { openTime: "desc" }, select: { openTime: true } }),
    ]);

    // Forward fill: from latest record up to now
    if (latest) {
        let pageStart = latest.openTime.getTime() + 1;
        while (pageStart < now) {
            const pageEnd = Math.min(pageStart + PAGE_MS, now);
            const candles = await getCandles(asset, "1h", pageStart, pageEnd);
            if (candles.length === 0) break;
            saved += await upsertCandles(asset, candles);
            pageStart = pageEnd + 1;
        }
    }

    // Backward fill: from earliest record back to genesis (or full history if no data)
    let pageEnd = earliest ? earliest.openTime.getTime() : now;
    let pageStart = Math.max(pageEnd - PAGE_MS, HL_GENESIS);

    while (pageEnd > HL_GENESIS) {
        const candles = await getCandles(asset, "1h", pageStart, pageEnd);
        if (candles.length === 0) break;
        saved += await upsertCandles(asset, candles);
        pageEnd = pageStart;
        pageStart = Math.max(pageEnd - PAGE_MS, HL_GENESIS);
        if (pageEnd <= HL_GENESIS) break;
    }

    return saved;
}

// Top 10 assets by volume on Hyperliquid
const TOP_10 = ["BTC", "ETH", "SOL", "ARB", "DOGE", "AVAX", "BNB", "WIF", "kPEPE", "SUI"];

export async function GET(req: NextRequest) {
    if (CRON_SECRET) {
        const auth = req.headers.get("authorization");
        if (auth !== `Bearer ${CRON_SECRET}`) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
    }

    // Allow targeting a single asset via ?asset=BTC, otherwise do all
    const { searchParams } = req.nextUrl;
    const singleAsset = searchParams.get("asset");

    try {
        const assets = singleAsset
            ? [singleAsset]
            : TOP_10;

        const results: Record<string, number> = {};

        // Process one at a time to be gentle on the API
        for (const asset of assets) {
            try {
                results[asset] = await backfillAsset(asset);
            } catch (e) {
                results[asset] = -1;
                console.error(`Backfill failed for ${asset}:`, e);
            }
        }

        const total = Object.values(results).filter((v) => v >= 0).reduce((a, b) => a + b, 0);
        return NextResponse.json({ ok: true, total, results });
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
