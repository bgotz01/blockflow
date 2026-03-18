import { getFundingHistory } from "@/app/lib/hyperliquid";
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
        const now = Date.now();
        // Fetch last 2 hours to ensure we capture the most recent settled funding
        const startTime = now - 2 * 60 * 60 * 1000;

        let saved = 0;
        let errors = 0;

        await Promise.all(
            TOP_10.map(async (asset) => {
                try {
                    const entries = await getFundingHistory(asset, startTime);
                    for (const e of entries) {
                        await prisma.fundingHistory.upsert({
                            where: { asset_time: { asset, time: new Date(e.time) } },
                            update: {
                                fundingRate: parseFloat(e.fundingRate),
                                premium: parseFloat(e.premium),
                            },
                            create: {
                                asset,
                                time: new Date(e.time),
                                fundingRate: parseFloat(e.fundingRate),
                                premium: parseFloat(e.premium),
                            },
                        });
                        saved++;
                    }
                } catch {
                    errors++;
                }
            })
        );

        return NextResponse.json({ ok: true, saved, errors, assets: TOP_10.length });
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
