import { getMarkets } from "@/app/lib/hyperliquid";
import { prisma } from "@/app/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// Protect with a secret so only your cron service can call this
const CRON_SECRET = process.env.CRON_SECRET;

export async function GET(req: NextRequest) {
    if (CRON_SECRET) {
        const auth = req.headers.get("authorization");
        if (auth !== `Bearer ${CRON_SECRET}`) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
    }

    try {
        const markets = await getMarkets();

        await prisma.priceSnapshot.createMany({
            data: markets.map((m) => ({
                asset: m.name,
                markPx: parseFloat(m.markPx),
                openInterest: parseFloat(m.openInterest),
                funding: parseFloat(m.funding),
                volume24h: parseFloat(m.volume24h),
            })),
        });

        return NextResponse.json({ ok: true, saved: markets.length });
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
