import { prisma } from "@/app/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

// Symbols that live in the macro_candles table instead of daily_candles
const MACRO_SYMBOLS = new Set(["NDX"]);

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ asset: string }> }
) {
    const { asset } = await params;
    const { searchParams } = req.nextUrl;
    const since = searchParams.get("since");

    if (MACRO_SYMBOLS.has(asset.toUpperCase())) {
        const rows = await prisma.macroCandle.findMany({
            where: {
                symbol: asset.toUpperCase(),
                ...(since ? { date: { gte: new Date(since) } } : {}),
            },
            orderBy: { date: "asc" },
            select: { date: true, open: true, high: true, low: true, close: true, volume: true },
        });
        // Normalize to same shape as daily candles
        return NextResponse.json(rows.map((r) => ({ openTime: r.date, open: r.open, high: r.high, low: r.low, close: r.close, volume: r.volume, trades: 0 })));
    }

    const rows = await prisma.dailyCandle.findMany({
        where: {
            asset,
            ...(since ? { openTime: { gte: new Date(since) } } : {}),
        },
        orderBy: { openTime: "asc" },
        select: {
            openTime: true,
            open: true,
            high: true,
            low: true,
            close: true,
            volume: true,
            trades: true,
        },
    });

    return NextResponse.json(rows);
}
