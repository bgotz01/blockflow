import { getCandles } from "@/app/lib/hyperliquid";
import { prisma } from "@/app/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const CRON_SECRET = process.env.CRON_SECRET;
const HL_GENESIS = 1696118400000;
// 5000 daily candles = ~13.7 years, so one request covers all history
const PAGE_MS = 5000 * 24 * 60 * 60 * 1000;

const TOP_10 = ["BTC", "ETH", "SOL", "XRP", "ARB", "DOGE", "AVAX", "BNB", "SUI", "HYPE"];

async function backfillAsset(asset: string): Promise<number> {
    const now = Date.now();
    let saved = 0;

    const [earliest, latest] = await Promise.all([
        prisma.dailyCandle.findFirst({ where: { asset }, orderBy: { openTime: "asc" }, select: { openTime: true } }),
        prisma.dailyCandle.findFirst({ where: { asset }, orderBy: { openTime: "desc" }, select: { openTime: true } }),
    ]);

    // Forward fill: from latest record up to now
    if (latest) {
        let pageStart = latest.openTime.getTime() + 1;
        while (pageStart < now) {
            const pageEnd = Math.min(pageStart + PAGE_MS, now);
            const candles = await getCandles(asset, "1d", pageStart, pageEnd);
            if (candles.length === 0) break;
            for (const c of candles.filter((c) => c.T < now)) {
                await prisma.dailyCandle.upsert({
                    where: { asset_openTime: { asset, openTime: new Date(c.t) } },
                    update: { open: parseFloat(c.o), high: parseFloat(c.h), low: parseFloat(c.l), close: parseFloat(c.c), volume: parseFloat(c.v), trades: c.n },
                    create: { asset, openTime: new Date(c.t), open: parseFloat(c.o), high: parseFloat(c.h), low: parseFloat(c.l), close: parseFloat(c.c), volume: parseFloat(c.v), trades: c.n },
                });
                saved++;
            }
            pageStart = pageEnd + 1;
        }
    }

    // Backward fill: from earliest record back to genesis
    let pageEnd = earliest ? earliest.openTime.getTime() : now;
    let pageStart = Math.max(pageEnd - PAGE_MS, HL_GENESIS);

    while (pageEnd > HL_GENESIS) {
        const candles = await getCandles(asset, "1d", pageStart, pageEnd);
        if (candles.length === 0) break;

        for (const c of candles) {
            await prisma.dailyCandle.upsert({
                where: { asset_openTime: { asset, openTime: new Date(c.t) } },
                update: { open: parseFloat(c.o), high: parseFloat(c.h), low: parseFloat(c.l), close: parseFloat(c.c), volume: parseFloat(c.v), trades: c.n },
                create: { asset, openTime: new Date(c.t), open: parseFloat(c.o), high: parseFloat(c.h), low: parseFloat(c.l), close: parseFloat(c.c), volume: parseFloat(c.v), trades: c.n },
            });
            saved++;
        }

        pageEnd = pageStart;
        pageStart = Math.max(pageEnd - PAGE_MS, HL_GENESIS);
        if (pageEnd <= HL_GENESIS) break;
    }

    return saved;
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
            results[asset] = await backfillAsset(asset);
        } catch (e) {
            results[asset] = -1;
            console.error(`Daily backfill failed for ${asset}:`, e);
        }
    }

    const total = Object.values(results).filter((v) => v >= 0).reduce((a, b) => a + b, 0);
    return NextResponse.json({ ok: true, total, results });
}
