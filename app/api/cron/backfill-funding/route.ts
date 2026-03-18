import { getFundingHistory } from "@/app/lib/hyperliquid";
import { prisma } from "@/app/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const CRON_SECRET = process.env.CRON_SECRET;

const HL_GENESIS = 1696118400000; // Oct 1 2023

const TOP_10 = ["BTC", "ETH", "SOL", "ARB", "DOGE", "AVAX", "BNB", "WIF", "kPEPE", "SUI"];

async function upsertEntries(asset: string, entries: Awaited<ReturnType<typeof getFundingHistory>>): Promise<number> {
    let saved = 0;
    for (const e of entries) {
        await prisma.fundingHistory.upsert({
            where: { asset_time: { asset, time: new Date(e.time) } },
            update: { fundingRate: parseFloat(e.fundingRate), premium: parseFloat(e.premium) },
            create: { asset, time: new Date(e.time), fundingRate: parseFloat(e.fundingRate), premium: parseFloat(e.premium) },
        });
        saved++;
    }
    return saved;
}

async function backfillAsset(asset: string): Promise<number> {
    let saved = 0;

    const [earliest, latest] = await Promise.all([
        prisma.fundingHistory.findFirst({ where: { asset }, orderBy: { time: "asc" }, select: { time: true } }),
        prisma.fundingHistory.findFirst({ where: { asset }, orderBy: { time: "desc" }, select: { time: true } }),
    ]);

    // Forward fill: from latest record up to now
    let startTime = latest ? latest.time.getTime() + 1 : HL_GENESIS;
    while (true) {
        const entries = await getFundingHistory(asset, startTime);
        if (entries.length === 0) break;
        saved += await upsertEntries(asset, entries);
        if (entries.length < 500) break;
        startTime = entries[entries.length - 1].time + 1;
    }

    // Backward fill: from earliest record back to genesis
    if (earliest && earliest.time.getTime() > HL_GENESIS) {
        // Page backward using endTime windows
        let endTime = earliest.time.getTime() - 1;
        while (endTime > HL_GENESIS) {
            const windowStart = Math.max(endTime - 500 * 8 * 60 * 60 * 1000, HL_GENESIS); // ~500 entries at 8h intervals
            const entries = await getFundingHistory(asset, windowStart, endTime);
            if (entries.length === 0) break;
            saved += await upsertEntries(asset, entries);
            endTime = entries[0].time - 1;
            if (endTime <= HL_GENESIS) break;
        }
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

    const { searchParams } = req.nextUrl;
    const singleAsset = searchParams.get("asset");

    try {
        const assets = singleAsset ? [singleAsset] : TOP_10;
        const results: Record<string, number | string> = {};

        for (const asset of assets) {
            try {
                results[asset] = await backfillAsset(asset);
            } catch (e) {
                results[asset] = -1;
                results[`${asset}_error`] = String(e);
            }
        }

        const total = Object.values(results).filter((v): v is number => typeof v === "number" && v >= 0).reduce((a, b) => a + b, 0);
        return NextResponse.json({ ok: true, total, results });
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
