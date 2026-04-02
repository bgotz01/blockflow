/**
 * Fill hourly candles from a specific start date up to now.
 * Edit FROM_DATE below, then run:
 *   pnpm tsx scripts/fill-hourly.ts
 */

import { PrismaClient } from "@prisma/client";

// ── Configure here ────────────────────────────────────────────────────────────
const FROM_DATE = "2026-03-15";
const ASSETS = ["BTC", "ETH", "SOL", "XRP", "ARB", "DOGE", "AVAX", "BNB", "SUI", "HYPE"];
// ─────────────────────────────────────────────────────────────────────────────

const prisma = new PrismaClient();
const PAGE_MS = 5000 * 60 * 60 * 1000; // 5000 hours per request

async function getCandles(asset: string, interval: string, startTime: number, endTime: number) {
    const body = { type: "candleSnapshot", req: { coin: asset, interval, startTime, endTime } };
    const res = await fetch("https://api.hyperliquid.xyz/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`HL API error: ${res.status}`);
    return res.json() as Promise<{ t: number; T: number; o: string; h: string; l: string; c: string; v: string; n: number }[]>;
}

async function fillAsset(asset: string, fromMs: number) {
    const now = Date.now();
    let pageStart = fromMs;
    let saved = 0;

    while (pageStart < now) {
        const pageEnd = Math.min(pageStart + PAGE_MS, now);
        const candles = await getCandles(asset, "1h", pageStart, pageEnd);
        const closed = candles.filter((c) => c.T < now);

        for (const c of closed) {
            await prisma.hourlyCandle.upsert({
                where: { asset_openTime: { asset, openTime: new Date(c.t) } },
                update: { open: parseFloat(c.o), high: parseFloat(c.h), low: parseFloat(c.l), close: parseFloat(c.c), volume: parseFloat(c.v), trades: c.n },
                create: { asset, openTime: new Date(c.t), open: parseFloat(c.o), high: parseFloat(c.h), low: parseFloat(c.l), close: parseFloat(c.c), volume: parseFloat(c.v), trades: c.n },
            });
            saved++;
        }

        if (candles.length === 0) break;
        pageStart = pageEnd + 1;
    }

    return saved;
}

async function main() {
    const fromMs = new Date(FROM_DATE).getTime();
    console.log(`Filling hourly candles from ${FROM_DATE} for ${ASSETS.length} assets...`);

    for (const asset of ASSETS) {
        process.stdout.write(`  ${asset}... `);
        const count = await fillAsset(asset, fromMs);
        console.log(`+${count} candles`);
    }

    await prisma.$disconnect();
    console.log("Done.");
}

main().catch((e) => { console.error(e); process.exit(1); });
