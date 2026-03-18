import { getMarkets } from "@/app/lib/hyperliquid";
import { NextResponse } from "next/server";

export async function GET() {
    try {
        const markets = await getMarkets();
        return NextResponse.json(markets);
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
