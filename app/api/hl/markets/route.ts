import { getMarkets, getTradFiMarkets } from "@/app/lib/hyperliquid";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    const dex = req.nextUrl.searchParams.get("dex");
    try {
        const markets = dex === "xyz" ? await getTradFiMarkets() : await getMarkets();
        return NextResponse.json(markets);
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
