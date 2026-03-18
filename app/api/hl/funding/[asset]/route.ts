import { NextRequest, NextResponse } from "next/server";
import { getFundingHistory } from "@/app/lib/hyperliquid";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ asset: string }> }
) {
    const { asset } = await params;
    const { searchParams } = req.nextUrl;

    const startTime = searchParams.get("startTime")
        ? parseInt(searchParams.get("startTime")!)
        : Date.now() - 30 * 24 * 60 * 60 * 1000; // default: 30 days ago

    const endTime = searchParams.get("endTime")
        ? parseInt(searchParams.get("endTime")!)
        : undefined;

    const data = await getFundingHistory(asset.toUpperCase(), startTime, endTime);
    return NextResponse.json(data);
}
