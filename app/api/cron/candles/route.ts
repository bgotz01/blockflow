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

    try {
        const markets = TOP_10;

        // Fetch the last 2 closed 1h candles for each asset (2h window ensures
        // we always capture the most recently completed candle)
        const now = Date.now();
        const startTime = now - 2 * 60 * 60 * 1000;

        let saved = 0;
        let errors = 0;

        const BATCH = 10;
        for (let i = 0; i < markets.length; i += BATCH) {
            const batch = markets.slice(i, i + BATCH);

            await Promise.all(
                batch.map(async (asset) => {
                    try {
                        const candles = await getCandles(asset, "1h", startTime, now);
                        const closed = candles.filter((c) => c.T < now);

                        for (const c of closed) {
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
                    } catch {
                        errors++;
                    }
                })
            );
        }

        return NextResponse.json({ ok: true, saved, errors, assets: markets.length });
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
