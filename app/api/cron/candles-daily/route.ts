import { getCandles } from "@/app/lib/hyperliquid";
import { prisma } from "@/app/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const CRON_SECRET = process.env.CRON_SECRET;
const TOP_10 = ["BTC", "ETH", "SOL", "ARB", "DOGE", "AVAX", "BNB", "WIF", "kPEPE", "SUI"];

export async function GET(req: NextRequest) {
    if (CRON_SECRET) {
        const auth = req.headers.get("authorization");
        if (auth !== `Bearer ${CRON_SECRET}`) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
    }

    const now = Date.now();
    const startTime = now - 2 * 24 * 60 * 60 * 1000; // last 2 days
    let saved = 0;
    let errors = 0;

    for (const asset of TOP_10) {
        try {
            const candles = await getCandles(asset, "1d", startTime, now);
            const closed = candles.filter((c) => c.T < now);

            for (const c of closed) {
                await prisma.dailyCandle.upsert({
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
        } catch {
            errors++;
        }
    }

    return NextResponse.json({ ok: true, saved, errors });
}
