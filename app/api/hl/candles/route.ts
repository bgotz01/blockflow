import { getCandles, type Interval } from "@/app/lib/hyperliquid";
import { NextRequest, NextResponse } from "next/server";

// Hyperliquid mainnet launched ~Oct 2023
const HL_GENESIS = new Date("2023-10-01").getTime();

// Sensible default lookbacks per interval when no startTime is provided
const DEFAULT_LOOKBACK: Record<Interval, number> = {
    "1m": 2 * 60 * 60 * 1000,          // 2h
    "5m": 24 * 60 * 60 * 1000,          // 1d
    "15m": 3 * 24 * 60 * 60 * 1000,     // 3d
    "30m": 7 * 24 * 60 * 60 * 1000,     // 1w
    "1h": 30 * 24 * 60 * 60 * 1000,     // 1mo
    "4h": 90 * 24 * 60 * 60 * 1000,     // 3mo
    "1d": HL_GENESIS,                    // all-time (use genesis as absolute start)
};

export async function GET(req: NextRequest) {
    const { searchParams } = req.nextUrl;
    const coin = searchParams.get("coin");
    const interval = (searchParams.get("interval") ?? "1h") as Interval;
    const endTime = Date.now();

    // allow caller to pass explicit startTime (ms epoch) for range selection
    const startParam = searchParams.get("startTime");
    const startTime = startParam
        ? parseInt(startParam)
        : interval === "1d"
            ? HL_GENESIS
            : endTime - DEFAULT_LOOKBACK[interval];

    if (!coin) return NextResponse.json({ error: "coin required" }, { status: 400 });

    try {
        const candles = await getCandles(coin, interval, startTime, endTime);
        return NextResponse.json(candles);
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
