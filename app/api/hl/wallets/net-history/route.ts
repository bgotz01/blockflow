import { getCandles } from "@/app/lib/hyperliquid";
import { getNetHistory, isAddress } from "@/app/lib/hlWallets";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    const sp = req.nextUrl.searchParams;
    const addresses = (sp.get("addresses") ?? "").split(",").map((a) => a.trim().toLowerCase()).filter(isAddress).slice(0, 50);
    if (addresses.length === 0) return NextResponse.json({ error: "addresses required" }, { status: 400 });
    const coin = sp.get("coin");
    const endParam = sp.get("end");
    const end = endParam && /^\d{4}-\d{2}-\d{2}$/.test(endParam) ? endParam : null;
    const days = Math.min(Math.max(parseInt(sp.get("days") ?? "30") || 30, 1), 400);
    try {
        const history = await getNetHistory(addresses, coin && coin !== "ALL" ? coin : null, end, days);
        // Optional price overlay: daily closes (today's is the in-progress candle)
        let prices: { date: string; close: number }[] | undefined;
        if (sp.get("prices")) {
            const endMs = end ? Date.parse(end) + 86_400_000 : Date.now();
            const candles = await getCandles(sp.get("prices")!, "1d", endMs - (days + 1) * 86_400_000, endMs).catch(() => []);
            prices = candles.map((c) => ({ date: new Date(c.t).toISOString().slice(0, 10), close: parseFloat(c.c) }));
        }
        return NextResponse.json({ ...history, prices });
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
