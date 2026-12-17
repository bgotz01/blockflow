import { getWalletSeries, isAddress } from "@/app/lib/hlWallets";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    const address = req.nextUrl.searchParams.get("address") ?? "";
    if (!isAddress(address)) return NextResponse.json({ error: "valid address required" }, { status: 400 });
    try {
        return NextResponse.json(await getWalletSeries(address));
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
