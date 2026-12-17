import { getBandCounts } from "@/app/lib/hlWallets";
import { NextResponse } from "next/server";

export async function GET() {
    try {
        return NextResponse.json(await getBandCounts());
    } catch (err) {
        return NextResponse.json({ error: String(err) }, { status: 500 });
    }
}
